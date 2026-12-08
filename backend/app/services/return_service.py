
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session


def create_return(payload, db: Session):
    """
    Create a return request for a delivered order.
    Requested quantities are reserved to prevent duplicate returns.
    """

    item_ids = [item.order_item_id for item in payload.items]

    if len(item_ids) != len(set(item_ids)):
        raise HTTPException(
            status_code=422,
            detail="Duplicate order items are not allowed in one return request"
        )

    with db.begin():

        # Lock the order so concurrent return requests cannot
        # exceed the purchased quantities.
        order = db.execute(
            text("""
                SELECT id, order_number, order_status
                FROM orders
                WHERE id = :order_id
                FOR UPDATE
            """),
            {"order_id": payload.order_id}
        ).mappings().first()

        if not order:
            raise HTTPException(404, "Order not found")

        if order["order_status"] != "DELIVERED":
            raise HTTPException(
                409,
                "Only delivered orders can be returned"
            )

        # Validate each requested order item.
        validated_items = []

        for requested_item in payload.items:

            order_item = db.execute(
                text("""
                    SELECT
                        id,
                        product_id,
                        quantity,
                        unit_price,
                        discount_amount
                    FROM order_items
                    WHERE id = :order_item_id
                      AND order_id = :order_id
                    FOR UPDATE
                """),
                {
                    "order_item_id": requested_item.order_item_id,
                    "order_id": payload.order_id
                }
            ).mappings().first()

            if not order_item:
                raise HTTPException(
                    404,
                    f"Order item {requested_item.order_item_id} "
                    "does not belong to this order"
                )

            # Include REQUESTED, APPROVED and COMPLETED returns.
            # REJECTED returns do not reserve quantity.
            previously_reserved = db.execute(
                text("""
                    SELECT COALESCE(SUM(ri.quantity), 0)
                    FROM return_items ri
                    JOIN sales_returns sr
                      ON sr.id = ri.return_id
                    WHERE ri.order_item_id = :order_item_id
                      AND sr.return_status IN (
                          'REQUESTED',
                          'APPROVED',
                          'COMPLETED'
                      )
                """),
                {"order_item_id": requested_item.order_item_id}
            ).scalar_one()

            remaining_quantity = (
                order_item["quantity"] - previously_reserved
            )

            if requested_item.quantity > remaining_quantity:
                raise HTTPException(
                    409,
                    detail=(
                        f"Cannot return {requested_item.quantity} units "
                        f"of order item {requested_item.order_item_id}. "
                        f"Only {remaining_quantity} units remain eligible."
                    )
                )

            # Calculate the proportional refund value using the
            # original order-item price and discount snapshot.
            unit_price = Decimal(str(order_item["unit_price"]))
            discount = Decimal(str(order_item["discount_amount"]))
            purchased_quantity = Decimal(str(order_item["quantity"]))
            return_quantity = Decimal(str(requested_item.quantity))

            refund_amount = (
                unit_price * return_quantity
                - (discount * return_quantity / purchased_quantity)
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

            validated_items.append({
                "order_item_id": order_item["id"],
                "product_id": order_item["product_id"],
                "quantity": requested_item.quantity,
                "refund_amount": refund_amount
            })

        # Create the return request.
        return_record = db.execute(
            text("""
                INSERT INTO sales_returns (
                    order_id,
                    return_reason,
                    return_status
                )
                VALUES (
                    :order_id,
                    :return_reason,
                    'REQUESTED'
                )
                RETURNING id
            """),
            {
                "order_id": payload.order_id,
                "return_reason": payload.return_reason
            }
        ).mappings().first()

        return_id = return_record["id"]

        # Insert returned products.
        for item in validated_items:
            db.execute(
                text("""
                    INSERT INTO return_items (
                        return_id,
                        order_item_id,
                        product_id,
                        quantity,
                        refund_amount
                    )
                    VALUES (
                        :return_id,
                        :order_item_id,
                        :product_id,
                        :quantity,
                        :refund_amount
                    )
                """),
                {
                    "return_id": return_id,
                    **item
                }
            )

    return {
        "message": "Return request created successfully",
        "return_id": return_id,
        "order_id": payload.order_id,
        "order_number": order["order_number"],
        "return_status": "REQUESTED",
        "items": [
            {
                "order_item_id": item["order_item_id"],
                "product_id": item["product_id"],
                "quantity": item["quantity"],
                "refund_amount": str(item["refund_amount"])
            }
            for item in validated_items
        ]
    }


def approve_return(return_id: int, db: Session):
    """Approve a requested return."""

    with db.begin():

        return_record = db.execute(
            text("""
                SELECT id, return_status
                FROM sales_returns
                WHERE id = :return_id
                FOR UPDATE
            """),
            {"return_id": return_id}
        ).mappings().first()

        if not return_record:
            raise HTTPException(404, "Return request not found")

        if return_record["return_status"] != "REQUESTED":
            raise HTTPException(
                409,
                "Only requested returns can be approved"
            )

        db.execute(
            text("""
                UPDATE sales_returns
                SET return_status = 'APPROVED'
                WHERE id = :return_id
            """),
            {"return_id": return_id}
        )

    return {
        "message": "Return approved successfully",
        "return_id": return_id,
        "return_status": "APPROVED"
    }


def reject_return(return_id: int, rejection_reason: str, db: Session):
    """Reject a requested return."""

    with db.begin():

        return_record = db.execute(
            text("""
                SELECT id, return_status
                FROM sales_returns
                WHERE id = :return_id
                FOR UPDATE
            """),
            {"return_id": return_id}
        ).mappings().first()

        if not return_record:
            raise HTTPException(404, "Return request not found")

        if return_record["return_status"] != "REQUESTED":
            raise HTTPException(
                409,
                "Only requested returns can be rejected"
            )

        db.execute(
            text("""
                UPDATE sales_returns
                SET
                    return_status = 'REJECTED',
                    rejection_reason = :reason
                WHERE id = :return_id
            """),
            {
                "return_id": return_id,
                "reason": rejection_reason
            }
        )

    return {
        "message": "Return rejected successfully",
        "return_id": return_id,
        "return_status": "REJECTED"
    }


def complete_return(return_id: int, payload, db: Session):
    """
    Complete an approved return.

    Only items marked restockable are added back to inventory.
    Each inventory change is recorded as a RETURN movement.
    """

    decisions = {
        item.order_item_id: item.restockable
        for item in payload.items
    }

    if len(decisions) != len(payload.items):
        raise HTTPException(
            422,
            "Duplicate order item decisions are not allowed"
        )

    with db.begin():

        return_record = db.execute(
            text("""
                SELECT
                    sr.id,
                    sr.order_id,
                    sr.return_status,
                    o.order_number
                FROM sales_returns sr
                JOIN orders o ON o.id = sr.order_id
                WHERE sr.id = :return_id
                FOR UPDATE OF sr
            """),
            {"return_id": return_id}
        ).mappings().first()

        if not return_record:
            raise HTTPException(404, "Return request not found")

        if return_record["return_status"] != "APPROVED":
            raise HTTPException(
                409,
                "Only approved returns can be completed"
            )

        # Lock and fetch all returned items.
        return_items = db.execute(
            text("""
                SELECT
                    id,
                    order_item_id,
                    product_id,
                    quantity
                FROM return_items
                WHERE return_id = :return_id
                ORDER BY product_id
                FOR UPDATE
            """),
            {"return_id": return_id}
        ).mappings().all()

        if not return_items:
            raise HTTPException(
                409,
                "No items are available for this return"
            )

        expected_item_ids = {
            item["order_item_id"]
            for item in return_items
        }

        if None in expected_item_ids:
            raise HTTPException(
                409,
                "A return item is missing its original order item reference"
            )

        if set(decisions.keys()) != expected_item_ids:
            raise HTTPException(
                422,
                "Provide a restock decision for every returned order item"
            )

        restocked_items = []
        non_restocked_items = []

        for item in return_items:

            order_item_id = item["order_item_id"]
            product_id = item["product_id"]
            quantity = item["quantity"]
            restockable = decisions[order_item_id]

            # Save the inspection decision.
            db.execute(
                text("""
                    UPDATE return_items
                    SET restockable = :restockable
                    WHERE id = :item_id
                """),
                {
                    "restockable": restockable,
                    "item_id": item["id"]
                }
            )

            if not restockable:
                non_restocked_items.append({
                    "product_id": product_id,
                    "quantity": quantity
                })
                continue

            # Lock the inventory row.
            inventory_record = db.execute(
                text("""
                    SELECT id
                    FROM inventory
                    WHERE product_id = :product_id
                    FOR UPDATE
                """),
                {"product_id": product_id}
            ).first()

            if not inventory_record:
                raise HTTPException(
                    409,
                    f"Inventory record missing for product {product_id}"
                )

            # Restore sellable quantity.
            db.execute(
                text("""
                    UPDATE inventory
                    SET
                        available_quantity =
                            available_quantity + :quantity,
                        updated_at = NOW()
                    WHERE product_id = :product_id
                """),
                {
                    "product_id": product_id,
                    "quantity": quantity
                }
            )

            # Record inventory movement.
            db.execute(
                text("""
                    INSERT INTO inventory_movements (
                        product_id,
                        movement_type,
                        quantity_change,
                        reference_note
                    )
                    VALUES (
                        :product_id,
                        'RETURN',
                        :quantity,
                        :reference
                    )
                """),
                {
                    "product_id": product_id,
                    "quantity": quantity,
                    "reference": (
                        f"Return #{return_id} "
                        f"for order {return_record['order_number']}"
                    )
                }
            )

            restocked_items.append({
                "product_id": product_id,
                "quantity": quantity
            })

        # Mark return completed only after all item processing succeeds.
        db.execute(
            text("""
                UPDATE sales_returns
                SET
                    return_status = 'COMPLETED',
                    processed_at = NOW()
                WHERE id = :return_id
            """),
            {"return_id": return_id}
        )

    return {
        "message": "Return completed successfully",
        "return_id": return_id,
        "return_status": "COMPLETED",
        "restocked_items": restocked_items,
        "non_restocked_items": non_restocked_items
    }

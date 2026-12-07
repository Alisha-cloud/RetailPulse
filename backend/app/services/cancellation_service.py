
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session


def cancel_order(order_id: int, db: Session):

    with db.begin():

        # 1. Fetch and lock the order
        order = db.execute(
            text("""
                SELECT id, order_number, order_status
                FROM orders
                WHERE id = :id
                FOR UPDATE
            """),
            {"id": order_id}
        ).mappings().first()

        if not order:
            raise HTTPException(404, "Order not found")

        # 2. Check order status
        if order["order_status"] == "CANCELLED":
            raise HTTPException(409, "Order already cancelled")

        if order["order_status"] in ("SHIPPED", "DELIVERED"):
            raise HTTPException(
                409,
                "Shipped or delivered orders cannot be cancelled directly"
            )

        if order["order_status"] != "PENDING":
            raise HTTPException(
                409,
                "Only pending orders can be cancelled"
            )

        # 3. Prevent cancellation of paid orders without refund processing
        successful_payment = db.execute(
            text("""
                SELECT id
                FROM payments
                WHERE order_id = :id
                  AND payment_status = 'SUCCESS'
                LIMIT 1
            """),
            {"id": order_id}
        ).first()

        if successful_payment:
            raise HTTPException(
                409,
                "Paid orders require refund processing before cancellation"
            )

        # 4. Fetch ordered products
        items = db.execute(
            text("""
                SELECT product_id, quantity
                FROM order_items
                WHERE order_id = :id
                ORDER BY product_id
            """),
            {"id": order_id}
        ).mappings().all()

        # 5. Restore inventory
        for item in items:

            db.execute(
                text("""
                    UPDATE inventory
                    SET available_quantity =
                        available_quantity + :quantity,
                        updated_at = NOW()
                    WHERE product_id = :product_id
                """),
                {
                    "product_id": item["product_id"],
                    "quantity": item["quantity"]
                }
            )

            # 6. Record inventory movement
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
                        'ADJUSTMENT',
                        :quantity,
                        :reference
                    )
                """),
                {
                    "product_id": item["product_id"],
                    "quantity": item["quantity"],
                    "reference": f"Cancellation: {order['order_number']}"
                }
            )

        # 7. Update order status
        db.execute(
            text("""
                UPDATE orders
                SET order_status = 'CANCELLED'
                WHERE id = :id
            """),
            {"id": order_id}
        )

    return {
        "message": "Order cancelled and inventory restored",
        "order_id": order_id,
        "order_status": "CANCELLED"
    }

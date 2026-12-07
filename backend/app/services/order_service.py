
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session


def place_order(payload, db: Session):

    order_number = f"RP-{uuid4().hex[:12].upper()}"

    try:
        with db.begin():

            if payload.customer_id is not None:
                customer = db.execute(
                    text("SELECT id FROM customers WHERE id = :id"),
                    {"id": payload.customer_id}
                ).first()

                if not customer:
                    raise HTTPException(404, "Customer not found")

            order_result = db.execute(
                text("""
                    INSERT INTO orders (
                        order_number, customer_id,
                        order_status, shipping_city,
                        shipping_state, notes
                    )
                    VALUES (
                        :order_number, :customer_id,
                        'PENDING', :city, :state, :notes
                    )
                    RETURNING id, order_number, order_status, order_date
                """),
                {
                    "order_number": order_number,
                    "customer_id": payload.customer_id,
                    "city": payload.shipping_city,
                    "state": payload.shipping_state,
                    "notes": payload.notes
                }
            )

            order = dict(order_result.mappings().one())

            subtotal = 0
            total_discount = 0
            item_details = []

            # Process products in ID order to reduce deadlock risk.
            for item in sorted(
                payload.items,
                key=lambda x: x.product_id
            ):
                product = db.execute(
                    text("""
                        SELECT
                            p.id,
                            p.name,
                            p.selling_price,
                            p.unit_cost,
                            p.is_active,
                            i.available_quantity
                        FROM products p
                        JOIN inventory i
                            ON i.product_id = p.id
                        WHERE p.id = :id
                        FOR UPDATE OF i
                    """),
                    {"id": item.product_id}
                ).mappings().first()

                if not product or not product["is_active"]:
                    raise HTTPException(
                        404,
                        f"Product {item.product_id} not found or inactive"
                    )

                if product["available_quantity"] < item.quantity:
                    raise HTTPException(
                        409,
                        f"Insufficient stock for {product['name']}"
                    )

                unit_price = product["selling_price"]
                unit_cost = product["unit_cost"]

                gross_amount = unit_price * item.quantity
                discount = item.discount_amount

                if discount > gross_amount:
                    raise HTTPException(
                        400,
                        f"Discount exceeds product amount for {product['name']}"
                    )

                line_total = gross_amount - discount

                subtotal += gross_amount
                total_discount += discount

                db.execute(
                    text("""
                        INSERT INTO order_items (
                            order_id, product_id, quantity,
                            unit_price, unit_cost, discount_amount
                        )
                        VALUES (
                            :order_id, :product_id, :quantity,
                            :unit_price, :unit_cost, :discount
                        )
                    """),
                    {
                        "order_id": order["id"],
                        "product_id": item.product_id,
                        "quantity": item.quantity,
                        "unit_price": unit_price,
                        "unit_cost": unit_cost,
                        "discount": discount
                    }
                )

                db.execute(
                    text("""
                        UPDATE inventory
                        SET available_quantity = available_quantity - :quantity,
                            updated_at = NOW()
                        WHERE product_id = :product_id
                          AND available_quantity >= :quantity
                    """),
                    {
                        "product_id": item.product_id,
                        "quantity": item.quantity
                    }
                )

                db.execute(
                    text("""
                        INSERT INTO inventory_movements (
                            product_id, movement_type,
                            quantity_change, reference_note
                        )
                        VALUES (
                            :product_id, 'SALE',
                            :quantity, :reference
                        )
                    """),
                    {
                        "product_id": item.product_id,
                        "quantity": -item.quantity,
                        "reference": order_number
                    }
                )

                item_details.append({
                    "product_id": item.product_id,
                    "product_name": product["name"],
                    "quantity": item.quantity,
                    "unit_price": unit_price,
                    "unit_cost": unit_cost,
                    "discount": discount,
                    "line_total": line_total
                })

            total_amount = subtotal - total_discount

        return {
            "message": "Order placed successfully",
            "order_id": order["id"],
            "order_number": order_number,
            "order_status": "PENDING",
            "subtotal": subtotal,
            "discount": total_discount,
            "total_amount": total_amount,
            "items": item_details
        }

    except Exception:
        db.rollback()
        raise

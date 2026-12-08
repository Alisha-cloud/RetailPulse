
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.order import OrderCreate
from app.services.order_service import place_order
from app.services.cancellation_service import cancel_order


router = APIRouter(prefix="/orders", tags=["Orders"])


# Request schema for updating order status
class OrderStatusUpdate(BaseModel):
    order_status: Literal[
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED"
    ]


# Valid order status transitions
ALLOWED_TRANSITIONS = {
    "PENDING": "CONFIRMED",
    "CONFIRMED": "PROCESSING",
    "PROCESSING": "SHIPPED",
    "SHIPPED": "DELIVERED"
}


# Create Order
@router.post("/", status_code=201)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db)
):
    return place_order(payload, db)


# List Orders
@router.get("/")
def list_orders(db: Session = Depends(get_db)):
    result = db.execute(
        text("""
            SELECT
                o.id,
                o.order_number,
                o.order_status,
                o.order_date,
                c.name AS customer_name,
                COALESCE(
                    SUM(
                        oi.quantity * oi.unit_price
                        - oi.discount_amount
                    ), 0
                ) AS total_amount
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            LEFT JOIN order_items oi ON o.id = oi.order_id
            GROUP BY o.id, c.name
            ORDER BY o.order_date DESC
        """)
    )

    return [dict(row) for row in result.mappings().all()]


# Get Order Details
@router.get("/{order_id}")
def get_order(
    order_id: int,
    db: Session = Depends(get_db)
):
    order = db.execute(
        text("""
            SELECT
                o.*,
                c.name AS customer_name
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.id = :id
        """),
        {"id": order_id}
    ).mappings().first()

    if not order:
        raise HTTPException(404, "Order not found")

    items = db.execute(
        text("""
            SELECT
                oi.*,
                p.name AS product_name,
                p.sku
            FROM order_items oi
            JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id = :id
            ORDER BY oi.id
        """),
        {"id": order_id}
    ).mappings().all()

    return {
        "order": dict(order),
        "items": [dict(item) for item in items]
    }


# Update Order Status
@router.patch("/{order_id}/status")
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db)
):
    with db.begin():

        # Lock the order while validating and updating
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
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        current_status = order["order_status"]
        new_status = payload.order_status

        expected_status = ALLOWED_TRANSITIONS.get(current_status)

        if expected_status is None:
            raise HTTPException(
                status_code=409,
                detail=f"Order cannot be updated from {current_status} status"
            )

        if new_status != expected_status:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Invalid status transition. "
                    f"Order must move from {current_status} "
                    f"to {expected_status}."
                )
            )

        db.execute(
            text("""
                UPDATE orders
                SET order_status = :new_status
                WHERE id = :id
            """),
            {
                "new_status": new_status,
                "id": order_id
            }
        )

    return {
        "message": "Order status updated successfully",
        "order_id": order_id,
        "order_number": order["order_number"],
        "previous_status": current_status,
        "order_status": new_status
    }


# Cancel Order
@router.post("/{order_id}/cancel")
def cancel_existing_order(
    order_id: int,
    db: Session = Depends(get_db)
):
    return cancel_order(order_id, db)

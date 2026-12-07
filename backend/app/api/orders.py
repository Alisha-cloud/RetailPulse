
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.order import OrderCreate
from app.services.order_service import place_order

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/", status_code=201)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db)
):
    return place_order(payload, db)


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

from app.services.cancellation_service import cancel_order


@router.post("/{order_id}/cancel")
def cancel_existing_order(
    order_id: int,
    db: Session = Depends(get_db)
):
    return cancel_order(order_id, db)

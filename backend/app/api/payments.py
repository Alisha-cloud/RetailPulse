
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.payment import PaymentCreate

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/orders/{order_id}", status_code=201)
def record_payment(
    order_id: int,
    payload: PaymentCreate,
    db: Session = Depends(get_db)
):
    try:
        with db.begin():

            order = db.execute(
                text("""
                    SELECT id, order_status
                    FROM orders
                    WHERE id = :id
                    FOR UPDATE
                """),
                {"id": order_id}
            ).mappings().first()

            if not order:
                raise HTTPException(404, "Order not found")

            if order["order_status"] == "CANCELLED":
                raise HTTPException(
                    409, "Cannot pay for a cancelled order"
                )

            if order["order_status"] in ("SHIPPED", "DELIVERED"):
                raise HTTPException(
                    409, "Order is already fulfilled"
                )

            totals = db.execute(
                text("""
                    SELECT
                        COALESCE(
                            SUM(
                                quantity * unit_price
                                - discount_amount
                            ), 0
                        ) AS order_total
                    FROM order_items
                    WHERE order_id = :id
                """),
                {"id": order_id}
            ).mappings().one()

            paid = db.execute(
                text("""
                    SELECT COALESCE(SUM(amount), 0) AS paid_total
                    FROM payments
                    WHERE order_id = :id
                      AND payment_status = 'SUCCESS'
                """),
                {"id": order_id}
            ).mappings().one()

            if payload.payment_status == "SUCCESS":
                balance = totals["order_total"] - paid["paid_total"]

                if payload.amount > balance:
                    raise HTTPException(
                        400,
                        "Payment exceeds the outstanding order balance"
                    )

            result = db.execute(
                text("""
                    INSERT INTO payments (
                        order_id,
                        transaction_reference,
                        payment_method,
                        payment_status,
                        amount,
                        paid_at
                    )
                    VALUES (
                        :order_id,
                        :reference,
                        :method,
                        :status,
                        :amount,
                        CASE
                            WHEN :status = 'SUCCESS' THEN NOW()
                            ELSE NULL
                        END
                    )
                    RETURNING *
                """),
                {
                    "order_id": order_id,
                    "reference": payload.transaction_reference,
                    "method": payload.payment_method,
                    "status": payload.payment_status,
                    "amount": payload.amount
                }
            )

            payment = dict(result.mappings().one())

        return {
            "message": "Payment record created",
            "payment": payment
        }

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409, "Transaction reference already exists"
        )


@router.get("/orders/{order_id}")
def get_order_payments(
    order_id: int,
    db: Session = Depends(get_db)
):
    order = db.execute(
        text("SELECT id FROM orders WHERE id = :id"),
        {"id": order_id}
    ).first()

    if not order:
        raise HTTPException(404, "Order not found")

    result = db.execute(
        text("""
            SELECT *
            FROM payments
            WHERE order_id = :id
            ORDER BY created_at DESC
        """),
        {"id": order_id}
    )

    return [dict(row) for row in result.mappings().all()]

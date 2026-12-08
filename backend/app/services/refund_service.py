
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session


def create_refund(return_id: int, payload, db: Session):
    """Create a pending refund for a completed return."""

    amount = Decimal(str(payload.amount))

    if amount <= 0:
        raise HTTPException(422, "Refund amount must be greater than zero")

    with db.begin():
        return_record = db.execute(
            text("""
                SELECT id, order_id, return_status
                FROM sales_returns
                WHERE id = :return_id
                FOR UPDATE
            """),
            {"return_id": return_id}
        ).mappings().first()

        if not return_record:
            raise HTTPException(404, "Return request not found")

        if return_record["return_status"] != "COMPLETED":
            raise HTTPException(
                409, "Only completed returns can be refunded"
            )

        expected = db.execute(
            text("""
                SELECT COALESCE(SUM(refund_amount), 0)
                FROM return_items
                WHERE return_id = :return_id
            """),
            {"return_id": return_id}
        ).scalar_one()

        reserved = db.execute(
            text("""
                SELECT COALESCE(SUM(amount), 0)
                FROM refund_transactions
                WHERE return_id = :return_id
                  AND refund_status IN ('PENDING', 'SUCCESS')
            """),
            {"return_id": return_id}
        ).scalar_one()

        remaining = Decimal(str(expected)) - Decimal(str(reserved))

        if amount > remaining:
            raise HTTPException(
                409,
                f"Refund exceeds remaining refundable amount: {remaining}"
            )

        payment_id = payload.payment_id

        if payment_id is not None:
            payment = db.execute(
                text("""
                    SELECT id, amount, payment_status
                    FROM payments
                    WHERE id = :payment_id
                      AND order_id = :order_id
                    FOR UPDATE
                """),
                {
                    "payment_id": payment_id,
                    "order_id": return_record["order_id"]
                }
            ).mappings().first()

            if not payment:
                raise HTTPException(
                    404, "Payment not found for this order"
                )

            if payment["payment_status"] != "SUCCESS":
                raise HTTPException(
                    409, "Only successful payments can be refunded"
                )

            payment_refunds = db.execute(
                text("""
                    SELECT COALESCE(SUM(amount), 0)
                    FROM refund_transactions
                    WHERE payment_id = :payment_id
                      AND refund_status IN ('PENDING', 'SUCCESS')
                """),
                {"payment_id": payment_id}
            ).scalar_one()

            payment_remaining = (
                Decimal(str(payment["amount"]))
                - Decimal(str(payment_refunds))
            )

            if amount > payment_remaining:
                raise HTTPException(
                    409,
                    f"Refund exceeds remaining payment balance: "
                    f"{payment_remaining}"
                )

        result = db.execute(
            text("""
                INSERT INTO refund_transactions (
                    return_id,
                    payment_id,
                    amount,
                    refund_method,
                    refund_status
                )
                VALUES (
                    :return_id,
                    :payment_id,
                    :amount,
                    :refund_method,
                    'PENDING'
                )
                RETURNING *
            """),
            {
                "return_id": return_id,
                "payment_id": payment_id,
                "amount": amount,
                "refund_method": payload.refund_method
            }
        ).mappings().one()

        refund = dict(result)

    return {
        "message": "Refund request created successfully",
        "refund": refund
    }


def update_refund_status(
    refund_id: int,
    refund_status: str,
    transaction_reference: str | None,
    db: Session
):
    """Record the final outcome of a pending refund."""

    if refund_status not in ("SUCCESS", "FAILED"):
        raise HTTPException(
            422, "Refund status must be SUCCESS or FAILED"
        )

    if refund_status == "SUCCESS":
        if not transaction_reference or not transaction_reference.strip():
            raise HTTPException(
                422,
                "Transaction reference is required for successful refunds"
            )

    with db.begin():
        refund_record = db.execute(
            text("""
                SELECT id, payment_id, amount, refund_status
                FROM refund_transactions
                WHERE id = :refund_id
                FOR UPDATE
            """),
            {"refund_id": refund_id}
        ).mappings().first()

        if not refund_record:
            raise HTTPException(404, "Refund transaction not found")

        if refund_record["refund_status"] != "PENDING":
            raise HTTPException(
                409, "Only pending refunds can be updated"
            )

        payment_id = refund_record["payment_id"]

        # Lock linked payment before finalizing the refund.
        if payment_id is not None:
            payment = db.execute(
                text("""
                    SELECT id, amount, payment_status
                    FROM payments
                    WHERE id = :payment_id
                    FOR UPDATE
                """),
                {"payment_id": payment_id}
            ).mappings().first()

            if not payment:
                raise HTTPException(404, "Linked payment not found")

        db.execute(
            text("""
                UPDATE refund_transactions
                SET
                    refund_status = :status,
                    transaction_reference =
                        COALESCE(:reference, transaction_reference),
                    processed_at = NOW()
                WHERE id = :refund_id
            """),
            {
                "refund_id": refund_id,
                "status": refund_status,
                "reference": (
                    transaction_reference.strip()
                    if transaction_reference
                    else None
                )
            }
        )

        if payment_id is not None and refund_status == "SUCCESS":
            successful_refunds = db.execute(
                text("""
                    SELECT COALESCE(SUM(amount), 0)
                    FROM refund_transactions
                    WHERE payment_id = :payment_id
                      AND refund_status = 'SUCCESS'
                """),
                {"payment_id": payment_id}
            ).scalar_one()

            if Decimal(str(successful_refunds)) >= Decimal(
                str(payment["amount"])
            ):
                db.execute(
                    text("""
                        UPDATE payments
                        SET payment_status = 'REFUNDED'
                        WHERE id = :payment_id
                    """),
                    {"payment_id": payment_id}
                )

    return {
        "message": "Refund status updated successfully",
        "refund_id": refund_id,
        "refund_status": refund_status
    }

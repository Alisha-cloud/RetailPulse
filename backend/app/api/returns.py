from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db

from app.schemas.returns import (
    ReturnCreate,
    ReturnReject,
    ReturnComplete,
    RefundCreate,
)

from app.services.return_service import (
    create_return,
    approve_return,
    reject_return,
    complete_return,
)

from app.services.refund_service import (
    create_refund,
    update_refund_status,
)

router = APIRouter(prefix="/returns", tags=["Returns"])


@router.post("/", status_code=201)
def create_return_request(
    payload: ReturnCreate,
    db: Session = Depends(get_db)
):
    return create_return(payload, db)


@router.get("/")
def list_returns(db: Session = Depends(get_db)):
    result = db.execute(text("""
        SELECT
            sr.id,
            sr.order_id,
            o.order_number,
            sr.return_reason,
            sr.return_status,
            sr.return_date,
            sr.processed_at,
            COALESCE(SUM(ri.refund_amount), 0)
                AS expected_refund_amount
        FROM sales_returns sr
        JOIN orders o ON o.id = sr.order_id
        LEFT JOIN return_items ri ON ri.return_id = sr.id
        GROUP BY sr.id, o.order_number
        ORDER BY sr.return_date DESC, sr.id DESC
    """))

    return [dict(row) for row in result.mappings().all()]


@router.get("/{return_id}")
def get_return_details(
    return_id: int,
    db: Session = Depends(get_db)
):
    record = db.execute(
        text("""
            SELECT
                sr.*,
                o.order_number
            FROM sales_returns sr
            JOIN orders o ON o.id = sr.order_id
            WHERE sr.id = :return_id
        """),
        {"return_id": return_id}
    ).mappings().first()

    if not record:
        from fastapi import HTTPException
        raise HTTPException(404, "Return request not found")

    items = db.execute(
        text("""
            SELECT
                ri.*,
                p.name AS product_name,
                p.sku
            FROM return_items ri
            JOIN products p ON p.id = ri.product_id
            WHERE ri.return_id = :return_id
            ORDER BY ri.id
        """),
        {"return_id": return_id}
    ).mappings().all()

    return {
        "return": dict(record),
        "items": [dict(item) for item in items]
    }


@router.patch("/{return_id}/approve")
def approve_return_request(
    return_id: int,
    db: Session = Depends(get_db)
):
    return approve_return(return_id, db)


@router.patch("/{return_id}/reject")
def reject_return_request(
    return_id: int,
    payload: ReturnReject,
    db: Session = Depends(get_db)
):
    return reject_return(
        return_id,
        payload.rejection_reason,
        db
    )


@router.patch("/{return_id}/complete")
def complete_return_request(
    return_id: int,
    payload: ReturnComplete,
    db: Session = Depends(get_db)
):
    return complete_return(return_id, payload, db)

@router.post("/{return_id}/refunds", status_code=201)
def create_refund_request(
    return_id: int,
    payload: RefundCreate,
    db: Session = Depends(get_db)
):
    return create_refund(return_id, payload, db)

@router.patch("/refunds/{refund_id}/status")
def update_refund_request_status(
    refund_id: int,
    payload: dict,
    db: Session = Depends(get_db)
):
    refund_status = payload.get("refund_status")
    transaction_reference = payload.get("transaction_reference")

    if refund_status not in ("SUCCESS", "FAILED"):
        raise HTTPException(
            422,
            "refund_status must be SUCCESS or FAILED"
        )

    return update_refund_status(
        refund_id,
        refund_status,
        transaction_reference,
        db
    )

@router.get("/{return_id}/refunds")
def get_return_refunds(
    return_id: int,
    db: Session = Depends(get_db)
):
    return_record = db.execute(
        text("""
            SELECT id
            FROM sales_returns
            WHERE id = :return_id
        """),
        {"return_id": return_id}
    ).first()

    if not return_record:
        raise HTTPException(404, "Return request not found")

    result = db.execute(
        text("""
            SELECT
                id,
                return_id,
                payment_id,
                amount,
                refund_method,
                refund_status,
                transaction_reference,
                processed_at,
                created_at
            FROM refund_transactions
            WHERE return_id = :return_id
            ORDER BY created_at DESC
        """),
        {"return_id": return_id}
    )

    return [dict(row) for row in result.mappings().all()]
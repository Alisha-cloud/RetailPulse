
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.customer import CustomerCreate

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.post("/", status_code=201)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db)
):
    try:
        result = db.execute(
            text("""
                INSERT INTO customers
                (name, email, phone, city, state)
                VALUES (:name, :email, :phone, :city, :state)
                RETURNING *
            """),
            payload.model_dump()
        )

        customer = dict(result.mappings().one())
        db.commit()

        return customer

    except Exception:
        db.rollback()
        raise


@router.get("/")
def list_customers(db: Session = Depends(get_db)):
    result = db.execute(
        text("""
            SELECT *
            FROM customers
            ORDER BY created_at DESC
        """)
    )

    return [dict(row) for row in result.mappings().all()]


@router.get("/{customer_id}")
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("SELECT * FROM customers WHERE id = :id"),
        {"id": customer_id}
    ).mappings().first()

    if not result:
        raise HTTPException(404, "Customer not found")

    return dict(result)

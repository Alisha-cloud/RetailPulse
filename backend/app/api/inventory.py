
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db


router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"]
)


# -----------------------------
# REQUEST SCHEMAS
# -----------------------------

class StockMovementCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    reference_note: str | None = Field(default=None, max_length=500)


class StockAdjustmentCreate(BaseModel):
    product_id: int = Field(gt=0)
    new_quantity: int = Field(ge=0)
    reference_note: str | None = Field(default=None, max_length=500)


# -----------------------------
# GET INVENTORY
# -----------------------------

@router.get("/")
def get_inventory(
    search: str | None = Query(default=None, max_length=100),
    stock_status: str | None = Query(
        default=None,
        pattern="^(LOW_STOCK|OUT_OF_STOCK|IN_STOCK)$"
    ),
    db: Session = Depends(get_db)
):
    query = """
        SELECT
            p.id AS product_id,
            p.name AS product_name,
            p.sku,
            p.selling_price,
            p.unit_cost,
            p.reorder_level,
            p.is_active,
            COALESCE(c.name, 'Uncategorized') AS category_name,
            COALESCE(i.available_quantity, 0) AS available_quantity,
            CASE
                WHEN COALESCE(i.available_quantity, 0) = 0
                    THEN 'OUT_OF_STOCK'
                WHEN COALESCE(i.available_quantity, 0)
                    <= COALESCE(p.reorder_level, 0)
                    THEN 'LOW_STOCK'
                ELSE 'IN_STOCK'
            END AS stock_status
        FROM products p
        LEFT JOIN categories c
            ON c.id = p.category_id
        LEFT JOIN inventory i
            ON i.product_id = p.id
        WHERE
            p.is_active = TRUE
            AND (
                CAST(:search AS VARCHAR(100)) IS NULL
                OR p.name ILIKE :search_pattern
                OR p.sku ILIKE :search_pattern
            )
            AND (
                CAST(:stock_status AS VARCHAR(30)) IS NULL
                OR (
                    CAST(:stock_status AS VARCHAR(30)) = 'OUT_OF_STOCK'
                    AND COALESCE(i.available_quantity, 0) = 0
                )
                OR (
                    CAST(:stock_status AS VARCHAR(30)) = 'LOW_STOCK'
                    AND COALESCE(i.available_quantity, 0) > 0
                    AND COALESCE(i.available_quantity, 0)
                        <= COALESCE(p.reorder_level, 0)
                )
                OR (
                    CAST(:stock_status AS VARCHAR(30)) = 'IN_STOCK'
                    AND COALESCE(i.available_quantity, 0)
                        > COALESCE(p.reorder_level, 0)
                )
            )
        ORDER BY p.name
    """

    result = db.execute(
        text(query),
        {
            "search": search,
            "search_pattern": f"%{search}%" if search else None,
            "stock_status": stock_status
        }
    )

    return [dict(row) for row in result.mappings().all()]


# -----------------------------
# INVENTORY SUMMARY
# -----------------------------

@router.get("/summary")
def get_inventory_summary(db: Session = Depends(get_db)):

    result = db.execute(
        text("""
            SELECT
                COUNT(*) AS total_products,

                COALESCE(
                    SUM(COALESCE(i.available_quantity, 0)),
                    0
                ) AS total_stock_units,

                COUNT(*) FILTER (
                    WHERE COALESCE(i.available_quantity, 0) = 0
                ) AS out_of_stock,

                COUNT(*) FILTER (
                    WHERE COALESCE(i.available_quantity, 0) > 0
                    AND COALESCE(i.available_quantity, 0)
                        <= COALESCE(p.reorder_level, 0)
                ) AS low_stock

            FROM products p
            LEFT JOIN inventory i
                ON i.product_id = p.id
            WHERE p.is_active = TRUE
        """)
    ).mappings().one()

    return dict(result)


# -----------------------------
# INVENTORY MOVEMENT HISTORY
# -----------------------------

@router.get("/movements")
def get_inventory_movements(
    product_id: int | None = Query(default=None, gt=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db)
):

    result = db.execute(
        text("""
            SELECT
                im.id,
                im.product_id,
                p.name AS product_name,
                p.sku,
                im.movement_type,
                im.quantity_change,
                im.reference_note,
                im.created_at
            FROM inventory_movements im
            JOIN products p
                ON p.id = im.product_id
            WHERE (
                CAST(:product_id AS BIGINT) IS NULL
                OR im.product_id = :product_id
            )
            ORDER BY im.created_at DESC, im.id DESC
            LIMIT :limit
        """),
        {
            "product_id": product_id,
            "limit": limit
        }
    )

    return [dict(row) for row in result.mappings().all()]


# -----------------------------
# PURCHASE STOCK
# -----------------------------

@router.post("/purchase")
def purchase_stock(
    payload: StockMovementCreate,
    db: Session = Depends(get_db)
):

    with db.begin():

        product = db.execute(
            text("""
                SELECT id
                FROM products
                WHERE id = :product_id
                  AND is_active = TRUE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Active product not found"
            )

        inventory = db.execute(
            text("""
                SELECT available_quantity
                FROM inventory
                WHERE product_id = :product_id
                FOR UPDATE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not inventory:
            raise HTTPException(
                status_code=404,
                detail="Inventory record not found for this product"
            )

        new_quantity = (
            inventory["available_quantity"] + payload.quantity
        )

        db.execute(
            text("""
                UPDATE inventory
                SET
                    available_quantity = :new_quantity,
                    updated_at = NOW()
                WHERE product_id = :product_id
            """),
            {
                "product_id": payload.product_id,
                "new_quantity": new_quantity
            }
        )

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
                    'PURCHASE',
                    :quantity,
                    :reference_note
                )
            """),
            {
                "product_id": payload.product_id,
                "quantity": payload.quantity,
                "reference_note": payload.reference_note
            }
        )

    return {
        "message": "Stock purchased successfully",
        "product_id": payload.product_id,
        "available_quantity": new_quantity
    }


# -----------------------------
# STOCK ADJUSTMENT
# -----------------------------

@router.post("/adjustment")
def adjust_stock(
    payload: StockAdjustmentCreate,
    db: Session = Depends(get_db)
):

    with db.begin():

        product = db.execute(
            text("""
                SELECT id
                FROM products
                WHERE id = :product_id
                  AND is_active = TRUE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Active product not found"
            )

        inventory = db.execute(
            text("""
                SELECT available_quantity
                FROM inventory
                WHERE product_id = :product_id
                FOR UPDATE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not inventory:
            raise HTTPException(
                status_code=404,
                detail="Inventory record not found for this product"
            )

        old_quantity = inventory["available_quantity"]
        difference = payload.new_quantity - old_quantity

        if difference == 0:
            raise HTTPException(
                status_code=400,
                detail="New quantity is the same as current quantity"
            )

        db.execute(
            text("""
                UPDATE inventory
                SET
                    available_quantity = :new_quantity,
                    updated_at = NOW()
                WHERE product_id = :product_id
            """),
            {
                "product_id": payload.product_id,
                "new_quantity": payload.new_quantity
            }
        )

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
                    :quantity_change,
                    :reference_note
                )
            """),
            {
                "product_id": payload.product_id,
                "quantity_change": difference,
                "reference_note": payload.reference_note
            }
        )

    return {
        "message": "Inventory adjusted successfully",
        "product_id": payload.product_id,
        "previous_quantity": old_quantity,
        "available_quantity": payload.new_quantity,
        "quantity_change": difference
    }


# -----------------------------
# RECORD DAMAGED STOCK
# -----------------------------

@router.post("/damage")
def record_damaged_stock(
    payload: StockMovementCreate,
    db: Session = Depends(get_db)
):

    with db.begin():

        product = db.execute(
            text("""
                SELECT id
                FROM products
                WHERE id = :product_id
                  AND is_active = TRUE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Active product not found"
            )

        inventory = db.execute(
            text("""
                SELECT available_quantity
                FROM inventory
                WHERE product_id = :product_id
                FOR UPDATE
            """),
            {"product_id": payload.product_id}
        ).mappings().first()

        if not inventory:
            raise HTTPException(
                status_code=404,
                detail="Inventory record not found"
            )

        old_quantity = inventory["available_quantity"]

        if old_quantity < payload.quantity:
            raise HTTPException(
                status_code=400,
                detail="Insufficient stock for damage deduction"
            )

        new_quantity = old_quantity - payload.quantity

        db.execute(
            text("""
                UPDATE inventory
                SET
                    available_quantity = :new_quantity,
                    updated_at = NOW()
                WHERE product_id = :product_id
            """),
            {
                "product_id": payload.product_id,
                "new_quantity": new_quantity
            }
        )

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
                    'DAMAGE',
                    :quantity_change,
                    :reference_note
                )
            """),
            {
                "product_id": payload.product_id,
                "quantity_change": -payload.quantity,
                "reference_note": payload.reference_note
            }
        )

    return {
        "message": "Damaged stock recorded successfully",
        "product_id": payload.product_id,
        "previous_quantity": old_quantity,
        "available_quantity": new_quantity,
        "quantity_change": -payload.quantity
    }


from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.product import CategoryCreate, ProductCreate

router = APIRouter(tags=["Products"])


@router.post("/categories/", status_code=201)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db)
):
    try:
        result = db.execute(
            text("""
                INSERT INTO categories (name, description)
                VALUES (:name, :description)
                RETURNING *
            """),
            payload.model_dump()
        )

        category = dict(result.mappings().one())
        db.commit()
        return category

    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Category already exists")


@router.get("/categories/")
def list_categories(db: Session = Depends(get_db)):
    result = db.execute(
        text("SELECT * FROM categories ORDER BY name")
    )

    return [dict(row) for row in result.mappings().all()]


@router.post("/products/", status_code=201)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db)
):
    try:
        with db.begin():
            if payload.category_id is not None:
                category = db.execute(
                    text("""
                        SELECT id FROM categories
                        WHERE id = :id
                    """),
                    {"id": payload.category_id}
                ).first()

                if not category:
                    raise HTTPException(404, "Category not found")

            result = db.execute(
                text("""
                    INSERT INTO products (
                        category_id, sku, name, description,
                        selling_price, unit_cost, reorder_level
                    )
                    VALUES (
                        :category_id, :sku, :name, :description,
                        :selling_price, :unit_cost, :reorder_level
                    )
                    RETURNING *
                """),
                {
                    **payload.model_dump(),
                    "initial_stock": payload.initial_stock
                }
            )

            product = dict(result.mappings().one())

            db.execute(
                text("""
                    INSERT INTO inventory
                    (product_id, available_quantity)
                    VALUES (:product_id, :quantity)
                """),
                {
                    "product_id": product["id"],
                    "quantity": payload.initial_stock
                }
            )

            if payload.initial_stock > 0:
                db.execute(
                    text("""
                        INSERT INTO inventory_movements (
                            product_id, movement_type,
                            quantity_change, reference_note
                        )
                        VALUES (
                            :product_id, 'PURCHASE',
                            :quantity, 'Initial stock'
                        )
                    """),
                    {
                        "product_id": product["id"],
                        "quantity": payload.initial_stock
                    }
                )

        return {
            "message": "Product created successfully",
            "product": product
        }

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "Product SKU already exists or database constraint failed"
        )


@router.get("/products/")
def list_products(db: Session = Depends(get_db)):
    result = db.execute(
        text("""
            SELECT
                p.id,
                p.category_id,
                p.sku,
                p.name,
                p.description,
                p.selling_price,
                p.unit_cost,
                p.reorder_level,
                p.is_active,
                c.name AS category_name,
                COALESCE(i.available_quantity, 0) AS stock
            FROM products p
            LEFT JOIN categories c
                ON p.category_id = c.id
            LEFT JOIN inventory i
                ON p.id = i.product_id
            ORDER BY p.id DESC
        """)
    )

    return [dict(row) for row in result.mappings().all()]


@router.get("/products/{product_id}")
def get_product(
    product_id: int,
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("""
            SELECT
                p.*,
                c.name AS category_name,
                COALESCE(i.available_quantity, 0) AS stock
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN inventory i ON p.id = i.product_id
            WHERE p.id = :id
        """),
        {"id": product_id}
    ).mappings().first()

    if not result:
        raise HTTPException(404, "Product not found")

    return dict(result)

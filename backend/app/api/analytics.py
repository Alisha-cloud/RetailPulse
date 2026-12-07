
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"]
)


@router.get("/overview")
def analytics_overview(
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("""
            WITH order_totals AS (
                SELECT
                    o.id,
                    SUM(
                        oi.quantity * oi.unit_price
                        - oi.discount_amount
                    ) AS net_sales,
                    SUM(
                        oi.quantity * oi.unit_cost
                    ) AS cost_of_goods
                FROM orders o
                JOIN order_items oi
                    ON oi.order_id = o.id
                WHERE o.order_status <> 'CANCELLED'
                GROUP BY o.id
            )
            SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(net_sales), 0) AS net_sales,
                COALESCE(SUM(cost_of_goods), 0) AS total_cost,
                COALESCE(
                    SUM(net_sales - cost_of_goods), 0
                ) AS gross_profit,
                COALESCE(
                    SUM(net_sales) / NULLIF(COUNT(*), 0), 0
                ) AS average_order_value,
                COALESCE(
                    SUM(net_sales - cost_of_goods) * 100.0
                    / NULLIF(SUM(net_sales), 0), 0
                ) AS gross_margin_percentage
            FROM order_totals
        """)
    ).mappings().one()

    return {
        "total_orders": result["total_orders"],
        "net_sales_before_returns": result["net_sales"],
        "total_cost": result["total_cost"],
        "gross_profit_before_returns": result["gross_profit"],
        "average_order_value": result["average_order_value"],
        "gross_margin_percentage": result["gross_margin_percentage"]
    }


@router.get("/daily-sales")
def daily_sales(
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db)
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="Invalid date range"
        )

    result = db.execute(
        text("""
            SELECT
                DATE(o.order_date) AS sales_date,
                COUNT(DISTINCT o.id) AS total_orders,
                SUM(
                    oi.quantity * oi.unit_price
                    - oi.discount_amount
                ) AS revenue,
                SUM(
                    oi.quantity * oi.unit_cost
                ) AS cost,
                SUM(
                    oi.quantity * (oi.unit_price - oi.unit_cost)
                    - oi.discount_amount
                ) AS gross_profit
            FROM orders o
            JOIN order_items oi
                ON oi.order_id = o.id
            WHERE o.order_status <> 'CANCELLED'
              AND (
                  CAST(:start_date AS DATE) IS NULL
                  OR o.order_date >= CAST(:start_date AS DATE)
              )
              AND (
                  CAST(:end_date AS DATE) IS NULL
                  OR o.order_date < (
                      CAST(:end_date AS DATE) + INTERVAL '1 day'
                  )
              )
            GROUP BY DATE(o.order_date)
            ORDER BY sales_date
        """),
        {
            "start_date": start_date,
            "end_date": end_date
        }
    )

    return [
        dict(row)
        for row in result.mappings().all()
    ]



@router.get("/product-performance")
def product_performance(
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("""
            SELECT
                p.id AS product_id,
                p.name AS product_name,
                COALESCE(c.name, 'Uncategorized') AS category_name,
                SUM(oi.quantity) AS units_sold,
                SUM(
                    oi.quantity * oi.unit_price
                    - oi.discount_amount
                ) AS revenue,
                SUM(
                    oi.quantity * oi.unit_cost
                ) AS total_cost,
                SUM(
                    oi.quantity * (oi.unit_price - oi.unit_cost)
                    - oi.discount_amount
                ) AS gross_profit
            FROM orders o
            JOIN order_items oi
                ON oi.order_id = o.id
            JOIN products p
                ON p.id = oi.product_id
            LEFT JOIN categories c
                ON c.id = p.category_id
            WHERE o.order_status <> 'CANCELLED'
            GROUP BY p.id, p.name, c.name
            ORDER BY gross_profit DESC
        """)
    )

    return [
        dict(row)
        for row in result.mappings().all()
    ]

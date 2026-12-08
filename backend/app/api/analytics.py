
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import get_db


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"]
)


# --------------------------------------------------
# DASHBOARD OVERVIEW
# --------------------------------------------------

@router.get("/overview")
def analytics_overview(db: Session = Depends(get_db)):
    result = db.execute(text("""
        WITH order_totals AS (
            SELECT
                o.id,
                SUM(
                    oi.quantity * oi.unit_price
                    - oi.discount_amount
                ) AS sales,
                SUM(
                    oi.quantity * oi.unit_cost
                ) AS cost
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.order_status <> 'CANCELLED'
            GROUP BY o.id
        ),

        return_totals AS (
            SELECT
                sr.id,
                SUM(ri.refund_amount) AS returned_sales,
                SUM(
                    CASE
                        WHEN ri.restockable = TRUE
                        THEN ri.quantity * oi.unit_cost
                        ELSE 0
                    END
                ) AS restocked_cost
            FROM sales_returns sr
            JOIN return_items ri ON ri.return_id = sr.id
            JOIN order_items oi ON oi.id = ri.order_item_id
            WHERE sr.return_status = 'COMPLETED'
            GROUP BY sr.id
        ),

        completed_return_orders AS (
            SELECT
                sr.order_id,
                SUM(rt.returned_sales) AS returned_sales,
                SUM(rt.restocked_cost) AS restocked_cost
            FROM sales_returns sr
            JOIN return_totals rt ON rt.id = sr.id
            GROUP BY sr.order_id
        ),

        refund_totals AS (
            SELECT
                COALESCE(SUM(amount), 0) AS actual_refunds
            FROM refund_transactions
            WHERE refund_status = 'SUCCESS'
        ),

        return_counts AS (
            SELECT
                COUNT(*) AS total_returns,
                COUNT(*) FILTER (
                WHERE return_status IN ('REQUESTED', 'APPROVED')
                ) AS pending_returns,
                COUNT(*) FILTER (
                    WHERE return_status = 'COMPLETED'
                ) AS completed_returns
            FROM sales_returns
        )

        SELECT
            COUNT(*) AS total_orders,

            COALESCE(SUM(ot.sales), 0) AS sales_before_returns,

            COALESCE(SUM(ot.cost), 0) AS cost_before_returns,

            COALESCE(
                SUM(ot.sales - ot.cost), 0
            ) AS profit_before_returns,

            COALESCE(SUM(cro.returned_sales), 0)
                AS returned_sales,

            COALESCE(SUM(cro.restocked_cost), 0)
                AS restocked_cost,

            COALESCE(
                SUM(ot.sales) - SUM(cro.returned_sales), 0
            ) AS net_sales,

            COALESCE(
                SUM(ot.cost) - SUM(cro.restocked_cost), 0
            ) AS adjusted_cost,

            COALESCE(
                SUM(ot.sales - ot.cost)
                - SUM(cro.returned_sales)
                + SUM(cro.restocked_cost), 0
            ) AS gross_profit,

            COALESCE(
                (SUM(ot.sales) - SUM(cro.returned_sales))
                / NULLIF(COUNT(*), 0), 0
            ) AS average_order_value,

            COALESCE(
                (
                    (
                        SUM(ot.sales) - SUM(cro.returned_sales)
                        - SUM(ot.cost) + SUM(cro.restocked_cost)
                    ) * 100.0
                )
                / NULLIF(
                    SUM(ot.sales) - SUM(cro.returned_sales), 0
                ), 0
            ) AS gross_margin_percentage,

            (SELECT actual_refunds FROM refund_totals)
                AS actual_refunds,

            (SELECT total_returns FROM return_counts)
                AS total_returns,

            (SELECT pending_returns FROM return_counts)
                AS pending_returns,

            (SELECT completed_returns FROM return_counts)
                AS completed_returns

        FROM order_totals ot
        LEFT JOIN completed_return_orders cro
            ON cro.order_id = ot.id
    """)).mappings().one()

    return {
        "total_orders": result["total_orders"],

        # Existing fields retained for compatibility
        "net_sales_before_returns": result["sales_before_returns"],
        "total_cost": result["cost_before_returns"],
        "gross_profit_before_returns": result["profit_before_returns"],

        # Updated return-aware fields
        "net_sales": result["net_sales"],
        "returned_sales": result["returned_sales"],
        "adjusted_cost": result["adjusted_cost"],
        "gross_profit": result["gross_profit"],

        "average_order_value": result["average_order_value"],
        "gross_margin_percentage": result["gross_margin_percentage"],

        # Return metrics
        "total_returns": result["total_returns"],
        "pending_returns": result["pending_returns"],
        "completed_returns": result["completed_returns"],

        # Actual money refunded successfully
        "actual_refunds": result["actual_refunds"],
    }


# --------------------------------------------------
# DAILY SALES
# --------------------------------------------------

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

    result = db.execute(text("""
        WITH order_sales AS (
            SELECT
                o.id,
                DATE(o.order_date) AS sales_date,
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
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.order_status <> 'CANCELLED'
            GROUP BY o.id, DATE(o.order_date)
        ),

        returned_orders AS (
            SELECT
                sr.order_id,
                SUM(ri.refund_amount) AS returned_sales,
                SUM(
                    CASE
                        WHEN ri.restockable = TRUE
                        THEN ri.quantity * oi.unit_cost
                        ELSE 0
                    END
                ) AS restocked_cost
            FROM sales_returns sr
            JOIN return_items ri ON ri.return_id = sr.id
            JOIN order_items oi ON oi.id = ri.order_item_id
            WHERE sr.return_status = 'COMPLETED'
            GROUP BY sr.order_id
        )

        SELECT
            os.sales_date,
            COUNT(os.id) AS total_orders,

            SUM(os.revenue) AS revenue_before_returns,

            COALESCE(
                SUM(ro.returned_sales), 0
            ) AS returned_sales,

            SUM(os.revenue)
                - COALESCE(SUM(ro.returned_sales), 0)
                AS revenue,

            SUM(os.cost)
                - COALESCE(SUM(ro.restocked_cost), 0)
                AS cost,

            SUM(os.gross_profit)
                - COALESCE(SUM(ro.returned_sales), 0)
                + COALESCE(SUM(ro.restocked_cost), 0)
                AS gross_profit

        FROM order_sales os
        LEFT JOIN returned_orders ro ON ro.order_id = os.id

        WHERE (
            CAST(:start_date AS DATE) IS NULL
            OR os.sales_date >= CAST(:start_date AS DATE)
        )
        AND (
            CAST(:end_date AS DATE) IS NULL
            OR os.sales_date <= CAST(:end_date AS DATE)
        )

        GROUP BY os.sales_date
        ORDER BY os.sales_date
    """), {
        "start_date": start_date,
        "end_date": end_date
    })

    return [
        dict(row)
        for row in result.mappings().all()
    ]


# --------------------------------------------------
# PRODUCT PERFORMANCE
# --------------------------------------------------

@router.get("/product-performance")
def product_performance(db: Session = Depends(get_db)):
    result = db.execute(text("""
        WITH product_sales AS (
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
            JOIN order_items oi ON oi.order_id = o.id
            JOIN products p ON p.id = oi.product_id
            LEFT JOIN categories c ON c.id = p.category_id

            WHERE o.order_status <> 'CANCELLED'

            GROUP BY p.id, p.name, c.name
        ),

        product_returns AS (
            SELECT
                ri.product_id,

                SUM(ri.quantity) AS returned_units,

                SUM(ri.refund_amount) AS returned_revenue,

                SUM(
                    CASE
                        WHEN ri.restockable = TRUE
                        THEN ri.quantity * oi.unit_cost
                        ELSE 0
                    END
                ) AS restocked_cost

            FROM sales_returns sr
            JOIN return_items ri ON ri.return_id = sr.id
            JOIN order_items oi ON oi.id = ri.order_item_id

            WHERE sr.return_status = 'COMPLETED'

            GROUP BY ri.product_id
        )

        SELECT
            ps.product_id,
            ps.product_name,
            ps.category_name,

            ps.units_sold,

            COALESCE(pr.returned_units, 0) AS returned_units,

            ps.units_sold
                - COALESCE(pr.returned_units, 0)
                AS net_units_sold,

            ps.revenue AS revenue_before_returns,

            COALESCE(pr.returned_revenue, 0) AS returned_revenue,

            ps.revenue
                - COALESCE(pr.returned_revenue, 0)
                AS revenue,

            ps.total_cost
                - COALESCE(pr.restocked_cost, 0)
                AS total_cost,

            ps.gross_profit
                - COALESCE(pr.returned_revenue, 0)
                + COALESCE(pr.restocked_cost, 0)
                AS gross_profit

        FROM product_sales ps
        LEFT JOIN product_returns pr
            ON pr.product_id = ps.product_id

        ORDER BY gross_profit DESC
    """))

    return [
        dict(row)
        for row in result.mappings().all()
    ]

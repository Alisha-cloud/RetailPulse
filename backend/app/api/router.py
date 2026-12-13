
from fastapi import APIRouter

from app.api import (
    customers,
    products,
    orders,
    payments,
    analytics,
    returns,
    inventory,
)

api_router = APIRouter()

api_router.include_router(customers.router)
api_router.include_router(products.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
api_router.include_router(analytics.router)
api_router.include_router(returns.router)
api_router.include_router(inventory.router)

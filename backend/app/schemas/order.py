
from decimal import Decimal

from pydantic import BaseModel, Field


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    discount_amount: Decimal = Field(default=Decimal("0"), ge=0)


class OrderCreate(BaseModel):
    customer_id: int | None = None
    shipping_city: str | None = None
    shipping_state: str | None = None
    notes: str | None = None
    items: list[OrderItemCreate] = Field(min_length=1)

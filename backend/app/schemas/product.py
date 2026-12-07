
from decimal import Decimal

from pydantic import BaseModel, Field


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = None


class ProductCreate(BaseModel):
    category_id: int | None = None
    sku: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=200)
    description: str | None = None
    selling_price: Decimal = Field(ge=0)
    unit_cost: Decimal = Field(ge=0)
    reorder_level: int = Field(default=10, ge=0)
    initial_stock: int = Field(default=0, ge=0)


from pydantic import BaseModel, Field


class CustomerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: str | None = None
    phone: str | None = None
    city: str | None = None
    state: str | None = None

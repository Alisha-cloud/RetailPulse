
from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, ConfigDict


class ReturnItemCreate(BaseModel):
    order_item_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


class ReturnCreate(BaseModel):
    order_id: int = Field(gt=0)
    return_reason: str = Field(min_length=3, max_length=1000)
    items: List[ReturnItemCreate] = Field(min_length=1)


class ReturnReject(BaseModel):
    rejection_reason: str = Field(min_length=3, max_length=1000)


class ReturnItemDecision(BaseModel):
    order_item_id: int = Field(gt=0)
    restockable: bool


class ReturnComplete(BaseModel):
    items: List[ReturnItemDecision] = Field(min_length=1)


class RefundCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    refund_method: Literal[
        "CASH",
        "UPI",
        "CARD",
        "NET_BANKING"
    ]
    payment_id: Optional[int] = Field(default=None, gt=0)


class ReturnResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    return_reason: Optional[str] = None
    return_status: str

class RefundStatusUpdate(BaseModel):
    refund_status: Literal["SUCCESS", "FAILED"]
    transaction_reference: Optional[str] = Field(
        default=None,
        max_length=100
    )

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class PaymentCreate(BaseModel):
    payment_method: Literal[
        "CASH", "UPI", "CARD", "NET_BANKING"
    ]

    payment_status: Literal[
        "PENDING", "SUCCESS", "FAILED"
    ] = "PENDING"

    amount: Decimal = Field(gt=0)
    transaction_reference: str | None = Field(
        default=None,
        max_length=100
    )

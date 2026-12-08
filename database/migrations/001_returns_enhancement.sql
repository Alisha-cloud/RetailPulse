
BEGIN;

-- Link returned items to the exact purchased order item
ALTER TABLE return_items
ADD COLUMN order_item_id BIGINT REFERENCES order_items(id);

-- Track whether an item can be returned to sellable inventory
ALTER TABLE return_items
ADD COLUMN restockable BOOLEAN NOT NULL DEFAULT TRUE;

-- Track return completion time
ALTER TABLE sales_returns
ADD COLUMN processed_at TIMESTAMPTZ;

-- Prevent the same order item from being duplicated
-- within a single return request
CREATE UNIQUE INDEX uq_return_items_return_order_item
ON return_items(return_id, order_item_id);

-- Refund transaction history
CREATE TABLE refund_transactions (
    id BIGSERIAL PRIMARY KEY,
    return_id BIGINT NOT NULL REFERENCES sales_returns(id),
    payment_id BIGINT REFERENCES payments(id),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    refund_method VARCHAR(30) NOT NULL
        CHECK (
            refund_method IN (
                'CASH',
                'UPI',
                'CARD',
                'NET_BANKING'
            )
        ),
    refund_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (
            refund_status IN (
                'PENDING',
                'SUCCESS',
                'FAILED'
            )
        ),
    transaction_reference VARCHAR(100) UNIQUE,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refund_transactions_return
ON refund_transactions(return_id);

COMMIT;

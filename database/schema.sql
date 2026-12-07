
-- ============================================
-- RETAILPULSE DATABASE SCHEMA
-- PostgreSQL
-- ============================================

-- 1. CUSTOMERS
CREATE TABLE customers (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    city VARCHAR(100),
    state VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. CATEGORIES
CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PRODUCTS
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT REFERENCES categories(id),
    sku VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price >= 0),
    unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    reorder_level INTEGER NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ORDERS
CREATE TABLE orders (
    id BIGSERIAL PRIMARY KEY,
    order_number VARCHAR(50) NOT NULL UNIQUE,
    customer_id BIGINT REFERENCES customers(id),
    order_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (order_status IN (
            'PENDING', 'CONFIRMED', 'PROCESSING',
            'SHIPPED', 'DELIVERED', 'CANCELLED'
        )),
    order_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    shipping_city VARCHAR(100),
    shipping_state VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ORDER ITEMS
CREATE TABLE order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id),
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (discount_amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PAYMENTS
CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id),
    transaction_reference VARCHAR(100) UNIQUE,
    payment_method VARCHAR(30) NOT NULL
        CHECK (payment_method IN (
            'CASH', 'UPI', 'CARD', 'NET_BANKING'
        )),
    payment_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (payment_status IN (
            'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'
        )),
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. INVENTORY
CREATE TABLE inventory (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL UNIQUE REFERENCES products(id),
    available_quantity INTEGER NOT NULL DEFAULT 0
        CHECK (available_quantity >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. INVENTORY MOVEMENTS
CREATE TABLE inventory_movements (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id),
    movement_type VARCHAR(30) NOT NULL
        CHECK (movement_type IN (
            'PURCHASE', 'SALE', 'RETURN',
            'ADJUSTMENT', 'DAMAGE'
        )),
    quantity_change INTEGER NOT NULL CHECK (quantity_change <> 0),
    reference_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. SALES RETURNS
CREATE TABLE sales_returns (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id),
    return_reason TEXT,
    return_status VARCHAR(30) NOT NULL DEFAULT 'REQUESTED'
        CHECK (return_status IN (
            'REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'
        )),
    return_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. RETURN ITEMS
CREATE TABLE return_items (
    id BIGSERIAL PRIMARY KEY,
    return_id BIGINT NOT NULL REFERENCES sales_returns(id),
    product_id BIGINT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (refund_amount >= 0)
);

-- ============================================
-- INDEXES FOR ANALYTICS AND PERFORMANCE
-- ============================================

CREATE INDEX idx_orders_date
ON orders(order_date);

CREATE INDEX idx_orders_customer
ON orders(customer_id);

CREATE INDEX idx_orders_status
ON orders(order_status);

CREATE INDEX idx_order_items_order
ON order_items(order_id);

CREATE INDEX idx_order_items_product
ON order_items(product_id);

CREATE INDEX idx_products_category
ON products(category_id);

CREATE INDEX idx_inventory_movements_product
ON inventory_movements(product_id);

CREATE INDEX idx_inventory_movements_date
ON inventory_movements(created_at);

CREATE INDEX idx_returns_order
ON sales_returns(order_id);

-- ============================================
-- END OF SCHEMA
-- ============================================

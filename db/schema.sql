-- CanteenStat Multi-Tenant PostgreSQL Schema
-- Every tenant-owned table includes canteen_id for strict multi-tenant scoping.

CREATE TABLE canteens (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  campus TEXT,
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  default_low_stock_level INTEGER NOT NULL DEFAULT 15,
  currency TEXT NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'cashier')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  cost_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  type TEXT NOT NULL CHECK (type IN ('DAILY', 'STOCK')),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_level INTEGER NOT NULL DEFAULT 15 CHECK (low_stock_level >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE daily_menu (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  menu_date DATE NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  produced_qty INTEGER NOT NULL CHECK (produced_qty >= 0),
  sold_qty INTEGER NOT NULL DEFAULT 0 CHECK (sold_qty >= 0),
  remaining_qty INTEGER NOT NULL CHECK (remaining_qty >= 0),
  suggested_qty INTEGER,
  sold_out_at TIMESTAMPTZ,
  UNIQUE (canteen_id, menu_date, product_id)
);

CREATE TABLE bills (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  bill_date DATE NOT NULL,
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('CASH', 'UPI')),
  subtotal NUMERIC(10,2) NOT NULL,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  item_count INTEGER NOT NULL,
  cashier_id TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bill_items (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  bill_id TEXT NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_type TEXT NOT NULL CHECK (product_type IN ('DAILY', 'STOCK')),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  line_total NUMERIC(10,2) NOT NULL
);

CREATE TABLE day_closings (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  closing_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
  total_bills INTEGER NOT NULL DEFAULT 0,
  total_revenue NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_items_sold INTEGER NOT NULL DEFAULT 0,
  total_waste_qty INTEGER NOT NULL DEFAULT 0,
  total_waste_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  opened_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  UNIQUE (canteen_id, closing_date)
);

CREATE TABLE waste_records (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  waste_date DATE NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  produced_qty INTEGER NOT NULL,
  sold_qty INTEGER NOT NULL,
  waste_qty INTEGER NOT NULL,
  waste_pct NUMERIC(5,2) NOT NULL,
  waste_cost NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  canteen_id TEXT NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('RESTOCK', 'SALE', 'ADJUSTMENT')),
  qty_delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_canteen ON products(canteen_id);
CREATE INDEX idx_daily_menu_canteen_date ON daily_menu(canteen_id, menu_date);
CREATE INDEX idx_bills_canteen_date ON bills(canteen_id, bill_date);
CREATE INDEX idx_waste_canteen_date ON waste_records(canteen_id, waste_date);
CREATE INDEX idx_stock_movements_canteen ON stock_movements(canteen_id, product_id);

CREATE SCHEMA IF NOT EXISTS luma;
SET search_path TO luma;
CREATE TABLE IF NOT EXISTS product (
 slug text PRIMARY KEY, name text NOT NULL, category text NOT NULL, room text NOT NULL,
 material text NOT NULL, size text NOT NULL, image int UNIQUE NOT NULL, care text NOT NULL);
CREATE TABLE IF NOT EXISTS variant (
 sku text PRIMARY KEY, slug text NOT NULL REFERENCES product,
 color text NOT NULL, price int NOT NULL CHECK(price>0), active boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS inventory (
 sku text PRIMARY KEY REFERENCES variant, on_hand int NOT NULL, reserved int NOT NULL DEFAULT 0,
 CHECK(reserved>=0 AND on_hand>=reserved));
CREATE TABLE IF NOT EXISTS orders (
 id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, checkout_key uuid UNIQUE NOT NULL,
 fingerprint text NOT NULL, name text NOT NULL,email text NOT NULL,address text NOT NULL,method text NOT NULL,
 total int NOT NULL CHECK(total>0), shipping int NOT NULL CHECK(shipping IN (0,2500)),
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','expired','review','paid','packing','shipped','delivered','cancelled')),
 payment text NOT NULL DEFAULT 'pending',created bigint NOT NULL, expires bigint NOT NULL,guest_until bigint NOT NULL);
CREATE TABLE IF NOT EXISTS order_item (
 order_id int REFERENCES orders,sku text REFERENCES variant, qty int NOT NULL CHECK(qty>0),
 price int NOT NULL CHECK(price>0), PRIMARY KEY(order_id,sku));
CREATE TABLE IF NOT EXISTS reservation (
 order_id int,sku text,qty int NOT NULL CHECK(qty>0),expires bigint NOT NULL,
 PRIMARY KEY(order_id,sku),FOREIGN KEY(order_id,sku) REFERENCES order_item);
CREATE TABLE IF NOT EXISTS attempt (
 id uuid PRIMARY KEY,order_id int NOT NULL REFERENCES orders, due bigint, done boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS payment_event (
 external_id uuid PRIMARY KEY, attempt_id uuid UNIQUE NOT NULL REFERENCES attempt, order_id int NOT NULL REFERENCES orders,
 amount int NOT NULL,currency text NOT NULL,result text NOT NULL,at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at bigint NOT NULL, actor text NOT NULL, reason text NOT NULL,
 order_id int REFERENCES orders,sku text REFERENCES variant,delta int NOT NULL DEFAULT 0,held int NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS order_history ON audit(order_id);
CREATE INDEX IF NOT EXISTS pending_orders ON orders(expires) WHERE state='reserved';
CREATE OR REPLACE VIEW stock_movement AS SELECT * FROM audit WHERE sku IS NOT NULL;

ALTER TABLE order_item ADD COLUMN IF NOT EXISTS snapshot jsonb;
UPDATE order_item i SET snapshot=jsonb_build_object('name',p.name,'color',v.color,'material',p.material,'image',p.image,'slug',p.slug)
FROM variant v JOIN product p USING(slug) WHERE i.sku=v.sku AND i.snapshot IS NULL;
ALTER TABLE order_item ALTER COLUMN snapshot SET NOT NULL;
CREATE TABLE IF NOT EXISTS adjustment (
 operation_id uuid PRIMARY KEY,sku text NOT NULL REFERENCES variant,delta int NOT NULL,reason text NOT NULL);
CREATE TABLE IF NOT EXISTS manager_session (digest text PRIMARY KEY, expires timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS stock_log ON audit(sku,id);
CREATE INDEX IF NOT EXISTS sales_period ON orders(created);
CREATE INDEX IF NOT EXISTS pending_attempts ON attempt(due) WHERE NOT done;

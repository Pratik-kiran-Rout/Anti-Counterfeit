-- PostgreSQL initialization script for IdenteeFi / AuthentiScan Docker deployment

CREATE SEQUENCE IF NOT EXISTS public.product_productid_seq START 1;

CREATE TABLE IF NOT EXISTS public.auth
(
    username varchar(50)  NOT NULL,
    password varchar(100) NOT NULL,
    id       serial,
    role     varchar(50)  NOT NULL,
    PRIMARY KEY (id, username)
);

CREATE UNIQUE INDEX IF NOT EXISTS username_id
    ON public.auth (username);

CREATE TABLE IF NOT EXISTS public.profile
(
    name        varchar(50),
    description varchar(500),
    username    varchar(50) NOT NULL,
    website     varchar,
    location    varchar(50),
    image       varchar(50),
    role        varchar(50),
    id          serial PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS public.product
(
    name            varchar(50),
    serialnumber    varchar(50) DEFAULT nextval('public.product_productid_seq'::regclass) NOT NULL PRIMARY KEY,
    brand           varchar(50),
    description     text,
    image           text,
    manufacturer    text,
    location        text,
    manufactured_at bigint,
    expiry_at       bigint,
    reg_tx_hash     varchar(66),
    created_by      text
);

ALTER TABLE public.product ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS manufactured_at BIGINT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS expiry_at BIGINT;
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS reg_tx_hash VARCHAR(66);
ALTER TABLE public.product ADD COLUMN IF NOT EXISTS created_by TEXT;

CREATE TABLE IF NOT EXISTS public.credit_ledger
(
    id         SERIAL PRIMARY KEY,
    wallet     VARCHAR(42)    NOT NULL,
    type       VARCHAR(10)    NOT NULL CHECK (type IN ('BUY', 'SPEND', 'REFUND')),
    amount     NUMERIC(18, 6) NOT NULL CHECK (amount > 0),
    note       TEXT,
    nonce      VARCHAR(32)    NOT NULL UNIQUE,
    prev_hash  CHAR(64)       NOT NULL,
    entry_hash CHAR(64)       NOT NULL UNIQUE,
    ts         TEXT           NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_wallet ON public.credit_ledger (wallet);

CREATE TABLE IF NOT EXISTS public.product_qr
(
    serialnumber  TEXT PRIMARY KEY,
    token_hash    CHAR(64) NOT NULL,
    scan_count    INT      NOT NULL DEFAULT 0,
    first_scan_at TIMESTAMPTZ,
    last_scan_at  TIMESTAMPTZ,
    spend_receipt CHAR(64),
    created_at    TIMESTAMPTZ       DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.receipt_use
(
    receipt      CHAR(64) PRIMARY KEY,
    serialnumber TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.custody_events
(
    id             SERIAL PRIMARY KEY,
    serialnumber   TEXT   NOT NULL,
    step           INT    NOT NULL,
    actor          TEXT   NOT NULL,
    role           TEXT   NOT NULL,
    location       TEXT,
    event_ts       BIGINT NOT NULL,
    condition_text TEXT DEFAULT 'Good',
    note           TEXT,
    tx_hash        VARCHAR(66),
    UNIQUE (serialnumber, step)
);

CREATE TABLE IF NOT EXISTS public.orders
(
    id           SERIAL PRIMARY KEY,
    serialnumber TEXT        NOT NULL UNIQUE,
    retailer     TEXT,
    buyer_wallet VARCHAR(42),
    price        NUMERIC(18, 2),
    sold_at      BIGINT      NOT NULL,
    receipt_hash CHAR(64)    NOT NULL
);

-- Seed default accounts with bcrypt (cost 10) hashes:
--   admin    / admin
--   manu     / manu
--   supp     / supp
--   retailer / retailer
INSERT INTO public.auth (username, password, role) VALUES
    ('admin',    '$2b$10$xmmlUGdQ5th2VkmPRZe4UOOugZu8aejVVa2/7mjhnMSehwZtFvDW.', 'admin'),
    ('manu',     '$2b$10$UKFxiEESHmYF3BA7MGd3..3hSTDEzJRe9N6h.3XMKOg9a6BUEmZ/u', 'manufacturer'),
    ('supp',     '$2b$10$NHhi4fIy090XIh9NoLw3oOGWo3lv2DQCYKbKCaPkxg/UFb2lVXLMa', 'supplier'),
    ('retailer', '$2b$10$kU/ZCsoixLvGEGSCF33z7utfc.pfst3Bej10sEn/.5D.73uTgVELW', 'retailer')
ON CONFLICT (username) DO NOTHING;

-- Seed default supply-chain organization profiles
INSERT INTO public.profile (name, description, username, website, location, image, role)
SELECT 'Manu Group', 'Manu Group is one of the biggest manufacturer company in Malaysia, covering the majority of the luxury industry', 'manu', 'www.manu.com.my', 'Kuala Lumpur, Malaysia', NULL, 'manufacturer'
WHERE NOT EXISTS (SELECT 1 FROM public.profile WHERE username = 'manu');

INSERT INTO public.profile (name, description, username, website, location, image, role)
SELECT 'CK Supplier', 'CK supplier supplies a myriad of luxury items and has a long term contract with Chanel, LV, Dior, etc.', 'supp', 'www.cksupp.com.my', 'Bangsar South, Malaysia', NULL, 'supplier'
WHERE NOT EXISTS (SELECT 1 FROM public.profile WHERE username = 'supp');

INSERT INTO public.profile (name, description, username, website, location, image, role)
SELECT 'RE retailer', 'RE retailer is the only authorized retailer to resell certain goods from certain luxury brands only, namely Chloe, Hermes, Chanel and more', 'retailer', 'www.reretailer.com.my', 'Kuala Lumpur, Malaysia', NULL, 'retailer'
WHERE NOT EXISTS (SELECT 1 FROM public.profile WHERE username = 'retailer');

-- Seed sample products matching identeefi-postgres-database/product.csv
INSERT INTO public.product (name, serialnumber, brand) VALUES
    ('Classic Handbag', 'c12345', 'Chanel'),
    ('Flap Bag',        'c123',   'Chanel'),
    ('Mini Flap Bag',   'c32145', 'Chanel'),
    ('Mini Flap Bag',   'c54321', 'Chanel'),
    ('Classic',         '456',    'Chanel')
ON CONFLICT (serialnumber) DO NOTHING;

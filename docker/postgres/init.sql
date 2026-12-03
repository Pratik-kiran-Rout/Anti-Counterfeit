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
    name         varchar(50),
    serialnumber varchar(50) DEFAULT nextval('public.product_productid_seq'::regclass) NOT NULL PRIMARY KEY,
    brand        varchar(50)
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

-- Despensa Doméstica — schema inicial
-- Execute no SQL Editor do Supabase

create extension if not exists "pgcrypto";

-- Produtos cadastrados (por usuário)
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  barcode text,
  category text not null default 'mantimentos'
    check (category in ('mantimentos', 'higiene', 'limpeza', 'outros')),
  unit text not null default 'un',
  min_quantity numeric not null default 0 check (min_quantity >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists products_user_barcode_idx
  on products (user_id, barcode)
  where barcode is not null;

-- Compras (cupom fiscal via QR)
create table if not exists purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_date timestamptz not null default now(),
  store_name text,
  store_cnpj text,
  nfe_access_key text,
  qr_code_raw text,
  total_amount numeric check (total_amount is null or total_amount >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  notes text,
  created_at timestamptz not null default now()
);

-- Itens da compra (via código de barras)
create table if not exists purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchases(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  barcode text,
  product_name text,
  quantity numeric not null default 1 check (quantity > 0),
  unit_price numeric check (unit_price is null or unit_price >= 0),
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  line_total numeric check (line_total is null or line_total >= 0),
  valid_until date,
  created_at timestamptz not null default now()
);

-- Lotes de estoque na despensa
create table if not exists stock_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  purchase_item_id uuid references purchase_items(id) on delete set null,
  quantity numeric not null check (quantity >= 0),
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS
alter table products enable row level security;
alter table purchases enable row level security;
alter table purchase_items enable row level security;
alter table stock_batches enable row level security;

create policy "products_own" on products
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "purchases_own" on purchases
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "purchase_items_own" on purchase_items
  for all using (
    exists (
      select 1 from purchases p
      where p.id = purchase_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from purchases p
      where p.id = purchase_id and p.user_id = auth.uid()
    )
  );

create policy "stock_batches_own" on stock_batches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Índices
create index if not exists purchases_user_date_idx on purchases (user_id, purchase_date desc);
create index if not exists stock_batches_product_idx on stock_batches (product_id);
create index if not exists purchase_items_purchase_idx on purchase_items (purchase_id);

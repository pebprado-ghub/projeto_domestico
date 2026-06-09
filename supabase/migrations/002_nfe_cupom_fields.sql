-- Campos de cupom fiscal (NFC-e) — execute no SQL Editor do Supabase

alter table purchases
  add column if not exists store_cnpj text,
  add column if not exists total_amount numeric check (total_amount is null or total_amount >= 0),
  add column if not exists discount_amount numeric not null default 0 check (discount_amount >= 0);

alter table purchase_items
  add column if not exists product_name text,
  add column if not exists discount_amount numeric not null default 0 check (discount_amount >= 0),
  add column if not exists line_total numeric check (line_total is null or line_total >= 0);

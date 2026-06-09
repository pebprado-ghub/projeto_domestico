"use server"

import { createClient } from "@/lib/supabase-server"
import { parseNfeQr } from "@/lib/nfe-qr"
import { upsertProductFromBarcode, upsertProductFromCupom } from "@/lib/actions/produtos"
import type { Purchase, PurchaseItem, PurchaseWithItems } from "@/types/database"

export interface NewPurchaseItemInput {
  barcode?: string | null
  product_name?: string | null
  quantity: number
  unit_price?: number | null
  discount_amount?: number | null
  line_total?: number | null
  valid_until?: string | null
}

export interface CreatePurchaseInput {
  qr_code_raw?: string | null
  store_name?: string | null
  store_cnpj?: string | null
  purchase_date?: string
  total_amount?: number | null
  discount_amount?: number | null
  notes?: string | null
  items: NewPurchaseItemInput[]
}

export async function getPurchases(): Promise<Purchase[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("purchases")
    .select("*")
    .order("purchase_date", { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getPurchase(id: string): Promise<PurchaseWithItems | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("purchases")
    .select(`
      *,
      purchase_items (
        *,
        product:products (*)
      )
    `)
    .eq("id", id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as PurchaseWithItems | null
}

async function resolveProduct(item: NewPurchaseItemInput) {
  const name = item.product_name?.trim()
  const barcode = item.barcode?.trim() || null

  if (barcode) {
    return upsertProductFromBarcode({ barcode, name: name ?? undefined })
  }
  if (name) {
    return upsertProductFromCupom({ name, barcode: null })
  }
  throw new Error("Item sem nome nem código de barras")
}

export async function createPurchase(input: CreatePurchaseInput): Promise<Purchase> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Não autenticado")

  if (input.items.length === 0) {
    throw new Error("Adicione ao menos um item (cupom ou código de barras)")
  }

  const parsed = input.qr_code_raw ? parseNfeQr(input.qr_code_raw) : null

  const itemsDiscount = input.items.reduce(
    (s, i) => s + (i.discount_amount ?? 0),
    0
  )
  const purchaseDiscount =
    input.discount_amount ?? (itemsDiscount > 0 ? itemsDiscount : 0)

  const { data: purchase, error: purchaseError } = await supabase
    .from("purchases")
    .insert({
      user_id: user.id,
      purchase_date:
        input.purchase_date ?? parsed?.purchaseDate ?? new Date().toISOString(),
      store_name: input.store_name ?? null,
      store_cnpj: input.store_cnpj ?? parsed?.storeCnpj ?? null,
      nfe_access_key: parsed?.accessKey ?? null,
      qr_code_raw: input.qr_code_raw ?? null,
      total_amount: input.total_amount ?? parsed?.totalAmount ?? null,
      discount_amount: purchaseDiscount,
      notes: input.notes ?? null,
    })
    .select()
    .single()

  if (purchaseError) throw new Error(purchaseError.message)

  for (const item of input.items) {
    const product = await resolveProduct(item)
    const displayName = item.product_name?.trim() || product.name

    const { data: purchaseItem, error: itemError } = await supabase
      .from("purchase_items")
      .insert({
        purchase_id: purchase.id,
        product_id: product.id,
        barcode: item.barcode ?? product.barcode,
        product_name: displayName,
        quantity: item.quantity,
        unit_price: item.unit_price ?? null,
        discount_amount: item.discount_amount ?? 0,
        line_total: item.line_total ?? null,
        valid_until: item.valid_until ?? null,
      })
      .select()
      .single()

    if (itemError) throw new Error(itemError.message)

    const { error: stockError } = await supabase.from("stock_batches").insert({
      user_id: user.id,
      product_id: product.id,
      purchase_item_id: purchaseItem.id,
      quantity: item.quantity,
      valid_until: item.valid_until ?? null,
    })

    if (stockError) throw new Error(stockError.message)
  }

  return purchase
}

export async function getRecentPurchaseItems(limit = 20): Promise<PurchaseItem[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("purchase_items")
    .select("*, product:products(*), purchase:purchases(*)")
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data ?? []) as PurchaseItem[]
}

"use server"

import { createClient } from "@/lib/supabase-server"
import type { PantryItem, Product, StockBatch } from "@/types/database"

function daysUntil(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr + "T00:00:00")
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export async function getPantryItems(): Promise<PantryItem[]> {
  const supabase = await createClient()
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("*")
    .order("name")

  if (productsError) throw new Error(productsError.message)

  const { data: batches, error: batchesError } = await supabase
    .from("stock_batches")
    .select("*")
    .gt("quantity", 0)

  if (batchesError) throw new Error(batchesError.message)

  const batchesByProduct = new Map<string, StockBatch[]>()
  for (const batch of batches ?? []) {
    const list = batchesByProduct.get(batch.product_id) ?? []
    list.push(batch)
    batchesByProduct.set(batch.product_id, list)
  }

  const items: PantryItem[] = []

  for (const product of (products ?? []) as Product[]) {
    const productBatches = batchesByProduct.get(product.id) ?? []
    const total_quantity = productBatches.reduce((sum, b) => sum + Number(b.quantity), 0)

    const expiries = productBatches
      .map((b) => b.valid_until)
      .filter((d): d is string => Boolean(d))
      .sort()

    const nearest_expiry = expiries[0] ?? null
    const is_low = total_quantity <= Number(product.min_quantity)
    const is_expired = nearest_expiry ? daysUntil(nearest_expiry) < 0 : false
    const is_expiring_soon = nearest_expiry
      ? daysUntil(nearest_expiry) >= 0 && daysUntil(nearest_expiry) <= 7
      : false

    if (total_quantity > 0 || Number(product.min_quantity) > 0) {
      items.push({
        product,
        total_quantity,
        nearest_expiry,
        is_low,
        is_expired,
        is_expiring_soon,
      })
    }
  }

  return items.sort((a, b) => {
    if (a.is_low !== b.is_low) return a.is_low ? -1 : 1
    if (a.is_expired !== b.is_expired) return a.is_expired ? -1 : 1
    return a.product.name.localeCompare(b.product.name)
  })
}

export async function adjustStock(
  productId: string,
  delta: number,
  validUntil?: string | null
): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Não autenticado")

  if (delta === 0) return

  if (delta > 0) {
    const { error } = await supabase.from("stock_batches").insert({
      user_id: user.id,
      product_id: productId,
      quantity: delta,
      valid_until: validUntil ?? null,
    })
    if (error) throw new Error(error.message)
    return
  }

  let remaining = Math.abs(delta)
  const { data: batches, error: fetchError } = await supabase
    .from("stock_batches")
    .select("*")
    .eq("product_id", productId)
    .gt("quantity", 0)
    .order("valid_until", { ascending: true, nullsFirst: false })

  if (fetchError) throw new Error(fetchError.message)

  for (const batch of batches ?? []) {
    if (remaining <= 0) break
    const current = Number(batch.quantity)
    const take = Math.min(current, remaining)
    const newQty = current - take
    remaining -= take

    const { error } = await supabase
      .from("stock_batches")
      .update({ quantity: newQty, updated_at: new Date().toISOString() })
      .eq("id", batch.id)

    if (error) throw new Error(error.message)
  }

  if (remaining > 0) {
    throw new Error("Estoque insuficiente para esta operação")
  }
}

export async function getDashboardStats() {
  const pantry = await getPantryItems()
  const supabase = await createClient()

  const { count: purchaseCount } = await supabase
    .from("purchases")
    .select("*", { count: "exact", head: true })

  return {
    totalProducts: pantry.length,
    lowStock: pantry.filter((p) => p.is_low).length,
    expiringSoon: pantry.filter((p) => p.is_expiring_soon).length,
    expired: pantry.filter((p) => p.is_expired).length,
    purchaseCount: purchaseCount ?? 0,
  }
}

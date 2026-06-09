"use server"

import { createClient } from "@/lib/supabase-server"
import type { Product, ProductCategory } from "@/types/database"

export async function getProducts(): Promise<Product[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("name")

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getProductByBarcode(barcode: string): Promise<Product | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("barcode", barcode)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data
}

export async function upsertProductFromBarcode(input: {
  barcode: string
  name?: string
  category?: ProductCategory
  unit?: string
  min_quantity?: number
}): Promise<Product> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Não autenticado")

  const existing = await getProductByBarcode(input.barcode)
  if (existing) {
    if (input.name && input.name !== existing.name) {
      return updateProduct(existing.id, { name: input.name })
    }
    return existing
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      user_id: user.id,
      barcode: input.barcode,
      name: input.name ?? `Produto ${input.barcode}`,
      category: input.category ?? "mantimentos",
      unit: input.unit ?? "un",
      min_quantity: input.min_quantity ?? 0,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

/** Produto a partir do cupom (com ou sem código de barras). */
export async function upsertProductFromCupom(input: {
  name: string
  barcode?: string | null
}): Promise<Product> {
  const name = input.name.trim()
  if (!name) throw new Error("Nome do produto é obrigatório")

  if (input.barcode) {
    return upsertProductFromBarcode({ barcode: input.barcode, name })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Não autenticado")

  const { data: existing } = await supabase
    .from("products")
    .select("*")
    .eq("user_id", user.id)
    .ilike("name", name)
    .is("barcode", null)
    .maybeSingle()

  if (existing) return existing

  const { data, error } = await supabase
    .from("products")
    .insert({
      user_id: user.id,
      name,
      barcode: null,
      category: "mantimentos",
      unit: "un",
      min_quantity: 0,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function updateProduct(
  id: string,
  input: Partial<Pick<Product, "name" | "category" | "unit" | "min_quantity">>
): Promise<Product> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("products")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function deleteProduct(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from("products").delete().eq("id", id)
  if (error) throw new Error(error.message)
}

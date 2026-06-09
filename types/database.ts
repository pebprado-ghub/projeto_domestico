export type ProductCategory = "mantimentos" | "higiene" | "limpeza" | "outros"

export interface Product {
  id: string
  user_id: string
  name: string
  barcode: string | null
  category: ProductCategory
  unit: string
  min_quantity: number
  created_at: string
  updated_at: string
}

export interface Purchase {
  id: string
  user_id: string
  purchase_date: string
  store_name: string | null
  store_cnpj: string | null
  nfe_access_key: string | null
  qr_code_raw: string | null
  total_amount: number | null
  discount_amount: number
  notes: string | null
  created_at: string
}

export interface PurchaseItem {
  id: string
  purchase_id: string
  product_id: string | null
  barcode: string | null
  product_name: string | null
  quantity: number
  unit_price: number | null
  discount_amount: number
  line_total: number | null
  valid_until: string | null
  created_at: string
  product?: Product | null
}

export interface StockBatch {
  id: string
  user_id: string
  product_id: string
  purchase_item_id: string | null
  quantity: number
  valid_until: string | null
  created_at: string
  updated_at: string
}

export interface PantryItem {
  product: Product
  total_quantity: number
  nearest_expiry: string | null
  is_low: boolean
  is_expired: boolean
  is_expiring_soon: boolean
}

export interface PurchaseWithItems extends Purchase {
  purchase_items: PurchaseItem[]
}

export const PRODUCT_CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: "mantimentos", label: "Mantimentos" },
  { value: "higiene", label: "Higiene" },
  { value: "limpeza", label: "Limpeza" },
  { value: "outros", label: "Outros" },
]

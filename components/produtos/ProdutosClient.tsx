"use client"

import { useState, useTransition } from "react"
import { updateProduct, deleteProduct } from "@/lib/actions/produtos"
import type { Product, ProductCategory } from "@/types/database"
import { PRODUCT_CATEGORIES } from "@/types/database"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Trash2 } from "lucide-react"

interface ProdutosClientProps {
  products: Product[]
}

export default function ProdutosClient({ products: initial }: ProdutosClientProps) {
  const [products, setProducts] = useState(initial)
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const save = (id: string, patch: Partial<Product>) => {
    startTransition(async () => {
      setMessage(null)
      try {
        const updated = await updateProduct(id, patch)
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)))
        setMessage("Salvo")
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Erro ao salvar")
      }
    })
  }

  const remove = (id: string) => {
    if (!confirm("Excluir este produto? Lotes de estoque também serão removidos.")) return
    startTransition(async () => {
      try {
        await deleteProduct(id)
        setProducts((prev) => prev.filter((p) => p.id !== id))
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Erro ao excluir")
      }
    })
  }

  if (products.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Nenhum produto cadastrado</CardTitle>
          <CardDescription>
            Produtos são criados automaticamente ao escanear códigos de barras nas compras
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
      {products.map((product) => (
        <Card key={product.id}>
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start gap-2">
              <CardTitle className="text-base">{product.name}</CardTitle>
              <Button
                variant="ghost"
                size="icon"
                disabled={pending}
                onClick={() => remove(product.id)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            {product.barcode && (
              <CardDescription>Código: {product.barcode}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>Nome</Label>
              <Input
                defaultValue={product.name}
                onBlur={(e) => {
                  if (e.target.value !== product.name) save(product.id, { name: e.target.value })
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                defaultValue={product.category}
                onValueChange={(v) => save(product.id, { category: v as ProductCategory })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Unidade</Label>
              <Input
                defaultValue={product.unit}
                onBlur={(e) => {
                  if (e.target.value !== product.unit) save(product.id, { unit: e.target.value })
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Quantidade mínima</Label>
              <Input
                type="number"
                min="0"
                step="any"
                defaultValue={product.min_quantity}
                onBlur={(e) => {
                  const n = parseFloat(e.target.value)
                  if (!Number.isNaN(n) && n !== product.min_quantity) {
                    save(product.id, { min_quantity: n })
                  }
                }}
              />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

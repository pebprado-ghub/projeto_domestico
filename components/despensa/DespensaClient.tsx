"use client"

import { useState, useTransition } from "react"
import { adjustStock } from "@/lib/actions/despensa"
import type { PantryItem } from "@/types/database"
import { formatDate } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Minus, Plus } from "lucide-react"

interface DespensaClientProps {
  items: PantryItem[]
}

export default function DespensaClient({ items: initialItems }: DespensaClientProps) {
  const [items, setItems] = useState(initialItems)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const refreshFromServer = () => {
    startTransition(async () => {
      const res = await fetch("/api/despensa")
      if (res.ok) {
        const data = await res.json()
        setItems(data)
      }
    })
  }

  const handleAdjust = async (productId: string, delta: number) => {
    setError(null)
    try {
      await adjustStock(productId, delta)
      refreshFromServer()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao ajustar estoque")
    }
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Despensa vazia</CardTitle>
          <CardDescription>
            Registre uma compra para popular o estoque automaticamente
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-4">
        {items.map((row) => (
          <Card
            key={row.product.id}
            className={
              row.is_low
                ? "border-amber-300"
                : row.is_expired
                  ? "border-destructive/50"
                  : undefined
            }
          >
            <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
              <div>
                <CardTitle className="text-base">{row.product.name}</CardTitle>
                <CardDescription>
                  Mín: {row.product.min_quantity} {row.product.unit} ·{" "}
                  {row.product.category}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1 justify-end">
                {row.is_low && <Badge variant="warning">Estoque baixo</Badge>}
                {row.is_expired && <Badge variant="destructive">Vencido</Badge>}
                {row.is_expiring_soon && !row.is_expired && (
                  <Badge variant="warning">Vence em breve</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-2xl font-bold">
                  {row.total_quantity}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    {row.product.unit}
                  </span>
                </p>
                {row.nearest_expiry && (
                  <p className="text-sm text-muted-foreground">
                    Validade mais próxima: {formatDate(row.nearest_expiry)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={pending}
                  onClick={() => handleAdjust(row.product.id, -1)}
                  aria-label="Consumir 1"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <AdjustDialog
                  productName={row.product.name}
                  unit={row.product.unit}
                  onConfirm={(delta) => handleAdjust(row.product.id, delta)}
                  disabled={pending}
                />
                <Button
                  variant="outline"
                  size="icon"
                  disabled={pending}
                  onClick={() => handleAdjust(row.product.id, 1)}
                  aria-label="Adicionar 1"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function AdjustDialog({
  productName,
  unit,
  onConfirm,
  disabled,
}: {
  productName: string
  unit: string
  onConfirm: (delta: number) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState("1")
  const [mode, setMode] = useState<"add" | "remove">("remove")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" disabled={disabled}>
          Ajustar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajustar — {productName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === "remove" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("remove")}
            >
              Consumir
            </Button>
            <Button
              type="button"
              variant={mode === "add" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("add")}
            >
              Adicionar
            </Button>
          </div>
          <div className="space-y-2">
            <Label>Quantidade ({unit})</Label>
            <Input
              type="number"
              min="0.01"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <Button
            className="w-full"
            onClick={() => {
              const n = parseFloat(amount)
              if (!n || n <= 0) return
              onConfirm(mode === "add" ? n : -n)
              setOpen(false)
            }}
          >
            Confirmar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

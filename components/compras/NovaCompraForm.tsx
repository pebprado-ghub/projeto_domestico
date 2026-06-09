"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
import { createPurchase, type NewPurchaseItemInput } from "@/lib/actions/compras"
import { importarCupomPorQr } from "@/lib/actions/nfe"
import { getProductByBarcode } from "@/lib/actions/produtos"
import { formatCnpj, parseNfeQr } from "@/lib/nfe-qr"
import CodeScanner from "@/components/scanner/CodeScanner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { formatCurrency } from "@/lib/utils"
import { Loader2, QrCode, ScanBarcode, Trash2 } from "lucide-react"
import type { Product } from "@/types/database"

interface CartItem extends NewPurchaseItemInput {
  localId: string
  productName?: string
  fromCupom?: boolean
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return ""
  return iso.slice(0, 10)
}

function cupomItemsToCart(
  items: {
    description: string
    quantity: number
    unitPrice: number | null
    lineTotal: number
    discountAmount: number
    barcode: string | null
  }[]
): CartItem[] {
  return items.map((item, i) => ({
    localId: `cupom-${item.barcode ?? item.description}-${i}`,
    barcode: item.barcode,
    product_name: item.description,
    productName: item.description,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    line_total: item.lineTotal,
    discount_amount: item.discountAmount,
    fromCupom: true,
  }))
}

export default function NovaCompraForm() {
  const router = useRouter()
  const [qrRaw, setQrRaw] = useState<string | null>(null)
  const [storeName, setStoreName] = useState("")
  const [storeCnpj, setStoreCnpj] = useState("")
  const [purchaseDate, setPurchaseDate] = useState("")
  const [totalAmount, setTotalAmount] = useState<number | null>(null)
  const [discountAmount, setDiscountAmount] = useState(0)
  const [items, setItems] = useState<CartItem[]>([])
  const [manualBarcode, setManualBarcode] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [validUntil, setValidUntil] = useState("")
  const [saving, setSaving] = useState(false)
  const [importingCupom, setImportingCupom] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [scanQrOpen, setScanQrOpen] = useState(false)
  const [scanBarcodeOpen, setScanBarcodeOpen] = useState(false)

  const mergeCartItems = (prev: CartItem[], incoming: CartItem[]) => {
    const next = [...prev]
    for (const item of incoming) {
      const key = item.barcode ?? item.product_name
      const idx = next.findIndex(
        (x) => (x.barcode && x.barcode === item.barcode) || x.product_name === item.product_name
      )
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          ...item,
          quantity: next[idx].quantity + item.quantity,
          discount_amount: (next[idx].discount_amount ?? 0) + (item.discount_amount ?? 0),
        }
      } else {
        next.push(item)
      }
    }
    return next
  }

  const addItem = useCallback(async (barcode: string) => {
    const code = barcode.trim()
    if (!code) return

    let product: Product | null = null
    try {
      product = await getProductByBarcode(code)
    } catch {
      // produto novo
    }

    const qty = parseFloat(quantity) || 1
    const newItem: CartItem = {
      localId: `barcode-${code}-${Date.now()}`,
      barcode: code,
      product_name: product?.name,
      productName: product?.name,
      quantity: qty,
      valid_until: validUntil || null,
      discount_amount: 0,
    }

    setItems((prev) => mergeCartItems(prev, [newItem]))
    setManualBarcode("")
    setScanBarcodeOpen(false)
  }, [quantity, validUntil])

  const handleQrScan = async (value: string) => {
    setScanQrOpen(false)
    setImportingCupom(true)
    setError(null)
    setWarnings([])

    const result = await importarCupomPorQr(value)
    setImportingCupom(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    const { data } = result
    setQrRaw(value)
    if (data.storeName) setStoreName(data.storeName)
    if (data.storeCnpj) setStoreCnpj(data.storeCnpj)
    if (data.purchaseDate) setPurchaseDate(toDateInputValue(data.purchaseDate))
    if (data.totalAmount != null) setTotalAmount(data.totalAmount)
    setDiscountAmount(data.discountAmount)
    setWarnings(data.warnings)

    if (data.items.length > 0) {
      setItems((prev) => mergeCartItems(prev, cupomItemsToCart(data.items)))
    } else {
      const parsed = parseNfeQr(value)
      if (parsed.storeCnpj) setStoreCnpj(parsed.storeCnpj)
      if (parsed.purchaseDate) setPurchaseDate(toDateInputValue(parsed.purchaseDate))
      if (parsed.totalAmount != null) setTotalAmount(parsed.totalAmount)
    }
  }

  const clearCupom = () => {
    setQrRaw(null)
    setWarnings([])
    setItems((prev) => prev.filter((i) => !i.fromCupom))
  }

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    try {
      await createPurchase({
        qr_code_raw: qrRaw,
        store_name: storeName || null,
        store_cnpj: storeCnpj || null,
        purchase_date: purchaseDate
          ? new Date(purchaseDate + "T12:00:00").toISOString()
          : undefined,
        total_amount: totalAmount,
        discount_amount: discountAmount,
        items: items.map(({ localId: _id, productName: _n, fromCupom: _f, ...item }) => item),
      })
      router.push("/compras")
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar compra")
    } finally {
      setSaving(false)
    }
  }

  const parsedQr = qrRaw ? parseNfeQr(qrRaw) : null
  const itemsSubtotal = items.reduce(
    (s, i) => s + (i.line_total ?? (i.unit_price ?? 0) * i.quantity),
    0
  )

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            Cupom fiscal (QR Code)
          </CardTitle>
          <CardDescription>
            Importa CNPJ, data, produtos e descontos da NFC-e
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {importingCupom && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Consultando cupom na SEFAZ…
            </div>
          )}

          {qrRaw ? (
            <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Cupom importado</Badge>
                {parsedQr?.accessKey && (
                  <Badge variant="outline" className="font-mono text-xs">
                    NFC-e
                  </Badge>
                )}
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                {storeCnpj && (
                  <>
                    <dt className="text-muted-foreground">CNPJ</dt>
                    <dd className="font-medium">{formatCnpj(storeCnpj.replace(/\D/g, ""))}</dd>
                  </>
                )}
                {purchaseDate && (
                  <>
                    <dt className="text-muted-foreground">Data da compra</dt>
                    <dd className="font-medium">
                      {new Date(purchaseDate + "T12:00:00").toLocaleDateString("pt-BR")}
                    </dd>
                  </>
                )}
                {discountAmount > 0 && (
                  <>
                    <dt className="text-muted-foreground">Descontos</dt>
                    <dd className="font-medium text-amber-700">
                      − {formatCurrency(discountAmount)}
                    </dd>
                  </>
                )}
                {totalAmount != null && (
                  <>
                    <dt className="text-muted-foreground">Total do cupom</dt>
                    <dd className="font-medium">{formatCurrency(totalAmount)}</dd>
                  </>
                )}
              </dl>
              {warnings.map((w) => (
                <p key={w} className="text-xs text-amber-700">
                  {w}
                </p>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={clearCupom}>
                Remover cupom
              </Button>
            </div>
          ) : (
            <Dialog open={scanQrOpen} onOpenChange={setScanQrOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" disabled={importingCupom}>
                  <QrCode className="h-4 w-4" />
                  Escanear QR do cupom
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>QR Code do cupom</DialogTitle>
                </DialogHeader>
                {scanQrOpen && <CodeScanner mode="qr" onScan={handleQrScan} />}
              </DialogContent>
            </Dialog>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="store">Estabelecimento</Label>
              <Input
                id="store"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Nome do mercado"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cnpj">CNPJ</Label>
              <Input
                id="cnpj"
                value={storeCnpj}
                onChange={(e) => setStoreCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-date">Data da compra</Label>
              <Input
                id="purchase-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discount">Desconto total (R$)</Label>
              <Input
                id="discount"
                type="number"
                min="0"
                step="0.01"
                value={discountAmount || ""}
                onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total">Total do cupom (R$)</Label>
              <Input
                id="total"
                type="number"
                min="0"
                step="0.01"
                value={totalAmount ?? ""}
                onChange={(e) =>
                  setTotalAmount(e.target.value ? parseFloat(e.target.value) : null)
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5 text-primary" />
            Itens da compra
          </CardTitle>
          <CardDescription>
            Produtos do cupom e/ou códigos de barras — o estoque atualiza ao salvar
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2 space-y-2">
              <Label>Código de barras (extra)</Label>
              <div className="flex gap-2">
                <Input
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  placeholder="Digite ou escaneie"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addItem(manualBarcode)
                    }
                  }}
                />
                <Dialog open={scanBarcodeOpen} onOpenChange={setScanBarcodeOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="icon" aria-label="Escanear">
                      <ScanBarcode className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Código de barras</DialogTitle>
                    </DialogHeader>
                    {scanBarcodeOpen && (
                      <CodeScanner mode="barcode" onScan={(v) => addItem(v)} />
                    )}
                  </DialogContent>
                </Dialog>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Quantidade</Label>
              <Input
                type="number"
                min="0.01"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-3">
              <Label>Validade deste lote (opcional)</Label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => addItem(manualBarcode)}
            disabled={!manualBarcode.trim()}
          >
            Adicionar por código de barras
          </Button>

          {items.length > 0 && (
            <ul className="divide-y rounded-lg border">
              {items.map((item) => (
                <li
                  key={item.localId}
                  className="flex items-center justify-between p-3 gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">
                        {item.productName ?? item.product_name ?? "Item"}
                      </p>
                      {item.fromCupom && (
                        <Badge variant="outline" className="text-xs shrink-0">
                          Cupom
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.barcode && `${item.barcode} · `}
                      qtd {item.quantity}
                      {item.unit_price != null && ` · un. ${formatCurrency(item.unit_price)}`}
                      {(item.discount_amount ?? 0) > 0 &&
                        ` · desc. ${formatCurrency(item.discount_amount)}`}
                      {item.valid_until && ` · val. ${item.valid_until}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setItems((prev) => prev.filter((i) => i.localId !== item.localId))
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {items.length > 0 && (
            <p className="text-sm text-muted-foreground text-right">
              Subtotal itens: {formatCurrency(itemsSubtotal)}
            </p>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3">
        <Button onClick={handleSave} disabled={saving || importingCupom || items.length === 0}>
          {saving ? "Salvando…" : "Salvar compra"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

import Link from "next/link"
import { getPurchases } from "@/lib/actions/compras"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCurrency, formatDate } from "@/lib/utils"
import { formatCnpj } from "@/lib/nfe-qr"
import { Plus } from "lucide-react"

export default async function ComprasPage() {
  const purchases = await getPurchases()

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Compras</h2>
          <p className="text-muted-foreground">Histórico de compras registradas</p>
        </div>
        <Button asChild>
          <Link href="/compras/nova">
            <Plus className="h-4 w-4" />
            Nova compra
          </Link>
        </Button>
      </div>

      {purchases.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Nenhuma compra ainda</CardTitle>
            <CardDescription>
              Registre sua primeira compra com QR do cupom e código de barras
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/compras/nova">Registrar compra</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {purchases.map((p) => (
            <Card key={p.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <CardTitle className="text-base">{p.store_name ?? "Compra"}</CardTitle>
                  {p.total_amount != null && (
                    <span className="font-semibold">{formatCurrency(p.total_amount)}</span>
                  )}
                </div>
                <CardDescription className="space-y-1">
                  <span className="block">{formatDate(p.purchase_date)}</span>
                  {p.store_cnpj && (
                    <span className="block text-xs">
                      CNPJ {formatCnpj(p.store_cnpj.replace(/\D/g, ""))}
                    </span>
                  )}
                  {Number(p.discount_amount) > 0 && (
                    <Badge variant="warning" className="mt-1">
                      Desconto {formatCurrency(p.discount_amount)}
                    </Badge>
                  )}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

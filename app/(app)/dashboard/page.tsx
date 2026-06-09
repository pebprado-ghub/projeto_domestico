import Link from "next/link"
import { getDashboardStats } from "@/lib/actions/despensa"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, CalendarClock, Package, ShoppingCart } from "lucide-react"

export default async function DashboardPage() {
  const stats = await getDashboardStats()

  const cards = [
    {
      title: "Itens na despensa",
      value: stats.totalProducts,
      icon: Package,
      href: "/despensa",
    },
    {
      title: "Estoque baixo",
      value: stats.lowStock,
      icon: AlertTriangle,
      href: "/despensa",
      warn: stats.lowStock > 0,
    },
    {
      title: "Vencendo em 7 dias",
      value: stats.expiringSoon,
      icon: CalendarClock,
      href: "/despensa",
      warn: stats.expiringSoon > 0,
    },
    {
      title: "Compras registradas",
      value: stats.purchaseCount,
      icon: ShoppingCart,
      href: "/compras",
    },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Visão geral</h2>
          <p className="text-muted-foreground">Resumo da sua despensa e compras</p>
        </div>
        <Button asChild>
          <Link href="/compras/nova">Registrar compra</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.title} href={card.href}>
              <Card className="hover:border-primary/40 transition-colors h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </CardTitle>
                  <Icon className={`h-4 w-4 ${card.warn ? "text-amber-600" : "text-primary"}`} />
                </CardHeader>
                <CardContent>
                  <p className={`text-3xl font-bold ${card.warn ? "text-amber-600" : ""}`}>
                    {card.value}
                  </p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {(stats.expired > 0 || stats.lowStock > 0) && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="text-amber-900">Atenção</CardTitle>
            <CardDescription>
              {stats.expired > 0 && `${stats.expired} item(ns) com validade vencida. `}
              {stats.lowStock > 0 && `${stats.lowStock} item(ns) abaixo do estoque mínimo.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild>
              <Link href="/despensa">Ver despensa</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

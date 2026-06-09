import { getPantryItems } from "@/lib/actions/despensa"
import DespensaClient from "@/components/despensa/DespensaClient"

export default async function DespensaPage() {
  const items = await getPantryItems()

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Despensa</h2>
        <p className="text-muted-foreground">
          Estoque atual com alertas de quantidade mínima e validade
        </p>
      </div>
      <DespensaClient items={items} />
    </div>
  )
}

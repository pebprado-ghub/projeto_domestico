import { getProducts } from "@/lib/actions/produtos"
import ProdutosClient from "@/components/produtos/ProdutosClient"

export default async function ProdutosPage() {
  const products = await getProducts()

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Produtos</h2>
        <p className="text-muted-foreground">
          Configure nome, categoria, unidade e estoque mínimo por produto
        </p>
      </div>
      <ProdutosClient products={products} />
    </div>
  )
}

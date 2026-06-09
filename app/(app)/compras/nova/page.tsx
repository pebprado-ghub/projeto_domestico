import NovaCompraForm from "@/components/compras/NovaCompraForm"

export default function NovaCompraPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Nova compra</h2>
        <p className="text-muted-foreground">
          Leia o QR do cupom e os códigos de barras dos produtos
        </p>
      </div>
      <NovaCompraForm />
    </div>
  )
}

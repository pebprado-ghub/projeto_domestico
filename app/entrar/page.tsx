import { Suspense } from "react"
import EntrarForm from "./EntrarForm"

export default function EntrarPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando…</div>}>
      <EntrarForm />
    </Suspense>
  )
}

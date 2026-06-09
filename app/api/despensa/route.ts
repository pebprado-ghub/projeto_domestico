import { NextResponse } from "next/server"
import { getPantryItems } from "@/lib/actions/despensa"

export async function GET() {
  try {
    const items = await getPantryItems()
    return NextResponse.json(items)
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Erro" },
      { status: 500 }
    )
  }
}

"use server"

import { consultarCupomFiscal, type NfeCupomData } from "@/lib/nfe-consulta"

export type ConsultarCupomResult =
  | { ok: true; data: NfeCupomData }
  | { ok: false; error: string }

export async function importarCupomPorQr(qrRaw: string): Promise<ConsultarCupomResult> {
  try {
    const data = await consultarCupomFiscal(qrRaw.trim())
    return { ok: true, data }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Erro ao importar cupom",
    }
  }
}

/** Dados extraídos do QR Code da NFC-e (parâmetro p ou chave de acesso). */

export interface NfeQrParsed {
  raw: string
  consultationUrl: string | null
  accessKey: string | null
  /** CNPJ do emitente (estabelecimento) */
  storeCnpj: string | null
  /** Data/hora de emissão ISO */
  purchaseDate: string | null
  totalAmount: number | null
  storeHint: string | null
  pipeParams: string[]
}

const UF_NAMES: Record<string, string> = {
  "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
  "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL",
  "28": "SE", "29": "BA", "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR",
  "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF",
}

export function formatCnpj(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 14)
  if (d.length !== 14) return digits
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`
}

export function cnpjFromAccessKey(accessKey: string): string | null {
  const key = accessKey.replace(/\D/g, "")
  if (key.length !== 44) return null
  return formatCnpj(key.slice(6, 20))
}

function parseDhEmi(value: string): string | null {
  const v = value.trim()
  if (!v) return null
  // 2024-05-23T14:30:00-03:00
  if (v.includes("T") || v.includes("-")) {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }
  // 20240523143000
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/)
  if (m) {
    const [, y, mo, d, h, mi, s] = m
    return new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}`).toISOString()
  }
  return null
}

function parseMoney(value: string): number | null {
  const n = parseFloat(value.replace(/\./g, "").replace(",", "."))
  return Number.isFinite(n) ? n : null
}

function extractPipeParam(raw: string): string[] | null {
  try {
    const url = new URL(raw.trim())
    const p = url.searchParams.get("p")
    if (p) return p.split("|")
  } catch {
    // não é URL
  }
  const match = raw.match(/(\d{44}\|[^|\s]+(?:\|[^|\s]+)*)/)
  if (match) return match[1].split("|")
  if (raw.includes("|") && /\d{44}/.test(raw)) return raw.split("|")
  return null
}

export function parseNfeQr(raw: string): NfeQrParsed {
  const trimmed = raw.trim()
  const keyMatch = trimmed.match(/\d{44}/)
  const accessKey = keyMatch?.[0] ?? null
  const pipeParams = extractPipeParam(trimmed) ?? []

  let consultationUrl: string | null = null
  try {
    const url = new URL(trimmed)
    consultationUrl = url.toString()
  } catch {
    consultationUrl = null
  }

  let storeCnpj = accessKey ? cnpjFromAccessKey(accessKey) : null
  let purchaseDate: string | null = null
  let totalAmount: number | null = null

  for (const param of pipeParams) {
    if (!purchaseDate && (/^\d{4}-\d{2}/.test(param) || /^\d{12,14}$/.test(param.replace(/\D/g, "")))) {
      purchaseDate = parseDhEmi(param)
    }
  }
  const dhIdx = pipeParams.findIndex(
    (p) => parseDhEmi(p) !== null && p.replace(/\D/g, "").length >= 12
  )
  if (dhIdx >= 0 && pipeParams[dhIdx + 1]) {
    const maybeTotal = parseMoney(pipeParams[dhIdx + 1])
    if (maybeTotal != null && maybeTotal > 0) totalAmount = maybeTotal
  }

  let storeHint: string | null = null
  if (accessKey) {
    const uf = UF_NAMES[accessKey.slice(0, 2)] ?? accessKey.slice(0, 2)
    storeHint = uf
  }
  try {
    const url = new URL(trimmed)
    const host = url.hostname.replace(/^www\./, "")
    storeHint = host.split(".")[0]?.toUpperCase() ?? storeHint
  } catch {
    // ignore
  }

  return {
    raw: trimmed,
    consultationUrl,
    accessKey,
    storeCnpj,
    purchaseDate,
    totalAmount,
    storeHint,
    pipeParams,
  }
}

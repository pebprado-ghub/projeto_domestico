import * as cheerio from "cheerio"
import { cnpjFromAccessKey, formatCnpj, parseNfeQr, type NfeQrParsed } from "@/lib/nfe-qr"

export interface NfeCupomItem {
  description: string
  quantity: number
  unitPrice: number | null
  lineTotal: number
  discountAmount: number
  barcode: string | null
}

export interface NfeCupomData {
  source: "consulta" | "qr_only"
  storeName: string | null
  storeCnpj: string | null
  purchaseDate: string | null
  totalAmount: number | null
  discountAmount: number
  items: NfeCupomItem[]
  warnings: string[]
}

function parseBrMoney(text: string): number {
  const cleaned = text.replace(/[^\d,.-]/g, "").trim()
  if (!cleaned) return 0
  const signal = cleaned.startsWith("-") ? -1 : 1
  const abs = cleaned.replace("-", "")
  if (abs.includes(",")) {
    return signal * parseFloat(abs.replace(/\./g, "").replace(",", ".")) || 0
  }
  return signal * (parseFloat(abs) || 0)
}

function normalizeBarcode(code: string | null | undefined): string | null {
  if (!code) return null
  const c = code.replace(/\D/g, "")
  if (!c || c === "0" || /^0+$/.test(c)) return null
  if (code.toLowerCase().includes("sem gtin")) return null
  return c.length >= 8 ? c : null
}

function extractCnpjFromHtml(html: string): string | null {
  const patterns = [
    /CNPJ[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
    /CNPJ[:\s]*(\d{14})/i,
  ]
  for (const p of patterns) {
    const m = html.match(p)
    if (m?.[1]) {
      return m[1].includes(".") ? m[1] : formatCnpj(m[1])
    }
  }
  return null
}

function extractStoreName($: cheerio.CheerioAPI): string | null {
  const selectors = [
    "#u20", ".txtTopo", ".txtCenter .txtTopo",
    "div:contains('Razão Social')", "label:contains('Razão Social')",
  ]
  for (const sel of selectors) {
    const el = $(sel).first()
    if (el.length) {
      const t = el.text().replace(/Razão Social/gi, "").trim()
      if (t.length > 2 && t.length < 120) return t
    }
  }
  const emitente = $("text:contains('EMITENTE')").first()
  if (emitente.length) {
    const block = emitente.parent().text()
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean)
    if (lines[1]) return lines[1]
  }
  return null
}

function extractDateFromHtml(html: string): string | null {
  const m = html.match(
    /Emissão[:\s]*(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})/i
  )
  if (m) {
    const [_, d, t] = m
    const [dd, mm, yyyy] = d.split("/")
    return new Date(`${yyyy}-${mm}-${dd}T${t}`).toISOString()
  }
  const m2 = html.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})/)
  if (m2) {
    const [_, d, t] = m2
    const [dd, mm, yyyy] = d.split("/")
    return new Date(`${yyyy}-${mm}-${dd}T${t}`).toISOString()
  }
  return null
}

function parseItemsFromTables($: cheerio.CheerioAPI): NfeCupomItem[] {
  const items: NfeCupomItem[] = []

  $("table").each((_, table) => {
    const $table = $(table)
    const headerText = $table.find("th, thead td").text().toLowerCase()
    if (
      !headerText.includes("produto") &&
      !headerText.includes("descri") &&
      !headerText.includes("item")
    ) {
      return
    }

    $table.find("tbody tr, tr").each((__, row) => {
      const cells = $(row)
        .find("td")
        .map((_, td) => $(td).text().trim())
        .get()
        .filter(Boolean)

      if (cells.length < 2) return
      const joined = cells.join(" ").toLowerCase()
      if (joined.includes("total") && joined.includes("geral")) return
      if (joined.includes("forma de pagamento")) return

      let description = cells[0]
      let quantity = 1
      let unitPrice: number | null = null
      let lineTotal = 0
      let discountAmount = 0
      let barcode: string | null = null

      if (cells.length >= 4) {
        description = cells[0]
        quantity = parseBrMoney(cells[1]) || 1
        unitPrice = parseBrMoney(cells[2])
        lineTotal = parseBrMoney(cells[cells.length - 1])
      } else if (cells.length === 3) {
        description = cells[0]
        quantity = parseBrMoney(cells[1]) || 1
        lineTotal = parseBrMoney(cells[2])
      } else if (cells.length === 2) {
        description = cells[0]
        lineTotal = parseBrMoney(cells[1])
      }

      const codeMatch = description.match(/\((\d{8,14})\)\s*$/)
      if (codeMatch) {
        barcode = normalizeBarcode(codeMatch[1])
        description = description.replace(/\(\d{8,14}\)\s*$/, "").trim()
      }

      const descLower = description.toLowerCase()
      if (descLower.includes("desconto") && !descLower.includes("total")) {
        discountAmount = Math.abs(lineTotal || parseBrMoney(cells[cells.length - 1]))
        return
      }

      if (!description || description.length < 2) return
      if (lineTotal <= 0 && !unitPrice) return

      if (lineTotal <= 0 && unitPrice) lineTotal = unitPrice * quantity

      items.push({
        description,
        quantity,
        unitPrice,
        lineTotal: lineTotal || (unitPrice ?? 0) * quantity,
        discountAmount,
        barcode,
      })
    })
  })

  return items
}

function extractTotalDiscount($: cheerio.CheerioAPI, html: string): number {
  let total = 0
  const patterns = [
    /desconto[s]?[:\s]*R\$\s*([\d.,]+)/gi,
    /valor\s+dos\s+descontos[:\s]*R\$\s*([\d.,]+)/gi,
    /v\.?\s*desc\.?[:\s]*R\$\s*([\d.,]+)/gi,
  ]
  for (const p of patterns) {
    let m: RegExpExecArray | null
    while ((m = p.exec(html)) !== null) {
      total += parseBrMoney(m[1])
    }
  }

  $("td, th, span, div").each((_, el) => {
    const t = $(el).text().trim().toLowerCase()
    if (t.includes("desconto") && !t.includes("item")) {
      const next = $(el).next().text()
      const val = parseBrMoney(next || t)
      if (val > 0) total = Math.max(total, val)
    }
  })

  return total
}

async function fetchConsultaHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`Consulta NFC-e retornou HTTP ${res.status}`)
  return res.text()
}

function mergeQrBasics(parsed: NfeQrParsed, data: NfeCupomData): NfeCupomData {
  return {
    ...data,
    storeCnpj: data.storeCnpj ?? parsed.storeCnpj,
    purchaseDate: data.purchaseDate ?? parsed.purchaseDate,
    totalAmount: data.totalAmount ?? parsed.totalAmount,
  }
}

export async function consultarCupomFiscal(qrRaw: string): Promise<NfeCupomData> {
  const parsed = parseNfeQr(qrRaw)
  const warnings: string[] = []

  const base: NfeCupomData = {
    source: "qr_only",
    storeName: null,
    storeCnpj: parsed.storeCnpj,
    purchaseDate: parsed.purchaseDate,
    totalAmount: parsed.totalAmount,
    discountAmount: 0,
    items: [],
    warnings,
  }

  const url = parsed.consultationUrl
  if (!url) {
    warnings.push(
      "Não foi possível consultar os itens online. Use o QR completo do cupom ou adicione produtos manualmente."
    )
    return base
  }

  try {
    const html = await fetchConsultaHtml(url)
    const $ = cheerio.load(html)

    const storeName = extractStoreName($)
    const storeCnpj =
      extractCnpjFromHtml(html) ??
      (parsed.accessKey ? cnpjFromAccessKey(parsed.accessKey) : null)
    const purchaseDate = extractDateFromHtml(html) ?? parsed.purchaseDate
    let items = parseItemsFromTables($)

  const lineDiscounts = items.reduce((s, i) => s + i.discountAmount, 0)
    let discountAmount = extractTotalDiscount($, html)
    if (discountAmount === 0 && lineDiscounts > 0) discountAmount = lineDiscounts

    // Remove linhas que são só desconto agregado
    items = items.filter(
      (i) => !i.description.toLowerCase().match(/^desconto\s+(sobre|total|item)/)
    )

    let totalAmount = parsed.totalAmount
    const totalMatch = html.match(/Valor\s+a\s+pagar[:\s]*R\$\s*([\d.,]+)/i)
    if (totalMatch) totalAmount = parseBrMoney(totalMatch[1])

    if (items.length === 0) {
      warnings.push(
        "Cupom lido, mas os itens não foram encontrados na página da SEFAZ. Confira o estado/portal ou adicione os produtos manualmente."
      )
    }

    return mergeQrBasics(parsed, {
      source: items.length > 0 ? "consulta" : "qr_only",
      storeName,
      storeCnpj,
      purchaseDate,
      totalAmount,
      discountAmount,
      items,
      warnings,
    })
  } catch (e) {
    warnings.push(
      e instanceof Error
        ? `Consulta indisponível: ${e.message}`
        : "Não foi possível consultar o cupom na SEFAZ."
    )
    return mergeQrBasics(parsed, base)
  }
}

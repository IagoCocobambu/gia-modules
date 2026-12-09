// Texto de uma fatura em PDF, em linhas, e as funções que os modelos usam para achar os
// campos. Tudo puro (sem DOM nem rede): roda no navegador e no teste dos modelos
// (`npm run modelos`).

/** Um pedaço de texto do PDF, com a posição na página (origem embaixo, à esquerda). */
export interface PedacoDeTexto {
  str: string
  x: number
  y: number
  width: number
}

/** O texto de um PDF como os modelos leem. */
export interface TextoDaFatura {
  /**
   * Uma linha por altura na página, de cima para baixo, página após página. Pedaços da mesma
   * linha separados por ` | ` quando há um espaço largo entre eles (colunas), ou por um espaço.
   */
  linhas: string[]
  /** As linhas juntas com `\n`. */
  texto: string
  /** Quem gerou o PDF (metadados `Producer` e `Creator`), para reconhecer digitalização. */
  produtor: string
  paginas: number
}

/** Diferença de altura (em pontos) até a qual dois pedaços ficam na mesma linha. */
const MESMA_LINHA = 2.5
/** Espaço (em pontos) a partir do qual dois pedaços da linha são colunas diferentes. */
const NOVA_COLUNA = 6

/** Monta as linhas de uma página a partir dos pedaços de texto. */
export function linhasDaPagina(pedacos: PedacoDeTexto[]): string[] {
  const itens = pedacos.filter((p) => p.str.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x)
  const grupos: { y: number; itens: PedacoDeTexto[] }[] = []
  for (const it of itens) {
    const g = grupos.find((g) => Math.abs(g.y - it.y) <= MESMA_LINHA)
    if (g) g.itens.push(it)
    else grupos.push({ y: it.y, itens: [it] })
  }
  grupos.sort((a, b) => b.y - a.y)
  return grupos.map((g) => {
    g.itens.sort((a, b) => a.x - b.x)
    let linha = ''
    let fim: number | null = null
    for (const it of g.itens) {
      if (fim !== null) linha += it.x - fim > NOVA_COLUNA ? ' | ' : ' '
      linha += it.str.trim()
      fim = it.x + it.width
    }
    return linha
  })
}

// ── Números, datas e meses ─────────────────────────────────────────────────

/** `1.234,56` → 1234.56; `27748.32` (ponto decimal) também. Inválido → `null`. */
export function numeroBR(t: string | undefined | null): number | null {
  if (!t) return null
  const s = t.replace(/[^\d.,-]/g, '')
  if (!/\d/.test(s)) return null
  let n: number
  if (s.includes(',')) n = Number(s.replace(/\./g, '').replace(',', '.'))
  // Só pontos: um ponto seguido de 3 dígitos no fim é milhar (`4.413`), senão é decimal.
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) n = Number(s.replace(/\./g, ''))
  else n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** `22.07.2026`, `22/07/2026` ou `22-07-2026` → `2026-07-22`. Data impossível → `null`. */
export function dataBR(t: string | undefined | null): string | null {
  const m = /(\d{2})[./-](\d{2})[./-](\d{4})/.exec(t ?? '')
  if (!m) return null
  const [, d, mm, a] = m
  const dt = new Date(Date.UTC(+a, +mm - 1, +d))
  if (dt.getUTCFullYear() !== +a || dt.getUTCMonth() !== +mm - 1 || dt.getUTCDate() !== +d)
    return null
  return `${a}-${mm}-${d}`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** `jul/2026`, `JUL/26`, `07/2026` ou `06-2026` → `2026-07`. */
export function mesBR(t: string | undefined | null): string | null {
  const s = (t ?? '').trim().toLowerCase()
  let m = /\b([a-zç]{3})[a-zç]*\s*[/-]\s*(\d{4}|\d{2})\b/.exec(s)
  if (m) {
    const i = MESES.indexOf(m[1])
    if (i < 0) return null
    const ano = m[2].length === 2 ? `20${m[2]}` : m[2]
    return `${ano}-${String(i + 1).padStart(2, '0')}`
  }
  m = /\b(\d{2})\s*[/-]\s*(\d{4})\b/.exec(s)
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${m[1]}`
  return null
}

/** O mês (`AAAA-MM`) de uma data `AAAA-MM-DD`. */
export const mesDaData = (d: string | null): string | null => (d ? d.slice(0, 7) : null)

/** Dias entre duas datas `AAAA-MM-DD`. */
export function diasEntre(inicio: string, fim: string): number {
  return Math.round(
    (Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000
  )
}

/** Diferença de leituras do medidor: tem de bater (só o arredondamento da 3ª casa). */
export const mesmaLeitura = (a: number, b: number): boolean => Math.abs(a - b) < 0.0015

/**
 * `a` e `b` iguais com tolerância relativa (padrão 0,5%) — para contas com arredondamento
 * da fatura (consumo × tarifa = valor). Diferença de leituras usa `mesmaLeitura`.
 */
export function quase(a: number, b: number, tolerancia = 0.005): boolean {
  return Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * tolerancia)
}

// ── Busca nas linhas ───────────────────────────────────────────────────────

/** Separa a linha nas colunas (` | `). */
export const colunas = (linha: string): string[] => linha.split(' | ').map((c) => c.trim())

/** Índice da primeira linha que casa com `re`, a partir de `desde`. */
export function acharLinha(t: TextoDaFatura, re: RegExp, desde = 0): number {
  for (let i = desde; i < t.linhas.length; i++) if (re.test(t.linhas[i])) return i
  return -1
}

/** O 1º grupo de `re` no texto todo (`null` se não casar). */
export function grupo(t: TextoDaFatura, re: RegExp, n = 1): string | null {
  return re.exec(t.texto)?.[n] ?? null
}

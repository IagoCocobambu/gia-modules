// Trecho de dashboard-contas/src/formato.ts (gráficos — padrão 16 do AGENTS.md da raiz; Q-01 ao SDK):
// só as duas funções que o `CartaoKpi` usa, iguais às de lá. O resto do arquivo depende do
// catálogo de contas do Dashboard de Contas e não serve aqui. Cópia — não altere.

const FMT_DUAS = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const FMT_UMA = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export const TRACO = '—'

function ok(v: number | null | undefined): v is number {
  return v != null && Number.isFinite(v)
}

function comSinal(v: number, texto: string): string {
  if (v > 0) return `+${texto}`
  if (v < 0) return `−${texto.replace('-', '')}`
  return texto
}

/** Diferença de percentuais, em pontos: 0,013 → `+1,30 p.p.`. */
export function fmtPontos(v: number | null | undefined, comUnidade = true): string {
  if (!ok(v)) return TRACO
  const t = comSinal(v, FMT_DUAS.format(Math.abs(v * 100)))
  return comUnidade ? `${t} p.p.` : t
}

/** Variação relativa: 0,0745 → `+7,5%`. */
export function fmtVariacao(v: number | null | undefined): string {
  if (!ok(v)) return TRACO
  return `${comSinal(v, FMT_UMA.format(Math.abs(v * 100)))}%`
}

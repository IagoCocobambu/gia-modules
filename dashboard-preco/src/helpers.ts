/** Mesmo `label` do `module.ts`: vai no título e no nome do arquivo exportado. */
export const NOME_MODULO = 'Dashboard de Preço'

const FUSO_SP = 'America/Sao_Paulo'

/** Mês corrente em São Paulo, `AAAA-MM`. */
export function mesAtualSp(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_SP,
    year: 'numeric',
    month: '2-digit',
  }).format(new Date())
}

/** O período com que a tela abre: de janeiro do ano corrente até o mês corrente. */
export function periodoInicial(): { de: string; ate: string } {
  const ate = mesAtualSp()
  return { de: `${ate.slice(0, 4)}-01`, ate }
}

/** `2026-03` → `03/2026`. */
export function formatMes(mes: string): string {
  const [a, m] = mes.split('-')
  return `${m}/${a}`
}

/** O período por extenso curto: `01/2026 a 10/2026` (ou só `10/2026`). */
export function formatPeriodo(de: string, ate: string): string {
  return de === ate ? formatMes(de) : `${formatMes(de)} a ${formatMes(ate)}`
}

const BRL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** `R$ 1.234,56` */
export function formatMoeda(v: number): string {
  return `R$ ${BRL.format(v)}`
}

const CURTO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Valor curto para rótulo: `R$ 1,56 bi`, `R$ 31,5 mi`, `R$ 450,3 mil`, `R$ 820,00`. */
export function formatMoedaCurta(v: number): string {
  const a = Math.abs(v)
  if (a >= 1e9) return `R$ ${(v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} bi`
  if (a >= 1e6) return `R$ ${CURTO.format(v / 1e6)} mi`
  if (a >= 1e3) return `R$ ${CURTO.format(v / 1e3)} mil`
  return formatMoeda(v)
}

/** Quantidade sem casas (`614.512`). */
export function formatQuantidade(v: number): string {
  return INTEIRO.format(v)
}

/** Unidade do item como aparece ao lado da quantidade (`kg`, `un`, `L`…). */
export function formatUnidade(medida: string): string {
  const u = medida.trim()
  if (!u) return ''
  if (/^kg$/i.test(u)) return 'kg'
  if (/^(und|unidade|un)$/i.test(u)) return 'un'
  if (/^l$/i.test(u)) return 'L'
  if (/^bdj$/i.test(u)) return 'bdj'
  return u
}

/** Formato do Excel para valor em dinheiro, com o `R$`. */
export const FORMATO_MOEDA_EXCEL = '"R$" #,##0.00;-"R$" #,##0.00'

const PCT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * `0,0537` → `5,37%`. Um formatador só, criado uma vez: `toLocaleString` com opções cria um a
 * cada chamada, e a aba Por índice com todos os índices marcados formata milhares de números
 * (2,6 s só nisso, medido em 04/12/2026).
 */
export function formatPercentual(fracao: number | null): string {
  if (fracao === null) return '—'
  return `${PCT.format(fracao * 100)}%`
}

/** As operações escolhidas por extenso, para o Excel: todas, até 3 nomes ou a contagem. */
export function descreverOperacoes(
  escolhidas: Array<{ nome: string }>,
  todasDeVerdade: boolean
): string {
  const n = escolhidas.length
  if (todasDeVerdade) return `todas as operações (${n.toLocaleString('pt-BR')})`
  if (n <= 3) return escolhidas.map((o) => o.nome).join(', ')
  return `${n.toLocaleString('pt-BR')} operações`
}

/** A loja de teste da tecnologia (999): não entra no "Selecionar todas" das operações. */
export function ehDeTeste(o: { nome: string }): boolean {
  const ponto = o.nome.indexOf('.')
  return (ponto < 0 ? o.nome : o.nome.slice(0, ponto)).trim() === '999'
}

/** O consumo por R$ 1 mi faturado, com uma casa: `644,6`. */
export function formatConsumo(v: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

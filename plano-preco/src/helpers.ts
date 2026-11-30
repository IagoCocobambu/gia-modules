import type { Aba, Categoria, ItemConsolidado, LinhaConsolidado } from './types'

/** Mesmo `label` do `module.ts`: vai no título e no nome do arquivo exportado. */
export const NOME_MODULO = 'Plano de Preço'

const FUSO_SP = 'America/Sao_Paulo'

/** Mês corrente em São Paulo, `AAAA-MM`. */
export function mesAtualSp(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_SP,
    year: 'numeric',
    month: '2-digit',
  }).format(new Date())
}

/** `AAAA-MM` somado de `n` meses (negativo volta). */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/** Os atalhos do período (proposta C de docs/artefatos/periodo-propostas.html). */
export type Atalho = 'ano' | 'tres' | 'ultimo'

export const ATALHOS: ReadonlyArray<{ value: Atalho; label: string }> = [
  { value: 'ano', label: 'Este ano' },
  { value: 'tres', label: 'Últimos 3 meses' },
  { value: 'ultimo', label: 'Último mês' },
]

/**
 * O período de cada atalho, contado do mês corrente (São Paulo). O DW carrega o mês
 * fechado, então os atalhos terminam no mês ANTERIOR ao corrente:
 * - Este ano: de janeiro até o mês anterior (em janeiro, só janeiro);
 * - Últimos 3 meses: os 3 meses que terminam no mês anterior;
 * - Último mês: o mês anterior.
 */
export function periodoDoAtalho(
  atalho: Atalho,
  hoje: string = mesAtualSp()
): { de: string; ate: string } {
  const anterior = somarMeses(hoje, -1)
  if (atalho === 'ultimo') return { de: anterior, ate: anterior }
  if (atalho === 'tres') return { de: somarMeses(anterior, -2), ate: anterior }
  const de = `${hoje.slice(0, 4)}-01`
  return { de, ate: anterior >= de ? anterior : de }
}

/** O atalho que dá exatamente este período, ou `null` (personalizado). */
export function atalhoDoPeriodo(periodo: { de: string; ate: string }): Atalho | null {
  const achado = ATALHOS.find((a) => {
    const p = periodoDoAtalho(a.value)
    return p.de === periodo.de && p.ate === periodo.ate
  })
  return achado?.value ?? null
}

/** O período com que a tela abre: o atalho Este ano. */
export function periodoInicial(): { de: string; ate: string } {
  return periodoDoAtalho('ano')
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

/** Valor curto para rótulo: `R$ 31,5 mi`, `R$ 450,3 mil`, `R$ 820,00`. */
export function formatMoedaCurta(v: number): string {
  const a = Math.abs(v)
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

/** `1 CAMARÃO` com o nome em maiúsculas, como no DW. */
export function nomeDaCategoria(c: Pick<Categoria, 'num' | 'nome'>): string {
  return [c.num, c.nome].filter(Boolean).join(' ')
}

/** O nome do item como aparece na tabela: `1.1 MIX 26-50`. */
export function nomeDoItem(i: Pick<ItemConsolidado, 'indice' | 'descricao'>): string {
  return [i.indice, i.descricao].filter(Boolean).join(' ')
}

/** Os itens agrupados pela categoria, na ordem em que chegam (a do handler). */
export function agruparPorCategoria(itens: ItemConsolidado[]): Categoria[] {
  const porNum = new Map<string, Categoria>()
  for (const i of itens) {
    let c = porNum.get(i.categoria)
    if (!c) {
      c = { num: i.categoria, nome: i.categoriaNome, itens: [], gasto: 0 }
      porNum.set(i.categoria, c)
    }
    c.itens.push(i)
    c.gasto += i.gasto
  }
  return [...porNum.values()]
}

/** Coluna pela qual a tabela ordena os itens dentro de cada categoria. */
export type ColunaOrdenavel =
  'item' | 'melhor' | 'lojaMelhor' | 'pior' | 'lojaPior' | 'medio' | 'quantidade' | 'gasto'

/** O valor do item na coluna, para ordenar. */
function valorParaOrdenar(i: ItemConsolidado, coluna: ColunaOrdenavel): number | string | null {
  switch (coluna) {
    case 'item':
      return null // a ordem natural (a do handler, pela numeração)
    case 'lojaMelhor':
      return i.lojaMelhor
    case 'lojaPior':
      return i.lojaPior
    default:
      return i[coluna]
  }
}

/**
 * Ordena os itens de UMA categoria pela coluna (a árvore ordena as filhas dentro de cada
 * grupo, sem misturar os grupos — `sorting` controlado do DataReport). Vazio vai para o fim
 * nos dois sentidos.
 */
export function ordenarItens(
  itens: ItemConsolidado[],
  coluna: ColunaOrdenavel | null,
  desc: boolean
): ItemConsolidado[] {
  if (!coluna || coluna === 'item') return desc ? [...itens].reverse() : itens
  return [...itens].sort((a, b) => {
    const va = valorParaOrdenar(a, coluna)
    const vb = valorParaOrdenar(b, coluna)
    if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1
    const d =
      typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb), 'pt-BR', { numeric: true })
    return desc ? -d : d
  })
}

/**
 * As linhas da árvore (R11): cada categoria e, quando aberta, os seus itens logo abaixo,
 * na ordem pedida.
 */
export function montarLinhas(
  categorias: Categoria[],
  fechadas: ReadonlySet<string>,
  coluna: ColunaOrdenavel | null,
  desc: boolean
): LinhaConsolidado[] {
  const linhas: LinhaConsolidado[] = []
  for (const c of categorias) {
    const aberta = !fechadas.has(c.num)
    linhas.push({ tipo: 'categoria', id: `c:${c.num}`, categoria: c, aberta })
    if (aberta)
      for (const item of ordenarItens(c.itens, coluna, desc))
        linhas.push({ tipo: 'item', id: `i:${c.num}|${nomeDoItem(item)}`, item })
  }
  return linhas
}

/**
 * Os itens a exportar das linhas que a tabela mostra (com busca e filtros): os itens à
 * vista e, de cada categoria FECHADA à vista, todos os itens dela (o DataReport pede as
 * folhas, inclusive as dos grupos fechados).
 */
export function itensParaExportar(linhas: LinhaConsolidado[]): ItemConsolidado[] {
  const itens: ItemConsolidado[] = []
  for (const l of linhas) {
    if (l.tipo === 'item') itens.push(l.item)
    else if (!l.aberta) itens.push(...l.categoria.itens)
  }
  return itens
}

/** `120 itens` / `1 item` */
export function quantosItens(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'item' : 'itens'}`
}

/** As abas da tela, na ordem do painel do Superset (docs/conceito.md §3). */
export const ABAS: ReadonlyArray<{ id: Aba; label: string }> = [
  { id: 'consolidado', label: 'Plano Consolidado' },
  { id: 'individual', label: 'Plano Individual' },
  { id: 'gasto-faturamento', label: 'Gasto vs. Faturamento' },
  { id: 'comparativo', label: 'Plano Comparativo' },
  { id: 'consumo', label: 'Análise de Consumo' },
  { id: 'marcas', label: 'Análise Marcas' },
  { id: 'grafico-lojas', label: 'Gráfico Comparativo (Lojas)' },
  { id: 'grafico-meses', label: 'Gráfico Comparativo (Meses)' },
  { id: 'tabela-comparativa', label: 'Tabela Comparativa' },
]

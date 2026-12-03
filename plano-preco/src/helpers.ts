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

// Os nomes na tela vão SEM o número do plano (pedido do usuário em 30/11/2026): o mesmo
// número é um produto no CB e outro na Vasto, e a coluna Marca já diz de que lista é o item.
// A ordem continua a do plano (o handler ordena pelo número), e o Excel leva o número numa
// coluna própria (“Nº no plano”).

/** `CAMARÃO` — o nome da categoria, em maiúsculas como no DW, sem o número. */
export function nomeDaCategoria(c: Pick<Categoria, 'nome'>): string {
  return c.nome
}

/** `MIX 26-50` — o nome do item como aparece na tabela, sem o número. */
export function nomeDoItem(i: Pick<ItemConsolidado, 'descricao'>): string {
  return i.descricao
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
  | 'item'
  | 'marca'
  | 'melhor'
  | 'lojaMelhor'
  | 'pior'
  | 'lojaPior'
  | 'medio'
  | 'quantidade'
  | 'gasto'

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
        linhas.push({ tipo: 'item', id: `i:${c.num}|${item.indice}|${item.descricao}`, item })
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
  { id: 'visao-geral', label: 'Visão geral' },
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

/**
 * Barras de rolagem finas e sempre visíveis para tudo que rola dentro da tela (a tabela,
 * a trilha das abas): ~4 px de barra, sem as setas de cima/baixo e sem sumir sozinhas.
 * Cópia da `ROLAGEM_FINA` do Plano de Adega (`plano-adega/src/colunas-do-plano.tsx`),
 * escolhida pelo usuário em 30/11/2026 — cópia, não altere. O `DataReport` do SDK não
 * aplica a `custom-scrollbar` do próprio SDK no corpo da tabela nem deixa pôr classe nele
 * (docs/questionamentos-sdk/Q-02). No Firefox, que não tem `::-webkit-scrollbar`, vale o
 * `scrollbar-width: thin`.
 */
export const ROLAGEM_FINA = [
  '[&_*::-webkit-scrollbar]:size-2',
  '[&_*::-webkit-scrollbar-button]:hidden',
  '[&_*::-webkit-scrollbar-track]:rounded-full',
  '[&_*::-webkit-scrollbar-track]:bg-border/40',
  '[&_*::-webkit-scrollbar-corner]:bg-transparent',
  '[&_*::-webkit-scrollbar-thumb]:rounded-full',
  '[&_*::-webkit-scrollbar-thumb]:border-2',
  '[&_*::-webkit-scrollbar-thumb]:border-solid',
  '[&_*::-webkit-scrollbar-thumb]:border-transparent',
  '[&_*::-webkit-scrollbar-thumb]:bg-clip-padding',
  '[&_*::-webkit-scrollbar-thumb]:bg-muted-foreground/45',
  '[&_*::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/70',
  '[@supports_not_selector(::-webkit-scrollbar)]:[&_*]:[scrollbar-width:thin]',
  '[@supports_not_selector(::-webkit-scrollbar)]:[&_*]:[scrollbar-color:color-mix(in_oklab,var(--color-muted-foreground)_45%,transparent)_transparent]',
].join(' ')

/** `0,0537` → `5,37%`. */
export function formatPercentual(fracao: number | null): string {
  if (fracao === null) return '—'
  return `${(fracao * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

/** `R$ 5.478.854` — moeda sem centavos, para as colunas de mês. */
export function formatMoedaInteira(v: number): string {
  return `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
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

/**
 * Os meses de forma curta, por ano: `["2026-01","2026-02","2026-04"]` → `01, 02 e 04/2026`;
 * três ou mais seguidos viram faixa: `01 a 04/2026`. Anos diferentes, separados por ` · `.
 */
export function formatMeses(meses: string[]): string {
  const porAno = new Map<string, number[]>()
  for (const m of meses) {
    const [ano, mes] = m.split('-')
    if (!ano || !mes) continue
    const lista = porAno.get(ano) ?? []
    lista.push(Number(mes))
    porAno.set(ano, lista)
  }
  const dd = (n: number) => String(n).padStart(2, '0')
  return [...porAno.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ano, lista]) => {
      const ms = [...new Set(lista)].sort((a, b) => a - b)
      const partes: string[] = []
      for (let i = 0; i < ms.length;) {
        let j = i
        while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++
        if (j - i >= 2) partes.push(`${dd(ms[i])} a ${dd(ms[j])}`)
        else for (let k = i; k <= j; k++) partes.push(dd(ms[k]))
        i = j + 1
      }
      const texto =
        partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]
      return `${texto}/${ano}`
    })
    .join(' · ')
}

/**
 * Em todas as abas, com a tabela estreita, o botão Exportar do DataReport fica só com o ícone (o rótulo continua
 * no `aria-label`), para a barra caber numa linha (pedido do usuário, 01/12/2026). O DataReport
 * não tem prop para isso: a regra esconde o texto do botão pela largura do invólucro.
 */
export const EXPORTAR_SO_ICONE =
  '@container @max-[58rem]:[&_button[aria-label=Exportar]_span:not(:has(svg))]:!hidden'

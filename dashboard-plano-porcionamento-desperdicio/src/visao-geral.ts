// As contas da Visão geral (conceito §11, proposta A de 14/12/2026), feitas na tela a partir do
// handler `visao-geral` — como no Dashboard de Manutenção (`src/visao-geral.ts` de lá):
//   - os números do período são de TODAS as lojas escolhidas;
//   - a VARIAÇÃO compara só a mesma loja no mesmo mês (o k-ésimo mês do período com o k-ésimo
//     da comparação): o plano chega loja a loja, e loja nova ou que ainda não entregou o mês
//     inflaria a variação. O loja-mês sem par fica fora dela, e a tela diz quantos;
//   - os percentuais seguem R1 (Σ Kg ÷ Σ liberado) e o preço, R2.
import { mesesDoPeriodo, SOMAS_ZERO } from './helpers'
import type {
  ItemDoDesperdicio,
  Meses,
  ModoDeComparacao,
  SomasPorcionamento,
  VisaoGeralDesperdicio,
  VisaoGeralPorcionamento,
} from './types'

/** AAAAMM + n meses (n pode ser negativo). */
export function somarMeses(chave: number, n: number): number {
  const total = Math.floor(chave / 100) * 12 + (chave % 100) - 1 + n
  return Math.floor(total / 12) * 100 + (total % 12) + 1
}

const texto = (k: number) => `${Math.floor(k / 100)}-${String(k % 100).padStart(2, '0')}`

/**
 * A janela da comparação, do mesmo tamanho do período: os mesmos meses do ano anterior, ou os
 * meses logo antes do período.
 */
export function janelaDeComparacao(periodo: Meses, modo: ModoDeComparacao): Meses {
  const meses = mesesDoPeriodo(periodo)
  const n = modo === 'ano' ? -12 : -meses.length
  return { de: texto(somarMeses(meses[0], n)), ate: texto(somarMeses(meses[meses.length - 1], n)) }
}

/** Os meses do período e os da comparação, na mesma ordem (o k-ésimo com o k-ésimo). */
function janelas(d: { periodo: { de: number; ate: number }; comparacao: { de: number } }) {
  const meses: number[] = []
  for (let k = d.periodo.de; k <= d.periodo.ate; k = somarMeses(k, 1)) meses.push(k)
  const comparacao = meses.map((_, i) => somarMeses(d.comparacao.de, i))
  return { meses, comparacao }
}

function somarEm(alvo: SomasPorcionamento, s: SomasPorcionamento) {
  alvo.liberado += s.liberado
  alvo.global += s.global
  alvo.real += s.real
  alvo.nobre += s.nobre
  alvo.secundario += s.secundario
  alvo.subproduto += s.subproduto
  alvo.compraVezesLiberado += s.compraVezesLiberado
  alvo.liberadoComPreco += s.liberadoComPreco
}

/** A variação relativa (0,07 = +7%); `null` sem base. */
export const variacao = (atual: number, anterior: number) =>
  anterior > 0 ? atual / anterior - 1 : null

/** A diferença de duas frações (pontos); `null` se faltar uma. */
export const diferenca = (a: number | null, b: number | null) =>
  a === null || b === null ? null : a - b

// ── Porcionamento ─────────────────────────────────────────────────────────

export interface ItemDoResumo {
  conta: string
  item: string
  somas: SomasPorcionamento
}

export interface ResumoPorcionamento {
  meses: number[]
  mesesComparacao: number[]
  /** Somas de cada mês do período e do mês correspondente da comparação. */
  porMes: SomasPorcionamento[]
  porMesComparacao: SomasPorcionamento[]
  /** Lojas com plano em cada mês do período. */
  lojasPorMes: number[]
  /**
   * Kg liberado de cada mês só nas lojas com plano também no mês da comparação — as mesmas da
   * variação — e quanto elas liberaram lá. `lojas` = quantas são.
   */
  mesmasPorMes: Array<{ lojas: number; atual: number; anterior: number }>
  periodo: SomasPorcionamento
  lojas: number
  /** Só os loja-mês com par, nas duas janelas. */
  mesmasAtual: SomasPorcionamento
  mesmasAnterior: SomasPorcionamento
  lojaMesNoPeriodo: number
  foraDaVariacao: number
  /** Os itens no período, do maior liberado para o menor. */
  itens: ItemDoResumo[]
  /** Cada loja no período: todos os itens e item a item. */
  porLoja: Map<number, { total: SomasPorcionamento; itens: Map<string, SomasPorcionamento> }>
}

export function resumirPorcionamento(d: VisaoGeralPorcionamento): ResumoPorcionamento {
  const { meses, comparacao } = janelas(d)
  const novo = () => ({ ...SOMAS_ZERO })
  const porMes = meses.map(novo)
  const porMesComparacao = meses.map(novo)
  const lojasPorMes = meses.map(() => 0)
  const mesmasPorMes = meses.map(() => ({ lojas: 0, atual: 0, anterior: 0 }))
  const periodo = novo()
  const mesmasAtual = novo()
  const mesmasAnterior = novo()
  const indice = new Map(meses.map((m, i) => [m, i]))
  const indiceComp = new Map(comparacao.map((m, i) => [m, i]))
  const daComparacao = new Map<string, SomasPorcionamento>()
  for (const l of d.lojaMes) {
    const i = indiceComp.get(l.mes)
    if (i === undefined) continue
    somarEm(porMesComparacao[i], l)
    daComparacao.set(`${l.loja}|${i}`, l)
  }
  const lojas = new Set<number>()
  let lojaMesNoPeriodo = 0
  let foraDaVariacao = 0
  for (const l of d.lojaMes) {
    const i = indice.get(l.mes)
    if (i === undefined) continue
    somarEm(porMes[i], l)
    somarEm(periodo, l)
    lojasPorMes[i] += 1
    lojas.add(l.loja)
    lojaMesNoPeriodo += 1
    const par = daComparacao.get(`${l.loja}|${i}`)
    if (par) {
      somarEm(mesmasAtual, l)
      somarEm(mesmasAnterior, par)
      mesmasPorMes[i].lojas += 1
      mesmasPorMes[i].atual += l.liberado
      mesmasPorMes[i].anterior += par.liberado
    } else foraDaVariacao += 1
  }
  const porItem = new Map<string, ItemDoResumo>()
  const porLoja: ResumoPorcionamento['porLoja'] = new Map()
  for (const l of d.lojaItem) {
    const it = porItem.get(l.item) ?? { conta: l.conta, item: l.item, somas: novo() }
    somarEm(it.somas, l)
    porItem.set(l.item, it)
    const lj = porLoja.get(l.loja) ?? { total: novo(), itens: new Map() }
    somarEm(lj.total, l)
    lj.itens.set(l.item, l)
    porLoja.set(l.loja, lj)
  }
  return {
    meses,
    mesesComparacao: comparacao,
    porMes,
    porMesComparacao,
    lojasPorMes,
    mesmasPorMes,
    periodo,
    lojas: lojas.size,
    mesmasAtual,
    mesmasAnterior,
    lojaMesNoPeriodo,
    foraDaVariacao,
    itens: [...porItem.values()].sort((a, b) => b.somas.liberado - a.somas.liberado),
    porLoja,
  }
}

// ── Desperdício ───────────────────────────────────────────────────────────

export interface ResumoDesperdicio {
  meses: number[]
  mesesComparacao: number[]
  porMes: number[]
  porMesComparacao: number[]
  lojasPorMes: number[]
  valor: number
  lojaMesNoPeriodo: number
  lojas: number
  mesmasAtual: number
  mesmasAnterior: number
  /** Loja-mês com par nas duas janelas (o "por loja, por mês" da variação). */
  pares: number
  foraDaVariacao: number
  /** Cada loja no período: o valor e os meses com desperdício. */
  porLoja: Map<number, { valor: number; meses: number }>
  /** Cada conta no período, com o valor de cada categoria. */
  contas: Array<{ conta: string; valor: number; categorias: Map<string, number> }>
  categorias: Array<{ categoria: string; valor: number }>
  itens: ItemDoDesperdicio[]
}

export function resumirDesperdicio(d: VisaoGeralDesperdicio): ResumoDesperdicio {
  const { meses, comparacao } = janelas(d)
  const porMes = meses.map(() => 0)
  const porMesComparacao = meses.map(() => 0)
  const lojasPorMes = meses.map(() => 0)
  const indice = new Map(meses.map((m, i) => [m, i]))
  const indiceComp = new Map(comparacao.map((m, i) => [m, i]))
  const daComparacao = new Map<string, number>()
  for (const l of d.lojaMes) {
    const i = indiceComp.get(l.mes)
    if (i === undefined) continue
    porMesComparacao[i] += l.valor
    daComparacao.set(`${l.loja}|${i}`, l.valor)
  }
  let valor = 0
  let mesmasAtual = 0
  let mesmasAnterior = 0
  let pares = 0
  let lojaMesNoPeriodo = 0
  const porLoja = new Map<number, { valor: number; meses: number }>()
  for (const l of d.lojaMes) {
    const i = indice.get(l.mes)
    if (i === undefined) continue
    porMes[i] += l.valor
    lojasPorMes[i] += 1
    valor += l.valor
    lojaMesNoPeriodo += 1
    const lj = porLoja.get(l.loja) ?? { valor: 0, meses: 0 }
    lj.valor += l.valor
    lj.meses += 1
    porLoja.set(l.loja, lj)
    const par = daComparacao.get(`${l.loja}|${i}`)
    if (par !== undefined) {
      mesmasAtual += l.valor
      mesmasAnterior += par
      pares += 1
    }
  }
  const contas = new Map<
    string,
    { conta: string; valor: number; categorias: Map<string, number> }
  >()
  const categorias = new Map<string, number>()
  for (const it of d.itens) {
    const c = contas.get(it.conta) ?? { conta: it.conta, valor: 0, categorias: new Map() }
    c.valor += it.valor
    c.categorias.set(it.categoria, (c.categorias.get(it.categoria) ?? 0) + it.valor)
    contas.set(it.conta, c)
    categorias.set(it.categoria, (categorias.get(it.categoria) ?? 0) + it.valor)
  }
  return {
    meses,
    mesesComparacao: comparacao,
    porMes,
    porMesComparacao,
    lojasPorMes,
    valor,
    lojaMesNoPeriodo,
    lojas: porLoja.size,
    mesmasAtual,
    mesmasAnterior,
    pares,
    foraDaVariacao: lojaMesNoPeriodo - pares,
    porLoja,
    contas: [...contas.values()].sort((a, b) => b.valor - a.valor),
    categorias: [...categorias.entries()]
      .map(([categoria, v]) => ({ categoria, valor: v }))
      .sort((a, b) => b.valor - a.valor),
    itens: [...d.itens].sort((a, b) => b.valor - a.valor),
  }
}

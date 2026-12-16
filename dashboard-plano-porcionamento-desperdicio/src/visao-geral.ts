// As contas da Visão geral (conceito §11, proposta A de 14/12/2026), feitas na tela a partir do
// handler `visao-geral` — como no Dashboard de Manutenção (`src/visao-geral.ts` de lá):
//   - os números do período são de TODAS as lojas escolhidas;
//   - a VARIAÇÃO compara só a mesma loja no mesmo mês (o k-ésimo mês do período com o k-ésimo
//     da comparação): o plano chega loja a loja, e loja nova ou que ainda não entregou o mês
//     inflaria a variação. O loja-mês sem par fica fora dela, e a tela diz quantos;
//   - o MÊS EM ANDAMENTO também fica fora da variação (decisão do usuário de 15/12/2026): contra
//     um mês inteiro, ele mostraria uma queda que não existe. Os números continuam com ele;
//   - os percentuais seguem R1 (Σ Kg ÷ Σ liberado) e o preço, R2.
import { MINIMO_DO_VOLUME } from './comparativos'
import { mesesDoPeriodo, percentual, SOMAS_ZERO } from './helpers'
import { FATOR_DO_MES, limitesDasJanelas, MESES_PARA_A_MEDIANA } from './validacoes'
import type {
  ItemDoDesperdicio,
  LojaItemPorcionamento,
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

/** O que a variação compara: os meses já terminados e o par de cada um na comparação. */
export interface MesesDaVariacao {
  /** Um por mês do período: já terminou? */
  terminados: boolean[]
  /** Os meses da comparação que entram na variação. */
  mesesDaVariacao: number[]
  /** Loja-mês dos meses terminados, e quantos deles não têm o mês da comparação. */
  lojaMesDaVariacao: number
  foraDaVariacao: number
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

export interface ResumoPorcionamento extends MesesDaVariacao {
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
  /** Só os loja-mês com par, nos meses terminados das duas janelas. */
  mesmasAtual: SomasPorcionamento
  mesmasAnterior: SomasPorcionamento
  lojaMesNoPeriodo: number
  /** Os itens no período, do maior liberado para o menor. */
  itens: ItemDoResumo[]
  /** Cada loja no período: todos os itens e item a item. */
  porLoja: Map<number, { total: SomasPorcionamento; itens: Map<string, LojaItemPorcionamento> }>
}

export function resumirPorcionamento(
  d: VisaoGeralPorcionamento,
  mesAtual: number
): ResumoPorcionamento {
  const { meses, comparacao } = janelas(d)
  const terminados = meses.map((m) => m < mesAtual)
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
  let lojaMesDaVariacao = 0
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
    if (terminados[i]) {
      lojaMesDaVariacao += 1
      if (par) {
        somarEm(mesmasAtual, l)
        somarEm(mesmasAnterior, par)
      } else foraDaVariacao += 1
    }
    if (par) {
      mesmasPorMes[i].lojas += 1
      mesmasPorMes[i].atual += l.liberado
      mesmasPorMes[i].anterior += par.liberado
    }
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
    terminados,
    mesesDaVariacao: comparacao.filter((_, i) => terminados[i]),
    lojaMesDaVariacao,
    foraDaVariacao,
    itens: [...porItem.values()].sort((a, b) => b.somas.liberado - a.somas.liberado),
    porLoja,
  }
}

/** Uma loja no cartão Aproveitamento real por loja. */
export interface LojaNoAproveitamento {
  loja: number
  somas: SomasPorcionamento
  /** Aproveitamento Real no período (fração). */
  valor: number
  /** Um por mês do período; `null` = sem plano no mês, ou mês a conferir. */
  porMes: Array<number | null>
  /** Meses com aproveitamento de 0% ou acima de 100% (AAAAMM): ficam fora da linha dos meses. */
  mesesAConferir: number[]
}

export interface AproveitamentoPorLoja {
  /** As lojas que se comparam, da pior para a melhor. */
  lojas: LojaNoAproveitamento[]
  /** Liberaram menos que `minimoKg`. */
  poucoVolume: LojaNoAproveitamento[]
  /** Aproveitamento de 0% ou acima de 100%: lançamento a conferir. */
  aConferir: LojaNoAproveitamento[]
  /** 10% do Kg liberado médio por loja. */
  minimoKg: number
}

/**
 * O Aproveitamento Real de cada loja, com todos os itens (`item` vazio) ou só o escolhido
 * (conceito §18). Pouco volume e aproveitamento impossível ficam fora da comparação, como no
 * Melhor e no Pior dos Comparativos e na aba Por índice (PI5).
 */
export function aproveitamentoPorLoja(r: ResumoPorcionamento, item: string): AproveitamentoPorLoja {
  const impossivel = (v: number) => v <= 0 || v > 1 + 1e-9
  const linhas: LojaNoAproveitamento[] = []
  for (const [loja, l] of r.porLoja) {
    const doItem = item ? l.itens.get(item) : undefined
    const somas = item ? doItem : l.total
    const valor = somas ? percentual(somas, 'real') : null
    if (!somas || valor === null) continue
    const meses = new Map<number, { liberado: number; real: number }>()
    for (const i of item ? [doItem!] : l.itens.values())
      for (const [mes, liberado, real] of i.meses) {
        const s = meses.get(mes) ?? { liberado: 0, real: 0 }
        s.liberado += liberado
        s.real += real
        meses.set(mes, s)
      }
    const mesesAConferir: number[] = []
    const porMes = r.meses.map((mes) => {
      const s = meses.get(mes)
      if (!s || s.liberado <= 0) return null
      const v = s.real / s.liberado
      if (!impossivel(v)) return v
      mesesAConferir.push(mes)
      return null
    })
    linhas.push({ loja, somas, valor, porMes, mesesAConferir })
  }
  const minimoKg =
    (MINIMO_DO_VOLUME * linhas.reduce((t, l) => t + l.somas.liberado, 0)) / (linhas.length || 1)
  const ordem = (a: LojaNoAproveitamento, b: LojaNoAproveitamento) =>
    a.valor - b.valor || a.loja - b.loja
  const aConferir = linhas.filter((l) => impossivel(l.valor)).sort(ordem)
  const resto = linhas.filter((l) => !impossivel(l.valor)).sort(ordem)
  return {
    lojas: resto.filter((l) => l.somas.liberado >= minimoKg),
    poucoVolume: resto.filter((l) => l.somas.liberado < minimoKg),
    aConferir,
    minimoKg,
  }
}

// ── Desperdício ───────────────────────────────────────────────────────────

export interface MesNaCurva {
  /** As lojas com o mês fora da curva (a regra da aba Validações), da maior para a menor. */
  fora: Array<{ loja: number; valor: number }>
  /** R$ das demais lojas no mês. */
  normal: number
  /** Só as lojas com o mês dentro da curva aqui E no mês da comparação. */
  mesmas: number
  lojasMesmas: Set<number>
  mesmasAtual: number
  mesmasAnterior: number
}

/**
 * Cada loja numa janela (período ou comparação): o valor por posição do mês e o limite do "Mês fora
 * da curva". A mediana é a dos meses da loja na própria janela, como na Validações; em período curto,
 * a das duas janelas juntas (`limitesDasJanelas`).
 */
function lojasNaJanela(
  lojaMes: VisaoGeralDesperdicio['lojaMes'],
  janela: number[],
  outra: number[]
) {
  const valores = valoresPorLoja(lojaMes, janela)
  const limites = limitesDasJanelas(valores, valoresPorLoja(lojaMes, outra))
  return new Map(
    [...valores].map(([loja, v]) => [loja, { valores: v, limite: limites.get(loja) ?? Infinity }])
  )
}

/** O valor de cada loja por posição do mês na janela. */
function valoresPorLoja(lojaMes: VisaoGeralDesperdicio['lojaMes'], janela: number[]) {
  const indice = new Map(janela.map((m, i) => [m, i]))
  const porLoja = new Map<number, Map<number, number>>()
  for (const l of lojaMes) {
    const i = indice.get(l.mes)
    if (i === undefined) continue
    porLoja.set(l.loja, (porLoja.get(l.loja) ?? new Map<number, number>()).set(i, l.valor))
  }
  return porLoja
}

/** Separa, em cada mês, as lojas com o mês fora da curva. */
function mesesNaCurva(
  lojaMes: VisaoGeralDesperdicio['lojaMes'],
  meses: number[],
  comparacao: number[]
): MesNaCurva[] {
  const atual = lojasNaJanela(lojaMes, meses, comparacao)
  const anterior = lojasNaJanela(lojaMes, comparacao, meses)
  return meses.map((_, i) => {
    const m: MesNaCurva = {
      fora: [],
      normal: 0,
      mesmas: 0,
      lojasMesmas: new Set(),
      mesmasAtual: 0,
      mesmasAnterior: 0,
    }
    for (const [loja, { valores, limite }] of atual) {
      const valor = valores.get(i)
      if (valor === undefined) continue
      if (valor > limite) {
        m.fora.push({ loja, valor })
        continue
      }
      m.normal += valor
      const comp = anterior.get(loja)
      const par = comp?.valores.get(i)
      if (!comp || par === undefined || par > comp.limite) continue
      m.mesmas += 1
      m.lojasMesmas.add(loja)
      m.mesmasAtual += valor
      m.mesmasAnterior += par
    }
    m.fora.sort((a, b) => b.valor - a.valor)
    return m
  })
}

/** Uma conta no cartão Desperdício por conta (conceito §21). */
export interface ContaDoDesperdicio {
  conta: string
  valor: number
  /** Um por mês do período. */
  porMes: number[]
  /** Nos meses terminados, só as lojas com o mês dentro da curva nas duas janelas. */
  mesmasAtual: number
  mesmasAnterior: number
  /** Quanto do valor veio de lojas com o mês fora da curva (a conferir). */
  foraDaCurva: number
}

/**
 * Cada conta no período, da maior para a menor. A variação usa as lojas do mês a mês
 * (`curvaPorMes`): a loja que não lançou a conta num dos dois meses conta como zero nele.
 */
function contasDoDesperdicio(
  d: VisaoGeralDesperdicio,
  meses: number[],
  comparacao: number[],
  terminados: boolean[],
  curva: MesNaCurva[]
): ContaDoDesperdicio[] {
  const contas = new Map<string, ContaDoDesperdicio>()
  const daConta = (conta: string) => {
    let c = contas.get(conta)
    if (!c) {
      c = {
        conta,
        valor: 0,
        porMes: meses.map(() => 0),
        mesmasAtual: 0,
        mesmasAnterior: 0,
        foraDaCurva: 0,
      }
      contas.set(conta, c)
    }
    return c
  }
  for (const it of d.itens) daConta(it.conta).valor += it.valor
  const indice = new Map(meses.map((m, i) => [m, i]))
  const indiceComp = new Map(comparacao.map((m, i) => [m, i]))
  const fora = curva.map((m) => new Set(m.fora.map((l) => l.loja)))
  for (const l of d.contaLoja)
    for (const [mes, valor] of l.meses) {
      const c = daConta(l.conta)
      const i = indice.get(mes)
      if (i !== undefined) {
        c.porMes[i] += valor
        if (fora[i].has(l.loja)) c.foraDaCurva += valor
        if (terminados[i] && curva[i].lojasMesmas.has(l.loja)) c.mesmasAtual += valor
      }
      const k = indiceComp.get(mes)
      if (k !== undefined && terminados[k] && curva[k].lojasMesmas.has(l.loja))
        c.mesmasAnterior += valor
    }
  return [...contas.values()].filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor)
}

export interface LojaNoDesperdicio {
  loja: number
  /** R$ por mês, só nos meses normais já terminados. */
  normal: number
  /** Quantos meses entraram em `normal`. */
  meses: number
  /** Todos os lançamentos do período. */
  total: number
  /** Um por mês já terminado; `null` sem plano ou fora da curva. */
  porMes: Array<number | null>
  /** Por mês, nos meses normais das duas janelas; `null` com poucos meses para comparar. */
  atual: number | null
  anterior: number | null
  mesesComparados: number
}

export interface DesperdicioPorLoja {
  /** Da que mais desperdiça para a que menos. */
  lojas: LojaNoDesperdicio[]
  /** Os meses fora da curva, do maior valor para o menor; `normal` é o R$ por mês da loja. */
  aConferir: Array<{ loja: number; mes: number; valor: number; normal: number }>
  /** Soma dos meses normais ÷ quantidade deles, nas lojas escolhidas. */
  media: number
  /** Os meses de `porMes`. */
  mesesDaLinha: number[]
  /** Meses em comum para a variação aparecer. */
  minimoDeMeses: number
}

/**
 * O cartão Desperdício por loja (conceito §22): quanto cada loja desperdiça num mês NORMAL e, à
 * parte, os meses fora da curva. O mês em andamento não entra na média (puxaria a loja para baixo),
 * a não ser para a loja que só tem ele.
 */
export function desperdicioPorLoja(
  lojaMes: VisaoGeralDesperdicio['lojaMes'],
  r: Pick<ResumoDesperdicio, 'meses' | 'mesesComparacao' | 'terminados'>
): DesperdicioPorLoja {
  const posicoes = r.meses.flatMap((_, i) => (r.terminados[i] ? [i] : []))
  const minimoDeMeses = Math.min(MESES_PARA_A_MEDIANA, Math.max(posicoes.length, 1))
  const anterior = lojasNaJanela(lojaMes, r.mesesComparacao, r.meses)
  const lojas: LojaNoDesperdicio[] = []
  const aConferir: DesperdicioPorLoja['aConferir'] = []
  const soma = (v: number[]) => v.reduce((t, x) => t + x, 0)
  for (const [loja, { valores, limite }] of lojasNaJanela(lojaMes, r.meses, r.mesesComparacao)) {
    const normais = [...valores].filter(([, v]) => v <= limite)
    const prontos = normais.filter(([i]) => r.terminados[i])
    const base = (prontos.length > 0 ? prontos : normais).map(([, v]) => v)
    // Em período curto, todos os meses da loja podem passar do limite: o normal é a mediana.
    const normal = base.length > 0 ? soma(base) / base.length : limite / FATOR_DO_MES
    for (const [i, valor] of valores)
      if (valor > limite) aConferir.push({ loja, mes: r.meses[i], valor, normal })
    const total = soma([...valores.values()])
    if (total <= 0 || base.length === 0) continue
    const comp = anterior.get(loja)
    const pares = prontos.flatMap(([i, v]) => {
      const par = comp?.valores.get(i)
      return comp && par !== undefined && par <= comp.limite ? [[v, par]] : []
    })
    const compara = pares.length >= minimoDeMeses
    lojas.push({
      loja,
      normal,
      meses: base.length,
      total,
      porMes: posicoes.map((i) => {
        const v = valores.get(i)
        return v === undefined || v > limite ? null : v
      }),
      atual: compara ? soma(pares.map(([v]) => v)) / pares.length : null,
      anterior: compara ? soma(pares.map(([, v]) => v)) / pares.length : null,
      mesesComparados: pares.length,
    })
  }
  const quantosMeses = soma(lojas.map((l) => l.meses))
  return {
    lojas: lojas.sort((a, b) => b.normal - a.normal || a.loja - b.loja),
    aConferir: aConferir.sort((a, b) => b.valor - a.valor),
    media: quantosMeses > 0 ? soma(lojas.map((l) => l.normal * l.meses)) / quantosMeses : 0,
    mesesDaLinha: posicoes.map((i) => r.meses[i]),
    minimoDeMeses,
  }
}

export interface ResumoDesperdicio extends MesesDaVariacao {
  meses: number[]
  mesesComparacao: number[]
  porMes: number[]
  porMesComparacao: number[]
  lojasPorMes: number[]
  /** O mês a mês sem as lojas com o mês fora da curva (conceito §20), um por mês do período. */
  curvaPorMes: MesNaCurva[]
  valor: number
  lojaMesNoPeriodo: number
  lojas: number
  /** Só os loja-mês com par, nos meses terminados das duas janelas. */
  mesmasAtual: number
  mesmasAnterior: number
  /** O R$ por loja-mês (com ou sem par) só nos meses terminados; `null` sem nenhum. */
  porLojaMesAtual: number | null
  porLojaMesAnterior: number | null
  /** As contas com desperdício no período, da maior para a menor. */
  contas: ContaDoDesperdicio[]
  itens: ItemDoDesperdicio[]
}

export function resumirDesperdicio(d: VisaoGeralDesperdicio, mesAtual: number): ResumoDesperdicio {
  const { meses, comparacao } = janelas(d)
  const terminados = meses.map((m) => m < mesAtual)
  const porMes = meses.map(() => 0)
  const porMesComparacao = meses.map(() => 0)
  const lojasPorMes = meses.map(() => 0)
  const indice = new Map(meses.map((m, i) => [m, i]))
  const indiceComp = new Map(comparacao.map((m, i) => [m, i]))
  const daComparacao = new Map<string, number>()
  let valorAnterior = 0
  let lojaMesAnterior = 0
  for (const l of d.lojaMes) {
    const i = indiceComp.get(l.mes)
    if (i === undefined) continue
    porMesComparacao[i] += l.valor
    if (terminados[i]) {
      valorAnterior += l.valor
      lojaMesAnterior += 1
    }
    daComparacao.set(`${l.loja}|${i}`, l.valor)
  }
  let valor = 0
  let mesmasAtual = 0
  let mesmasAnterior = 0
  let pares = 0
  let valorDaVariacao = 0
  let lojaMesDaVariacao = 0
  let lojaMesNoPeriodo = 0
  const lojas = new Set<number>()
  for (const l of d.lojaMes) {
    const i = indice.get(l.mes)
    if (i === undefined) continue
    porMes[i] += l.valor
    lojasPorMes[i] += 1
    valor += l.valor
    lojaMesNoPeriodo += 1
    lojas.add(l.loja)
    if (!terminados[i]) continue
    valorDaVariacao += l.valor
    lojaMesDaVariacao += 1
    const par = daComparacao.get(`${l.loja}|${i}`)
    if (par !== undefined) {
      mesmasAtual += l.valor
      mesmasAnterior += par
      pares += 1
    }
  }
  const curvaPorMes = mesesNaCurva(d.lojaMes, meses, comparacao)
  return {
    meses,
    mesesComparacao: comparacao,
    porMes,
    porMesComparacao,
    lojasPorMes,
    curvaPorMes,
    valor,
    lojaMesNoPeriodo,
    lojas: lojas.size,
    mesmasAtual,
    mesmasAnterior,
    porLojaMesAtual: lojaMesDaVariacao > 0 ? valorDaVariacao / lojaMesDaVariacao : null,
    porLojaMesAnterior: lojaMesAnterior > 0 ? valorAnterior / lojaMesAnterior : null,
    terminados,
    mesesDaVariacao: comparacao.filter((_, i) => terminados[i]),
    lojaMesDaVariacao,
    foraDaVariacao: lojaMesDaVariacao - pares,
    contas: contasDoDesperdicio(d, meses, comparacao, terminados, curvaPorMes),
    itens: [...d.itens].sort((a, b) => b.valor - a.valor),
  }
}

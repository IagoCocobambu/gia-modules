import type { LojaNoMes, ModoDeComparacao } from './types'

// As contas da Visão geral (docs/conceito.md §21), sem React. O handler devolve cada loja em
// cada mês — o período e os meses antes dele —, e aqui se juntam:
// - VG4: a comparação é o MESMO PERÍODO DO ANO ANTERIOR (padrão) ou o PERÍODO ANTERIOR, do
//   mesmo tamanho, sempre sobre os meses do período que têm dado (como a sub-aba Ano fazia);
// - VG5: a variação compara só as lojas com plano nos dois períodos (as mesmas lojas, como no
//   Dashboard de Contas); o número do período é o de todas as lojas;
// - VG6: o gasto a mais ÷ faturamento soma só os meses COM faturamento (G6): um mês sem
//   faturamento entraria no numerador sem entrar no denominador.

export interface Totais {
  pago: number
  pelo: number
  /** Pago − pelo melhor preço da rede. */
  aMais: number
  /** Faturamento dos meses que têm faturamento. */
  faturamento: number
  /** Gasto a mais só dos meses com faturamento (VG6). */
  aMaisComFaturamento: number
  /** Pago só dos meses com faturamento (o gasto total ÷ faturamento, como VG6). */
  pagoComFaturamento: number
  /** Lojas com plano. */
  lojas: number
}

const VAZIO: Totais = {
  pago: 0,
  pelo: 0,
  aMais: 0,
  faturamento: 0,
  aMaisComFaturamento: 0,
  pagoComFaturamento: 0,
  lojas: 0,
}

/** Pago ÷ pelo melhor preço − 1 (fração); `null` sem compra. */
export const acimaDoMelhor = (t: Totais): number | null => (t.pelo > 0 ? t.pago / t.pelo - 1 : null)

/** Gasto a mais ÷ faturamento (fração); `null` sem faturamento. */
export const aMaisSobreFaturamento = (t: Totais): number | null =>
  t.faturamento > 0 ? t.aMaisComFaturamento / t.faturamento : null

/** Gasto total (o pago) ÷ faturamento (fração), só os meses com faturamento; `null` sem ele. */
export const pagoSobreFaturamento = (t: Totais): number | null =>
  t.faturamento > 0 ? t.pagoComFaturamento / t.faturamento : null

/** `AAAA-MM` ± n meses. */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const i = a * 12 + (m - 1) + n
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
}

/** Os meses do período com dado (alguma loja com plano), em ordem. */
export function mesesComDado(lojas: LojaNoMes[], de: string, ate: string): string[] {
  return [...new Set(lojas.filter((l) => l.mes >= de && l.mes <= ate).map((l) => l.mes))].sort()
}

/**
 * Os meses da comparação, na mesma ordem dos meses do período (VG4). No período anterior, a
 * janela tem o tamanho do primeiro ao último mês com dado e termina logo antes dele.
 */
export function mesesDaComparacao(meses: string[], modo: ModoDeComparacao): string[] {
  if (meses.length === 0) return []
  if (modo === 'ano') return meses.map((m) => somarMeses(m, -12))
  const [a0, m0] = meses[0].split('-').map(Number)
  const [a1, m1] = meses[meses.length - 1].split('-').map(Number)
  const tamanho = (a1 - a0) * 12 + (m1 - m0) + 1
  return Array.from({ length: tamanho }, (_, i) => somarMeses(meses[0], i - tamanho))
}

/** Soma as lojas nos meses dados — só as `permitidas`, quando vierem. */
export function somar(
  lojas: LojaNoMes[],
  meses: ReadonlySet<string>,
  permitidas?: ReadonlySet<string>
): Totais {
  const t = { ...VAZIO }
  const vistas = new Set<string>()
  for (const l of lojas) {
    if (!meses.has(l.mes) || (permitidas && !permitidas.has(l.loja))) continue
    vistas.add(l.loja)
    const aMais = l.pago - l.pelo
    t.pago += l.pago
    t.pelo += l.pelo
    t.aMais += aMais
    if (l.faturamento !== null) {
      t.faturamento += l.faturamento
      t.aMaisComFaturamento += aMais
      t.pagoComFaturamento += l.pago
    }
  }
  t.lojas = vistas.size
  return t
}

/** Soma totais já calculados (a linha da loja na árvore do mês a mês); `lojas` = o maior. */
export function somarTotais(lista: Totais[]): Totais {
  const t = { ...VAZIO }
  for (const x of lista) {
    t.pago += x.pago
    t.pelo += x.pelo
    t.aMais += x.aMais
    t.faturamento += x.faturamento
    t.aMaisComFaturamento += x.aMaisComFaturamento
    t.pagoComFaturamento += x.pagoComFaturamento
    t.lojas = Math.max(t.lojas, x.lojas)
  }
  return t
}

/** As lojas com plano nos meses dados. */
export function lojasNosMeses(lojas: LojaNoMes[], meses: ReadonlySet<string>): Set<string> {
  return new Set(lojas.filter((l) => meses.has(l.mes)).map((l) => l.loja))
}

export interface ResumoDaVisao {
  /** Os meses do período com dado. */
  meses: string[]
  /** Os meses da comparação, alinhados aos do período. */
  mesesComparacao: string[]
  periodo: Totais
  /** As mesmas lojas nos dois períodos (VG5). */
  mesmasAtual: Totais
  mesmasAnterior: Totais
  /** Lojas com plano só no período (ficam fora da variação). */
  foraDaVariacao: string[]
  /** Cada mês do período e da comparação (todas as lojas). */
  porMes: Totais[]
  porMesComparacao: Totais[]
}

export function resumir(
  lojas: LojaNoMes[],
  de: string,
  ate: string,
  modo: ModoDeComparacao
): ResumoDaVisao {
  const meses = mesesComDado(lojas, de, ate)
  const mesesComparacao = mesesDaComparacao(meses, modo)
  const atual = new Set(meses)
  const anterior = new Set(mesesComparacao)
  const lojasAtual = lojasNosMeses(lojas, atual)
  const lojasAnterior = lojasNosMeses(lojas, anterior)
  const mesmas = new Set([...lojasAtual].filter((l) => lojasAnterior.has(l)))
  return {
    meses,
    mesesComparacao,
    periodo: somar(lojas, atual),
    mesmasAtual: somar(lojas, atual, mesmas),
    mesmasAnterior: somar(lojas, anterior, mesmas),
    foraDaVariacao: [...lojasAtual].filter((l) => !mesmas.has(l)).sort(),
    porMes: meses.map((m) => somar(lojas, new Set([m]))),
    porMesComparacao: mesesComparacao.map((m) => somar(lojas, new Set([m]))),
  }
}

/** Variação relativa (fração); `null` sem base. */
export const variacao = (atual: number, anterior: number): number | null =>
  anterior > 0 ? atual / anterior - 1 : null

/** Diferença de duas frações (pontos); `null` quando falta uma. */
export const diferenca = (atual: number | null, anterior: number | null): number | null =>
  atual === null || anterior === null ? null : atual - anterior

export interface DesempenhoDaUnidade {
  nome: string
  /** Região da loja (vazia na linha de região). */
  regiao: string
  lojas: number
  totais: Totais
}

/** Cada loja (ou região) no período: pago, gasto a mais e faturamento. */
export function desempenho(
  lojas: LojaNoMes[],
  meses: ReadonlySet<string>,
  por: 'loja' | 'regiao'
): DesempenhoDaUnidade[] {
  const grupos = new Map<string, { regiao: string; linhas: LojaNoMes[] }>()
  for (const l of lojas) {
    if (!meses.has(l.mes)) continue
    const chave = por === 'loja' ? l.loja : l.regiao || 'Sem região'
    let g = grupos.get(chave)
    if (!g) {
      g = { regiao: por === 'loja' ? l.regiao : '', linhas: [] }
      grupos.set(chave, g)
    }
    g.linhas.push(l)
  }
  return [...grupos].map(([nome, g]) => ({
    nome,
    regiao: g.regiao,
    lojas: new Set(g.linhas.map((l) => l.loja)).size,
    totais: somar(g.linhas, meses),
  }))
}

/** Uma loja (ou região) num mês do período (cartão Desempenho das lojas, Mês a mês). */
export interface DesempenhoNoMes extends DesempenhoDaUnidade {
  mes: string
}

/** Cada loja (ou região) em cada mês do período. */
export function desempenhoPorMes(
  lojas: LojaNoMes[],
  meses: readonly string[],
  por: 'loja' | 'regiao'
): DesempenhoNoMes[] {
  return meses.flatMap((mes) => desempenho(lojas, new Set([mes]), por).map((u) => ({ ...u, mes })))
}

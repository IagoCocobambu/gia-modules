// Regras de cálculo da tela (docs/conceito.md §5). Funções puras, sem React.
//
// Origem: o legado (`App.tsx:726-802` cartões, `360-382` mapa de calor,
// `ValoresSection.tsx` desvios, `AguaAnalysisSection.tsx:156-180` análise de água), com as
// decisões do registro (D12 igual ao legado, D13 variação sobre o período anterior, D14
// tarifa = valor total ÷ consumo total).

import { anoAnterior, UTILIDADES, type Utilidade } from './helpers'
import type { Configuracoes, ContaMes, ResumoMes } from './types'

// ── Painel ─────────────────────────────────────────────────────────────────

/** Consumo por R$ 1.000 vendidos (R6). `null` sem faturamento ou sem consumo. */
export function razao(consumo: number | null, faturamento: number | null): number | null {
  if (consumo === null || faturamento === null || !(faturamento > 0)) return null
  const r = (consumo / faturamento) * 1000
  return Number.isFinite(r) ? r : null
}

function media(v: (number | null)[]): number | null {
  const ok = v.filter((x): x is number => x !== null && Number.isFinite(x))
  return ok.length === 0 ? null : ok.reduce((a, b) => a + b, 0) / ok.length
}

export type SituacaoMeta = 'batida' | 'nao-batida' | 'sem-dado'

/** Média, último trimestre e evolução de uma série de meses (R7, R8). */
export interface Estatisticas {
  media: number | null
  trimestre: number | null
  evolucao: number | null
}

function estatisticas(valores: (number | null)[]): Estatisticas {
  const med = media(valores)
  const tri = media(valores.slice(-3))
  const evolucao =
    med === null || tri === null ? null : med === 0 ? (tri === 0 ? 0 : null) : (tri - med) / med
  return { media: med, trimestre: tri, evolucao }
}

export interface IndicadorUtilidade {
  utilidade: Utilidade
  /** Total do último mês do período (unidade da utilidade). */
  totalMes: number | null
  /** Razão do último mês do período. */
  razaoMes: number | null
  /** Média simples das razões do período (R7, igual ao legado — D12). */
  media: number | null
  /** Média das razões dos 3 últimos meses do período (R8). */
  trimestre: number | null
  /** (trimestre − média) ÷ média (R8). */
  evolucao: number | null
  /**
   * Meta por dia da utilidade (unidade/dia) — a "referência diária" das configurações, que
   * virou a meta (decisão do usuário, 10/12/2026: meta fixa, não mais trimestre × %). `null`
   * sem meta (0 ou vazia).
   */
  meta: number | null
  situacao: SituacaoMeta
  /** Último mês do período, `AAAA-MM`. */
  mes: string
  /**
   * As mesmas contas sobre o consumo do mês (não a razão) — os cartões no modo **Consumo**
   * (pedido da diretoria, 10/12/2026). A meta e o selo são os da meta por dia (`meta`).
   */
  consumo: Estatisticas
  /** Consumo por dia do último mês (total ÷ dias lançados) — chave **Diário**. */
  porDiaMes: number | null
  /** Média, trimestre e evolução do consumo por dia de cada mês — Consumo + Diário. */
  consumoDia: Estatisticas
}

/**
 * Os quatro cartões do Painel. `meses` = os meses do período, em ordem, um por mês (mês sem
 * resumo vem com os consumos `null`).
 *
 * Mês sem lançamento é **sem dado**, não zero (suposição do conceito, §10 / S8): não entra na
 * média. Utilidade sem consumo no período inteiro (ex.: loja sem gás no ar) fica **sem dado**,
 * e não “Meta batida” como no legado (S5).
 */
export function indicadores(meses: ResumoMes[], config: Configuracoes): IndicadorUtilidade[] {
  const ultimo = meses[meses.length - 1]
  return UTILIDADES.map((u) => {
    const razoes = meses.map((m) => razao(m.consumo[u], m.faturamento))
    const { media: med, trimestre: tri, evolucao } = estatisticas(razoes)
    const meta = config.referencias[u] > 0 ? config.referencias[u] : null
    const razaoMes = razoes[razoes.length - 1] ?? null
    const semServico = meses.every((m) => !m.consumo[u])
    // Meta batida: a média por dia do último mês (consumo ÷ dias lançados — o mês em andamento
    // vale pelos dias que já têm leitura) fica igual ou abaixo da meta por dia.
    const porDiaMes = ultimo ? porDiaLancado(ultimo.consumo[u], ultimo.dias[u]) : null
    const situacao: SituacaoMeta =
      semServico || porDiaMes === null || meta === null
        ? 'sem-dado'
        : porDiaMes <= meta
          ? 'batida'
          : 'nao-batida'
    return {
      utilidade: u,
      totalMes: ultimo?.consumo[u] ?? null,
      razaoMes,
      media: med,
      trimestre: tri,
      evolucao,
      meta,
      situacao,
      mes: ultimo?.mes ?? '',
      consumo: estatisticas(meses.map((m) => m.consumo[u])),
      porDiaMes,
      consumoDia: estatisticas(meses.map((m) => porDiaLancado(m.consumo[u], m.dias[u]))),
    }
  })
}

// ── Mapa de calor (R10) ──────────────────────────────────────────────────────

export interface CorDoCalor {
  /** (valor − referência) ÷ referência. */
  diferenca: number
  /** `acima` = vermelho, `abaixo` = verde, `neutro` = dentro do limite. */
  sentido: 'acima' | 'abaixo' | 'neutro'
  /** Opacidade de 0,15 a 0,60 (mais forte até 20 pontos além do limite). */
  forca: number
}

/** `null` sem referência ou sem valor (sem cor). */
export function corDoCalor(
  valor: number | null,
  referencia: number | null,
  limitePct: number
): CorDoCalor | null {
  if (valor === null || !referencia) return null
  const diferenca = (valor - referencia) / referencia
  const limite = limitePct / 100
  // Até a tolerância (inclusive) fica sem cor: 5% = "até 5% acima ou abaixo da meta" (FAQ).
  // O arredondamento evita que 1,25 ÷ 25 caia um fio acima de 0,05.
  if (Math.round(Math.abs(diferenca) * 1e9) <= Math.round(limite * 1e9))
    return { diferenca, sentido: 'neutro', forca: 0 }
  const intensidade = Math.min((Math.abs(diferenca) - limite) / 0.2, 1)
  return {
    diferenca,
    sentido: diferenca > 0 ? 'acima' : 'abaixo',
    forca: 0.15 + intensidade * 0.45,
  }
}

/**
 * Média por dia: total do mês ÷ dias com consumo lançado (o mês em andamento vale pelos dias
 * que já têm leitura). Usada na chave **Diário** e no mapa de calor (R10 — até 10/12/2026 era
 * total ÷ dias do mês, o que deixava o mês em andamento sempre verde). Sem dia lançado, `null`.
 */
export function porDiaLancado(total: number | null, dias: number): number | null {
  return total === null || !(dias > 0) ? null : total / dias
}

// ── Desvios (R21) ───────────────────────────────────────────────────────────

export interface LinhaDesvio {
  /** Mês de referência da conta, `AAAA-MM`. */
  mes: string
  anterior: number | null
  atual: number | null
  /** anterior − atual (positiva = redução). */
  diferenca: number | null
}

/** Variação = soma das diferenças ÷ soma do período anterior (D13). */
export function variacaoDosDesvios(linhas: LinhaDesvio[]): number | null {
  const pares = linhas.filter((l) => l.anterior !== null && l.atual !== null)
  const base = pares.reduce((s, l) => s + (l.anterior ?? 0), 0)
  if (!(base > 0)) return null
  return pares.reduce((s, l) => s + (l.diferenca ?? 0), 0) / base
}

/** Tarifa = valor ÷ consumo; no total, valor total ÷ consumo total (D14). */
export function tarifa(valor: number | null, consumo: number | null): number | null {
  if (valor === null || consumo === null || !(consumo > 0)) return null
  return valor / consumo
}

// ── Análise de Água (R22) ────────────────────────────────────────────────────

export type ModoAnalise = 'variacao' | 'reducao'
export type SerieAgua = 'consumoDiario' | 'consumoConta' | 'valorConta' | 'faturamento'

/**
 * Variação = (atual − anterior) ÷ anterior; Redução = (anterior − atual) ÷ atual — no
 * faturamento, (atual − anterior) ÷ atual. `null` = sem base (falta o divisor).
 */
export function comparar(
  modo: ModoAnalise,
  serie: SerieAgua,
  atual: number | null,
  anterior: number | null
): number | null {
  if (atual === null || anterior === null) return null
  if (modo === 'variacao') return anterior > 0 ? (atual - anterior) / anterior : null
  if (!(atual > 0)) return null
  return serie === 'faturamento' ? (atual - anterior) / atual : (anterior - atual) / atual
}

/**
 * O número é bom? Consumo e valor da conta: cair é bom. Faturamento: subir é bom (o legado
 * pintava o faturamento ao contrário no modo Variação — S15).
 */
export function ehBom(modo: ModoAnalise, serie: SerieAgua, v: number): boolean {
  if (serie === 'faturamento') return v > 0
  return modo === 'variacao' ? v < 0 : v > 0
}

/** O mesmo período, um ano antes. */
export function periodoAnterior(de: string, ate: string): { de: string; ate: string } {
  return { de: anoAnterior(de), ate: anoAnterior(ate) }
}

// ── Valores de conta: Mercados ─────────────────────────────────────────────

/**
 * A conta entra na visão Mercados quando tem energia: fatura de energia ou algum valor ou
 * consumo da concessionária ou do mercado livre (conta só de gás fica de fora, como no legado).
 */
export function contaTemEnergia(c: ContaMes): boolean {
  return (
    c.faturas.some((f) => f.utilidade === 'energia') ||
    c.consumos.energia !== null ||
    c.valores.energia !== null ||
    c.consumoEnergiaML !== null ||
    c.valorEnergiaML !== null
  )
}

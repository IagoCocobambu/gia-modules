import {
  degrau,
  DEGRAUS_PP,
  DEGRAUS_RELATIVOS,
  ID_DO_TOTAL,
  MINIMO_DO_VOLUME,
  tomDoNivel,
  type Base,
  type ColunaDaComparacao,
} from './comparativos'
import {
  percentual,
  precoReal,
  somar,
  TEXTO_PCT,
  TEXTO_PORCIONAMENTO,
  type MedidaKg,
} from './helpers'
import type { Plano, SomasPorcionamento } from './types'

// A aba Por índice (docs/conceito.md §13; proposta A de docs/artefatos/por-indice-propostas.html,
// escolha do usuário em 14/12/2026): o ranking das lojas escolhidas em cada índice, no modelo da
// aba Por índice dos Dashboards de Contas, Preço e Manutenção — as lojas (ou regiões, estados)
// nas LINHAS, os índices nas COLUNAS, e ordenar é clicar no cabeçalho. Os dados são os mesmos
// dos Comparativos (handler `comparativos`, a mesma consulta em cache). Puro, sem React.
//
// ── AS CONTAS (PI1–PI6) ─────────────────────────────────────────────────────
//
// • PI1 — Porcionamento, sete índices: Aproveitamento real, Aproveitamento global, Rendimento
//   nobre, secundário e subproduto (soma do Kg ÷ soma do Kg liberado da linha, R1), Preço real do
//   Kg (R2) e Kg liberado. Linha de região ou estado = as lojas somadas.
// • PI2 — Desperdícios: o R$ por mês no Total e em cada conta = valor ÷ meses com perda lançada
//   na loja (o mesmo dos Comparativos, CD1). Região ou estado: Σ valor ÷ Σ meses das lojas.
// • PI3 — Média das linhas (a régua da tabela e do gráfico): a mesma conta com as linhas somadas
//   (Σ Kg ÷ Σ liberado; Σ valor ÷ Σ meses); no Kg liberado, a média simples das linhas.
// • PI4 — Δ média = valor − média: em p.p. nos %, em R$ no preço e no desperdício, em Kg no
//   liberado. Cor pelos degraus dos Comparativos (0,5/2/5/10 p.p.; 5/10/25/50% de distância
//   relativa). Secundário, Subproduto e Kg liberado são neutros: sem verde, vermelho nem cor.
// • PI5 — Pouco volume (decisão de 14/12/2026): no Porcionamento, a linha que liberou menos de
//   10% do Kg liberado médio por linha (`MINIMO_DO_VOLUME`, a regra do Melhor e do Pior dos
//   Comparativos) vai para o FIM da ordem e fica sem cor; continua na tabela e na média.
//   Aproveitamento fora de 0–100% (⚠) também fica sem cor e fora do melhor e do pior.
// • PI6 — Linha sem valor no índice = "—" e sempre no fim. A aba abre com os PIORES primeiro
//   (decisão de 14/12/2026): menor aproveitamento real; maior desperdício total.

export type MostrarPI = 'valor' | 'delta'
export type SentidoDaOrdem = 'desc' | 'asc'

export type Unidade = 'pct' | 'precoKg' | 'kg' | 'moedaMes'

export interface IndiceDaAba {
  id: string
  /** O nome inteiro (dica, gráfico, Excel). */
  rotulo: string
  /** O título curto da coluna. */
  curto: string
  /** O que o índice mostra e a conta (padrão 25). */
  dica: string
  unidade: Unidade
  /** 1 = maior é melhor; −1 = menor é melhor; 0 = neutro (sem cor). */
  bom: 1 | -1 | 0
  /** Porcionamento: o % que só vai de 0 a 100% (o fora disso ganha ⚠). */
  faixa: boolean
  /** O que entra no índice: a medida do porcionamento ou a linha do desperdício. */
  fonte: { medida: MedidaKg } | { medida: 'precoReal' | 'liberado' } | { linha: string }
}

const pct = (id: MedidaKg, bom: IndiceDaAba['bom'], faixa: boolean): IndiceDaAba => ({
  id,
  rotulo: TEXTO_PORCIONAMENTO[id].nome,
  curto: TEXTO_PORCIONAMENTO[id].titulo,
  dica: `${TEXTO_PORCIONAMENTO[id].dica} ${TEXTO_PCT}`,
  unidade: 'pct',
  bom,
  faixa,
  fonte: { medida: id },
})

/** Os sete índices do Porcionamento (PI1), na ordem das colunas. */
export const INDICES_PORCIONAMENTO: readonly IndiceDaAba[] = [
  pct('real', 1, true),
  pct('global', 1, true),
  pct('nobre', 1, false),
  pct('secundario', 0, false),
  pct('subproduto', 0, false),
  {
    id: 'precoReal',
    rotulo: TEXTO_PORCIONAMENTO.precoReal.nome,
    curto: 'Preço real',
    dica: TEXTO_PORCIONAMENTO.precoReal.dica,
    unidade: 'precoKg',
    bom: -1,
    faixa: false,
    fonte: { medida: 'precoReal' },
  },
  {
    id: 'liberado',
    rotulo: 'Kg liberado',
    curto: 'Kg liberado',
    dica: `${TEXTO_PORCIONAMENTO.liberado.dica} Soma do período; nem maior nem menor é melhor.`,
    unidade: 'kg',
    bom: 0,
    faixa: false,
    fonte: { medida: 'liberado' },
  },
]

const DICA_DO_MES =
  'Conta: valor jogado fora (quantidade × custo do cadastro) ÷ meses com perda lançada na loja.'

/** `2 CALDAS, EMPANADOS…` → `Caldas, empanados…`. */
function nomeDaConta(conta: string): string {
  const sem = conta.replace(/^\s*[\d.]+\s*/, '').toLowerCase()
  return sem ? sem[0].toUpperCase() + sem.slice(1) : conta
}

/** Os índices de Desperdícios (PI2): o Total e cada conta do plano, na ordem do plano. */
export function indicesDoDesperdicio(base: Base): IndiceDaAba[] {
  return [
    {
      id: ID_DO_TOTAL,
      rotulo: 'Desperdício total',
      curto: 'Total',
      dica: `Quanto a loja jogou fora por mês, somando todas as contas. ${DICA_DO_MES}`,
      unidade: 'moedaMes',
      bom: -1,
      faixa: false,
      fonte: { linha: ID_DO_TOTAL },
    },
    ...base.arvore.contas.map<IndiceDaAba>(({ linha }) => ({
      id: linha.id,
      rotulo: linha.nome,
      curto: nomeDaConta(linha.nome),
      dica: `Quanto a loja jogou fora por mês nos itens da conta ${linha.nome}. ${DICA_DO_MES}`,
      unidade: 'moedaMes',
      bom: -1,
      faixa: false,
      fonte: { linha: linha.id },
    })),
  ]
}

export function indicesDoPlano(plano: Plano, base: Base | null): IndiceDaAba[] {
  if (plano === 'porcionamento') return [...INDICES_PORCIONAMENTO]
  return base ? indicesDoDesperdicio(base) : []
}

/** Desperdícios: o que a linha jogou fora num índice. */
export interface PerdaDaLinha {
  valor: number
  meses: number
}

export interface LinhaPorIndice {
  chave: string
  nome: string
  /** As lojas da linha (uma, na linha de loja). */
  lojas: number[]
  /** Porcionamento: as somas da linha no plano inteiro. */
  somas: SomasPorcionamento | null
  /** Desperdícios: a perda em cada índice, na ordem dos índices; `null` = nada lançado. */
  perdas: (PerdaDaLinha | null)[]
  /** O valor em cada índice, na ordem dos índices; `null` = sem valor. */
  valores: (number | null)[]
  /** PI5: liberou menos que o mínimo (fim da ordem, sem cor). */
  pouco: boolean
  /** A posição na ordem vigente, a partir de 1. */
  posicao: number
}

function valorDoPorcionamento(s: SomasPorcionamento, indice: IndiceDaAba): number | null {
  if (s.liberado <= 0) return null
  const f = indice.fonte
  if ('linha' in f) return null
  if (f.medida === 'precoReal') return precoReal(s)
  if (f.medida === 'liberado') return s.liberado
  return percentual(s, f.medida)
}

/** As linhas da tabela: uma por loja, região ou estado (PI1, PI2, PI5). */
export function linhasPorIndice(
  base: Base,
  grupos: readonly ColunaDaComparacao[],
  indices: readonly IndiceDaAba[]
): LinhaPorIndice[] {
  if (base.plano === 'porcionamento') {
    const porLoja = base.porcionamento.get(ID_DO_TOTAL)
    const linhas = grupos.map<LinhaPorIndice>((g) => {
      const somas = somar(
        g.lojas.map((l) => porLoja?.get(l)).filter((s): s is SomasPorcionamento => !!s)
      )
      return {
        chave: g.id,
        nome: g.nome,
        lojas: g.lojas,
        somas: somas.liberado > 0 ? somas : null,
        perdas: [],
        valores: indices.map((e) => valorDoPorcionamento(somas, e)),
        pouco: false,
        posicao: 0,
      }
    })
    const comVolume = linhas.filter((l) => l.somas)
    const medio = comVolume.reduce((a, l) => a + l.somas!.liberado, 0) / (comVolume.length || 1)
    for (const l of linhas) l.pouco = !!l.somas && l.somas.liberado < MINIMO_DO_VOLUME * medio
    return linhas
  }
  return grupos.map<LinhaPorIndice>((g) => {
    const perdas = indices.map<PerdaDaLinha | null>((e) => {
      const f = e.fonte
      if (!('linha' in f)) return null
      const m = base.desperdicio.get(f.linha)
      let valor = 0
      let meses = 0
      for (const l of g.lojas) {
        const p = m?.get(l)
        const mesesDaLoja = base.mesesDaLoja.get(l) ?? 0
        if (!p || p.valor <= 0 || mesesDaLoja <= 0) continue
        valor += p.valor
        meses += mesesDaLoja
      }
      return valor > 0 && meses > 0 ? { valor, meses } : null
    })
    return {
      chave: g.id,
      nome: g.nome,
      lojas: g.lojas,
      somas: null,
      perdas,
      valores: perdas.map((p) => (p ? p.valor / p.meses : null)),
      pouco: false,
      posicao: 0,
    }
  })
}

/** A média das linhas de cada índice (PI3); `null` = nenhuma linha com valor. */
export function mediasDasLinhas(
  linhas: readonly LinhaPorIndice[],
  indices: readonly IndiceDaAba[],
  plano: Plano
): (number | null)[] {
  if (plano === 'porcionamento') {
    const comVolume = linhas.flatMap((l) => (l.somas ? [l.somas] : []))
    const total = somar(comVolume)
    return indices.map((e) =>
      e.unidade === 'kg'
        ? comVolume.length
          ? total.liberado / comVolume.length
          : null
        : valorDoPorcionamento(total, e)
    )
  }
  return indices.map((_, j) => {
    let valor = 0
    let meses = 0
    for (const l of linhas) {
      const p = l.perdas[j]
      if (!p) continue
      valor += p.valor
      meses += p.meses
    }
    return meses > 0 ? valor / meses : null
  })
}

/** O % fora de 0–100% (⚠, sem cor). */
export function foraDaFaixa(indice: IndiceDaAba, v: number | null): boolean {
  return indice.faixa && v !== null && (v <= 0 || v > 1)
}

/** O número que a coluna mostra — e que a ordem e o gráfico usam. */
export function valorDaCelula(
  l: LinhaPorIndice,
  j: number,
  mostrar: MostrarPI,
  media: number | null
): number | null {
  const v = l.valores[j] ?? null
  if (v === null || mostrar === 'valor') return v
  return media === null ? null : v - media
}

/** A régua da coluna na medida mostrada (no Δ média, o zero). */
export function reguaDaColuna(media: number | null, mostrar: MostrarPI): number | null {
  if (media === null) return null
  return mostrar === 'delta' ? 0 : media
}

/** A classe do Δ média (PI4); `''` = sem cor. */
export function tomDoDelta(
  l: LinhaPorIndice,
  j: number,
  indice: IndiceDaAba,
  media: number | null
): string {
  const v = l.valores[j] ?? null
  if (v === null || media === null || indice.bom === 0 || l.pouco || foraDaFaixa(indice, v))
    return ''
  const d = v - media
  const nivel =
    indice.unidade === 'pct'
      ? degrau(Math.abs(d) * 100, DEGRAUS_PP)
      : media === 0
        ? 0
        : degrau(Math.abs(d / media) * 100, DEGRAUS_RELATIVOS)
  return nivel === 0 ? '' : tomDoNivel(nivel, d * indice.bom > 0)
}

/** O sentido que põe os PIORES primeiro (PI6): no neutro, o maior. */
export const sentidoDosPiores = (indice: IndiceDaAba): SentidoDaOrdem =>
  indice.bom === 1 ? 'asc' : 'desc'

/**
 * Ordena pelo valor de uma coluna: primeiro as linhas com valor, depois as de pouco volume
 * (PI5), e por fim as sem valor — em qualquer sentido. Empate mantém a ordem de entrada.
 */
export function ordenarPorValor(
  linhas: readonly LinhaPorIndice[],
  valor: (l: LinhaPorIndice) => number | null,
  sentido: SentidoDaOrdem
): LinhaPorIndice[] {
  const grupo = (l: LinhaPorIndice, v: number | null) => (v === null ? 2 : l.pouco ? 1 : 0)
  return linhas
    .map((l, i) => {
      const v = valor(l)
      return { l, i, v, g: grupo(l, v) }
    })
    .sort((a, b) => {
      if (a.g !== b.g) return a.g - b.g
      if (a.v === null || b.v === null || a.v === b.v) return a.i - b.i
      return sentido === 'desc' ? b.v - a.v : a.v - b.v
    })
    .map((c) => c.l)
}

/**
 * O melhor e o pior valor da coluna (o verde e o vermelho), no valor; `null` sem disputa. Fora:
 * os índices neutros, as linhas de pouco volume e o aproveitamento fora de 0–100%.
 */
export function extremosDaColuna(
  linhas: readonly LinhaPorIndice[],
  j: number,
  indice: IndiceDaAba,
  mostrar: MostrarPI
): { melhor: number; pior: number } | null {
  if (indice.bom === 0 || mostrar !== 'valor') return null
  const vs = linhas.flatMap((l) => {
    const v = l.valores[j] ?? null
    return v === null || l.pouco || foraDaFaixa(indice, v) ? [] : [v]
  })
  if (vs.length < 2) return null
  const menor = Math.min(...vs)
  const maior = Math.max(...vs)
  if (maior - menor < 1e-9) return null
  return indice.bom === 1 ? { melhor: maior, pior: menor } : { melhor: menor, pior: maior }
}

import type { ColunaDaComparacao } from './comparativos'
import type { ItemDoPlano, LojaPorIndice } from './types'

// A aba Por índice (docs/conceito.md §24; proposta A de docs/artefatos/por-indice-propostas.html,
// escolha do usuário em 04/12/2026): o ranking das lojas escolhidas em cada índice do plano, no
// modelo da aba Por índice do Dashboard de Contas — as lojas (ou regiões, estados) nas LINHAS,
// alguns índices escolhidos nas COLUNAS, e ordenar é clicar no cabeçalho. Puro, sem React.
//
// ── O ÍNDICE ────────────────────────────────────────────────────────────────
//
// Um índice é o TOTAL do plano, uma CATEGORIA (1 Camarão… 7 Bebidas) ou um ITEM (1.1, 1.2…). A
// conta de cada um soma os itens dele.
//
// ── AS CONTAS (PI1–PI6) ─────────────────────────────────────────────────────
//
// • PI1 — R$ = o pago no período (Σ preço × quantidade).
// • PI2 — % do faturamento = o pago SÓ DOS MESES COM FATURAMENTO ÷ o faturamento desses meses
//   (VG6: um mês sem faturamento entraria no numerador sem entrar no denominador). Loja sem
//   faturamento no DW fica com "—".
// • PI3 — A mais = o pago − o que as mesmas compras custariam pelo menor preço da rede no mês
//   (o gasto a mais da Visão geral, VG2).
// • PI4 — Δ média = o % da linha − a média das linhas, em pontos percentuais.
// • PI5 — Média das linhas (a régua): no %, a soma do pago ÷ a soma do faturamento das linhas
//   que compraram o índice (o índice da seleção, não a média dos percentuais); em R$ e A mais, a
//   média simples das linhas. Como no modelo, a régua é a própria tabela: com as linhas por
//   região, as regiões.
// • PI6 — Linha de grupo (região, estado) = as lojas somadas: pago, A mais e faturamento.

export type Mostrar = 'pct' | 'reais' | 'delta' | 'amais'
export type SentidoDaOrdem = 'desc' | 'asc'

/** Acima disto (pago do plano ÷ faturamento, no total), o faturamento do DW é duvidoso. */
export const PCT_DUVIDOSO = 0.5

export interface IndiceEscolhivel {
  /** `total`, `cat:1`, `item:1.1|CAMARÃO CINZA` — o que a escolha guarda. */
  chave: string
  /** "TOTAL DO PLANO", "CAMARÃO", "CAMARÃO CINZA". */
  rotulo: string
  /** "todas", "1", "1.1". */
  codigo: string
  /** O grupo na lista de escolha: "Plano" ou a categoria do item. */
  grupo: string
  /** As posições dos itens do índice em `itens` da resposta. */
  itens: number[]
}

export const CHAVE_TOTAL = 'total'

/** O total, as categorias e os itens, na ordem do plano. */
export function indicesEscolhiveis(itens: readonly ItemDoPlano[]): IndiceEscolhivel[] {
  // Sem itens (a consulta ainda não chegou), nenhum índice — nem o total, que seria vazio.
  if (itens.length === 0) return []
  const categorias = new Map<string, { nome: string; itens: number[] }>()
  itens.forEach((it, i) => {
    const c = categorias.get(it.categoria)
    if (c) c.itens.push(i)
    else categorias.set(it.categoria, { nome: it.categoriaNome, itens: [i] })
  })
  const doPlano: IndiceEscolhivel[] = [...categorias].map(([codigo, c]) => ({
    chave: `cat:${codigo}`,
    rotulo: c.nome,
    codigo,
    grupo: 'Plano',
    itens: c.itens,
  }))
  doPlano.push({
    chave: CHAVE_TOTAL,
    rotulo: 'TOTAL DO PLANO',
    codigo: 'todas',
    grupo: 'Plano',
    itens: itens.map((_, i) => i),
  })
  const dosItens = itens.map<IndiceEscolhivel>((it, i) => ({
    chave: `item:${it.indice}|${it.descricao}`,
    rotulo: it.descricao,
    codigo: it.indice,
    grupo: `${it.categoria} ${it.categoriaNome}`.trim(),
    itens: [i],
  }))
  return [...doPlano, ...dosItens]
}

/** O que a aba abre marcado: as categorias e o total. */
export const indicesPadrao = (escolhiveis: readonly IndiceEscolhivel[]): string[] =>
  escolhiveis.filter((e) => e.grupo === 'Plano').map((e) => e.chave)

/** O que uma linha pagou num índice. */
export interface Medida {
  pago: number
  pelo: number
  /** Pago só nos meses com faturamento (PI2). */
  pagoComFat: number
}

export interface LinhaPorIndice {
  chave: string
  nome: string
  /** As lojas da linha (uma, na linha de operação). */
  lojas: string[]
  /** Faturamento somado das lojas, só os meses com faturamento; `null` = nenhum. */
  faturamento: number | null
  /** Uma medida por índice escolhido, na ordem da escolha; `null` = não comprou. */
  medidas: (Medida | null)[]
  /** O pago do plano inteiro ÷ o faturamento (o alerta de faturamento duvidoso). */
  pctDoPlano: number | null
  /** A posição na ordem vigente, a partir de 1. */
  posicao: number
}

/** As linhas da tabela: uma por coluna da comparação (loja, região ou estado). */
export function linhasPorIndice(
  lojas: readonly LojaPorIndice[],
  grupos: readonly ColunaDaComparacao[],
  indices: readonly IndiceEscolhivel[],
  totalDeItens: number
): LinhaPorIndice[] {
  const porNome = new Map(lojas.map((l) => [l.loja.trim(), l]))
  // De cada item, a que índices escolhidos ele pertence (o total e a categoria dividem itens).
  const indicesDoItem: number[][] = Array.from({ length: totalDeItens }, () => [])
  indices.forEach((e, j) => e.itens.forEach((i) => indicesDoItem[i]?.push(j)))

  return grupos.map((g) => {
    let faturamento = 0
    let temFat = false
    let pagoComFatPlano = 0
    const medidas: (Medida | null)[] = indices.map(() => null)
    for (const nome of g.lojas) {
      const l = porNome.get(nome.trim())
      if (!l) continue
      if (l.faturamento !== null) {
        faturamento += l.faturamento
        temFat = true
      }
      for (const [i, pago, pelo, pagoComFat] of l.valores) {
        pagoComFatPlano += pagoComFat
        for (const j of indicesDoItem[i] ?? []) {
          const m = (medidas[j] ??= { pago: 0, pelo: 0, pagoComFat: 0 })
          m.pago += pago
          m.pelo += pelo
          m.pagoComFat += pagoComFat
        }
      }
    }
    return {
      chave: g.id,
      nome: g.nome,
      lojas: g.lojas,
      faturamento: temFat ? faturamento : null,
      medidas,
      pctDoPlano: temFat && faturamento > 0 ? pagoComFatPlano / faturamento : null,
      posicao: 0,
    }
  })
}

/** O % do faturamento de uma linha num índice (PI2); `null` sem compra ou sem faturamento. */
export function pctDaLinha(l: LinhaPorIndice, j: number): number | null {
  const m = l.medidas[j]
  if (!m || l.faturamento === null || l.faturamento <= 0) return null
  return m.pagoComFat / l.faturamento
}

/** A média das linhas de cada índice, por medida (PI5). */
export interface MediaDoIndice {
  pct: number | null
  reais: number | null
  amais: number | null
}

export function mediasDasLinhas(
  linhas: readonly LinhaPorIndice[],
  quantosIndices: number
): MediaDoIndice[] {
  return Array.from({ length: quantosIndices }, (_, j) => {
    let pagoComFat = 0
    let fat = 0
    let pago = 0
    let amais = 0
    let n = 0
    for (const l of linhas) {
      const m = l.medidas[j]
      if (!m) continue
      n++
      pago += m.pago
      amais += m.pago - m.pelo
      if (l.faturamento !== null && l.faturamento > 0) {
        pagoComFat += m.pagoComFat
        fat += l.faturamento
      }
    }
    return {
      pct: fat > 0 ? pagoComFat / fat : null,
      reais: n > 0 ? pago / n : null,
      amais: n > 0 ? amais / n : null,
    }
  })
}

/** O número que a coluna mostra — e que a ordenação e o gráfico usam. */
export function valorDaCelula(
  l: LinhaPorIndice,
  j: number,
  mostrar: Mostrar,
  media: MediaDoIndice | undefined
): number | null {
  const m = l.medidas[j]
  if (!m) return null
  if (mostrar === 'reais') return m.pago
  if (mostrar === 'amais') return m.pago - m.pelo
  const pct = pctDaLinha(l, j)
  if (mostrar === 'pct') return pct
  return pct === null || media?.pct == null ? null : pct - media.pct
}

/** A régua da coluna na medida mostrada (no Δ média, o zero). */
export function reguaDaColuna(media: MediaDoIndice | undefined, mostrar: Mostrar): number | null {
  if (!media) return null
  if (mostrar === 'delta') return media.pct === null ? null : 0
  return media[mostrar]
}

/**
 * Ordena pelo valor de uma coluna, com quem não tem valor SEMPRE no fim — em qualquer sentido
 * (a mesma regra do `ordenarPorValor` do Dashboard de Contas): linha sem dado no índice não é "a
 * menor de todas". Empate mantém a ordem de entrada.
 */
export function ordenarPorValor<T>(
  linhas: readonly T[],
  valor: (l: T) => number | null,
  sentido: SentidoDaOrdem
): T[] {
  return linhas
    .map((l, i) => ({ l, i, v: valor(l) }))
    .sort((a, b) => {
      if (a.v == null || b.v == null) {
        if (a.v == null && b.v == null) return a.i - b.i
        return a.v == null ? 1 : -1
      }
      if (a.v === b.v) return a.i - b.i
      return sentido === 'desc' ? b.v - a.v : a.v - b.v
    })
    .map((c) => c.l)
}

/** O menor e o maior valor da coluna (o verde e o vermelho); `null` sem disputa. */
export function extremosDaColuna(
  linhas: readonly LinhaPorIndice[],
  j: number,
  mostrar: Mostrar,
  media: MediaDoIndice | undefined
): { menor: number; maior: number } | null {
  if (mostrar !== 'pct' && mostrar !== 'amais') return null
  const vs = linhas
    .map((l) => valorDaCelula(l, j, mostrar, media))
    .filter((v): v is number => v !== null)
  if (vs.length < 2) return null
  const menor = Math.min(...vs)
  const maior = Math.max(...vs)
  return maior - menor > 1e-9 ? { menor, maior } : null
}

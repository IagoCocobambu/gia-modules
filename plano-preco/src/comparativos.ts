import { porCategoria, type GrupoDaArvore } from './arvore'
import type { ItemDoGrafico, OperacaoDoEscopo } from './types'

// A aba Comparativos (docs/conceito.md §23): a comparação ENTRE AS LOJAS ESCOLHIDAS na barra
// (pedido do usuário, 04/12/2026), no modelo da Comparativos do Dashboard de Contas (proposta A
// de docs/artefatos/comparativos-propostas.html). O plano (categoria → item) nas linhas e uma
// COLUNA por operação, região ou estado, cada uma medida contra a REFERÊNCIA — a média, a melhor
// ou a pior loja da seleção. Puro, sem React.
//
// ── AS CONTAS ────────────────────────────────────────────────────────────────
//
// • Preço da coluna no item = pago ÷ quantidade (o preço médio dos cartões). Loja que lançou
//   preço sem quantidade fica com a média dos preços lançados (`medio`, como no cartão Preço do
//   item nas lojas); ela não entra nas somas, porque não tem quantidade.
// • Coluna de GRUPO (região, estado) = consolidado: pago somado ÷ quantidade somada das lojas.
// • Referência — SEMPRE de LOJAS, mesmo com as colunas por região (como no modelo):
//   Média = pago somado ÷ quantidade somada das lojas escolhidas que compraram o item (loja que
//   compra mais pesa mais); Melhor e Pior = o menor e o maior preço entre elas. Item comprado
//   por UMA loja só não tem referência ("—"): a média dela seria ela mesma, e a tabela de zeros
//   se leria como resultado (a lição do modelo).
// • Δ = preço ÷ referência − 1. Ganho R$ = (preço − referência) × quantidade: quanto a coluna
//   economizaria pagando a referência (+) ou já economiza (−).
// • Linha da CATEGORIA: preço não se soma entre itens (kg, litro, unidade). Ela traz o pago, o Δ
//   ponderado (pago ÷ o que as mesmas quantidades custariam na referência − 1) e o Ganho somado,
//   só dos itens com referência.

export type Referencia = 'media' | 'melhor' | 'pior'
export type Mostrar = 'preco' | 'delta' | 'ganho' | 'tudo'
export type ColunasPor = 'operacao' | 'regiao' | 'estado'

/** Abaixo disto (em R$, para mais ou para menos) o Ganho fica em branco: é ruído. */
export const GANHO_MINIMO = 100

export const NOME_DA_REFERENCIA: Record<Referencia, string> = {
  media: 'a média das lojas',
  melhor: 'a melhor loja',
  pior: 'a pior loja',
}

/** Uma coluna da grade: uma loja, ou as lojas de uma região ou de um estado. */
export interface ColunaDaComparacao {
  id: string
  nome: string
  /** Os nomes das lojas (como o handler devolve: o nome da operação no cadastro). */
  lojas: string[]
}

/** O que uma coluna comprou de um item no período. */
export interface MedidaNoItem {
  pago: number
  quantidade: number
  /** `null` = a coluna não comprou o item. */
  preco: number | null
}

export interface Referencias {
  media: number | null
  melhor: number | null
  pior: number | null
  /** Quantas lojas compraram o item. */
  lojas: number
}

export interface ItemComparado {
  id: string
  categoria: string
  indice: string
  nome: string
  medida: string
  ref: Referencias
  /** Pago somado das lojas escolhidas. */
  pago: number
  porColuna: Map<string, MedidaNoItem>
}

export interface Celula {
  preco: number | null
  /** Pago (na linha da categoria, o preço não existe e a célula mostra o pago). */
  pago: number
  d: number | null
  ganho: number | null
}

const numeroDaLoja = (nome: string) =>
  Number(/^\s*(\d+)/.exec(nome)?.[1] ?? Number.POSITIVE_INFINITY)

const SEM = 'Sem cadastro'

/** As colunas da grade, na ordem: lojas pelo número; regiões e estados pelo nome. */
export function colunasDaComparacao(
  lojas: string[],
  operacoes: OperacaoDoEscopo[],
  por: ColunasPor
): ColunaDaComparacao[] {
  if (por === 'operacao')
    return [...lojas]
      .sort((a, b) => numeroDaLoja(a) - numeroDaLoja(b) || a.localeCompare(b, 'pt-BR'))
      .map((nome) => ({ id: `loja:${nome}`, nome, lojas: [nome] }))
  const porNome = new Map(operacoes.map((o) => [o.nome.trim(), o]))
  const grupos = new Map<string, string[]>()
  for (const nome of lojas) {
    const o = porNome.get(nome.trim())
    const chave = (por === 'regiao' ? o?.regiao : o?.estado) || SEM
    const lista = grupos.get(chave)
    if (lista) lista.push(nome)
    else grupos.set(chave, [nome])
  }
  return [...grupos]
    .sort((a, b) => (a[0] === SEM ? 1 : b[0] === SEM ? -1 : a[0].localeCompare(b[0], 'pt-BR')))
    .map(([nome, ls]) => ({ id: `${por}:${nome}`, nome, lojas: ls }))
}

/** As lojas que têm algum item no período (as que viram coluna). */
export function lojasComPlano(itens: ItemDoGrafico[]): string[] {
  const s = new Set<string>()
  for (const i of itens) for (const l of i.lojas) s.add(l.loja)
  return [...s]
}

const precoDaLoja = (l: { pago: number; quantidade: number; medio: number }) =>
  l.quantidade > 0 ? l.pago / l.quantidade : l.medio > 0 ? l.medio : null

/** Os itens com a referência das lojas e a medida de cada coluna. */
export function itensComparados(
  itens: ItemDoGrafico[],
  colunas: ColunaDaComparacao[]
): ItemComparado[] {
  const colunaDaLoja = new Map<string, string>()
  for (const c of colunas) for (const l of c.lojas) colunaDaLoja.set(l, c.id)
  return itens.map((i) => {
    const precos: number[] = []
    let pago = 0
    let quantidade = 0
    const porColuna = new Map<string, { pago: number; quantidade: number; medio: number[] }>()
    for (const l of i.lojas) {
      const p = precoDaLoja(l)
      if (p === null) continue
      precos.push(p)
      if (l.quantidade > 0) {
        pago += l.pago
        quantidade += l.quantidade
      }
      const c = colunaDaLoja.get(l.loja)
      if (!c) continue
      const m = porColuna.get(c) ?? { pago: 0, quantidade: 0, medio: [] }
      if (l.quantidade > 0) {
        m.pago += l.pago
        m.quantidade += l.quantidade
      } else m.medio.push(p)
      porColuna.set(c, m)
    }
    const ref: Referencias =
      precos.length < 2
        ? { media: null, melhor: null, pior: null, lojas: precos.length }
        : {
            media:
              quantidade > 0
                ? pago / quantidade
                : precos.reduce((a, b) => a + b, 0) / precos.length,
            melhor: Math.min(...precos),
            pior: Math.max(...precos),
            lojas: precos.length,
          }
    const medidas = new Map<string, MedidaNoItem>()
    for (const [c, m] of porColuna)
      medidas.set(c, {
        pago: m.pago,
        quantidade: m.quantidade,
        preco:
          m.quantidade > 0
            ? m.pago / m.quantidade
            : m.medio.length
              ? m.medio.reduce((a, b) => a + b, 0) / m.medio.length
              : null,
      })
    return {
      id: `${i.indice}|${i.descricao}`,
      categoria: i.categoriaNome,
      indice: i.indice,
      nome: i.descricao,
      medida: i.medida,
      ref,
      pago,
      porColuna: medidas,
    }
  })
}

/** A árvore categoria → item, na ordem do plano. */
export const arvoreDaComparacao = (itens: ItemComparado[]): GrupoDaArvore<ItemComparado>[] =>
  porCategoria(
    itens,
    (i) => i.categoria,
    (i) => i.indice
  )

/** A célula de um item numa coluna. */
export function celulaDoItem(
  item: ItemComparado,
  coluna: string,
  referencia: Referencia
): Celula | null {
  const m = item.porColuna.get(coluna)
  if (!m || m.preco === null) return null
  const r = item.ref[referencia]
  if (r === null || r <= 0) return { preco: m.preco, pago: m.pago, d: null, ganho: null }
  return {
    preco: m.preco,
    pago: m.pago,
    d: m.preco / r - 1,
    ganho: m.quantidade > 0 ? (m.preco - r) * m.quantidade : null,
  }
}

/** A célula de um conjunto de itens (a categoria, ou todos) numa coluna. */
export function celulaDosItens(
  itens: ItemComparado[],
  coluna: string,
  referencia: Referencia
): Celula | null {
  let pago = 0
  let pagoComRef = 0
  let naRef = 0
  let tem = false
  for (const i of itens) {
    const m = i.porColuna.get(coluna)
    if (!m || m.preco === null) continue
    tem = true
    pago += m.pago
    const r = i.ref[referencia]
    if (r === null || r <= 0 || m.quantidade <= 0) continue
    pagoComRef += m.pago
    naRef += r * m.quantidade
  }
  if (!tem) return null
  if (naRef <= 0) return { preco: null, pago, d: null, ganho: null }
  return { preco: null, pago, d: pagoComRef / naRef - 1, ganho: pagoComRef - naRef }
}

/** Degrau da distância: 0 = menos de 2%; 1 a 4 = 2%, 5%, 10% e 20% ou mais. */
export function intensidade(d: number): 0 | 1 | 2 | 3 | 4 {
  const a = Math.abs(d) * 100
  if (a < 2) return 0
  if (a < 5) return 1
  if (a < 10) return 2
  if (a < 20) return 3
  return 4
}

// Os tons do modelo (`comparacao.ts` do dashboard-contas): verde abaixo da referência (a favor),
// vermelho acima (contra), mais forte quanto mais longe; cinza perto dela.
const TONS_A_FAVOR = [
  '',
  'bg-success/10 text-success',
  'bg-success/20 text-success',
  'bg-success/30 text-success',
  'bg-success text-success-foreground font-semibold',
]
const TONS_CONTRA = [
  '',
  'bg-destructive/10 text-destructive',
  'bg-destructive/20 text-destructive',
  'bg-destructive/30 text-destructive',
  'bg-destructive text-destructive-foreground font-semibold',
]

/** A classe da célula pela distância (`null` = sem referência). */
export function tomDaDistancia(d: number | null): string {
  if (d === null) return 'text-muted-foreground'
  const n = intensidade(d)
  if (n === 0) return 'text-muted-foreground'
  return d < 0 ? TONS_A_FAVOR[n] : TONS_CONTRA[n]
}

/** Resumo das colunas: o Ganho somado de quem está acima da referência e a coluna mais cara. */
export function resumoDasColunas(
  itens: ItemComparado[],
  colunas: ColunaDaComparacao[],
  referencia: Referencia
): { acima: number; maisCara: { nome: string; d: number } | null } {
  let acima = 0
  let maisCara: { nome: string; d: number } | null = null
  for (const c of colunas) {
    const t = celulaDosItens(itens, c.id, referencia)
    if (!t || t.d === null || t.ganho === null) continue
    if (t.ganho > 0) acima += t.ganho
    if (!maisCara || t.d > maisCara.d) maisCara = { nome: c.nome, d: t.d }
  }
  return { acima, maisCara }
}

/** O cartão de uma coluna no "Resumo das N colunas" (conceito §23.4, CP8). */
export interface ResumoDaColuna {
  coluna: ColunaDaComparacao
  pago: number
  d: number | null
  ganho: number | null
  acima: number
  comprados: number
}

/** O resumo de cada coluna, na ordem da grade. */
export function resumosDasColunas(
  itens: ItemComparado[],
  colunas: ColunaDaComparacao[],
  referencia: Referencia
): ResumoDaColuna[] {
  return colunas.map((coluna) => {
    const total = celulaDosItens(itens, coluna.id, referencia)
    let acima = 0
    let comprados = 0
    for (const i of itens) {
      const c = celulaDoItem(i, coluna.id, referencia)
      if (!c) continue
      comprados++
      if (c.d !== null && c.d > 0 && intensidade(c.d) > 0) acima++
    }
    return {
      coluna,
      pago: total?.pago ?? 0,
      d: total?.d ?? null,
      ganho: total?.ganho ?? null,
      acima,
      comprados,
    }
  })
}

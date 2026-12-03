import type { SortingState } from '@gia-cb/ui'
import type { Campo } from './colunas-do-painel'

// A árvore das tabelas dos cartões (pedido do usuário, 03/12/2026): em "Todos os itens" ou numa
// categoria, a tabela agrupa em acordeão — categoria → item (Preço do item mês a mês) ou
// loja → categoria → item (Preço do item nas lojas, Consumo). Mesmo desenho da árvore por
// categoria das abas antigas (proposta A de docs/artefatos/categorias-propostas.html): as
// linhas de grupo e de item vão achatadas no `data` do `DataReport`, como a doc do SDK manda
// para árvores, e a ordenação é feita aqui, dentro de cada grupo, sem misturar os grupos.

export interface GrupoDaArvore<T> {
  /** Único na árvore inteira (inclui o caminho: `loja|categoria`). */
  id: string
  nome: string
  /** Os subgrupos; vazio no último nível, que tem os itens. */
  grupos: GrupoDaArvore<T>[]
  itens: T[]
}

export type LinhaDaArvore<T> =
  | {
      tipo: 'grupo'
      id: string
      nivel: number
      grupo: GrupoDaArvore<T>
      aberto: boolean
      /** Todos os itens debaixo do grupo (para o valor do grupo nas colunas). */
      todos: T[]
      secao: string
      /** Os nomes dos grupos acima deste (vazio no 1º nível). */
      caminho: string[]
    }
  | {
      tipo: 'item'
      id: string
      nivel: number
      item: T
      secao: string
      /** Os nomes dos grupos acima do item (ex.: `['03.CB JK', 'CAMARÃO']`). */
      caminho: string[]
    }

/** Todos os itens debaixo do grupo, em qualquer nível. */
export function itensDe<T>(g: GrupoDaArvore<T>): T[] {
  return g.grupos.length ? g.grupos.flatMap(itensDe) : g.itens
}

/** Os ids de todos os grupos (para "Abrir todos"). */
export function idsDosGrupos<T>(grupos: GrupoDaArvore<T>[]): string[] {
  return grupos.flatMap((g) => [g.id, ...idsDosGrupos(g.grupos)])
}

/** Cada item debaixo dos grupos da lista, com o caminho até ele (para o Excel). */
export function itensComCaminho<T>(
  grupos: GrupoDaArvore<T>[],
  caminho: string[] = []
): { caminho: string[]; item: T }[] {
  return grupos.flatMap((g) =>
    g.grupos.length
      ? itensComCaminho(g.grupos, [...caminho, g.nome])
      : g.itens.map((item) => ({ caminho: [...caminho, g.nome], item }))
  )
}

/** Sem acento e em minúsculas, para a busca. */
export const paraBusca = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * A árvore só com o que casa com a busca: o grupo cujo nome casa fica inteiro; senão, só os
 * subgrupos e itens que casam (e o grupo some se nada casar).
 */
export function filtrarArvore<T>(
  grupos: GrupoDaArvore<T>[],
  termo: string,
  textoDoItem: (item: T) => string
): GrupoDaArvore<T>[] {
  if (!termo) return grupos
  const out: GrupoDaArvore<T>[] = []
  for (const g of grupos) {
    if (paraBusca(g.nome).includes(termo)) {
      out.push(g)
      continue
    }
    const sub = filtrarArvore(g.grupos, termo, textoDoItem)
    const itens = g.itens.filter((i) => paraBusca(textoDoItem(i)).includes(termo))
    if (sub.length || itens.length) out.push({ ...g, grupos: sub, itens })
  }
  return out
}

type Valor = string | number | null

function comparar(a: Valor, b: Valor): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'pt-BR')
}

/**
 * As linhas da tabela: cada grupo seguido (se aberto) dos subgrupos e itens, ordenados pela
 * coluna escolhida DENTRO do grupo. O grupo só se reordena pela coluna que tem valor de grupo
 * (`noGrupo`); sem ela, fica na ordem da árvore. Valor vazio vai para o fim nos dois sentidos.
 */
export function achatarArvore<T>(
  grupos: GrupoDaArvore<T>[],
  abertos: ReadonlySet<string>,
  campos: Campo<T>[],
  nomeDoItem: (item: T) => string,
  sorting: SortingState
): LinhaDaArvore<T>[] {
  const ordem = sorting[0]
  const campo = ordem ? campos.find((c) => c.id === ordem.id) : undefined
  const sentido = ordem?.desc ? -1 : 1
  const porNome = ordem?.id === 'nome'

  const ordenarGrupos = (lista: GrupoDaArvore<T>[]) => {
    if (porNome) return [...lista].sort((a, b) => sentido * comparar(a.nome, b.nome))
    const noGrupo = campo?.noGrupo
    if (!noGrupo) return lista
    const v = new Map(lista.map((g) => [g.id, noGrupo(itensDe(g))]))
    return [...lista].sort((a, b) => {
      const va = v.get(a.id) ?? null
      const vb = v.get(b.id) ?? null
      if (va === null || vb === null) return comparar(va, vb)
      return sentido * comparar(va, vb)
    })
  }
  const ordenarItens = (lista: T[]) => {
    if (porNome) return [...lista].sort((a, b) => sentido * comparar(nomeDoItem(a), nomeDoItem(b)))
    if (!campo) return lista
    return [...lista].sort((a, b) => {
      const va = campo.valor(a)
      const vb = campo.valor(b)
      if (va === null || vb === null) return comparar(va, vb)
      return sentido * comparar(va, vb)
    })
  }

  const out: LinhaDaArvore<T>[] = []
  const descer = (
    lista: GrupoDaArvore<T>[],
    nivel: number,
    secao: string | null,
    caminho: string[]
  ) => {
    for (const g of ordenarGrupos(lista)) {
      const s = secao ?? g.id
      const aberto = abertos.has(g.id)
      out.push({
        tipo: 'grupo',
        id: `g:${g.id}`,
        nivel,
        grupo: g,
        aberto,
        todos: itensDe(g),
        secao: s,
        caminho,
      })
      if (!aberto) continue
      const abaixo = [...caminho, g.nome]
      if (g.grupos.length) descer(g.grupos, nivel + 1, s, abaixo)
      else
        ordenarItens(g.itens).forEach((item) =>
          out.push({
            tipo: 'item',
            id: `i:${g.id}|${nomeDoItem(item)}`,
            nivel: nivel + 1,
            item,
            secao: s,
            caminho: abaixo,
          })
        )
    }
  }
  descer(grupos, 0, null, [])
  return out
}

/** Compara o Nº do plano parte a parte (`6.2` antes de `6.18`); vazio vai para o fim. */
export function compararIndice(a: string, b: string): number {
  if (!a || !b) return a === b ? 0 : a ? -1 : 1
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let k = 0; k < Math.max(pa.length, pb.length); k++) {
    const d = (pa[k] ?? -1) - (pb[k] ?? -1)
    if (d) return d
  }
  return 0
}

/**
 * Agrupa itens por categoria, as categorias e os itens na ordem do plano (pelo Nº do item; a
 * categoria vem na posição do seu primeiro item).
 */
export function porCategoria<T>(
  itens: T[],
  categoria: (item: T) => string,
  indice: (item: T) => string,
  prefixo = ''
): GrupoDaArvore<T>[] {
  const ordenados = [...itens].sort((a, b) => compararIndice(indice(a), indice(b)))
  const grupos = new Map<string, GrupoDaArvore<T>>()
  for (const i of ordenados) {
    const nome = categoria(i) || 'Sem categoria'
    let g = grupos.get(nome)
    if (!g) {
      g = { id: `${prefixo}${nome}`, nome, grupos: [], itens: [] }
      grupos.set(nome, g)
    }
    g.itens.push(i)
  }
  return [...grupos.values()]
}

/** `1 item` / `12 itens`. */
export const quantosItens = (n: number) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? 'item' : 'itens'}`

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

/**
 * Loja → categoria → item (cartões Preço do item nas lojas e Consumo): as lojas pelo número,
 * as categorias e os itens na ordem do plano.
 */
export function porLojaECategoria<T>(
  linhas: T[],
  loja: (l: T) => string,
  categoria: (l: T) => string,
  indice: (l: T) => string
): GrupoDaArvore<T>[] {
  const porLoja = new Map<string, T[]>()
  for (const l of linhas) {
    const lista = porLoja.get(loja(l))
    if (lista) lista.push(l)
    else porLoja.set(loja(l), [l])
  }
  return [...porLoja]
    .sort((a, b) => numeroDaLoja(a[0]) - numeroDaLoja(b[0]) || a[0].localeCompare(b[0], 'pt-BR'))
    .map(([nome, lista]) => ({
      id: `loja:${nome}`,
      nome,
      grupos: porCategoria(lista, categoria, indice, `loja:${nome}|`),
      itens: [],
    }))
}

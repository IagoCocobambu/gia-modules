import { Layers } from 'lucide-react'
import type { SearchableOption } from '@gia-cb/ui'
import { compararIndice, quantosItens } from './arvore'

// As opções do seletor de item dos cartões (pedido do usuário, 03/12/2026: "a lista por
// categoria"): Todos os itens; depois cada categoria, na ordem do plano, seguida dos itens dela.
// Escolher a categoria mostra a árvore só dela; escolher o item, a lista daquele item.

export const TODOS = '__todos'
const CATEGORIA = 'cat:'

export type Escolha =
  { tipo: 'todos' } | { tipo: 'categoria'; nome: string } | { tipo: 'item'; valor: string }

export function lerEscolha(chave: string): Escolha {
  if (chave === TODOS) return { tipo: 'todos' }
  if (chave.startsWith(CATEGORIA)) return { tipo: 'categoria', nome: chave.slice(CATEGORIA.length) }
  return { tipo: 'item', valor: chave }
}

export const chaveDaCategoria = (nome: string) => `${CATEGORIA}${nome}`

interface ItemDoSeletor {
  /** O valor da opção (a chave do item no cartão). */
  valor: string
  nome: string
  categoria: string
  indice: string
}

export function opcoesPorCategoria(itens: ItemDoSeletor[]): SearchableOption<string>[] {
  const ordenados = [...itens].sort((a, b) => compararIndice(a.indice, b.indice))
  const porCategoria = new Map<string, ItemDoSeletor[]>()
  for (const i of ordenados) {
    const nome = i.categoria || 'Sem categoria'
    porCategoria.set(nome, [...(porCategoria.get(nome) ?? []), i])
  }
  const out: SearchableOption<string>[] = [{ value: TODOS, label: 'Todos os itens' }]
  for (const [categoria, lista] of porCategoria) {
    out.push({
      value: chaveDaCategoria(categoria),
      label: categoria,
      description: `Categoria inteira · ${quantosItens(lista.length)}`,
      leading: <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden />,
    })
    for (const i of lista)
      out.push({
        value: i.valor,
        label: i.nome,
        description: categoria,
        // Recuo: o item fica debaixo da categoria.
        leading: <span className="inline-block w-4 shrink-0" aria-hidden />,
      })
  }
  return out
}

/**
 * Só os itens, na ordem do plano, com a categoria embaixo do nome — para o cartão que mostra
 * sempre um item (Consumo: pedido do usuário, 07/12/2026).
 */
export function opcoesDosItens(itens: ItemDoSeletor[]): SearchableOption<string>[] {
  return [...itens]
    .sort((a, b) => compararIndice(a.indice, b.indice))
    .map((i) => ({ value: i.valor, label: i.nome, description: i.categoria || 'Sem categoria' }))
}

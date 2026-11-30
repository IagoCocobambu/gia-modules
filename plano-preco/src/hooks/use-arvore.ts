import { useCallback, useMemo, useState } from 'react'
import type { SortingState } from '@gia-cb/ui'

// A árvore por categoria das tabelas do Plano Comparativo (a mesma das outras abas — R11):
// as categorias abrem e fecham, e a ordenação é CONTROLADA (`sorting` do DataReport),
// ordenando os itens dentro de cada categoria sem misturar os grupos.

interface ItemDaArvore {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
}

export interface CategoriaDe<T> {
  num: string
  nome: string
  itens: T[]
}

export type LinhaDe<T> =
  | { tipo: 'categoria'; id: string; categoria: CategoriaDe<T>; aberta: boolean }
  | { tipo: 'item'; id: string; item: T }

/**
 * @param valor o valor do item numa coluna, para ordenar (`null` vai para o fim). Passe uma
 *   função estável (`useCallback`) — ela entra nas dependências da árvore.
 */
export function useArvore<T extends ItemDaArvore>(
  itens: T[],
  valor: (item: T, coluna: string) => number | string | null
) {
  const categorias = useMemo(() => {
    const porNum = new Map<string, CategoriaDe<T>>()
    for (const i of itens) {
      let c = porNum.get(i.categoria)
      if (!c) {
        c = { num: i.categoria, nome: i.categoriaNome, itens: [] }
        porNum.set(i.categoria, c)
      }
      c.itens.push(i)
    }
    return [...porNum.values()]
  }, [itens])

  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(() => new Set())
  const [sorting, setSorting] = useState<SortingState>([])
  const ordem = sorting[0]

  const linhas = useMemo<LinhaDe<T>[]>(() => {
    const ordenar = (lista: T[]): T[] => {
      if (!ordem || ordem.id === 'item') return ordem?.desc ? [...lista].reverse() : lista
      return [...lista].sort((a, b) => {
        const va = valor(a, ordem.id)
        const vb = valor(b, ordem.id)
        if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1
        const d =
          typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb), 'pt-BR')
        return ordem.desc ? -d : d
      })
    }
    const out: LinhaDe<T>[] = []
    for (const c of categorias) {
      const aberta = !fechadas.has(c.num)
      out.push({ tipo: 'categoria', id: `c:${c.num}`, categoria: c, aberta })
      if (aberta)
        for (const item of ordenar(c.itens))
          out.push({ tipo: 'item', id: `i:${c.num}|${item.indice}|${item.descricao}`, item })
    }
    return out
  }, [categorias, fechadas, ordem, valor])

  const alternar = useCallback(
    (num: string) =>
      setFechadas((atual) => {
        const nova = new Set(atual)
        if (nova.has(num)) nova.delete(num)
        else nova.add(num)
        return nova
      }),
    []
  )
  const todasFechadas = categorias.length > 0 && fechadas.size === categorias.length
  const alternarTodas = useCallback(
    () => setFechadas(todasFechadas ? new Set() : new Set(categorias.map((c) => c.num))),
    [todasFechadas, categorias]
  )

  return { categorias, linhas, alternar, todasFechadas, alternarTodas, sorting, setSorting }
}

/** Os itens a exportar das linhas à vista: os itens e, de cada categoria FECHADA, todos. */
export function itensDasLinhas<T>(linhas: LinhaDe<T>[]): T[] {
  const out: T[] = []
  for (const l of linhas) {
    if (l.tipo === 'item') out.push(l.item)
    else if (!l.aberta) out.push(...l.categoria.itens)
  }
  return out
}

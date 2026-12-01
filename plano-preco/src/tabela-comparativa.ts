import type { ItemDaTabela, LinhaComparativa, PrecosDaLoja } from './types'

// As contas da Tabela Comparativa (docs/conceito.md §19), a partir dos preços de cada mês que o
// handler devolve. Ficam fora dos componentes (o ESLint do host só aceita componentes nos
// arquivos de componente).

/** Uma loja num item: atual (TC2), médio, mínimo, máximo, variação e vs. média da rede. */
export function linhaComparativa(
  item: ItemDaTabela,
  l: PrecosDaLoja,
  meses: string[]
): LinhaComparativa | null {
  const com = l.precos.flatMap((p, i) => (p === null ? [] : [{ p, i }]))
  if (com.length === 0) return null
  const vs = com.map((c) => c.p)
  const primeiro = vs[0]
  const ultimo = com[com.length - 1]
  const medio = vs.reduce((a, b) => a + b, 0) / vs.length
  return {
    categoria: l.loja,
    categoriaNome: l.loja,
    indice: item.indice,
    descricao: item.descricao,
    conta: item.categoriaNome,
    medida: item.medida,
    loja: l.loja,
    precos: l.precos,
    atual: ultimo.p,
    mesAtual: meses[ultimo.i] ?? '',
    medio,
    minimo: Math.min(...vs),
    maximo: Math.max(...vs),
    meses: vs.length,
    variacao: vs.length > 1 && primeiro > 0 ? ultimo.p / primeiro - 1 : null,
    mediaRede: item.mediaRede,
    vsRede: item.mediaRede && item.mediaRede > 0 ? medio / item.mediaRede - 1 : null,
  }
}

export interface ExtremoDaTabela {
  preco: number
  loja: string
  /** Os meses (`AAAA-MM`) em que essa loja pagou esse preço. */
  meses: string[]
}

/**
 * O melhor (menor) ou o pior (maior) preço do item entre as operações escolhidas, com a loja e
 * os meses. Empate: a loja em ordem alfabética (R3).
 */
export function extremoDoItem(
  item: ItemDaTabela,
  meses: string[],
  tipo: 'melhor' | 'pior'
): ExtremoDaTabela | null {
  let achado: ExtremoDaTabela | null = null
  for (const l of item.lojas)
    l.precos.forEach((p, i) => {
      if (p === null) return
      const melhor = !achado || (tipo === 'melhor' ? p < achado.preco : p > achado.preco)
      const empate = achado !== null && p === achado.preco
      if (melhor && !empate) achado = { preco: p, loja: l.loja, meses: [meses[i]] }
      else if (empate && achado) {
        if (l.loja === achado.loja) achado.meses.push(meses[i])
        else if (l.loja.localeCompare(achado.loja, 'pt-BR') < 0)
          achado = { preco: p, loja: l.loja, meses: [meses[i]] }
      }
    })
  return achado
}

/** A média de todos os preços mensais do item nas operações escolhidas. */
export function mediaDasEscolhidas(item: ItemDaTabela): number | null {
  let soma = 0
  let n = 0
  for (const l of item.lojas)
    for (const p of l.precos)
      if (p !== null) {
        soma += p
        n++
      }
  return n > 0 ? soma / n : null
}

/** Só os meses com compra, na ordem: a série do minigráfico (os pontos são as compras). */
export const serieComCompra = (precos: Array<number | null>): number[] =>
  precos.filter((p): p is number => p !== null)

// Tipos do domínio. O shape de `ItemConsolidado` e `ConsolidadoResposta` é o que o handler
// `src/server/consolidado.ts` devolve (docs/conceito.md §5).

/** De que lista de compras é o item (R12): Coco Bambu, Vasto ou as duas (mesmo produto). */
export type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

/** Um item do plano de preço no consolidado da rede (R1: número + descrição). */
export interface ItemConsolidado {
  /** Número da categoria (`1`). */
  categoria: string
  /** Nome da categoria (`CAMARÃO`). */
  categoriaNome: string
  /** `1.1` */
  indice: string
  descricao: string
  marca: Marca
  /** Unidade do item (`KG`, `UND`, `L`…); vazia quando o DW não diz. */
  medida: string
  melhor: number | null
  lojaMelhor: string | null
  /** `AAAA-MM` do melhor preço. */
  mesMelhor: string | null
  pior: number | null
  lojaPior: string | null
  mesPior: string | null
  /** Média simples dos preços diferentes de zero (R4). */
  medio: number | null
  quantidade: number
  /** Média do preço contando os zeros × quantidade, igual ao Superset (R6). */
  gasto: number
  /** Quantas lojas tiveram preço do item no período. */
  lojas: number
}

export interface ConsolidadoResposta {
  de: string
  ate: string
  /** O último mês do período com dado no DW (`AAAA-MM`); `null` = nenhum. */
  ultimoMes: string | null
  itens: ItemConsolidado[]
}

/** O período consultado (a foto do clique em Pesquisar). */
export interface Consulta {
  de: string
  ate: string
}

/** Uma categoria do consolidado, com os seus itens e o total gasto (R11). */
export interface Categoria {
  num: string
  nome: string
  itens: ItemConsolidado[]
  gasto: number
}

/** A linha da árvore da tabela: a categoria (linha-pai) ou um item. */
export type LinhaConsolidado =
  | { tipo: 'categoria'; id: string; categoria: Categoria; aberta: boolean }
  | { tipo: 'item'; id: string; item: ItemConsolidado }

/** As abas da tela, na ordem do painel do Superset. */
export type Aba =
  | 'consolidado'
  | 'individual'
  | 'gasto-faturamento'
  | 'comparativo'
  | 'consumo'
  | 'marcas'
  | 'grafico-lojas'
  | 'grafico-meses'
  | 'tabela-comparativa'

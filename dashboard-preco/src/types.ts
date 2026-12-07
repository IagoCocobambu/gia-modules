// Tipos do domínio: o que os handlers `visao-geral`, `grafico-lojas`, `consumo` e `operacoes`
// devolvem (docs/conceito.md).

/** De que lista de compras é o item (R12): Coco Bambu, Vasto ou as duas (mesmo produto). */
export type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

/** O período e as operações consultados (a foto do clique em Pesquisar). */
export interface Consulta {
  de: string
  ate: string
  /** As refs das operações escolhidas, em ordem (para a chave do cache). */
  operacoes: string[]
  /** As operações por extenso, para o Excel (“todas as operações (104)”, “01.CB GOIANIA”…). */
  rotuloOperacoes: string
  /**
   * As operações escolhidas com nome e região, como o servidor as recebe. Ele usa estes dados só
   * para as lojas de FORA do escopo, e só para quem tem `dashboard-preco.ler-rede`.
   */
  lojas: LojaDoPedido[]
}

/** Uma operação escolhida, como vai no corpo do pedido (`lojas`). */
export interface LojaDoPedido {
  ref: string
  nome: string
  regiao: string
}

/** Uma operação do escopo do usuário (handler `operacoes`). */
export interface OperacaoDoEscopo {
  ref: string
  nome: string
  estado: string
  regiao: string
}

/** Um item que a loja consumiu no período (cartão Consumo, §15). */
export interface ItemConsumido {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  quantidade: number
}

/** Uma loja da Análise de Consumo: o faturamento do período e os itens consumidos. */
export interface LojaConsumo {
  loja: string
  /** `null` = o DW não tem o faturamento da loja. */
  faturamento: number | null
  itens: ItemConsumido[]
}

export interface ConsumoResposta {
  de: string
  ate: string
  lojas: LojaConsumo[]
}

/** O preço de um item numa loja (cartão Preço do item nas lojas, §17). */
export interface PrecoNaLoja {
  loja: string
  medio: number
  minimo: number
  maximo: number
  /** Meses com compra no período. */
  meses: number
  /** Quantidade comprada e o pago (preço × quantidade) no período. */
  quantidade: number
  pago: number
  /** As mesmas compras pelo menor preço da rede no mês (gasto a mais = pago − pelo). */
  pelo: number
  /** O preço do primeiro e do último mês com compra no período (`mes` = `AAAA-MM`). */
  primeiro: { preco: number; mes: string }
  ultimo: { preco: number; mes: string }
}

/** O melhor ou o pior preço de um item: a loja, os meses e as marcas. */
export interface Extremo {
  preco: number
  loja: string
  meses: string[]
  /** Vazio = não informada. */
  marcas: string[]
}

export interface ItemDoGrafico {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Média de todos os preços > 0 do item nas lojas escolhidas. */
  media: number
  /** Preço médio do item na rede inteira no período (Σ preço × qtd ÷ Σ qtd). */
  mediaRede: number
  /** Da loja de maior preço médio para a de menor. */
  lojas: PrecoNaLoja[]
  melhor: Extremo | null
  pior: Extremo | null
}

export interface GraficoLojasResposta {
  de: string
  ate: string
  itens: ItemDoGrafico[]
}

/** Contra o que a Visão geral compara o período (o "Comparar com" do painel, VG4). */
export type ModoDeComparacao = 'ano' | 'anterior'

/** Uma loja num mês (handler `visao-geral`, VG1–VG2). */
export interface LojaNoMes {
  /** `AAAA-MM`. */
  mes: string
  loja: string
  /** Região da rede (NCO, NE, SPC, SPISE, SUL); vazia quando o cadastro não tem. */
  regiao: string
  pago: number
  /** O que as mesmas compras custariam pelo menor preço da rede no mês. */
  pelo: number
  /** `null` = sem faturamento no DW. */
  faturamento: number | null
}

/** O pago de uma categoria ou de um item no período (Visão geral). */
export interface ParteDoGasto {
  nome: string
  /** Número do item no plano (`1.1`); vazio na categoria. */
  indice: string
  /** Categoria do item (vazia na linha de categoria). */
  categoria: string
  medida: string
  pago: number
  pelo: number
  /** Quantos lançamentos fora do padrão (VG3) entraram. */
  foraDoPadrao: number
  /** Quantidade comprada (só faz sentido no item: a categoria mistura unidades). */
  quantidade: number
  /** Menor e maior preço lançado no período (preço > 0), nas lojas escolhidas. */
  menor: number | null
  maior: number | null
  /** Lojas que compraram. */
  lojas: number
}

/** Um preço abaixo de 40% da mediana do item no mês (VG3): entra na conta, só é sinalizado. */
export interface PrecoForaDoPadrao {
  mes: string
  loja: string
  item: string
  medida: string
  preco: number
  mediana: number
  quantidade: number
}

/** Um item num mês, nas operações escolhidas (handler `visao-geral`). */
export interface ItemNoMes {
  mes: string
  item: string
  pago: number
  pelo: number
  quantidade: number
}

/** Um item num mês do período, na rede inteira (handler `visao-geral`). */
export interface ItemNaRede {
  mes: string
  item: string
  /** Menor preço > 0 lançado na rede. */
  menor: number
  /** Σ preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços. */
  medio: number
}

export interface VisaoGeralResposta {
  de: string
  ate: string
  /** Do 1º mês da comparação (até 12 meses antes) ao último do período. */
  lojas: LojaNoMes[]
  categorias: ParteDoGasto[]
  itens: ParteDoGasto[]
  foraDoPadrao: PrecoForaDoPadrao[]
  /** Do 1º mês da comparação ao último do período. */
  itensNoMes: ItemNoMes[]
  /** Só os meses do período. */
  itensNaRede: ItemNaRede[]
}

/** Uma loja escolhida num mês, para um item (handler `item-meses`). */
export interface LojaNoMesDoItem {
  loja: string
  mes: string
  medio: number
  quantidade: number
  pago: number
  pelo: number
  menorRede: number
  medioRede: number
}

export interface ItemMesesResposta {
  de: string
  ate: string
  item: string
  lojas: LojaNoMesDoItem[]
}

/** Um item do plano na aba Por índice (handler `por-indice`). */
export interface ItemDoPlano {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  medida: string
}

/** Uma loja na aba Por índice: o faturamento e, por item comprado, o pago. */
export interface LojaPorIndice {
  loja: string
  /** Soma do faturamento dos meses do período que têm faturamento; `null` = nenhum. */
  faturamento: number | null
  /** `[posição em itens, pago, pelo melhor preço, pago só nos meses com faturamento]`. */
  valores: Array<[number, number, number, number]>
}

export interface PorIndiceResposta {
  de: string
  ate: string
  itens: ItemDoPlano[]
  lojas: LojaPorIndice[]
}

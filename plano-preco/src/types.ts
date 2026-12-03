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

/** O período e as operações consultados (a foto do clique em Pesquisar). */
export interface Consulta {
  de: string
  ate: string
  /** As refs das operações escolhidas, em ordem (para a chave do cache). */
  operacoes: string[]
  /** As operações por extenso, para o Excel (“todas as operações (104)”, “01.CB GOIANIA”…). */
  rotuloOperacoes: string
}

/** Uma operação do escopo do usuário (handler `operacoes`). */
export interface OperacaoDoEscopo {
  ref: string
  nome: string
  estado: string
  regiao: string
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
  | 'visao-geral'
  | 'consolidado'
  | 'individual'
  | 'gasto-faturamento'
  | 'comparativo'
  | 'consumo'
  | 'marcas'
  | 'grafico-lojas'
  | 'grafico-meses'
  | 'tabela-comparativa'

/** Os valores de um item num mês (aba Plano Individual, I3). */
export interface ValoresDoMes {
  /** Média simples dos preços diferentes de zero; `null` = nenhuma loja comprou. */
  preco: number | null
  quantidade: number
  /** Preço × quantidade (`0` sem compra). */
  total: number
}

/** Um item da aba Plano Individual: a rede inteira, mês a mês. */
export interface ItemMensal {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Por mês (`AAAA-MM`). */
  meses: Record<string, ValoresDoMes>
  /** O período (I7). */
  periodo: ValoresDoMes
}

export interface GastoDoMes {
  mes: string
  aMais: number
  faturamento: number
  /** Fração (0,0537 = 5,37%); `null` sem faturamento. */
  percentual: number | null
}

export interface IndividualResposta {
  de: string
  ate: string
  /** Os meses do período com dado no DW (`AAAA-MM`). */
  meses: string[]
  itens: ItemMensal[]
  gasto: { meses: GastoDoMes[]; periodo: Omit<GastoDoMes, 'mes'> }
}

/** A medida que a tabela do Plano Individual mostra. */
export type Medida = 'total' | 'preco' | 'quantidade'

/** Os valores de uma loja num mês (aba Gasto vs. Faturamento). */
export interface ValoresDaLoja {
  /** Pago acima do menor preço da rede. */
  aMais: number
  /** Gasto total com os itens do plano. */
  gasto: number
  /** Faturamento da loja; `null` = sem faturamento no DW. */
  faturamento: number | null
}

export interface LojaGasto {
  loja: string
  /** Região da rede (NCO, NE, SPC, SPISE, SUL); vazia quando o DW não diz. */
  regiao: string
  /** Por mês (`AAAA-MM`). */
  meses: Record<string, ValoresDaLoja>
  /** Os meses com faturamento somados (G3, G6). */
  periodo: ValoresDaLoja
}

export interface GastoFaturamentoResposta {
  de: string
  ate: string
  meses: string[]
  lojas: LojaGasto[]
}

/** O que a tabela do Gasto vs. Faturamento mostra. */
export type MedidaGasto = 'aMais' | 'gasto'

/** Um período da sub-aba Ano: preço médio pago, quantidade e total gasto (C2, C3). */
export interface ValoresDoPeriodo {
  preco: number | null
  quantidade: number
  total: number
}

/** Um item da sub-aba Ano do Plano Comparativo. */
export interface ItemComparativo {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  atual: ValoresDoPeriodo
  anterior: ValoresDoPeriodo
  melhor: number | null
  lojaMelhor: string | null
  mesMelhor: string | null
  pior: number | null
  lojaPior: string | null
  mesPior: string | null
  lojas: number
}

export interface ComparativoResposta {
  /** Os períodos comparados de fato (C7); `null` = sem dado no período. */
  atual: { de: string; ate: string } | null
  anterior: { de: string; ate: string } | null
  itens: ItemComparativo[]
}

/** `[preço médio pago | null, quantidade, total pago]` de uma loja; `null` = sem linha. */
export type ValoresNaLoja = [number | null, number, number] | null

/** Um item da sub-aba Loja do Plano Comparativo. */
export interface ItemPorLoja {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Na ordem de `lojas` da resposta. */
  valores: ValoresNaLoja[]
}

export interface ComparativoLojasResposta {
  de: string
  ate: string
  lojas: string[]
  itens: ItemPorLoja[]
}

/** A medida das sub-abas do Plano Comparativo. */
export type MedidaComparativo = 'total' | 'preco' | 'quantidade'

/** As sub-abas do Plano Comparativo. */
export type SubAbaComparativo = 'ano' | 'loja'

/** Um item que a loja consumiu no período (aba Análise de Consumo, §15). */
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

/** Uma linha-item da árvore da Análise de Consumo: o grupo (`categoria`) é a LOJA. */
export interface ItemDaLoja {
  /** A loja (o grupo da árvore). */
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  /** A categoria do plano (camarão, hortifrúti…). */
  conta: string
  marca: Marca
  medida: string
  quantidade: number
  /** Quantidade ÷ faturamento da loja × 1 milhão; `null` sem faturamento. */
  porMi: number | null
  faturamento: number | null
}

/** O melhor preço de um item numa loja e a marca dele (aba Análise Marcas, §16). */
export interface ItemComMarca {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  medida: string
  melhor: number
  /** As marcas do melhor preço; vazio = não informada. */
  marcas: string[]
  /** Os meses do melhor preço (`AAAA-MM`). */
  meses: string[]
}

export interface LojaMarcas {
  loja: string
  itens: ItemComMarca[]
}

export interface MarcasResposta {
  de: string
  ate: string
  lojas: LojaMarcas[]
}

/** Uma linha-item da árvore da Análise Marcas: o grupo (`categoria`) é a LOJA. */
export interface MarcaDaLoja {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  /** A categoria do plano. */
  conta: string
  medida: string
  melhor: number
  marcas: string[]
  meses: string[]
}

/** O preço de um item numa loja (aba Gráfico Comparativo (Lojas), §17). */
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

/** Uma linha-item da árvore “Geral” do Gráfico Comparativo (Lojas): o grupo é a LOJA. */
export interface ItemNaLoja {
  /** A loja (o grupo da árvore). */
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  /** A categoria do plano. */
  conta: string
  medida: string
  medio: number
  minimo: number
  maximo: number
  meses: number
  /** A média das lojas no item (a régua da faixa ±40%). */
  media: number
  /** Preço médio da loja ÷ média das lojas − 1; `null` sem média. */
  vsMedia: number | null
  fora: 'acima' | 'abaixo' | null
}

/** Por mês (na ordem de `meses`): `[pago, pelo menor preço da rede]`; `null` = sem compra. */
export type PagoNoMes = [number, number] | null

/** Uma loja no modo Geral do Gráfico Comparativo (Meses), §18. */
export interface LojaGeralMeses {
  loja: string
  meses: PagoNoMes[]
}

/** Um item no Gráfico Comparativo (Meses): a rede e as operações escolhidas, mês a mês. */
export interface ItemDosMeses {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  mediaRede: Array<number | null>
  menorRede: Array<number | null>
  escolhidas: Array<number | null>
  lojas: Array<{ loja: string; precos: Array<number | null> }>
}

export interface GraficoMesesResposta {
  de: string
  ate: string
  meses: string[]
  geral: LojaGeralMeses[]
  itens: ItemDosMeses[]
}

/** Uma linha da tabela loja × mês (% acima do melhor preço, ou preço médio pago). */
export interface LinhaLojaMes {
  loja: string
  valores: Array<number | null>
  periodo: number | null
}

/** Tabela Comparativa (docs/conceito.md §19): o preço de cada mês de uma loja num item. */
export interface PrecosDaLoja {
  loja: string
  /** Na ordem de `meses` da resposta; `null` = sem compra no mês. */
  precos: Array<number | null>
}

export interface ItemDaTabela {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** A média dos preços > 0 do item na rede inteira, no período (TC3). */
  mediaRede: number | null
  lojas: PrecosDaLoja[]
}

export interface TabelaComparativaResposta {
  de: string
  ate: string
  /** Os meses com compra das operações escolhidas (`AAAA-MM`), em ordem. */
  meses: string[]
  itens: ItemDaTabela[]
}

/**
 * Uma linha da Tabela Comparativa: uma loja num item, com as contas da tela. No modo Geral o
 * grupo da árvore (`categoria`) é a LOJA; com um item, cada linha é uma loja.
 */
export interface LinhaComparativa {
  /** O grupo da árvore (Geral): a loja. */
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  /** A categoria do plano. */
  conta: string
  medida: string
  loja: string
  precos: Array<number | null>
  /** O preço do último mês com compra (TC2) e o mês (`AAAA-MM`). */
  atual: number
  mesAtual: string
  medio: number
  minimo: number
  maximo: number
  /** Meses com compra. */
  meses: number
  /** Último ÷ primeiro preço com compra − 1; `null` com um mês só. */
  variacao: number | null
  mediaRede: number | null
  /** Preço médio da loja ÷ média da rede no item − 1; `null` sem média. */
  vsRede: number | null
}

/** Contra o que a Visão geral compara o período (o "Comparar com" da aba, VG4). */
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

export interface VisaoGeralResposta {
  de: string
  ate: string
  /** Do 1º mês da comparação (até 12 meses antes) ao último do período. */
  lojas: LojaNoMes[]
  categorias: ParteDoGasto[]
  itens: ParteDoGasto[]
  foraDoPadrao: PrecoForaDoPadrao[]
}

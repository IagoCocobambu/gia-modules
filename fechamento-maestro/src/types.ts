// Tipos do domínio — fechamento dos pedidos de delivery do Maestro, lidos da API
// do DW (`/Delivery/?loc_ref=`) e conciliados no handler `src/server/fechamento.ts`.
// Os nomes dos campos seguem o JSON da API e os do legado (Fechamento Diário
// Maestro, UniGUI), pra que a tela e o export batam com ele.

/** Loja que o usuário pode consultar: Empresa com CNPJ do escopo do usuário. */
export interface FechamentoLoja {
  empresaId: number
  nome: string
  /**
   * Número da loja com 2 dígitos ("01"), o `loc_ref` da API de delivery. Vem do
   * vínculo com a BI do Simphony (`locRefs.BIAPI`) ou, na falta, do nome. `null`
   * quando não há nenhum dos dois: a loja aparece e a pesquisa avisa que falta o número.
   */
  locRef: string | null
  ativo: boolean
}

/**
 * Tipo da forma de pagamento (regra do legado, no handler). Na tela: ONLINE,
 * ONLINE VR (`adquirente`, soma em Adquirentes), OFFLINE e SEM CLASSIFICAÇÃO.
 */
export type TipoPagamento = 'online' | 'adquirente' | 'offline' | 'nao_classificado'

export interface Pagamento {
  descricao: string
  valor: number | null
  tipo: TipoPagamento
}

export interface Desconto {
  descricao: string
  valor: number | null
}

/** Pedido de delivery já conciliado. Datas em hora de São Paulo, sem fuso. */
export interface PedidoFechamento {
  id: string
  n_pedido: string
  /** Dia do fechamento (`YYYY-MM-DD`) — data de criação do pedido. */
  data: string
  data_de_criacao: string | null
  data_de_acao: string | null
  n_parceiro: string | null
  n_conta: string | null
  /**
   * CPF, e-mail, telefone, número e referência chegam MASCARADOS do servidor sem
   * `fechamento-maestro.ver-dados-cliente` (ex.: `***.456.789-**`).
   */
  cpf_cliente: string | null
  nome_cliente: string | null
  /** Quantos pedidos o cliente já fez (informado pela API). */
  quantidade_pedidos: number | null
  email_cliente: string | null
  telefone_cliente: string | null
  street_name: string | null
  street_number: string | null
  reference: string | null
  retirada: string | null
  confirmado_por: string | null
  cancelado_por: string | null
  origem: string | null
  status_do_pedido: string | null
  tipo_entrega: string | null
  /** Quem entregou, como vem da API: LOJA, IFOOD, 99FOOD ou null (não informado). */
  entregue_por: string | null
  nome_loja: string | null
  valor_do_pedido: number
  valor_da_entrega: number
  total_pago: number
  desconto_total: number
  incentivo_parceiro: number
  forma_de_pagamentos: string | null
  descontos: string | null
  pagamentos: Pagamento[]
  lista_descontos: Desconto[]
  total_pago_online: number
  /** ONLINE VR pago antes (" - PRE PAGO"): vale no app ou no parceiro, sem o `abatimento_adquirentes`. */
  total_pago_adquirentes_online: number
  /** ONLINE VR sem " - PRE PAGO": vale passado na entrega (ex.: VR Refeição). */
  total_pago_adquirentes_offline: number
  total_pago_offline: number
  /** Parte do offline recebida pelo entregador do parceiro (RN-13); 0 na entrega própria. */
  total_pago_offline_parceiro: number
  total_nao_classificado: number
  total_de_descontos: number
  /** Benefício do parceiro ao cliente que vai para Descontos parceiro (RN-10); 0 se não se aplica. */
  desconto_parceiro: number
  /** Quanto do `desconto_parceiro` sai do Online (só se o pedido tem parte ONLINE). */
  abatimento_online: number
  /** Incentivo da 99 que veio com o nome do vale; já fora de `total_pago_adquirentes_online` (RN-10). */
  abatimento_adquirentes: number
  cancelado: boolean
  /** Status DISPATCHED ou DELIVERED. COMPLETED é o prato pronto, ainda não saiu. */
  venda_concluida: boolean
  check_pagamentos: boolean
  check_descontos: boolean
  divergencias: string[]
}

export interface FechamentoResposta {
  pedidos: PedidoFechamento[]
  /** `true` quando CPF, e-mail, telefone e endereço vieram mascarados. */
  dadosClienteMascarados: boolean
}

/** Uma linha do fechamento diário: os pedidos de um dia somados. */
export interface ResumoDia {
  data: string
  /** Todos os pedidos do dia, inclusive os cancelados. */
  pedidos: number
  cancelados: number
  /** Valores abaixo: só pedidos NÃO cancelados. */
  valor_do_pedido: number
  valor_da_entrega: number
  total_pago: number
  /** Online já sem o benefício que foi para Descontos parceiro (como o card). */
  online: number
  adquirentes_online: number
  adquirentes_offline: number
  /** Offline inteiro: entrega própria + entrega parceiro. */
  offline: number
  offline_proprio: number
  offline_parceiro: number
  nao_classificado: number
  /** Desconto total dos pedidos com venda concluída (como o card Descontos loja). */
  descontos_loja: number
  /** Benefício do parceiro ao cliente, dos não cancelados (como o card Descontos parceiro). */
  descontos_parceiro: number
  /** Pedidos não cancelados com algum check reprovado. */
  divergentes: number
}

/**
 * Os 12 indicadores do legado e a divisão do Offline por entregador (RN-13). Valores de venda: só pedidos NÃO cancelados; os
 * cancelados têm os seus.
 */
/** Indicador da barra de totais que serve de filtro da tabela (todos menos divergentes). */
export type FiltroTotal = Exclude<keyof TotaisPeriodo, 'divergentes'>

export interface TotaisPeriodo {
  /** Online menos o benefício que foi para Descontos parceiro. */
  online: number
  adquirentes_online: number
  adquirentes_offline: number
  /** Offline inteiro: entrega própria + entrega parceiro. */
  offline: number
  offline_proprio: number
  offline_parceiro: number
  cancelado_online: number
  cancelado_adquirentes_online: number
  cancelado_adquirentes_offline: number
  cancelado_offline: number
  /** Desconto total dos pedidos com venda concluída (DISPATCHED ou DELIVERED). */
  descontos_loja: number
  /** Benefício do parceiro ao cliente (`desconto_parceiro`, RN-10). */
  descontos_parceiro: number
  /** Valor em formas de pagamento que a regra não reconheceu. */
  nao_classificado: number
  /** Quantas formas de pagamento ficaram sem classificação. */
  pagamentos_sem_classificacao: number
  /** Pedidos não cancelados com algum check reprovado. */
  divergentes: number
}

/** Venda de um canal (origem do pedido) no período: só pedidos NÃO cancelados. */
export interface VendaCanal {
  /** `origem` como veio da API; "Sem origem" quando a API não informou. */
  canal: string
  /** Soma do total pago. */
  valor: number
  pedidos: number
}

/** Uma forma de pagamento sem classificação e o pedido de onde veio. */
export interface PagamentoSemClassificacao {
  pedido: PedidoFechamento
  pagamento: Pagamento
}

/** Snapshot do clique em "Pesquisar" — é ele que as tabelas e o export mostram. */
export interface Consulta {
  empresaId: number
  lojaNome: string
  de: string
  ate: string
}

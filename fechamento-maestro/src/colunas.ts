import type { PedidoFechamento } from './types'

// O que cada coluna da tabela de pedidos mostra e, nas calculadas, a conta (padrão 25
// do AGENTS.md da raiz). Um texto só para a dica do título e para a FAQ — no celular a
// dica não abre, e é a FAQ que explica.

/** Os campos do pedido que viram coluna, mais o Tipo (calculado na tela). */
export type ColunaId =
  | Extract<
      keyof PedidoFechamento,
      | 'data'
      | 'total_pago_online'
      | 'total_pago_adquirentes_online'
      | 'total_pago_adquirentes_offline'
      | 'total_pago_offline'
      | 'total_de_descontos'
      | 'venda_concluida'
      | 'check_pagamentos'
      | 'check_descontos'
      | 'n_pedido'
      | 'data_de_criacao'
      | 'data_de_acao'
      | 'n_parceiro'
      | 'n_conta'
      | 'cpf_cliente'
      | 'nome_cliente'
      | 'quantidade_pedidos'
      | 'email_cliente'
      | 'telefone_cliente'
      | 'street_name'
      | 'street_number'
      | 'reference'
      | 'retirada'
      | 'confirmado_por'
      | 'cancelado_por'
      | 'origem'
      | 'status_do_pedido'
      | 'valor_do_pedido'
      | 'valor_da_entrega'
      | 'total_pago'
      | 'desconto_total'
      | 'desconto_parceiro'
      | 'forma_de_pagamentos'
      | 'descontos'
      | 'tipo_entrega'
      | 'nome_loja'
    >
  | 'tipo'

interface Coluna {
  titulo: string
  dica: string
}

export const COLUNAS: Record<ColunaId, Coluna> = {
  data: {
    titulo: 'Data',
    dica: 'Dia do fechamento em que o pedido cai: o dia em que ele foi criado, no horário de São Paulo.',
  },
  total_pago_online: {
    titulo: 'Total pago online',
    dica: 'Conta: soma das formas do tipo ONLINE do pedido (pagas antes, no app ou no parceiro), sem tirar o que vai para Descontos parceiro.',
  },
  total_pago_adquirentes_online: {
    titulo: 'Total pago adquirentes online',
    dica: 'Conta: soma dos vales (ONLINE VR) pagos antes, com PRE PAGO no nome. No 99Food, sem o incentivo da 99 que vem junto.',
  },
  total_pago_adquirentes_offline: {
    titulo: 'Total pago adquirentes offline',
    dica: 'Conta: soma dos vales (ONLINE VR) passados na entrega, sem PRE PAGO no nome.',
  },
  total_pago_offline: {
    titulo: 'Total pago offline',
    dica: 'Conta: soma das formas do tipo OFFLINE (dinheiro ou maquininha, na entrega).',
  },
  total_de_descontos: {
    titulo: 'Total de descontos',
    dica: 'Conta: soma dos itens listados em Descontos.',
  },
  venda_concluida: {
    titulo: 'Venda concluída',
    dica: 'Sim quando o pedido saiu da loja: status Despachado ou Entregue.',
  },
  check_pagamentos: {
    titulo: 'Check pagamentos',
    dica: 'OK quando todas as formas têm valor e classificação e a soma delas é igual ao Total pago. Senão, Divergente.',
  },
  check_descontos: {
    titulo: 'Check descontos',
    dica: 'OK quando o Total de descontos é igual ao Desconto total. Senão, Divergente.',
  },
  n_pedido: { titulo: 'Nº pedido', dica: 'Número do pedido que o cliente e a loja veem.' },
  data_de_criacao: {
    titulo: 'Data criação',
    dica: 'Quando o pedido foi criado, no horário de São Paulo.',
  },
  data_de_acao: {
    titulo: 'Data de ação',
    dica: 'Quando o pedido teve a última ação no Maestro, no horário de São Paulo.',
  },
  n_parceiro: {
    titulo: 'Nº parceiro',
    dica: 'Número do pedido no parceiro (ex.: iFood).',
  },
  n_conta: { titulo: 'Nº conta', dica: 'Número da conta do pedido no Maestro.' },
  cpf_cliente: {
    titulo: 'CPF cliente',
    dica: 'CPF do cliente. Vem mascarado para quem não tem a permissão de ver dados pessoais.',
  },
  nome_cliente: { titulo: 'Nome cliente', dica: 'Nome do cliente que fez o pedido.' },
  quantidade_pedidos: {
    titulo: 'Qtd pedidos',
    dica: 'Quantos pedidos este cliente já fez, segundo o Maestro.',
  },
  email_cliente: {
    titulo: 'Email cliente',
    dica: 'E-mail do cliente. Vem mascarado para quem não tem a permissão de ver dados pessoais.',
  },
  telefone_cliente: {
    titulo: 'Telefone cliente',
    dica: 'Telefone do cliente. Vem mascarado para quem não tem a permissão de ver dados pessoais.',
  },
  street_name: { titulo: 'Rua', dica: 'Rua do endereço de entrega.' },
  street_number: {
    titulo: 'Número',
    dica: 'Número do endereço de entrega. Vem mascarado para quem não tem a permissão de ver dados pessoais.',
  },
  reference: {
    titulo: 'Referência',
    dica: 'Ponto de referência ou complemento da entrega. Vem mascarado para quem não tem a permissão de ver dados pessoais.',
  },
  retirada: { titulo: 'Retirada', dica: 'Se o cliente retirou o pedido na loja.' },
  confirmado_por: { titulo: 'Confirmado por', dica: 'Quem confirmou o pedido no Maestro.' },
  cancelado_por: { titulo: 'Cancelado por', dica: 'Quem cancelou o pedido no Maestro.' },
  origem: {
    titulo: 'Origem',
    dica: 'Canal de venda do pedido (iFood, App Coco Bambu, 99Food, Pedido manual...). A cor é a mesma do anel de canais.',
  },
  status_do_pedido: {
    titulo: 'Status do pedido',
    dica: 'Situação atual do pedido no Maestro. Os cancelados ficam fora dos valores de venda.',
  },
  valor_do_pedido: {
    titulo: 'Valor do pedido',
    dica: 'Subtotal do pedido, como veio do Maestro.',
  },
  valor_da_entrega: {
    titulo: 'Valor da entrega',
    dica: 'Taxa de entrega do pedido, como veio do Maestro.',
  },
  total_pago: {
    titulo: 'Total pago',
    dica: 'Total pago no pedido, como veio do Maestro. É com ele que a soma das formas de pagamento é conferida.',
  },
  desconto_total: {
    titulo: 'Desconto total',
    dica: 'Total de descontos do pedido, como veio do Maestro. É com ele que a soma dos Descontos é conferida.',
  },
  desconto_parceiro: {
    titulo: 'Descontos parceiro',
    dica: 'iFood: soma das formas BENEFICIO IFOOD, sem o frete, em pedido com vale ou pago na entrega. 99Food pago com vale: incentivo da 99 − taxa de serviço.',
  },
  forma_de_pagamentos: {
    titulo: 'Forma de pagamento',
    dica: 'As formas de pagamento como vieram do Maestro, com o valor de cada uma entre parênteses.',
  },
  tipo: {
    titulo: 'Tipo',
    dica: 'Tipo de cada forma de pagamento: ONLINE (paga antes), ONLINE VR (vale), OFFLINE (paga na entrega) ou SEM CLASSIFICAÇÃO.',
  },
  descontos: {
    titulo: 'Descontos',
    dica: 'Os descontos como vieram do Maestro, com o valor de cada um entre parênteses.',
  },
  tipo_entrega: {
    titulo: 'Tipo de entrega',
    dica: 'Se a entrega é da própria loja ou do parceiro.',
  },
  nome_loja: { titulo: 'Nome loja', dica: 'Nome da loja, como veio do Maestro.' },
}

/** Linhas da tabela da FAQ (Markdown) com as colunas pedidas. */
export const linhasDaFaq = (ids: ColunaId[]) =>
  ids.map((id) => `| **${COLUNAS[id].titulo}** | ${COLUNAS[id].dica} |`).join('\n')

/** Colunas que aparecem de cara, na ordem da tabela. */
export const COLUNAS_ATIVAS: ColunaId[] = [
  'n_pedido',
  'data_de_criacao',
  'n_parceiro',
  'n_conta',
  'nome_cliente',
  'origem',
  'status_do_pedido',
  'total_pago',
  'desconto_total',
  'desconto_parceiro',
  'forma_de_pagamentos',
  'tipo',
]

/** Colunas que nascem desligadas: ligam-se pelo menu de colunas. */
export const COLUNAS_DESLIGADAS = (Object.keys(COLUNAS) as ColunaId[]).filter(
  (id) => !COLUNAS_ATIVAS.includes(id)
)

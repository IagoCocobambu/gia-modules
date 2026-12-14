import { defineTour } from '@gia-cb/sdk/modules'

// O tour é o treinamento de quem chega (padrão 4: sem comparar com o sistema anterior).
export const tour = defineTour({
  module_id: 'dashboard-plano-porcionamento-desperdicio',
  steps: [
    {
      id: 'plano',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-plano"]',
      title: 'Porcionamento ou Desperdícios',
      body: 'Escolha o **plano**. **Porcionamento**: quanto do Kg liberado virou porção e o preço real do Kg. **Desperdícios**: o que foi jogado fora, em quantidade e em R$. Trocar o plano não pede nova consulta.',
      placement: 'bottom',
    },
    {
      id: 'lojas',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-lojas"]',
      title: 'Lojas',
      body: 'Marque uma ou mais lojas — busque pelo nome, pelo número ou pela região, ou marque uma **região** inteira. A tela abre com as lojas do seu acesso.',
      placement: 'bottom',
    },
    {
      id: 'periodo',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-periodo"]',
      title: 'Período',
      body: 'Um mês, ou de um mês até outro: o botão de calendário abre o **até**. Depois, clique em **Consultar**.',
      placement: 'bottom',
    },
    {
      id: 'consultar',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-consultar"]',
      title: 'Consultar',
      body: 'Busca o plano das **lojas escolhidas** no período. Nada é consultado antes deste clique. O tour continua quando a Visão geral aparecer.',
      placement: 'bottom',
    },
    {
      id: 'numeros',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-visao-numeros"]',
      title: 'Os quatro números',
      body: 'No **Porcionamento**: aproveitamento real, aproveitamento global, Kg liberado e preço real do Kg. Em **Desperdícios**: o valor jogado fora, a média por loja e por mês, os itens e as lojas com perda. A seta compara com o **ano anterior** ou o **período anterior** (escolha em **Comparar com**), sempre a mesma loja no mesmo mês. Passe o mouse no número para ver a conta.',
      placement: 'bottom',
    },
    {
      id: 'evolucao',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-visao-evolucao"]',
      title: 'Evolução',
      body: 'O **mês a mês** do período ao lado do mesmo mês da comparação (em colunas, ou a **tracejada** nas linhas). Em Desperdícios, também o **ano a ano**, nos mesmos meses do período.',
      placement: 'top',
    },
    {
      id: 'composicao',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-visao-composicao"]',
      title: 'Composição',
      body: 'Do que é feito o resultado: em que virou o Kg liberado de cada item (**nobre**, **secundário**, **subproduto**), ou em que contas, categorias e itens está o dinheiro jogado fora.',
      placement: 'top',
    },
    {
      id: 'lojas-desempenho',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-visao-lojas"]',
      title: 'Desempenho das lojas',
      body: 'Cada loja ao lado das lojas escolhidas juntas (o traço). O botão **⤢** no canto de cada cartão abre a **tela cheia**, com o gráfico e a **tabela completa** — Plano Consolidado, Individual, Comparativo e as demais —, com busca, filtros, calculadora e **Exportar**.',
      placement: 'top',
    },
  ],
})

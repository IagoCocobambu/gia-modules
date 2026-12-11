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
      id: 'tabela',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-tabela-area"]',
      title: 'Contas e itens',
      body: 'Cada **conta** (1 CARNES, 2 PEIXES…) com os itens embaixo; clique na conta para fechar ou abrir. Passe o mouse no título de uma coluna para ver o que ela mostra e a conta. Os percentuais são sempre **Kg ÷ Kg liberado** do conjunto. O **Exportar** baixa a aba em Excel.',
      placement: 'top',
    },
    {
      id: 'abas',
      screen: '/dashboard-plano-porcionamento-desperdicio',
      target: '[data-tour="dashboard-plano-porcionamento-desperdicio-abas"]',
      title: 'As visões, embaixo da tabela',
      body: 'Cada plano tem quatro visões: **Consolidado** (o período), **Individual** (mês a mês), os **comparativos** e, no porcionamento, a lista **BD Porcionamento**. O **Total** à direita diz quantos itens a aba mostra.',
      placement: 'top',
    },
  ],
})

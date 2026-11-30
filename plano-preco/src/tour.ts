import { defineTour } from '@gia-cb/sdk/modules'

export const tour = defineTour({
  module_id: 'plano-preco',
  steps: [
    {
      id: 'filtros',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-filtros"]',
      title: 'Período',
      body: 'Escolha o **mês inicial** e o **mês final**; o botão de calendário troca entre um mês só e um período. A tela abre de janeiro até o mês corrente. No celular, a barra se recolhe ao pesquisar e a seta a reabre.',
      placement: 'bottom',
    },
    {
      id: 'pesquisar',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-pesquisar"]',
      title: 'Pesquisar',
      body: 'Busca o consolidado da **rede inteira** no período. Nada é consultado antes deste clique. O tour continua quando a tabela aparecer.',
      placement: 'bottom',
    },
    {
      id: 'abas',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-abas"]',
      title: 'As abas',
      body: 'As abas ficam logo abaixo dos filtros. Por enquanto, o **Plano Consolidado** e o **Plano Individual** têm conteúdo; as outras entram nas próximas versões.',
      placement: 'bottom',
    },
    {
      id: 'tabela',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-tabela"]',
      title: 'Item a item, por categoria',
      body: 'Cada **categoria** mostra o número de itens e o **total gasto**; clique nela para abrir ou fechar, e ela fica presa no topo ao rolar. Em cada item: a **marca** (CB, Vasto ou as duas), o **melhor** e o **pior preço** da rede, com a loja e o mês, o **preço médio**, a **quantidade** e o **total gasto**.',
      placement: 'top',
    },
    {
      id: 'acoes',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-acoes"]',
      title: 'Filtros, categorias e Exportar',
      body: 'O **funil** filtra as colunas (ex.: o nome do item); **Abrir todas** e **Fechar todas** mostram tudo ou só o gasto por categoria; **Exportar** baixa o Excel dos itens que a tabela mostra. No celular, a barra tem também o campo de **busca**.',
      placement: 'bottom',
    },
    {
      id: 'individual-indicadores',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-individual-indicadores"]',
      title: 'Plano Individual: gasto a mais',
      body: 'Abra a aba **Plano Individual** para ver a rede mês a mês — o tour continua nela. Os indicadores mostram quanto a rede **pagou acima do menor preço da rede** e quanto isso representa do **faturamento**; abaixo, a porcentagem de cada mês.',
      placement: 'bottom',
    },
    {
      id: 'individual-medida',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-individual-medida"]',
      title: 'Uma medida por vez',
      body: 'Escolha o que a tabela mostra em cada mês: **Total gasto**, **Preço** ou **Quantidade**. A coluna **Período** resume o item. O Excel leva as três medidas e o gasto a mais.',
      placement: 'bottom',
    },
  ],
})

import { defineTour } from '@gia-cb/sdk/modules'

export const tour = defineTour({
  module_id: 'plano-preco',
  steps: [
    {
      id: 'filtros',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-filtros"]',
      title: 'Período',
      body: 'Use um atalho — **Este ano**, **Últimos 3 meses** ou **Último mês** — ou escolha o mês em **De** e em **Até**. A tela abre em **Este ano** (de janeiro até o mês passado). No celular, a barra se recolhe ao pesquisar e a seta a reabre.',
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
      body: 'As abas ficam logo abaixo dos filtros. Por enquanto, só o **Plano Consolidado** tem conteúdo; as outras entram nas próximas versões.',
      placement: 'bottom',
    },
    {
      id: 'tabela',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-tabela"]',
      title: 'Item a item, por categoria',
      body: 'Cada **categoria** mostra o número de itens e o **total gasto**; clique nela para abrir ou fechar, e ela fica presa no topo ao rolar. Em cada item: o **melhor** e o **pior preço** da rede, com a loja e o mês, o **preço médio**, a **quantidade** e o **total gasto**.',
      placement: 'top',
    },
    {
      id: 'acoes',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-acoes"]',
      title: 'Busca, categorias e Exportar',
      body: 'Busque o item ou a categoria; **Abrir todas** e **Fechar todas** mostram tudo ou só o gasto por categoria; **Exportar** baixa o Excel dos itens que a tabela mostra.',
      placement: 'bottom',
    },
  ],
})

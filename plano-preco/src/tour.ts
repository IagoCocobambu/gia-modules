import { defineTour } from '@gia-cb/sdk/modules'

export const tour = defineTour({
  module_id: 'plano-preco',
  steps: [
    {
      id: 'frame',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-frame"]',
      title: 'Lista de países',
      body: 'Estes dados vêm de uma **API pública externa** (Banco Mundial), carregados por um handler server-side do módulo. Em telas largas, os botões `<` `>` nas laterais expandem a largura.',
      placement: 'bottom',
    },
    {
      id: 'busca',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-toolbar"]',
      title: 'Busca em tempo real',
      body: 'Filtre por **país, região ou capital** enquanto digita. Os filtros por coluna (ícone de funil) aceitam operadores (igual, contém, vazio…).',
      placement: 'bottom',
    },
    {
      id: 'exportar',
      screen: '/plano-preco',
      target: '[data-tour="plano-preco-toolbar"]',
      title: 'Exportar em CSV',
      body: 'O botão de exportar baixa a lista atual em CSV — respeitando a busca/filtro aplicado. Aparece só com a permissão `plano-preco.exportar`.',
      placement: 'bottom',
    },
  ],
})

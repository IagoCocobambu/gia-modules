import { defineTour } from '@gia-cb/sdk/modules'

// Caminho da primeira vez: a barra de filtros e o que aparece depois da pesquisa. As abas
// só existem depois de pesquisar, então o passo da área de conteúdo explica as cinco; o
// detalhe de cada número está na FAQ.

export const tour = defineTour({
  module_id: 'acompanhamento-consumo',
  steps: [
    {
      id: 'filtros',
      screen: '/acompanhamento-consumo',
      target: '[data-tour="acompanhamento-consumo-filtros"]',
      title: 'Loja e período',
      body: 'Escolha a **loja** e o **período** (até 12 meses, sem passar do mês atual). A loja e o período valem para todas as abas. Em **Mostrar**, escolha ver o **consumo** (kWh, m³) ou o **faturamento** (consumo por R$ 1.000 vendidos), e **Mensal** ou **Diário** (média por dia): vale para o módulo inteiro, sem pesquisar de novo. No celular, a barra recolhe ao pesquisar; a seta do cabeçalho reabre.',
      placement: 'bottom',
    },
    {
      id: 'pesquisar',
      screen: '/acompanhamento-consumo',
      target: '[data-tour="acompanhamento-consumo-pesquisar"]',
      title: 'Pesquisar',
      body: 'Busca os dados da loja. Com a mesma loja e o mesmo período na tela, o botão vira **Atualizar**.',
      placement: 'bottom',
    },
    {
      id: 'configuracoes',
      screen: '/acompanhamento-consumo',
      target: '[data-tour="acompanhamento-consumo-configuracoes"]',
      title: 'Configurações da loja',
      body: 'Para o time central, em 3 abas: modo de lançamento (leitura ou consumo), medidores (relógios extras de água e gás e medidores internos de energia) e metas (a meta por dia de cada utilidade e a tolerância de cor). Um Salvar grava todas as abas.',
      placement: 'bottom',
    },
    {
      id: 'conteudo',
      screen: '/acompanhamento-consumo',
      target: '[data-tour="acompanhamento-consumo-conteudo"]',
      title: 'As cinco abas',
      body: 'Depois de pesquisar, as abas ficam **embaixo**: **Painel** (consumo ou faturamento, meta por dia e o resumo mês a mês), **Diário** (lançar a leitura do dia, importar planilha, trocas de medidor, Exportar e PDF; o botão **Dados** mostra a água mês a mês e a água e o gás de cozinha dia a dia, com gráfico), **Valores de conta** (faturas pagas — o **Enviar faturas** abre um assistente que lê cada fatura (pelo modelo da concessionária ou pela IA), uma por passo, e grava tudo no fim —, desvios contra o ano anterior, concessionária × mercado livre e o detalhamento com o faturamento do mês, com gráficos mês a mês pelo botão **Gráfico**), **Análise de Água** (lojas lado a lado; por enquanto desativada) e **Auditoria** (quem alterou o quê). O contador **Total** mostra as linhas da aba aberta.',
      placement: 'top',
    },
    {
      id: 'faq',
      screen: '/acompanhamento-consumo',
      target: '[data-tour="acompanhamento-consumo-filtros"]',
      title: 'Dúvidas',
      body: 'Cada número da tela está explicado na **FAQ** do módulo: consumo em 24 h, evolução, razão, meta, mapa de calor, desvios e a leitura automática das faturas (pelo modelo da concessionária ou pela IA). Para rever este passeio, use o botão ao lado do título.',
      placement: 'bottom',
    },
  ],
})

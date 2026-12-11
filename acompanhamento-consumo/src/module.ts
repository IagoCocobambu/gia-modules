import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { acompanhamentoConsumoPermissions } from './permissions'
import { acompanhamentoConsumoRoutes } from './routes'

export const acompanhamentoConsumoModule = defineModule({
  id: 'acompanhamento-consumo',
  label: 'Acompanhamento de Consumo',
  version: '0.2.0',
  description:
    'Leituras diárias de energia, água e gás de cada loja: consumo do dia e do mês, consumo por faturamento, metas, contas pagas e comparação com o ano anterior.',
  icon: 'gauge',
  defaultNavPath: '/acompanhamento-consumo',
  // Menu: Controle de Qualidade › Acompanhamento de Consumo (decisão D03) — o mesmo lugar do
  // GIA antigo. Grupo novo: o portal deriva o rótulo do id até ganhar um rótulo próprio.
  navGroup: 'controle-de-qualidade',
  permissions: acompanhamentoConsumoPermissions,
  dependsOn: [],
  // A loja (operação) é escolhida na barra de filtros da própria tela.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(acompanhamentoConsumoModule, () =>
  Promise.resolve({ routes: acompanhamentoConsumoRoutes })
)

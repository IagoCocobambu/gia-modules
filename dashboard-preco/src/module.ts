import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { dashboardPrecoPermissions } from './permissions'
import { dashboardPrecoRoutes } from './routes'

export const dashboardPrecoModule = defineModule({
  id: 'dashboard-preco',
  label: 'Dashboard de Preço',
  version: '0.1.1',
  description:
    'Os preços de compra dos itens do plano nas operações do seu acesso, num painel de cartões: o pago e o gasto a mais acima do melhor preço da rede, mês a mês, por categoria, item e loja, o consumo por faturamento e os preços fora do padrão; a aba Comparativos, com as lojas escolhidas lado a lado contra a média, a melhor e a pior; e a aba Por índice, o ranking das lojas em cada categoria, item ou no total, em % do faturamento.',
  icon: 'tags',
  defaultNavPath: '/dashboard-preco',
  // Menu: Dashboards › Planos › Dashboard de Preço, ao lado do Plano de Adega. O grupo
  // `dashboards` e o sub-grupo Planos são montados pelo host (NAV_TREE).
  navGroup: 'dashboards',
  permissions: dashboardPrecoPermissions,
  dependsOn: [],
  // Só leitura do DW; as operações vêm do campo Operações da tela (escopo do usuário), não do
  // contexto de Empresa/Operação.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(dashboardPrecoModule, () => Promise.resolve({ routes: dashboardPrecoRoutes }))

import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { dashboardPlanoPorcionamentoDesperdicioPermissions } from './permissions'
import { dashboardPlanoPorcionamentoDesperdicioRoutes } from './routes'

export const dashboardPlanoPorcionamentoDesperdicioModule = defineModule({
  id: 'dashboard-plano-porcionamento-desperdicio',
  label: 'Dashboards de Porcionamento e Desperdícios',
  version: '0.1.0',
  description:
    'O porcionamento das proteínas (aproveitamento, rendimentos e preço real do Kg) e o desperdício das lojas (quantidade e R$), mês a mês e loja a loja, lidos do DW.',
  icon: 'ChefHat',
  defaultNavPath: '/dashboard-plano-porcionamento-desperdicio',
  // Menu: Dashboards › Planos › Dashboards de Porcionamento e Desperdícios. O grupo
  // `dashboards` e o sub-grupo Planos são montados pelo host (NAV_TREE), como nos
  // outros dashboards de plano — ver INTEGRATION.md § Menu.
  navGroup: 'dashboards',
  permissions: dashboardPlanoPorcionamentoDesperdicioPermissions,
  dependsOn: [],
  // Só leitura do DW. A loja é escolhida na própria tela, não no contexto do portal.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(dashboardPlanoPorcionamentoDesperdicioModule, () =>
  Promise.resolve({ routes: dashboardPlanoPorcionamentoDesperdicioRoutes })
)

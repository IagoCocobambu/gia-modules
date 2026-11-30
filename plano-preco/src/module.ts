import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { planoPrecoPermissions } from './permissions'
import { planoPrecoRoutes } from './routes'

export const planoPrecoModule = defineModule({
  id: 'plano-preco',
  label: 'Plano de Preço',
  version: '0.1.0',
  description:
    'Os preços de compra dos itens do plano em toda a rede: melhor e pior preço de cada item com a loja e o mês, o mês a mês da rede e o gasto a mais sobre o faturamento.',
  icon: 'tags',
  defaultNavPath: '/plano-preco',
  // Menu: Dashboards › Planos › Plano de Preço, ao lado do Plano de Adega. O grupo
  // `dashboards` e o sub-grupo Planos são montados pelo host (NAV_TREE).
  navGroup: 'dashboards',
  permissions: planoPrecoPermissions,
  dependsOn: [],
  // Só leitura do DW, da rede inteira: não depende de Empresa/Operação do contexto.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(planoPrecoModule, () => Promise.resolve({ routes: planoPrecoRoutes }))

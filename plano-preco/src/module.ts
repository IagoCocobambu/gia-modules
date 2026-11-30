import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { planoPrecoPermissions } from './permissions'
import { planoPrecoRoutes } from './routes'

export const planoPrecoModule = defineModule({
  id: 'plano-preco',
  label: 'Plano de Preço',
  version: '0.1.0',
  description:
    'Plano de Preço — consulta do plano de preço no DW (só leitura). Descrição final a definir no conceito.',
  icon: 'tags',
  defaultNavPath: '/plano-preco',
  // Menu: Dashboards › Planos › Plano de Preço, ao lado do Plano de Adega. O grupo
  // `dashboards` e o sub-grupo Planos são montados pelo host (NAV_TREE).
  navGroup: 'dashboards',
  permissions: planoPrecoPermissions,
  dependsOn: [],
  // Read-only sobre fonte externa — não depende de Empresa/Operação.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(planoPrecoModule, () => Promise.resolve({ routes: planoPrecoRoutes }))

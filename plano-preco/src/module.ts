import { defineModule, registerModule } from '@gia-cb/sdk/modules'
import { planoPrecoPermissions } from './permissions'
import { planoPrecoRoutes } from './routes'

export const planoPrecoModule = defineModule({
  id: 'plano-preco',
  label: 'Dashboard de Preços',
  version: '0.1.0',
  description:
    'Os preços de compra dos itens do plano em toda a rede, num painel de cartões: o pago e o gasto a mais acima do melhor preço da rede, mês a mês, por categoria, item e loja, o consumo por faturamento e os preços fora do padrão; a aba Comparativos, com as lojas escolhidas lado a lado contra a média, a melhor e a pior; e a aba Por índice, o ranking das lojas em cada categoria, item ou no total, em % do faturamento.',
  icon: 'tags',
  defaultNavPath: '/plano-preco',
  // Menu: Dashboards › Planos › Dashboard de Preços, ao lado do Plano de Adega. O grupo
  // `dashboards` e o sub-grupo Planos são montados pelo host (NAV_TREE).
  navGroup: 'dashboards',
  permissions: planoPrecoPermissions,
  dependsOn: [],
  // Só leitura do DW, da rede inteira: não depende de Empresa/Operação do contexto.
  requiresContext: { empresa: false, operacao: false },
})

registerModule(planoPrecoModule, () => Promise.resolve({ routes: planoPrecoRoutes }))

import { definePermissions } from '@gia-cb/sdk/permissions'

// Um groupPath para todas as permissões do módulo (máx. 2 níveis), no mesmo grupo dos outros
// planos (Plano de Adega, Dashboard de Preço).
export const dashboardPlanoPorcionamentoDesperdicioPermissions = definePermissions({
  moduleId: 'dashboard-plano-porcionamento-desperdicio',
  permissions: [
    {
      key: 'dashboard-plano-porcionamento-desperdicio.ler',
      description:
        'Consultar e exportar os planos de porcionamento e de desperdícios das lojas do seu acesso',
      groupPath: ['Planos', 'Dashboards de Porcionamento e Desperdícios'],
    },
    {
      key: 'dashboard-plano-porcionamento-desperdicio.exportar',
      // Reservada: o Exportar usa a `.ler` (padrão 20 do workspace). O `gia validate` exige
      // uma chave de ação — ver couvert/docs/questionamentos-sdk/Q-03.
      description: 'Reservada — hoje não libera nada na tela (não precisa atribuir)',
      groupPath: ['Planos', 'Dashboards de Porcionamento e Desperdícios'],
    },
  ],
})

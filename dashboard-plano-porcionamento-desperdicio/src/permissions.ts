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
      // A rede inteira (conceito §7, 11/12/2026): quem compara a rede vê todas as lojas; sem
      // esta chave, só as do próprio acesso. O NOME É IMPOSTO PELA SDK (`<moduleId>.ler-rede`)
      // e pelas RPCs do portal — renomear desliga a ampliação em silêncio. Só amplia a
      // CONSULTA: o módulo não grava nada. A chave do módulo é a Empresa, e o SDK ainda não
      // tem o modo de leitura por Empresa: a decisão fica no handler, com `hasPermission`
      // (acompanhamento-consumo/docs/questionamentos-sdk/Q-03; padrão 24).
      key: 'dashboard-plano-porcionamento-desperdicio.ler-rede',
      description:
        'Consultar todas as lojas da rede nos dashboards, e não só as do seu acesso. Somente leitura; usar junto com a de consultar',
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

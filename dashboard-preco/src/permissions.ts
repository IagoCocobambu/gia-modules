import { definePermissions } from '@gia-cb/sdk/permissions'

// Um groupPath para todas as permissões do módulo (máx. 2 níveis), no mesmo grupo do
// Plano de Adega.
export const dashboardPrecoPermissions = definePermissions({
  moduleId: 'dashboard-preco',
  permissions: [
    {
      key: 'dashboard-preco.ler',
      description: 'Consultar e exportar o plano de preço das operações do seu acesso',
      groupPath: ['Planos', 'Dashboard de Preço'],
    },
    {
      // A rede inteira (pedido do usuário, 07/12/2026): os Diretores comparam todas as lojas; a
      // Auditoria, sem esta chave, fica nas lojas do próprio acesso. O NOME É IMPOSTO PELA SDK
      // (`<moduleId>.ler-rede`) e pela RPC `operacoes_da_rede` do portal — renomear desliga a
      // ampliação em silêncio. Só amplia a CONSULTA: o módulo não grava nada.
      key: 'dashboard-preco.ler-rede',
      description:
        'Consultar todas as lojas da rede no painel, e não só as do seu acesso. Somente leitura; usar junto com a de consultar',
      groupPath: ['Planos', 'Dashboard de Preço'],
    },
    {
      key: 'dashboard-preco.exportar',
      // Reservada: o Exportar usa a `.ler` (padrão 20 do workspace). O `gia validate` exige
      // uma chave de ação — ver couvert/docs/questionamentos-sdk/Q-03.
      description: 'Reservada — hoje não libera nada na tela (não precisa atribuir)',
      groupPath: ['Planos', 'Dashboard de Preço'],
    },
  ],
})

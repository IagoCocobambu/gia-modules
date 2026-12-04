import { definePermissions } from '@gia-cb/sdk/permissions'

// Um groupPath para todas as permissões do módulo (máx. 2 níveis), no mesmo grupo do
// Plano de Adega.
export const planoPrecoPermissions = definePermissions({
  moduleId: 'plano-preco',
  permissions: [
    {
      key: 'plano-preco.ler',
      description: 'Consultar e exportar o plano de preço das operações do seu acesso',
      groupPath: ['Planos', 'Dashboard de Preços'],
    },
    {
      key: 'plano-preco.exportar',
      // Reservada: o Exportar usa a `.ler` (padrão 20 do workspace). O `gia validate` exige
      // uma chave de ação — ver couvert/docs/questionamentos-sdk/Q-03.
      description: 'Reservada — hoje não libera nada na tela (não precisa atribuir)',
      groupPath: ['Planos', 'Dashboard de Preços'],
    },
  ],
})

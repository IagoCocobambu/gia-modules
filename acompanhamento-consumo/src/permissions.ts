import { definePermissions } from '@gia-cb/sdk/permissions'

// As cinco chaves da decisão D06 do registro de decisões (docs/conceito.md §6). Um só
// groupPath para todas (máx. 2 níveis): Controle de Qualidade › Acompanhamento de Consumo
// (D03). O Exportar e o PDF usam a `.ler` (padrão 20 do workspace).
export const acompanhamentoConsumoPermissions = definePermissions({
  moduleId: 'acompanhamento-consumo',
  permissions: [
    {
      key: 'acompanhamento-consumo.ler',
      description:
        'Consultar o painel, o diário, as contas, a análise de água e a auditoria das lojas do seu acesso, e exportar',
      groupPath: ['Controle de Qualidade', 'Acompanhamento de Consumo'],
    },
    {
      key: 'acompanhamento-consumo.lancar',
      description:
        'Lançar, editar e excluir a leitura do dia, importar planilha e registrar troca de medidor',
      groupPath: ['Controle de Qualidade', 'Acompanhamento de Consumo'],
    },
    {
      key: 'acompanhamento-consumo.aprovar',
      description: 'Enviar e aprovar as faturas pagas (leitura por IA) e editar as contas do mês',
      groupPath: ['Controle de Qualidade', 'Acompanhamento de Consumo'],
    },
    {
      key: 'acompanhamento-consumo.configurar',
      description:
        'Configurar a loja: modo de lançamento, relógios, medidores internos, referências, limites de cor e metas',
      groupPath: ['Controle de Qualidade', 'Acompanhamento de Consumo'],
    },
    {
      // O NOME É IMPOSTO PELA SDK (`<moduleId>.ler-rede`) e pela RPC `operacoes_da_rede` do
      // portal — renomear desliga a ampliação em silêncio. Só amplia a CONSULTA da Análise
      // de Água: não libera gravar em loja fora do acesso.
      key: 'acompanhamento-consumo.ler-rede',
      description:
        'Comparar todas as lojas da rede na Análise de Água, e não só as do seu acesso. Somente leitura; usar junto com a de consultar',
      groupPath: ['Controle de Qualidade', 'Acompanhamento de Consumo'],
    },
  ],
})

// Config do dev-shell do Acompanhamento de Consumo.
//
// Os dados ficam no DW, schema `acompanhamento_consumos` (as mesmas tabelas do
// GIA antigo), lidos e gravados pelos handlers de `src/server/` por
// `GIA_SERVER_DATABASE_URL`. O DW é o mesmo em homologação e em produção.
//
// Testes de gravação: só na 999.CB TECH HOMOLOG e nas operações `999 cb` e
// `999 vst` (padrão 5 do AGENTS.md do workspace). Com banco de verdade no
// `.env`, deixe ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE=93 (padrão 12).
//
// Banco local do dev: `dev/schema-local.sql` no Postgres do Docker (nunca o DW de
// produção). A leitura de faturas por IA usa `GIA_DEV_CRED_GEMINI_TOKEN` no `.env`.

export default {
  moduleId: 'acompanhamento-consumo',

  users: [
    { id: 'admin', name: 'Admin', permissions: '*' as const },
    {
      id: 'loja',
      name: 'Gerente da loja (lança)',
      permissions: ['acompanhamento-consumo.ler', 'acompanhamento-consumo.lancar'],
    },
    {
      id: 'central',
      name: 'Controle de Qualidade (configura e vê a rede)',
      permissions: [
        'acompanhamento-consumo.ler',
        'acompanhamento-consumo.configurar',
        'acompanhamento-consumo.ler-rede',
      ],
    },
    {
      id: 'contas',
      name: 'Contas (faturas)',
      permissions: ['acompanhamento-consumo.ler', 'acompanhamento-consumo.aprovar'],
    },
    { id: 'leitor', name: 'Leitor', permissions: ['acompanhamento-consumo.ler'] },
    { id: 'sem-acesso', name: 'Sem acesso', permissions: [] },
  ],

  // prettier-ignore
  empresas: [
    { id: 23, label: '01.CB GOIANIA' },
    { id: 93, label: '999.CB TECH HOMOLOG' },
  ],

  // `999 cb` e `999 vst` são as operações de teste de gravação.
  // prettier-ignore
  operacoes: [
    { id: 373, empresaId: 23, label: '01.CB GOIANIA', operacao_ref: '01 cb' },
    { id: 377, empresaId: 93, label: '999.CB TECH HOMOLOG', operacao_ref: '999 cb' },
    { id: 394, empresaId: 93, label: '999.VST TECH HOMOLOG', operacao_ref: '999 vst' },
  ],

  fixtures: {},

  // Lista da rede para quem tem `.ler-rede` (Análise de Água). Em produção é a RPC do portal
  // `operacoes_da_rede` (a mesma do Dashboard de Contas); aqui, as operações acima.
  rpcs: {
    operacoes_da_rede: () =>
      [
        { operacao_ref: '01 cb', nome_operacao: '01.CB GOIANIA' },
        { operacao_ref: '999 cb', nome_operacao: '999.CB TECH HOMOLOG' },
        { operacao_ref: '999 vst', nome_operacao: '999.VST TECH HOMOLOG' },
      ],
  },
}

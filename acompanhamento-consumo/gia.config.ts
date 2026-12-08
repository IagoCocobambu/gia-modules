// Config do dev-shell do Acompanhamento de Consumo.
//
// Os dados ficam no DW, schema `acompanhamento_consumos` (as mesmas tabelas do
// GIA antigo), lidos e gravados pelos handlers de `src/server/` por
// `GIA_SERVER_DATABASE_URL`. O DW é o mesmo em homologação e em produção.
//
// Testes de gravação: só na Empresa 999.CB TECH HOMOLOG (TS2 `lab cb`; padrão 5 do
// AGENTS.md do workspace). Com banco de verdade no
// `.env`, deixe ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE=93 (padrão 12).
//
// Banco local do dev: Postgres do Docker com o dump do schema do DW (`dev/dump/`, fora do
// git) ou, sem ele, `dev/schema-local.sql` — nunca o DW de produção. A leitura de faturas por IA usa `GIA_DEV_CRED_GEMINI_TOKEN` no `.env`.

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

  // A loja é a EMPRESA: o DW guarda cada uma pelo vínculo TS2 do cadastro (`locRefs.TS2`,
  // o `loc_ref` que a tela antiga grava). `lab cb` é o TS2 da 999 (teste de gravação);
  // `01 cb go` tem histórico real no dump do DW usado no banco local.
  // prettier-ignore
  empresas: [
    { id: 23, label: '01.CB GOIANIA', locRefs: { TS2: '01 cb go' } },
    { id: 93, label: '999.CB TECH HOMOLOG', locRefs: { TS2: 'lab cb' } },
  ],

  // O módulo não usa operações (a chave é a Empresa); ficam as da Empresa de teste.
  // prettier-ignore
  operacoes: [
    { id: 373, empresaId: 23, label: '01.CB GOIANIA', operacao_ref: '01 cb' },
    { id: 377, empresaId: 93, label: '999.CB TECH HOMOLOG', operacao_ref: '999 cb' },
    { id: 394, empresaId: 93, label: '999.VST TECH HOMOLOG', operacao_ref: '999 vst' },
  ],

  fixtures: {},
}

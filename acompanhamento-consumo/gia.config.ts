// Config do dev-shell do Acompanhamento de Consumo.
//
// Os dados ficam no DW, schema `acompanhamento_consumos` (as mesmas tabelas do
// GIA antigo), lidos e gravados pelos handlers de `src/server/` por
// `GIA_SERVER_DATABASE_URL`. O DW é o mesmo em homologação e em produção.
//
// Testes de gravação: só na Empresa 999.CB TECH HOMOLOG (TS2 `lab cb`; padrão 5 do
// AGENTS.md do workspace). Com banco de verdade no
// `.env`, nunca ponha ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE=producao (padrão 12).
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
  // o `loc_ref` que a tela antiga grava). `lab cb` é o TS2 da 999 (teste de gravação).
  // As outras são as lojas com dados no banco local (o dump do DW): id e nome do
  // cadastro do portal; o TS2 é o `loc_ref` do dump, casado pelo número da loja (o TS2 real
  // de cada Empresa vem do cadastro em homologação e produção).
  // prettier-ignore
  empresas: [
    { id: 93, label: '999.CB TECH HOMOLOG', locRefs: { TS2: 'lab cb' } },
    { id: 23, label: '01.CB GOIANIA', locRefs: { TS2: '01 cb go' } },
    { id: 24, label: '02.CB ANALIA FRANCO', locRefs: { TS2: '02 cb an' } },
    { id: 27, label: '03.CB JK', locRefs: { TS2: '03 cb jk' } },
    { id: 28, label: '04.CB SAO LUIS', locRefs: { TS2: '04 cb sa' } },
    { id: 29, label: '05.CB LAGO SUL', locRefs: { TS2: '05 cb la' } },
    { id: 30, label: '06.CB BSB SHOPPING', locRefs: { TS2: '06 cb bs' } },
    { id: 31, label: '07.CB BAHIA', locRefs: { TS2: '07 cb sa' } },
    { id: 32, label: '08.CB TERESINA', locRefs: { TS2: '08 cb te' } },
    { id: 33, label: '09.CB RIBEIRÃO PRETO', locRefs: { TS2: '09 cb ri' } },
    { id: 14, label: '10.CB MEIRELES', locRefs: { TS2: '10 cb me' } },
    { id: 34, label: '12.CB BEIRA MAR', locRefs: { TS2: '12 cb be' } },
    { id: 35, label: '13.CB MARKET PLACE', locRefs: { TS2: '13cbma' } },
    { id: 36, label: '14.CB CAMPINAS', locRefs: { TS2: '14 cb ca' } },
    { id: 37, label: '15.CB CURITIBA', locRefs: { TS2: '15 cb cr' } },
    { id: 38, label: '16.CB VILA VELHA', locRefs: { TS2: '16 cb vi' } },
    { id: 39, label: '17.CB RECIFE', locRefs: { TS2: '17. cb r' } },
    { id: 40, label: '18.VASTO BSB', locRefs: { TS2: '18 vst b' } },
    { id: 41, label: '19.CB PORTO ALEGRE', locRefs: { TS2: '19 cb po' } },
    { id: 42, label: '20.CB ANHEMBI', locRefs: { TS2: '20 cb an' } },
    { id: 26, label: '21.CB AGUAS CLARAS', locRefs: { TS2: '21 cb ag' } },
    { id: 15, label: '22.CB SUL', locRefs: { TS2: '22 cb su' } },
    { id: 84, label: '23.CB MANAUS', locRefs: { TS2: '23 cb ma' } },
    { id: 21, label: '24.CB ALPHAVILLE', locRefs: { TS2: '24 cb al' } },
    { id: 43, label: '25.CB BELO HORIZONTE', locRefs: { TS2: '25 cb be' } },
    { id: 44, label: '26.CB UBERLANDIA', locRefs: { TS2: '26 cb ub' } },
    { id: 45, label: '27.CB SP MARKET', locRefs: { TS2: '27 cb ma' } },
    { id: 46, label: '28.CB SANTO ANDRE', locRefs: { TS2: '28 cb sa' } },
    { id: 47, label: '29.CB CUIABA', locRefs: { TS2: '29 cb cu' } },
    { id: 49, label: '31.CB OSASCO', locRefs: { TS2: '31 cb os' } },
    { id: 50, label: '32.CB LONDRINA', locRefs: { TS2: '32 cb lo' } },
    { id: 51, label: '33.CB ELDORADO', locRefs: { TS2: '33 cb el' } },
    { id: 52, label: '34.CB GUARULHOS', locRefs: { TS2: '34 cb gu' } },
    { id: 53, label: '35.CB PARKSHOPPING', locRefs: { TS2: '35 cb pa' } },
    { id: 54, label: '36.CB BH SHOPPING', locRefs: { TS2: '36 cb bh' } },
    { id: 55, label: '37.CB FLORIPA', locRefs: { TS2: '37 flori' } },
    { id: 56, label: '38.CB BARIGUI', locRefs: { TS2: '38 cb ba' } },
    { id: 57, label: '39.CB BOTAFOGO', locRefs: { TS2: '39 cb ri' } },
    { id: 58, label: '40.CB IGUATEMI FORTALEZA', locRefs: { TS2: '40 cb ig' } },
    { id: 59, label: '41.CB NORTE SHOPPING', locRefs: { TS2: '41 cb no' } },
    { id: 60, label: '42.CB PATIO PAULISTA', locRefs: { TS2: '42 cb pa' } },
    { id: 61, label: '43.CB SÃO BERNARDO', locRefs: { TS2: '43_cb_sa' } },
    { id: 62, label: '44.CB IGUATEMI BRASILIA', locRefs: { TS2: '44 cb ig' } },
    { id: 63, label: '46.CB SÃO JOSE DO RIO PRETO', locRefs: { TS2: '46 cb sj' } },
    { id: 25, label: '47.CB SOROCABA', locRefs: { TS2: '47 cb so' } },
    { id: 64, label: '48. VASTO SUL', locRefs: { TS2: '48 vst a' } },
    { id: 65, label: '49.CB DEL REY', locRefs: { TS2: '49 cb de' } },
    { id: 66, label: '50.CB JUNDIAI', locRefs: { TS2: '50 cb ju' } },
    { id: 67, label: '51.CB CAMPO GRANDE', locRefs: { TS2: '51 cb ca' } },
    { id: 70, label: '54.CB MINAS SHOPPING', locRefs: { TS2: '54 cb mi' } },
    { id: 71, label: '55.CB CANOAS', locRefs: { TS2: '55 cb ca' } },
    { id: 72, label: '56.CB CONTAGEM', locRefs: { TS2: '56 cb co' } },
    { id: 74, label: '58.CB TIVOLI', locRefs: { TS2: '58 cb ti' } },
    { id: 75, label: '59.CB VITÓRIA', locRefs: { TS2: '59 cb vi' } },
    { id: 76, label: '60.CB VASTO FORTALEZA', locRefs: { TS2: '60 vst f' } },
    { id: 77, label: '61.CB TAGUATINGA SHOPPING', locRefs: { TS2: '61 cb ta' } },
    { id: 78, label: '62.CB ANAPOLIS', locRefs: { TS2: '62 cb an' } },
    { id: 79, label: '63.CB MARINGA', locRefs: { TS2: '63 cb ma' } },
    { id: 16, label: '65.CB BELEM', locRefs: { TS2: '65' } },
    { id: 20, label: '66.CB ITAGUAÇU', locRefs: { TS2: '66cb' } },
    { id: 81, label: '67.CB NITEROI', locRefs: { TS2: '67 cb ni' } },
    { id: 19, label: '69.CB SÃO JOSÉ DOS CAMPOS', locRefs: { TS2: '69 cb sj' } },
    { id: 82, label: '71.CB DERBY', locRefs: { TS2: '71 cb de' } },
    { id: 85, label: '72.CB GRANJA VIANA', locRefs: { TS2: '72 cb gr' } },
    { id: 83, label: '73.PLUS CE', locRefs: { TS2: '73plusce' } },
    { id: 86, label: '74.CB PARALELA', locRefs: { TS2: '74 cb pa' } },
    { id: 87, label: '75.CB PLAZA SUL', locRefs: { TS2: '75 cb pl' } },
    { id: 88, label: '76.CB PASSEIO DAS AGUAS', locRefs: { TS2: '76 cb pa' } },
    { id: 89, label: '77.CB CARIOCA SHOPPING', locRefs: { TS2: '77 cb ca' } },
    { id: 90, label: '78.CB BOURBON', locRefs: { TS2: '78 cb bo' } },
    { id: 91, label: '79.CB TUCURUVI', locRefs: { TS2: '79 cb tu' } },
    { id: 92, label: '80.CB TIETE', locRefs: { TS2: '80 cb ti' } },
    { id: 96, label: '81.CB TERESINA SHOPPING', locRefs: { TS2: '81cb_ter' } },
    { id: 94, label: '82.CB MORUMBI', locRefs: { TS2: '82cb_mo' } },
    { id: 97, label: '83.CB AMAZONAS', locRefs: { TS2: '83 cb am' } },
    { id: 95, label: '84.CB LIMEIRA', locRefs: { TS2: '84 cb li' } },
    { id: 98, label: '85.CB ESTACAO BH', locRefs: { TS2: '85cb_es' } },
    { id: 99, label: '87.CB ARARAQUARA', locRefs: { TS2: '87cb_ar' } },
    { id: 103, label: '88.CB TATUAPE', locRefs: { TS2: '88cbta' } },
    { id: 102, label: '90.CB BOA VISTA', locRefs: { TS2: '90cb_bo' } },
    { id: 104, label: '91.CB GRANDE RIO', locRefs: { TS2: '91cb_gr' } },
    { id: 105, label: '92.CB VOLTA REDONDA', locRefs: { TS2: '92cb_vo' } },
    { id: 106, label: '93.CB ITAQUERA', locRefs: { TS2: '93cbit' } },
    { id: 108, label: '94.CB JUIZ DE FORA', locRefs: { TS2: '94cbjui' } },
    { id: 107, label: '95.CB MACEIO', locRefs: { TS2: '95cbma' } },
    { id: 109, label: '96.CB CAMPINAS SHOP', locRefs: { TS2: '96cbca' } },
    { id: 110, label: '97.CB TIJUCA SHOPPING', locRefs: { TS2: '97cbti' } },
    { id: 111, label: '98.CB JOINVILLE', locRefs: { TS2: '98cbjo' } },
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

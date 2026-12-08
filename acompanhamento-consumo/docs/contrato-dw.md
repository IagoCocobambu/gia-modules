# Contrato com o DW — schema `acompanhamento_consumos`

Referência de implementação para o port do Acompanhamento de Consumos. Tudo aqui foi tirado
do código do sistema anterior, **sem executar nada no banco**. É o contrato **que o código usa
hoje**, não o desenho que o módulo novo deve ter.

## 0. Como ler

| Sigla | Fonte (pasta `acompanhamento-consumos-legado/`) |
|---|---|
| `M:1234` | `04-delphi-model/model.acompanhamentos.consumo.pas`, linha 1234 |
| `DDL:arquivo:12` | `06-banco-sql/<arquivo>`, linha 12 |
| `V:123` | `03-delphi-view/view.acompanhamento.consumo.pas` (roteador de eventos) |
| `T:123` | `01-react-fonte/src/types.ts` |
| `A:123` | `01-react-fonte/src/App.tsx` (monta os payloads) |
| `VS:123` | `01-react-fonte/src/ValoresSection.tsx` (payload das faturas) |
| `DS:123` | `01-react-fonte/src/services/dataService.ts` (nome dos eventos e parâmetros) |
| `DD:123` | `01-react-fonte/src/lib/dailyDerivedConsumo.ts` |

- **Banco**: o do DW, a mesma instância usada por outros módulos do DW, **não** o banco do
  portal (`DDL:consumo_ddl.sql:1`). Conexão `UniConnMaestro` no Model. Schema
  `acompanhamento_consumos`. Sem gatilhos e sem sequências além das de `SERIAL`/`BIGSERIAL`.
- **Chave da loja**: `loc_ref` (texto) = `gia.empresas_integracoes.locref` do tipo `TS2`
  (`M:216-233`). Não há chave estrangeira para o cadastro, e o tamanho varia (`VARCHAR(20)`
  em quase todas, `VARCHAR(64)` em `consumo_valores_conta`).
- **"Só uso"** = a coluna não aparece em nenhum script de `06-banco-sql/`; existe porque o
  Model a lê ou grava. Tipo e nulidade dessas colunas são **deduzidos do uso** e marcados
  como *incerto*. Antes de criar qualquer SQL no módulo novo, peça ao DW o dump só da
  estrutura (`pg_dump --schema-only --schema=acompanhamento_consumos`).
- **Código morto**: `TryGetConsumoMensal` (`M:420`) e `BuildDailyPrefetchRoot` (`M:1276`) são
  declarados mas nunca chamados. Os SQLs deles aparecem abaixo só como referência.

### Resumo das 9 tabelas

| Tabela | Única por | DDL no repositório | Quem grava |
|---|---|---|---|
| `consumo_diario` | `(loc_ref, ano, mes, dia)` | parcial (`consumo_ddl.sql`) — faltam os relógios água 1–5 e gás cozinha 1–2 | Lançamento diário, importação, exclusão, cascatas |
| `consumo_resumo_mensal` | `(loc_ref, ano, mes)` | sim (`consumo_ddl.sql`) | Recálculo do mês + faturamento do DW |
| `consumo_configuracoes` | `(loc_ref)` | parcial (`consumo_ddl.sql`) — faltam multi-relógios, nomes e modos | Configurações |
| `consumo_energia_medidores` | `id` (sem única de negócio conhecida) | **não** (só 2 ALTERs) | Configurações (medidores internos) |
| `consumo_diario_energia_medidores` | *incerto* (o guia diz "dia e medidor") | **não** (só 1 ALTER) | Lançamento diário (apaga e regrava) + cascata |
| `consumo_valores_conta` | `(loc_ref, ano, mes)` | parcial — faltam as 5 colunas de consumo | Valores de conta (faturas) |
| `consumo_valores_conta_fatura` | `(loc_ref, ano, mes, utilidade)` | sim (+ ALTERs) | Valores de conta (faturas) |
| `consumo_trocas_medidor` | `(loc_ref, utilidade, data_troca) WHERE ativo` | **não** | Trocas de medidor |
| `consumo_auditoria_eventos` | `id` | **não** (só 1 ALTER) | Todo save/exclusão de diário e faturas |

---

## 1. `consumo_diario`

Um dia de uma loja: leitura, consumo do dia e evolução de energia, água, gás cozinha e gás ar,
mais os relógios de água (1–5) e de gás cozinha (1–2).

### 1.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | `BIGSERIAL` PK | não | `DDL:consumo_ddl.sql:5` | Lido como `AsInteger` (32 bits) no Model |
| `loc_ref` | `VARCHAR(20)` | não | `:6` | |
| `mes` | `SMALLINT` | não | `:7` | Vem do payload, **sem conferência** com `data_registro` |
| `ano` | `SMALLINT` | não | `:8` | idem |
| `dia` | `SMALLINT` | não | `:9` | idem; é o `dia` (não a data) que define "dia consecutivo" no recálculo |
| `data_registro` | `DATE` | não | `:10` | Gravado a partir de texto `YYYY-MM-DD` (`M:2634`, `M:2669`) |
| `energia_leitura` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:13` | Em modo consumo é **derivada** (soma corrente) |
| `agua_leitura` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:14` | Com multi-água, o front manda a **soma** dos relógios 1–5 (`A:3976-3983`) |
| `gas_cozinha_leitura` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:15` | Com multi-gás, o **servidor** grava `gc1 + gc2` (`M:2602-2603`) |
| `gas_ar_leitura` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:16` | |
| `energia_consumo` | `NUMERIC(14,2)` | sim | `:19` | NULL = sem dia anterior consecutivo (modo leitura) |
| `agua_consumo` | `NUMERIC(14,2)` | sim | `:20` | Modo consumo + multi: servidor grava a soma de `agua1..5_consumo` (`M:2748-2749`) |
| `gas_cozinha_consumo` | `NUMERIC(14,2)` | sim | `:21` | Multi-gás: soma de `gas_cozinha1..2_consumo` |
| `gas_ar_consumo` | `NUMERIC(14,2)` | sim | `:22` | |
| `energia_evolucao` | `NUMERIC(8,2)` | sim | `:25` | Gravada limitada a ±999999,99 |
| `agua_evolucao` | `NUMERIC(8,2)` | sim | `:26` | |
| `gas_cozinha_evolucao` | `NUMERIC(8,2)` | sim | `:27` | |
| `gas_ar_evolucao` | `NUMERIC(8,2)` | sim | `:28` | |
| `agua1_leitura` … `agua5_leitura` | *incerto* (provável `NUMERIC(14,2)`) | sim (lidas com `IsNull`, `M:1329`) | **só uso** `M:2628-2629`, `M:2645` | 5 colunas: `agua1_leitura`, `agua2_leitura`, `agua3_leitura`, `agua4_leitura`, `agua5_leitura` |
| `agua1_consumo` … `agua5_consumo` | *incerto* (provável `NUMERIC(14,2)`) | sim | **só uso** `M:1983-1984`, `M:2717-2721` | |
| `agua1_evolucao` … `agua5_evolucao` | *incerto* (provável `NUMERIC(8,2)`, pelo limite ±999999,99) | sim | **só uso** `M:2018-2019` | |
| `gas_cozinha1_leitura`, `gas_cozinha2_leitura` | *incerto* (provável `NUMERIC(14,2)`) | sim | **só uso** `M:2627`, `M:2644` | |
| `gas_cozinha1_consumo`, `gas_cozinha2_consumo` | *incerto* | sim | **só uso** `M:1989`, `M:2726-2727` | |
| `gas_cozinha1_evolucao`, `gas_cozinha2_evolucao` | *incerto* | sim | **só uso** `M:2024`, `M:1435-1436` | |
| `hora_registro` | `TIME` | sim | `:31` | Front manda `HH:MM` (`A:2455`); vazio → NULL (`M:2683-2686`) |
| `responsavel` | `VARCHAR(120)` | sim | `:32` | Texto livre do formulário |
| `usuario` | `VARCHAR(60)` | **não** | `:35` | Login (ou nome) mandado pelo front (`A:3943`) |
| `hora_alteracao` | `TIMESTAMP` `DEFAULT CURRENT_TIMESTAMP` | não | `:36` | Atualizada em todo UPDATE |

Restrições: `uq_consumo_diario_dia UNIQUE (loc_ref, ano, mes, dia)` (`:38`); índice
`idx_consumo_diario_loc_periodo (loc_ref, ano, mes)` (`:41`). Não há índice em
`data_registro`, embora várias consultas filtrem por ela (*incerto*: pode existir no banco).
O Model traduz o erro de duplicidade em `MensagemErroAmigavel` (`M:184-186`).

### 1.2 SQLs

| Método | Linhas | Operação | Colunas | WHERE / detalhe |
|---|---|---|---|---|
| `ComputeResumoMesFromDiario` | `M:345-375` | SELECT com `LAG` | `ano, mes, data_registro`, `energia/agua/agua1..5/gas_cozinha/gas_ar _leitura`, os 4 `*_consumo` principais | `loc_ref = :loc_ref` na CTE (a série **inteira** da loja); depois `ano = :ano AND mes = :mes`. `consecutivo = data_registro - LAG(data_registro) = 1` |
| `BuildDailyPrefetchRoot` *(morto)* | `M:1301-1303` | SELECT * | — | `loc_ref, ano`; `ORDER BY mes, dia` |
| `GetDailyData` (`listDaily`) | `M:1481-1483` | SELECT * | ver `AppendDailyRowJson` `M:1403-1462` | `loc_ref, mes, ano`; `ORDER BY dia` |
| `GetDailyDataByDate` (`listDailyByDate`) | `M:1535-1537` | SELECT * | idem | `loc_ref, data_registro = :data` |
| `GetDailyDataByPeriod` (`listDailyByPeriod`) | `M:1595-1599` | SELECT * | idem | `loc_ref`, `data_registro BETWEEN` (inclusivo); `ORDER BY data_registro, dia` |
| `RecalcularLeiturasDerivadas` (semente) | `M:1744-1747` | SELECT * | `<campo>_leitura` | `loc_ref`, `data_registro < :desde`, `ORDER BY data_registro DESC LIMIT 1` |
| `RecalcularLeiturasDerivadas` | `M:1767-1774` | UPDATE … FROM CTE com `SUM() OVER` | `<campo>_leitura` dos campos em modo consumo | `loc_ref`, `data_registro >= :desde` (todos os meses e anos seguintes) |
| `AtualizarEvolucaoPorConsumo` | `M:1838-1853` | UPDATE … FROM CTE com `LAG` | `<campo>_evolucao` | CTE: `loc_ref` (série inteira); UPDATE só `ano = :ano AND mes = :mes` |
| `SomarConsumosDoMes` | `M:1898-1904` | SELECT `SUM`, `COUNT(*)` | 4 `*_consumo` principais | `loc_ref, ano, mes` |
| `RecalcularResumoMensal` (mês) | `M:2067-2072` | SELECT | `id, dia`, todas as `*_leitura` (11) | `loc_ref, mes, ano`; `ORDER BY dia` |
| `RecalcularResumoMensal` (D-1) | `M:2153-2157` | SELECT | todas as `*_leitura` | `loc_ref`, `data_registro = 1º do mês − 1` |
| `RecalcularResumoMensal` (D-2) | `M:2184-2188` | SELECT | todas as `*_leitura` | `loc_ref`, `data_registro = 1º do mês − 2` |
| `RecalcularResumoMensal` (por dia) | `M:2255`, `M:2395-2396` | UPDATE | `*_consumo` e `*_evolucao` **só das utilidades em modo leitura** + `hora_alteracao` | `id = :id`; pulado se todas as utilidades estão em modo consumo (`M:2373`) |
| `ObterDataRegistroPorId` | `M:2544-2546` | SELECT | `data_registro, ano, mes, dia` | `id = :id` |
| `UpsertDailyConsumoRow` (edição, `id > 0`) | `M:2623-2632` | UPDATE | `data_registro, ano, mes, dia`, 11 `*_leitura`, `hora_registro, responsavel, usuario, hora_alteracao` | `id = :id` (move a linha de dia se a data mudou) |
| `UpsertDailyConsumoRow` (novo) | `M:2641-2664` | INSERT … `ON CONFLICT (loc_ref, ano, mes, dia) DO UPDATE` | mesmas colunas; no conflito atualiza leituras, hora, responsável, usuário, `hora_alteracao` | — |
| `UpsertDailyConsumoRow` (id) | `M:2693-2694` | SELECT `id` | — | `loc_ref, ano, mes, dia` |
| `UpsertDailyConsumoRow` (consumo digitado) | `M:2735-2736` | UPDATE | `*_consumo` das utilidades **em modo consumo** (e seus relógios) | `id = :id` |
| `DeleteDailyRecord` (`deleteDaily`) | `M:3084` | DELETE | — | `id = :id` (sem conferir `loc_ref`) |
| `BuildDailyAuditSnapshot` | `M:3737-3748` | SELECT | `id`, `to_char(data_registro,'YYYY-MM-DD')`, `to_char(hora_registro,'HH24:MI')`, `responsavel`, 11 `*_leitura` com `COALESCE(…,0)` | `loc_ref, ano, mes, dia` |

---

## 2. `consumo_resumo_mensal`

Total do mês por utilidade e o faturamento do mês. Regravado a cada lançamento.

### 2.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | `SERIAL` PK | não | `DDL:consumo_ddl.sql:52` | |
| `loc_ref` | `VARCHAR(20)` | não | `:53` | |
| `mes` | `SMALLINT` | não | `:54` | |
| `ano` | `SMALLINT` | não | `:55` | |
| `energia` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:57` | Soma dos consumos do mês (seção 10) |
| `agua` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:58` | |
| `gas_cozinha` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:59` | |
| `gas_ar_cond` | `NUMERIC(14,2)` `DEFAULT 0` | sim | `:60` | Atenção: `gas_ar_cond` aqui, `gas_ar` no diário |
| `faturamento` | `NUMERIC(16,2)` `DEFAULT 0` | sim | `:61` | Gravado com o `total-monthly` do DW; o Painel **não** o lê (busca na hora) |
| `usuario` | `VARCHAR(60)` | não | `:64` | |
| `hora_alteracao` | `TIMESTAMP` `DEFAULT CURRENT_TIMESTAMP` | não | `:65` | |

Restrições: `uq_consumo_resumo_mes UNIQUE (loc_ref, ano, mes)` (`:67`); índice
`idx_consumo_resumo_loc_ano (loc_ref, ano)` (`:70`).

### 2.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `TryGetConsumoMensal` *(morto)* | `M:433-435` | SELECT `energia, agua, gas_cozinha, gas_ar_cond` | `loc_ref, ano, mes` |
| `BuildResumoArray` | `M:495-498` | SELECT `mes, energia, agua, gas_cozinha, gas_ar_cond, faturamento` | `loc_ref, ano`; `ORDER BY mes`. Mês sem linha → calcula do diário (`ComputeResumoMesFromDiario`) |
| `UpsertFaturamentoMensalNoBD` | `M:945-951` | INSERT (consumos 0) … `ON CONFLICT (loc_ref, ano, mes) DO UPDATE SET faturamento, usuario, hora_alteracao` | Não toca nos consumos de uma linha existente |
| `RecalcularResumoMensal` | `M:2477-2483` | INSERT (`faturamento` 0) … `ON CONFLICT DO UPDATE SET energia, agua, gas_cozinha, gas_ar_cond, usuario, hora_alteracao` | Só roda se o mês tem ≥ 1 dia. Não toca no `faturamento` de linha existente |
| `GetAguaReducaoAnalise` | `M:5202-5207` | SELECT `SUM(agua)` por coluna | `FROM (VALUES (ano,mes,col)…) LEFT JOIN … ON loc_ref, ano, mes` |

Mês **sem nenhum dia** depois de uma exclusão: a linha antiga do resumo **não** é apagada nem
zerada (o INSERT só roda com `lDias >= 1`, `M:2474`).

---

## 3. `consumo_configuracoes`

Uma linha por loja: metas, referências, limiares do mapa de calor, multi-relógios e modo de
lançamento.

### 3.1 Colunas

| Coluna | Tipo | NULL? | Origem | Campo no React (`SettingsData`, `T:14-52`) |
|---|---|---|---|---|
| `id` | `SERIAL` PK | não | `DDL:consumo_ddl.sql:80` | — |
| `loc_ref` | `VARCHAR(20)` | não | `:81` | — |
| `agua_mensal` | `NUMERIC(10,2)` | sim | `:84` | `dailyTargets.aguaMensal` |
| `agua_diario` | `NUMERIC(10,2)` | sim | `:85` | `dailyTargets.aguaDiario` |
| `gas_cozinha_diario` | `NUMERIC(10,2)` | sim | `:86` | `dailyTargets.gasCozinhaDiario` |
| `ref_energia` | `NUMERIC(10,2)` | sim | `:89` | `references.energia` |
| `ref_agua` | `NUMERIC(10,2)` | sim | `:90` | `references.agua` |
| `ref_gas_cozinha` | `NUMERIC(10,2)` | sim | `:91` | `references.gasCozinha` |
| `ref_gas_ar_cond` | `NUMERIC(10,2)` | sim | `:92` | `references.gasArCond` |
| `heatmap_energia` | `NUMERIC(5,2)` | sim | `:95` | `heatmapThresholds.energia` |
| `heatmap_agua` | `NUMERIC(5,2)` | sim | `:96` | `heatmapThresholds.agua` |
| `heatmap_gas_cozinha` | `NUMERIC(5,2)` | sim | `:97` | `heatmapThresholds.gasCozinha` |
| `heatmap_gas_ar_cond` | `NUMERIC(5,2)` | sim | `:98` | `heatmapThresholds.gasArCond` |
| `meta_energia` | `NUMERIC(5,2)` | sim | `:101` | `metaEnergia` |
| `meta_agua` | `NUMERIC(5,2)` | sim | `:102` | `metaAgua` |
| `meta_gas_cozinha` | `NUMERIC(5,2)` | sim | `:103` | `metaGasCozinha` |
| `meta_gas_ar` | `NUMERIC(5,2)` | sim | `:104` | `metaGasAr` (atenção: `meta_gas_ar`, sem `_cond`) |
| `multi_agua_ativo` | *incerto* (`boolean`) | sim (lido com `IsNull`/`COALESCE`, `M:337`, `M:4068`) | **só uso** `M:4164` | `multiAguaAtivo` |
| `agua1_nome` … `agua5_nome` | *incerto* (texto) | *incerto* | **só uso** `M:4164` | `agua1Nome` … `agua5Nome` |
| `multi_gas_cozinha_ativo` | *incerto* (`boolean`) | *incerto* (lido com `AsBoolean`, NULL vira false) | **só uso** `M:4165` | `multiGasCozinhaAtivo` |
| `gas_cozinha1_nome`, `gas_cozinha2_nome` | *incerto* (texto) | *incerto* | **só uso** `M:4165` | `gasCozinha1Nome`, `gasCozinha2Nome` |
| `multi_energia_ativo` | *incerto* (`boolean`) | *incerto* | **só uso** `M:4165` | `multiEnergiaAtivo` (liga os medidores internos) |
| `lancar_consumo_energia` | *incerto* (`boolean`) | sim (`COALESCE(…, FALSE)`, `M:1641`) | **só uso** `M:4166` | `lancarConsumoEnergia` |
| `lancar_consumo_agua` | *incerto* (`boolean`) | sim | **só uso** `M:4166` | `lancarConsumoAgua` |
| `lancar_consumo_gas_cozinha` | *incerto* (`boolean`) | sim | **só uso** `M:4167` | `lancarConsumoGasCozinha` |
| `lancar_consumo_gas_ar` | *incerto* (`boolean`) | sim | **só uso** `M:4167` | `lancarConsumoGasAr` |
| `usuario` | `VARCHAR(60)` | não | `:107` | — |
| `hora_alteracao` | `TIMESTAMP` `DEFAULT CURRENT_TIMESTAMP` | não | `:108` | — |

Restrição: `uq_consumo_config_loja UNIQUE (loc_ref)` (`:110`). Os `NUMERIC(5,2)` de meta e
limiar aceitam no máximo 999,99.

### 3.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `ComputeResumoMesFromDiario` | `M:337-338` | SELECT `COALESCE(multi_agua_ativo, FALSE)` | `loc_ref` |
| `GetModosLancamento` | `M:1641-1646` | SELECT os 4 `lancar_consumo_*` com `COALESCE(…, FALSE)` | `loc_ref`. Sem linha = tudo por leitura |
| `RecalcularResumoMensal` | `M:2051` | SELECT `multi_agua_ativo, multi_gas_cozinha_ativo` | `loc_ref` |
| `GetSettings` (`loadSettings`) | `M:4044` | SELECT * | `loc_ref`. Campos devolvidos em `M:4052-4093` |
| `SaveSettings` (`saveSettings`) | `M:4159-4198` | INSERT … `ON CONFLICT (loc_ref) DO UPDATE` de **todas** as colunas acima | Grava tudo, sempre (não "só o que mudou", apesar do comentário do DDL) |

### 3.3 Valores possíveis

| Coluna | Valores | Sentido |
|---|---|---|
| `lancar_consumo_<utilidade>` | `FALSE`/NULL (padrão) · `TRUE` | `FALSE` = a loja digita a **leitura** acumulada e o consumo é derivado. `TRUE` = digita o **consumo** do dia e a leitura é derivada por soma corrente (`M:16-18`) |
| `multi_agua_ativo` | `FALSE`/NULL · `TRUE` | Água em 5 relógios; o total é a soma deles |
| `multi_gas_cozinha_ativo` | `FALSE`/NULL · `TRUE` | Gás cozinha em 2 relógios; o total é a soma deles |
| `multi_energia_ativo` | `FALSE`/NULL · `TRUE` | Liga o lançamento dos medidores internos (seção 4). **Não** muda o total oficial de energia |

Os relógios 1–5 de água e 1–2 de gás seguem o modo da utilidade-pai (`T:42-47`, `DD:45-51`).

---

## 4. `consumo_energia_medidores` (sem DDL)

Cadastro dos medidores **internos** de energia da loja. Controle interno: nunca entra em
total, indicador nem fatura (`DD:97-99`).

### 4.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | *incerto* (inteiro serial; `RETURNING "id"` em `M:3508`) | não | só uso | |
| `loc_ref` | *incerto* (texto) | não (sempre gravado) | só uso `M:3506` | |
| `nome` | *incerto* (texto) | *incerto* | só uso | Vazio vira `Energia <n>` (`M:3443-3445`) |
| `ordem` | *incerto* (inteiro) | *incerto* | só uso | Padrão = posição no array + 1 |
| `ativo` | `boolean NOT NULL DEFAULT TRUE` | não | coluna já existia; `DDL:alter_consumo_energia_medidores_desativacao.sql:7-13` preenche NULL com TRUE e põe `DEFAULT`/`NOT NULL` | |
| `desativado_em` | `timestamp without time zone` | sim | idem `:4` | Desativação lógica |
| `desativado_por` | `character varying(60)` | sim | idem `:5` | |
| `lancar_consumo` | `boolean NOT NULL DEFAULT FALSE` | não | `DDL:alter_consumo_energia_medidores_modo_lancamento.sql:3-4` | Modo próprio do medidor (mesmo sentido de `lancar_consumo_*`) |
| `usuario` | *incerto* (texto) | *incerto* | só uso `M:3455` | |
| `hora_alteracao` | *incerto* (timestamp) | *incerto* | só uso `M:3455` | Não é gravado no INSERT: deve ter `DEFAULT` |

Restrição única conhecida: nenhuma. Pode haver mais de uma linha com a mesma `ordem`
(ativa e inativas).

### 4.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `TemMedidorInternoPorConsumo` | `M:1670-1672` | SELECT 1 `LIMIT 1` | `loc_ref`, `COALESCE(lancar_consumo, FALSE) = TRUE` (**não** filtra `ativo`) |
| `RecalcularLeiturasDerivadas` | `M:1798-1800` | JOIN | `m.id = r.medidor_id AND COALESCE(m.lancar_consumo, FALSE) = TRUE` |
| `BuildEnergyMetersArray` | `M:3383-3388` | SELECT `id, nome, ordem, COALESCE(ativo,TRUE), COALESCE(lancar_consumo,FALSE), desativado_em, desativado_por` | `loc_ref`; `ORDER BY ordem, id` (inclui os inativos) |
| `SaveEnergyMetersFromJson` (id > 0) | `M:3450-3456` | UPDATE `nome, ordem, ativo, lancar_consumo, desativado_em, desativado_por, usuario, hora_alteracao` | `id AND loc_ref`. `desativado_em = CASE WHEN :ativo THEN NULL ELSE COALESCE(desativado_em, now) END` |
| `SaveEnergyMetersFromJson` (novo: procura inativo) | `M:3470-3475` | SELECT `id` | `loc_ref`, `ordem = :ordem`, `COALESCE(ativo,TRUE) = FALSE`, `ORDER BY id DESC LIMIT 1` |
| `SaveEnergyMetersFromJson` (reativa) | `M:3489-3493` | UPDATE `nome, ativo, desativado_em = NULL, desativado_por = NULL, lancar_consumo, usuario, hora_alteracao` | `id AND loc_ref` |
| `SaveEnergyMetersFromJson` (cria) | `M:3505-3508` | INSERT `loc_ref, nome, ordem, ativo = TRUE, lancar_consumo, usuario` `RETURNING id` | |
| `SaveEnergyMetersFromJson` (desativa o resto) | `M:3525-3530` | UPDATE `ativo = FALSE, desativado_em = COALESCE(…, now), desativado_por, usuario, hora_alteracao` | `loc_ref` `AND id <> ALL(string_to_array(:ids, ',')::int[])` — sem a cláusula se a lista veio vazia |
| `BuildDailyEnergyReadingsArray` | `M:3551-3556` | JOIN (nome, ordem, lancar_consumo) | |
| `BuildDailyEnergyAuditText` | `M:3807-3811` | LEFT JOIN (nome) | |
| `BuildDailyEnergyAuditTextFromInput` | `M:3852-3854` | SELECT `nome` | `id AND loc_ref` (uma consulta por medidor) |

---

## 5. `consumo_diario_energia_medidores` (sem DDL)

Leitura (e, em modo consumo, o consumo) de cada medidor interno em cada dia lançado.

### 5.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | *incerto* (inteiro serial) | não | só uso `M:3551` | |
| `loc_ref` | *incerto* (texto) | *incerto* | só uso `M:3631` | |
| `consumo_diario_id` | *incerto* (inteiro; FK para `consumo_diario.id`?) | *incerto* | só uso | **Incerto se há FK e se é `ON DELETE CASCADE`** — a exclusão do diário não apaga estas linhas no código (`M:3084`) |
| `medidor_id` | *incerto* (inteiro; FK para `consumo_energia_medidores.id`?) | *incerto* | só uso | |
| `data_registro` | *incerto* (`date`) | *incerto* | só uso | Cópia da data do dia (texto `YYYY-MM-DD`) |
| `ano`, `mes`, `dia` | *incerto* (inteiros) | *incerto* | só uso | Cópia do dia |
| `leitura` | *incerto* (numérico) | *incerto* (lida com `AsFloat`, sem `IsNull`) | só uso | Em modo consumo o front manda `0` e a cascata recalcula |
| `consumo` | `numeric(14,2)` | sim | `DDL:alter_consumo_energia_medidores_modo_lancamento.sql:7` | NULL em modo leitura (o consumo é derivado só no front) |
| `usuario` | *incerto* (texto) | *incerto* | só uso | |

Única: *incerto*. O guia do sistema anterior diz "dia e medidor", mas o código apaga e
regrava, então não depende dela.

### 5.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `RecalcularLeiturasDerivadas` | `M:1788-1804` | UPDATE … FROM CTE: `leitura = semente + SUM(COALESCE(consumo,0)) OVER (PARTITION BY medidor_id ORDER BY data_registro)` | `r.loc_ref`, `r.data_registro >= :desde`, medidor com `lancar_consumo = TRUE`. Semente: subconsulta `leitura` do mesmo `medidor_id` com `data_registro < :desde` `ORDER BY data_registro DESC LIMIT 1`, ou 0 |
| `BuildDailyEnergyReadingsArray` | `M:3551-3556` | SELECT `R.id, R.medidor_id, M.nome, M.ordem, R.leitura, R.consumo, lancar_consumo` | `R.consumo_diario_id = :id`; `ORDER BY M.ordem, M.id`. Uma consulta **por dia** devolvido |
| `SaveDailyEnergyReadings` | `M:3607-3609` | DELETE | `consumo_diario_id = :id AND loc_ref = :loc_ref` |
| `SaveDailyEnergyReadings` | `M:3630-3632` | INSERT `loc_ref, consumo_diario_id, medidor_id, data_registro, ano, mes, dia, leitura, consumo, usuario` | Um por item de `energia_medidores` com `medidor_id > 0`. `consumo` = NULL se a chave não veio ou veio `null` |
| `BuildDailyEnergyAuditText` | `M:3807-3811` | SELECT `COALESCE(M.nome, 'Medidor '||medidor_id), R.leitura` | `R.consumo_diario_id` |

O DELETE + INSERT só roda se o payload traz `energia_medidores` como array (`M:3593`).
Payload sem a chave preserva as leituras antigas; array vazio apaga todas as do dia.

---

## 6. `consumo_valores_conta`

Valores e consumos da conta de cada utilidade, por loja e **mês de pagamento**.

### 6.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | `BIGSERIAL` PK | não | `DDL:acompanhamento_consumos_create_consumo_valores_conta.sql:2` | Devolvido por `RETURNING` e usado como `valores_conta_id` |
| `loc_ref` | `VARCHAR(64)` | não | `:3` | Tamanho diferente das outras tabelas |
| `ano` | `INTEGER` | não | `:4` | Mês/ano do **pagamento** |
| `mes` | `INTEGER` `CHECK (1..12)` | não | `:5` | |
| `valor_energia` | `NUMERIC(14,2)` | sim | `:6` | Energia da concessionária |
| `valor_agua` | `NUMERIC(14,2)` | sim | `:7` | |
| `valor_gas_cozinha` | `NUMERIC(14,2)` | sim | `:8` | |
| `valor_gas_ar` | `NUMERIC(14,2)` | sim | `:9` | |
| `"valor_energia_ML"` | `NUMERIC(14,2)` | sim | `:10` | Energia do **mercado livre**. Criada **entre aspas, com `ML` maiúsculo**: no SQL tem de ir sempre como `"valor_energia_ML"` |
| `valor_tarifa_energia` | `NUMERIC(14,2)` | sim | `:11` | Calculada no servidor: `(valor_energia + valor_energia_ML) / (consumo_energia + consuo_energia_ml)` |
| `valor_tarifa_agua` | `NUMERIC(14,2)` | sim | `:12` | `valor_agua / consumo_agua` |
| `valor_tarifa_gas_cozinha` | `NUMERIC(14,2)` | sim | `:13` | `valor_gas_cozinha / consumo_gas_cozinha` |
| `valor_tarifa_gas_ar` | `NUMERIC(14,2)` | sim | `:14` | `valor_gas_ar / consumo_gas_ar_cond` |
| `consumo_energia` | *incerto* (numérico) | sim (lido com `IsNull`, `M:4486`) | **só uso** `M:5476` | Consumo da concessionária (kWh) |
| `consumo_agua` | *incerto* | sim | **só uso** `M:5476` | |
| `consumo_gas_cozinha` | *incerto* | sim | **só uso** `M:5476` | |
| `consumo_gas_ar_cond` | *incerto* | sim | **só uso** `M:5476` | `_cond` aqui; `valor_gas_ar` sem |
| `consuo_energia_ml` | *incerto* | sim | **só uso** `M:5477`, `M:3891`, `M:4498` | **Grafia errada no banco** (`consuo`). Consumo do mercado livre. Comentário do Model: "grafia do schema" (`M:5423`) |
| `usuario` | `VARCHAR(128)` | sim | `:15` | |
| `hora_registro` | `TIMESTAMP` `DEFAULT CURRENT_TIMESTAMP` | não | `:16` | Nunca gravada pelo Model (fica a do INSERT) |
| `hora_alteracao` | `TIMESTAMP` `DEFAULT CURRENT_TIMESTAMP` | não | `:17` | |

Restrições: `consumo_valores_conta_loc_ano_mes_uk UNIQUE (loc_ref, ano, mes)` (`:18`);
índices `idx_consumo_valores_conta_loc_ref (loc_ref)` (`:21`) e
`idx_consumo_valores_conta_ano_mes (ano, mes)` (`:24`).

### 6.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `BuildValoresContaAuditSnapshot` | `M:3889-3893` | SELECT os 5 `valor_*` (com `"valor_energia_ML"`) e os 5 consumos (com `consuo_energia_ml`) | `loc_ref, ano, mes` |
| `GetValoresContaMesesPendentes` | `M:4291-4292` | SELECT 1 (12 vezes) | `loc_ref, ano, mes` |
| `GetValoresContaMesesPendentesPorPeriodo` (`valoresMesesPendentes`) | `M:4357-4358` | SELECT 1 (uma vez por mês do período) | `loc_ref, ano, mes` |
| `GetValoresContaDesvioMeses` (`valoresDesvio`) | `M:4663-4666` | SELECT * | `loc_ref AND ((ano=:a0 AND mes=:m0) OR …)`. Campos em `M:4480-4510`; tarifa gravada ≤ 0 é recalculada (`M:4816-4831`) |
| `GetAguaReducaoAnalise` | `M:5215-5222` | SELECT `SUM(consumo_agua)`, `SUM(valor_agua)` por coluna | `VALUES … LEFT JOIN … ON loc_ref, ano, mes` |
| `SaveValoresConta` (cadastro novo) | `M:5453-5455` | SELECT 1 `LIMIT 1` | `loc_ref, ano, mes`; achou → erro "Ja existe cadastro…" (fora da transação) |
| `SaveValoresConta` | `M:5474-5497` | INSERT … `ON CONFLICT (loc_ref, ano, mes) DO UPDATE` de todos os valores, consumos, tarifas, `usuario`, `hora_alteracao` `RETURNING id` | |

---

## 7. `consumo_valores_conta_fatura`

Uma fatura por utilidade dentro do cadastro do mês: mês de referência da conta, período de
leitura, consumo e valor.

### 7.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | `bigserial` PK | não | `DDL:ddl_consumo_valores_conta_fatura.sql:5` | |
| `valores_conta_id` | `bigint` FK → `consumo_valores_conta(id)` `ON DELETE CASCADE` | não | `:6`, `:23-26` | Regravado a cada save |
| `loc_ref` | `varchar(20)` | não | `:7` | **20** aqui, **64** no pai |
| `mes` | `smallint` | não | `:8` | Mês do **pagamento** (= o do pai) |
| `ano` | `smallint` | não | `:9` | |
| `utilidade` | `varchar(30)` `CHECK IN ('energia','agua','gas_cozinha','gas_ar')` | não | `:10`, `:28-29` | |
| `mes_referencia` | `smallint` `CHECK (1..12)` | não | `:11`, `:34-35` | Mês a que a conta se refere (pode ser outro) |
| `ano_referencia` | `smallint` | não | `:12` | |
| `data_inicio` | `date` | não | `:14` | Início do período de leitura |
| `data_fim` | `date` `CHECK (data_fim >= data_inicio)` | não | `:15`, `:31-32` | |
| `consumo` | `numeric(14,4)` | sim | `:17` | Ver regra em 11.4 |
| `valor` | `numeric(14,2)` | sim | `:18` | |
| `usuario` | `varchar(60)` | não | `:20` | |
| `hora_alteracao` | `timestamp` `DEFAULT CURRENT_TIMESTAMP` | não | `:21` | |

Restrições: `uq_consumo_valores_conta_fatura UNIQUE (loc_ref, ano, mes, utilidade)` (`:37-38`);
índices `ix_consumo_valores_conta_fatura_ref (loc_ref, utilidade, ano_referencia,
mes_referencia)` (`alter_…_mes_referencia.sql:36`),
`ix_consumo_valores_conta_fatura_valores_conta_id` e `ix_consumo_valores_conta_fatura_periodo
(loc_ref, utilidade, data_inicio, data_fim)` (`alter_…_somente_periodos.sql:55-58`, arquivo
marcado como obsoleto, mas os índices podem ter sido criados — *incerto*). A coluna
`data_vencimento` foi removida (`alter_…_remover_vencimento.sql`).

### 7.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `BuildValoresContaFaturasAuditText` | `M:3947-3952` | SELECT `utilidade, mes_referencia, ano_referencia, to_char(data_inicio), to_char(data_fim)` | `loc_ref, ano, mes`; `ORDER BY utilidade` |
| `GetValoresContaDesvioMeses` | `M:4668-4672` | SELECT `ano, mes, utilidade, mes_referencia, ano_referencia, data_inicio, data_fim, consumo, valor` | `loc_ref AND (pares ano/mes)`; `ORDER BY ano, mes, utilidade` |
| `SaveValoresConta` → `UpsertFatura` | `M:5360-5375` | INSERT … `ON CONFLICT (loc_ref, ano, mes, utilidade) DO UPDATE SET valores_conta_id, mes_referencia, ano_referencia, data_inicio, data_fim, consumo, valor, usuario, hora_alteracao` | Uma por utilidade presente em `faturas` |

Nenhum DELETE: uma utilidade que some do payload mantém a fatura antiga.

---

## 8. `consumo_trocas_medidor` (sem DDL)

Histórico de troca de relógio. **Só é guardado e mostrado**: nenhum cálculo (Model ou front)
usa `valor_offset`. Em modo leitura, a troca continua gerando um consumo absurdo no dia
(leitura nova − leitura antiga).

### 8.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | *incerto* (inteiro serial) | não | só uso `M:3156` | |
| `loc_ref` | *incerto* (texto) | não | só uso | |
| `utilidade` | *incerto* (texto) | não | só uso | Validada no Model (`M:3258-3263`); CHECK no banco *incerto* |
| `data_troca` | *incerto* (`date`; lida com `AsDateTime`) | não | só uso | Gravada de texto `YYYY-MM-DD` |
| `leitura_antiga_final` | *incerto* (numérico) | *incerto* | só uso | Última leitura do relógio retirado |
| `leitura_nova_inicial` | *incerto* (numérico) | *incerto* | só uso | Primeira leitura do relógio novo |
| `valor_offset` | *incerto* (numérico) | *incerto* | só uso | Calculado no servidor: `leitura_antiga_final − leitura_nova_inicial` (`M:3250`) |
| `observacao` | *incerto* (texto) | sim (`COALESCE`, `M:3158`) | só uso | |
| `usuario` | *incerto* (texto) | sim (`COALESCE`) | só uso | |
| `ativo` | *incerto* (`boolean`) | sim (`COALESCE(ativo, TRUE)`) | só uso | Exclusão é lógica (`ativo = FALSE`) |
| `hora_alteracao` | *incerto* (timestamp) | sim (lida com `IsNull`) | só uso | Não gravada no INSERT: deve ter `DEFAULT` |

Restrição: índice único parcial **`ux_consumo_troca_loc_util_data_ativo`** em
`(loc_ref, utilidade, data_troca) WHERE ativo` — conhecido só pelo nome citado na tradução do
erro (`M:3315-3322`); a definição exata é *incerta*. Não há `desativado_em`/`desativado_por`
nesta tabela.

### 8.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `GetTrocasMedidor` (`listTrocasMedidor`) | `M:3156-3164` | SELECT `id, loc_ref, utilidade, data_troca, leitura_antiga_final, leitura_nova_inicial, valor_offset, COALESCE(observacao,''), COALESCE(usuario,''), COALESCE(ativo,TRUE), hora_alteracao` | `loc_ref`; `ORDER BY data_troca DESC, id DESC`. Devolve **também as inativas** (o front filtra, `A:3793`) |
| `SaveTrocaMedidor` (id > 0) | `M:3276-3281` | UPDATE `utilidade, data_troca, leitura_antiga_final, leitura_nova_inicial, valor_offset, observacao, usuario, ativo = TRUE, hora_alteracao` | `id AND loc_ref` (editar **reativa** uma troca excluída) |
| `SaveTrocaMedidor` (novo) | `M:3286-3290` | INSERT `loc_ref, utilidade, data_troca, leitura_antiga_final, leitura_nova_inicial, valor_offset, observacao, usuario, ativo = TRUE` | |
| `DeleteTrocaMedidor` (`deleteTrocaMedidor`) | `M:3346-3348` | UPDATE `ativo = FALSE, usuario, hora_alteracao` | `id AND loc_ref` |

Sem transação explícita e **sem evento de auditoria** (nem no save nem na exclusão).

---

## 9. `consumo_auditoria_eventos` (sem DDL)

### 9.1 Colunas

| Coluna | Tipo | NULL? | Origem | Observação |
|---|---|---|---|---|
| `id` | *incerto* (inteiro serial) | não | só uso `M:3608` | |
| `loc_ref` | *incerto* (texto) | *incerto* | só uso `M:3662` | |
| `usuario` | *incerto* (texto) | *incerto* | só uso | **Nome completo** da sessão no save do diário e das faturas (`M:2816`, `M:5408`); **login** na importação e na exclusão (`M:3027`, `M:3100`) |
| `tela` | *incerto* (texto) | *incerto* | só uso | Ver 9.3 |
| `acao` | *incerto* (texto) | *incerto* | só uso | Ver 9.3 |
| `status` | *incerto* (texto) | *incerto* | só uso | Ver 9.3 |
| `resumo` | *incerto* (texto) | *incerto* | só uso | Frase pronta (ver 9.3) |
| `detalhes` | `jsonb` | sim | `DDL:alter_consumo_auditoria_detalhes.sql:4` | Ver 9.4 |
| `criado_em` | *incerto* (timestamp) | *incerto* | só uso `M:3612` | Não é gravado no INSERT: deve ter `DEFAULT now()` |

### 9.2 SQLs

| Método | Linhas | Operação | Detalhe |
|---|---|---|---|
| `RecordAuditEvent` | `M:3661-3663` | INSERT `loc_ref, usuario, tela, acao, status, resumo, detalhes` (`CAST(:detalhes AS jsonb)`; NULL se não houver) | Roda **dentro** da transação do save |
| `GetAuditoriaEventos` (`listAuditoria`) | `M:3608-3651` | SELECT `id, loc_ref, usuario, tela, acao, status, resumo, COALESCE(detalhes::text,'{}'), to_char(criado_em,'YYYY-MM-DD"T"HH24:MI:SS.MS')` | `loc_ref`; opcionais: `criado_em >= :dt_ini`, `criado_em < :dt_fim + 1 dia`, `tela =`, `acao =`, `LOWER(usuario) LIKE %x%`, busca livre (`usuario`, `acao`, `tela`, `resumo` com `LIKE`); `ORDER BY criado_em DESC, id DESC LIMIT 1000` |

### 9.3 Valores gravados

| Evento | `tela` | `acao` | `status` | `resumo` | `detalhes` |
|---|---|---|---|---|---|
| Salvar dia (novo) | `diario` | `criacao` | `sucesso` | `Lançamento diário <data_registro>/<responsavel> salvo.` | `{"changes": []}` (vazio: sem "antes") |
| Salvar dia (existente) | `diario` | `alteracao` | `sucesso` | idem | `{"changes": [...]}` |
| Importar planilha | `diario` | `importacao_lote` | `sucesso` | `Importação em lote com <n> lançamento(s).` | `{"quantidade": n, "meses": m}` |
| Excluir dia | `diario` | `exclusao` | `sucesso` | `Lançamento diário id <id> removido.` | `{"id": id, "mes": m, "ano": a}` |
| Salvar valores de conta (novo) | `faturas` | `criacao` | `sucesso` | `Valores de conta salvos para <mes>/<ano>.` | `{"changes": []}` |
| Salvar valores de conta (existente) | `faturas` | `alteracao` | `sucesso` | idem | `{"changes": [...]}` |

`status` é sempre `sucesso`: falha faz rollback e **não** gera evento. Configurações e trocas
não geram evento. A ação é decidida por existir ou não a linha **antes** (snapshot), não por
`id` no payload.

### 9.4 Formato de `detalhes` (`BuildAuditDetails`, `M:4000-4026`)

Para cada chave do snapshot "depois" cujo valor de exibição difere do "antes", entra um item
`{field, label, before, after}`. `before`/`after` são **textos**: o valor do JSON como texto
(número no formato JSON, ponto decimal — *incerto* quanto ao número de casas), ou
`"Nao informado"` quando nulo ou vazio (`M:3680-3685`). `label` vem de `AuditFieldLabel`
(`M:3687-3716`, sem acentos).

Chaves do snapshot do diário (`M:3757-3772`, `M:3782-3796`): `data_registro`,
`hora_registro` (`HH:MM`), `responsavel`, `energia_leitura`, `agua_leitura`,
`gas_cozinha_leitura`, `gas_ar_leitura`, `agua1_leitura` … `agua5_leitura`,
`gas_cozinha1_leitura`, `gas_cozinha2_leitura`, `energia_medidores` (texto
`"<nome>: <leitura> | <nome>: <leitura>"`). Consumos não entram.

Chaves do snapshot das faturas (`M:3901-3906`, `M:3918-3934`): `valor_energia`,
`valor_energia_ML`, `valor_agua`, `valor_gas_cozinha`, `valor_gas_ar`, `consumo_energia`,
`consuo_energia_ml`, `consumo_agua`, `consumo_gas_cozinha`, `consumo_gas_ar_cond`,
`faturas_periodo` (texto `"<utilidade>: <mes>/<ano> (<inicio> a <fim>) | …"`).

Exemplo (alteração de um dia):

```json
{
  "changes": [
    { "field": "energia_leitura", "label": "Energia - leitura", "before": "15230", "after": "15310.5" },
    { "field": "hora_registro", "label": "Horario do registro", "before": "08:10", "after": "08:30" },
    { "field": "responsavel", "label": "Responsavel", "before": "Nao informado", "after": "Turno da manhã" },
    { "field": "energia_medidores", "label": "Medidores internos de energia",
      "before": "Cozinha: 1200 | Bar: 800", "after": "Cozinha: 1210 | Bar: 805" }
  ]
}
```

Exemplo (alteração de valores de conta):

```json
{
  "changes": [
    { "field": "valor_energia_ML", "label": "Valor energia Mercado Livre", "before": "0", "after": "1850.4" },
    { "field": "faturas_periodo", "label": "Periodos das faturas",
      "before": "energia: 9/2026 (2026-08-15 a 2026-09-14)",
      "after": "agua: 9/2026 (2026-08-10 a 2026-09-09) | energia: 9/2026 (2026-08-15 a 2026-09-14)" }
  ]
}
```

O "antes" das faturas vem do banco em ordem alfabética de utilidade; o "depois" vem do payload
na ordem fixa `energia, agua, gas_cozinha, gas_ar` — a mesma lista em outra ordem aparece como
alteração.

---

## 10. Fórmulas de consumo, evolução e total do mês

### 10.1 Modo leitura (`lancar_consumo_<u>` FALSE) — `RecalcularResumoMensal` (`M:1938-2522`)

Roda sobre os dias do mês ordenados por `dia` (`M:2067-2072`). Para cada campo
`f ∈ {energia, agua, agua1..5, gas_cozinha, gas_cozinha1..2, gas_ar}`:

- **Consumo do dia** (`M:2257-2344`)
  - `consumo[i] = leitura[i] − leitura[i−1]` se `dia[i] = dia[i−1] + 1` (consecutivo pelo
    **número do dia**, dentro do mês);
  - no 1º registro, se `dia = 1` e existe linha com `data_registro = último dia do mês
    anterior`: `consumo = leitura[0] − leitura(D-1)`;
  - senão: `*_consumo = NULL` e `*_evolucao = NULL`.
- **Multi-gás cozinha** (`multi_gas_cozinha_ativo`): em memória
  `gas_cozinha_leitura = gas_cozinha1_leitura + gas_cozinha2_leitura` (`M:2108-2109`) e
  `gas_cozinha_consumo = gas_cozinha1_consumo + gas_cozinha2_consumo` (`M:2270-2271`).
- **Água**: `agua_consumo` é sempre a diferença de `agua_leitura` (que o front já manda como
  soma dos relógios quando `multi_agua_ativo`); cada `aguaN_consumo` é a diferença do seu relógio.
- **Evolução** (`M:2348-2369`): só se o dia tem consumo **e** o dia anterior também teve:
  `evolucao = (consumo[i] − consumo[i−1]) / |consumo[i−1]| × 100`; `0` se `consumo[i−1] = 0`;
  limitada a `[-999999.99, 999999.99]` (`M:2424-2441`). Para o 1º dia, o consumo anterior é
  `leitura(D-1) − leitura(D-2)`, com D-1 e D-2 achados **por data exata** (`M:2152-2250`).
- **Total do mês** (só dias com consumo):
  - `energia = Σ energia_consumo`;
  - `agua = Σ agua_consumo` se **não** `multi_agua_ativo`; senão `Σ (agua1 + … + agua5)_consumo`
    (`M:2277-2280`) — o total vem dos relógios, não da coluna `agua_consumo`;
  - `gas_cozinha = Σ gas_cozinha_consumo` (com multi, já é `gc1 + gc2`);
  - `gas_ar_cond = Σ gas_ar_consumo`;
  - nenhum dia com consumo → grava 0 nos quatro (`M:2494-2500`).
- O UPDATE por dia (`M:2255`) só inclui as colunas das utilidades em modo leitura; as em modo
  consumo nunca são sobrescritas aqui (`M:1962-2030`).

### 10.2 Modo consumo (`lancar_consumo_<u>` TRUE)

- **Consumo**: o valor digitado, gravado por `UpsertDailyConsumoRow` (`M:2704-2771`). Com
  multi, o servidor sobrescreve o total: `agua_consumo = Σ agua1..5_consumo`,
  `gas_cozinha_consumo = gc1 + gc2` (o flag vem **do payload**, não da configuração).
- **Leitura derivada** (`RecalcularLeiturasDerivadas`, `M:1692-1821`):
  `leitura[D] = semente + Σ consumo[d], d ∈ [desde, D]` (janela por `data_registro`, **sem**
  conferir lacunas), para todas as linhas da loja com `data_registro >= desde` — meses e anos
  seguintes inclusive. `semente` = `<f>_leitura` do último registro com
  `data_registro < desde` (qualquer distância), ou 0. Campos: só os da utilidade em modo
  consumo, com os relógios (`agua1..5`, `gas_cozinha1..2`).
- **Evolução** (`AtualizarEvolucaoPorConsumo`, `M:1829-1882`): `LAG(<f>_consumo) OVER (ORDER BY
  data_registro)` sobre a série inteira (**sem** checar dia consecutivo, diferente do modo
  leitura); `NULL` se um dos dois é NULL; `0` se o anterior é 0; limite ±999999,99. Atualiza
  só o mês pedido.
- **Total do mês** (`SomarConsumosDoMes`, `M:1889-1928`): `SUM(<f>_consumo)` das 4 colunas
  principais no mês; `agua_consumo` já é o total dos relógios com multi.

### 10.3 Medidores internos de energia

- Modo leitura (`lancar_consumo` FALSE): banco guarda só `leitura`; `consumo` fica NULL. O
  consumo do dia (`leitura − leitura do mesmo medidor no dia anterior consecutivo`) é calculado
  **só no front** (`DD:102-115`).
- Modo consumo: banco guarda `consumo`; `leitura = semente + soma corrente` por medidor
  (`M:1788-1807`). Nunca entra no total oficial de energia.

### 10.4 Mês sem linha no resumo (`ComputeResumoMesFromDiario`, `M:303-418`)

Usado só na leitura (`BuildResumoArray`). Mesmo resultado esperado, por outra conta: modo
consumo = `SUM(<f>_consumo)`; modo leitura = soma das diferenças de leitura entre linhas cuja
`data_registro` difere de 1 dia (LAG na série inteira da loja); água com multi = soma das
diferenças de `agua1..5`. Não grava nada. O comentário diz "médias diárias", mas são **somas**.

### 10.5 O que o front recalcula

O front recalcula consumo **e** evolução na tela (`DD:228-291`) e **ignora a evolução do
banco** ("`*_evolucao` do banco não é confiável", `DD:274`). A lista de medidores do front não
inclui `gas_cozinha1/2` (`DD:6-16`).

---

## 11. Regras de gravação

### 11.1 `SaveDailyRecord` (`saveDaily`, `M:2785-2911`)

1. Lê o payload (seção 13.2); `lUsuarioAudit` = nome completo da sessão (ou o `usuario` do
   payload, se vazio).
2. `lDataNova = EncodeDate(ano, mes, dia)` do payload.
3. Se `id > 0` e a linha existe (`ObterDataRegistroPorId`, `M:2529`): o snapshot "antes" é o
   da posição **atual** no banco; `lMoveu` = o dia mudou. Senão, o "antes" é a linha que já
   ocupa `(loc_ref, ano, mes, dia)` do payload (se houver). **Fora da transação.**
4. Abre transação (se não houver uma aberta na conexão da sessão).
5. `UpsertDailyConsumoRow`: UPDATE por `id` (move a linha) ou INSERT … ON CONFLICT; busca o
   `id`; grava os consumos das utilidades em modo consumo; apaga e regrava os medidores
   internos do dia. Utilidade em modo consumo não manda `*_leitura`, então o upsert grava
   **0** nessas leituras até o passo 6.
6. `RecalcularLeiturasDerivadas(loc_ref, desde)`, com `desde` = a data mais antiga entre a
   antiga e a nova (se a linha mudou de dia).
7. `RecalcularResumoMensal` do mês novo; se mudou de mês/ano, também do mês antigo.
8. Monta o "depois" **a partir do payload** (não do banco) e grava o evento de auditoria.
9. `AtualizarFaturamentoMesDW` do mês (e do mês antigo, se mudou): **chamada HTTP com a
   transação aberta**; falha só vai para o log (não desfaz o save).
10. Commit. Qualquer exceção → rollback, e a mensagem passa por `MensagemErroAmigavel`
    (duplicidade, `numeric field overflow`).
11. Resposta: `{ daily: GetDailyData(mês), resumo: BuildResumoArray(ano) }` (o `resumo` aqui
    usa o `faturamento` do banco, não o do DW).

Não recalcula o **mês seguinte**: em modo leitura, editar o último dia do mês muda o consumo
do dia 1 do mês seguinte, que só se acerta quando aquele mês for salvo de novo. O mesmo vale
para `DeleteDailyRecord`.

### 11.2 `SaveDailyBatch` (`saveDailyBatch`, `M:2918-3063`)

Uma transação: `UpsertDailyConsumoRow` de cada item (sub-lotes de 400 só em memória);
`RecalcularLeiturasDerivadas` uma vez, a partir da menor data do lote; para cada `(mes, ano)`
distinto, `RecalcularResumoMensal` (com os itens do lote sobrepondo as leituras em memória,
`M:2118-2150`) e `AtualizarFaturamentoMesDW`; um único evento `importacao_lote`; commit. O
`loc_ref` de cada item é usado no upsert; o do envelope, nas cascatas.

### 11.3 `DeleteDailyRecord` (`deleteDaily`, `M:3068-3139`)

Transação: `DELETE … WHERE id` (sem `loc_ref`; as leituras dos medidores internos do dia
**não** são apagadas no código — *incerto* se há `ON DELETE CASCADE`), cascata a partir do
dia 1 do `mes/ano` informados, recálculo do mês, evento `exclusao`, faturamento do DW, commit.
Resposta igual à do `saveDaily`.

### 11.4 `SaveValoresConta` (`saveValores`, `M:5283-5589`)

1. Snapshot "antes" (`consumo_valores_conta` + faturas) — fora da transação.
2. Lê `valor_*`, `consumo_*` e o consumo do mercado livre (aceita `consuo_energia_ml` e, se
   0, `consumo_energia_ml`). Valida `mes` 1–12.
3. Tarifas calculadas no servidor (`M:5443-5446`): energia
   `(valor_energia + valor_energia_ML) / (consumo_energia + consuo_energia_ml)`; demais
   `valor / consumo`; consumo ≤ 1e-9 → 0. Gravadas em `NUMERIC(14,2)`: **arredondadas a 2
   casas** (R$/kWh perde precisão).
4. `cadastro_novo: true` + linha já existente → erro, nada gravado (checagem fora da
   transação).
5. Transação: upsert do pai `RETURNING id`; se veio `faturas`, `UpsertFatura` para cada
   utilidade presente, com **`consumo` e `valor` calculados no servidor** a partir dos campos
   do pai — os `faturas.<u>.consumo/valor` enviados pelo front são ignorados:
   | utilidade | `consumo` | `valor` |
   |---|---|---|
   | `energia` | `consumo_energia + consuo_energia_ml` | `valor_energia + valor_energia_ML` |
   | `agua` | `consumo_agua` | `valor_agua` |
   | `gas_cozinha` | `consumo_gas_cozinha` | `valor_gas_cozinha` |
   | `gas_ar` | `consumo_gas_ar_cond` | `valor_gas_ar` |
   Cada fatura exige `data_inicio`/`data_fim` ISO válidas (senão exceção → rollback);
   `mes_referencia`/`ano_referencia` padrão = `mes`/`ano` do pai; `mes_referencia` 1–12 e
   `ano_referencia` 2000–2100.
6. Evento de auditoria `faturas`, commit.
7. Resposta `{ ok: true, mes, ano, valores_conta_id }`.

Concessionária × mercado livre: a energia tem dois pares (valor/consumo) no pai
(`valor_energia`/`consumo_energia` = concessionária; `"valor_energia_ML"`/`consuo_energia_ml`
= mercado livre) e **uma** fatura `energia` com a soma dos dois. Os comparativos somam os dois
(`M:4523`, `M:4535`).

### 11.5 `SaveSettings` (`saveSettings`, `M:4134-4273`)

Transação: upsert de todas as colunas de configuração (chave ausente no payload vira **0**
nos números, os nomes padrão nos `*_nome`, `FALSE` nos booleanos — `M:4200-4230`); se o
payload traz `energia_medidores` como array, `SaveEnergyMetersFromJson`:

- item com `id > 0` → UPDATE (nome, ordem, ativo, modo; desativar grava `desativado_em` e
  `desativado_por`, reativar limpa os dois);
- item sem `id` → procura um medidor **inativo** com a mesma `ordem` e o **reativa** (com o
  histórico dele); se não houver, INSERT;
- no fim, **desativa** todo medidor da loja que não estava no array (array vazio desativa
  todos).

Virar o modo de lançamento **não** reescreve o histórico (`M:4241-4248`). Sem evento de
auditoria. Resposta: o mesmo de `loadSettings`.

### 11.6 `SaveTrocaMedidor` / `DeleteTrocaMedidor` (`M:3209-3372`)

- Save: valida `loc_ref`, `utilidade` (4 valores), `data_troca` ISO; `valor_offset =
  leitura_antiga_final − leitura_nova_inicial`; UPDATE (com `ativo = TRUE`) ou INSERT. Colisão
  com o índice parcial vira "Já existe uma troca de medidor de <utilidade> registrada em
  <dd/mm/aaaa>…".
- Delete: **lógico** (`ativo = FALSE`, `usuario`, `hora_alteracao`); não há
  `desativado_em/por` nesta tabela.
- Os dois devolvem `{ trocas: [...] }` com ativas e inativas. Sem transação, sem auditoria.

### 11.7 `RecordAuditEvent` (`M:3653-3678`)

INSERT simples, dentro da transação de quem chama. `detalhes` = `ADetalhes.ToString` com
`CAST(… AS jsonb)`; sem detalhes → NULL.

---

## 12. Faturamento: API do DW (`DwHttpGetFatJson`, `M:697-810`)

Fora do banco; vem da API do DW.

- **Token** (`EnsureDWToken`, `M:562-695`): `POST` na rota `DW_RES_AUTH` (`oauth/token/`),
  `application/x-www-form-urlencoded`, campos `username`, `password`. Resposta 200 com JSON
  objeto: `access_token` (texto) e `expires_at` (texto `yyyy-mm-dd hh:nn:ss`). Guardado na
  instância da sessão e renovado 1 minuto antes de vencer. Endereço base e credenciais: só
  pelo cofre do servidor (nomes em `05-variaveis/VARIAVEIS.md`).
- **Consulta**: `GET <rota>` com cabeçalho `Authorization: Bearer <token>` e parâmetros de
  query `loc_ref`, `initial_date`, `final_date` (`yyyy-mm-dd`). Janelas de no máximo **366
  dias** (`MAX_DIAS_JANELA`): período maior vira várias chamadas, com os arrays concatenados.
  Tempo limite 15 s por chamada (`C_DW_REQUEST_TIMEOUT_MS`). Erro se status ≠ 200, corpo vazio
  ou corpo que não é array JSON.
- **Rotas e campos usados**:

  | Constante | Rota | Campos lidos de cada item | Uso |
  |---|---|---|---|
  | `DW_RES_TOTAL_MONTHLY` | `total-monthly` | `Mes_Referencia` (texto; ano = caracteres 1–4, mês = 6–7; exige `-` nas posições 5 e 8 e ≥ 10 caracteres), `Total_Pagamento` (número) | Faturamento por mês: Painel (`searchData`), análise de água, e gravação em `consumo_resumo_mensal.faturamento` a cada save |
  | `DW_RES_TOTAL_DAILY` | `total-daily/` | `Bus_Date` (texto `yyyy-mm-dd…`), `Total_Pagamento` (número) | Faturamento por dia do mês (`faturamentoDiarioMes` → `[{ data, valor }]`) |

  Item com `Total_Pagamento` não numérico (texto, `null`) ou data fora do ano/mês pedido é
  ignorado. Vários itens no mesmo mês: o último vence (`M:1038`), não soma.
- **Falha**: no Painel (`BuildResumoSeriesForMonths`, `M:1168-1173`) o array vira 12 zeros e o
  faturamento aparece **0** (não cai no valor do banco). No save, só log.

---

## 13. Contratos de entrada e saída

Os eventos passam por `ajaxRequest(evento, params)`; os de gravação mandam o JSON como texto
no parâmetro `payload` (`DS:112-126`). Mapa evento → método: `V:169-204`.

| Evento | Parâmetros | Método do Model | Resposta |
|---|---|---|---|
| `searchData` | `loc_ref, date_start, date_end, year` | `GetConsumptionData` | `SearchDataResponse` |
| `listDaily` | `loc_ref, mes, ano` | `GetDailyData` | `DailyRecord[]` |
| `listDailyByDate` | `loc_ref, data_registro` | `GetDailyDataByDate` | `DailyRecord[]` |
| `listDailyByPeriod` | `loc_ref, data_inicio, data_fim` | `GetDailyDataByPeriod` | `DailyRecord[]` |
| `saveDaily` | `payload` | `SaveDailyRecord` | `SaveDailyResponse` |
| `saveDailyBatch` | `payload` | `SaveDailyBatch` | `SaveDailyBatchResponse` |
| `deleteDaily` | `id, loc_ref, mes, ano, usuario` | `DeleteDailyRecord` | `SaveDailyResponse` |
| `loadSettings` | `loc_ref` | `GetSettings` | `SettingsResponse` |
| `saveSettings` | `payload` | `SaveSettings` | `SettingsResponse` |
| `valoresDesvio` | `loc_ref, date_start, date_end` (ou `ano_col1, ano_col2`) | `GetValoresContaDesvio[PorPeriodo]` | `ValoresDesvioResponse` |
| `valoresMesesPendentes` | `loc_ref, date_start, date_end` (ou `ano`) | `GetValoresContaMesesPendentes[PorPeriodo]` | `ValoresMesesPendentesResponse` |
| `saveValores` | `payload` | `SaveValoresConta` | `SaveValoresContaResponse` |
| `aguaReducaoAnalise` | `loc_ref, date_start, date_end` | `GetAguaReducaoAnalise` | `AguaReducaoAnaliseResponse` |
| `faturamentoDiarioMes` | `loc_ref, mes, ano` | `GetFaturamentoDiarioMes` | `FaturamentoDiarioItem[]` |
| `listAuditoria` | `loc_ref, date_start, date_end, tela, acao, usuario, busca` | `GetAuditoriaEventos` | `AuditEventsResponse` |
| `listTrocasMedidor` | `loc_ref` | `GetTrocasMedidor` | `TrocasMedidorResponse` |
| `saveTrocaMedidor` | `payload` | `SaveTrocaMedidor` | `TrocasMedidorResponse` |
| `deleteTrocaMedidor` | `id, loc_ref, usuario` | `DeleteTrocaMedidor` | `TrocasMedidorResponse` |

`searchData`: `dataPrevious` são os **mesmos meses do ano anterior** (`M:1226-1231`), não "o
período imediatamente anterior" que o comentário (`M:1078-1079`) descreve; `daily` volta `{}` e
`faturamentoDiario` volta `[]`.

### 13.1 Interfaces de saída (copiadas de `types.ts`)

```ts
// T:68-75 — um item por mês; `month` = 'jan/26'. Vem de BuildResumoArray (M:543-558).
export interface MonthlyConsumption {
  month: string;
  energia: number;
  agua: number;
  gasCozinha: number;
  gasArCond: number;
  faturamento: number;
}

// T:89-93
export interface FaturamentoDiarioItem {
  data: string;
  valor: number;
}

// T:98-112
export interface SearchDataMeta {
  dateStart: string;
  dateEnd: string;
  prevDateStart: string;
  prevDateEnd: string;
}
export interface SearchDataResponse {
  meta?: SearchDataMeta;
  dataCurrent?: MonthlyConsumption[];
  dataPrevious?: MonthlyConsumption[];
  daily?: DailyPrefetchByMonth;
  faturamentoDiario?: FaturamentoDiarioItem[];
}

// T:114-155 — montado por AppendDailyRowJson (M:1403-1462).
export interface DailyRecord {
  id: number;
  dia: number;
  data_registro: string;
  energia_leitura: number;
  agua_leitura: number;
  agua1_leitura?: number | null;
  agua2_leitura?: number | null;
  agua3_leitura?: number | null;
  agua4_leitura?: number | null;
  agua5_leitura?: number | null;
  gas_cozinha_leitura: number;
  gas_cozinha1_leitura?: number | null;
  gas_cozinha2_leitura?: number | null;
  gas_ar_leitura: number;
  energia_consumo: number | null;
  agua_consumo: number | null;
  agua1_consumo?: number | null;
  agua2_consumo?: number | null;
  agua3_consumo?: number | null;
  agua4_consumo?: number | null;
  agua5_consumo?: number | null;
  gas_cozinha_consumo: number | null;
  gas_cozinha1_consumo?: number | null;
  gas_cozinha2_consumo?: number | null;
  gas_ar_consumo: number | null;
  energia_evolucao: number | null;
  agua_evolucao: number | null;
  agua1_evolucao?: number | null;
  agua2_evolucao?: number | null;
  agua3_evolucao?: number | null;
  agua4_evolucao?: number | null;
  agua5_evolucao?: number | null;
  gas_cozinha_evolucao: number | null;
  gas_cozinha1_evolucao?: number | null;
  gas_cozinha2_evolucao?: number | null;
  gas_ar_evolucao: number | null;
  energia_medidores?: DailyEnergyMeterReading[];
  hora_registro: string | null;
  responsavel: string;
  usuario: string;
}

// T:157-167
export interface DailyEnergyMeterReading {
  id?: number;
  medidor_id: number;
  nome?: string;
  ordem?: number;
  leitura: number;
  /** Modo leitura: derivado no cliente. Modo consumo: valor digitado, vindo do backend. */
  consumo?: number | null;
  /** Espelha `consumo_energia_medidores.lancar_consumo` do medidor. */
  lancar_consumo?: boolean;
}

// T:203-211
export interface SaveDailyResponse {
  daily: DailyRecord[];
  resumo: MonthlyConsumption[];
}
export interface SaveDailyBatchResponse {
  ok: boolean;
  okCount: number;
}
```

Formato dos textos de data no `DailyRecord` devolvido: `data_registro` e `hora_registro` saem
com `FieldByName(...).AsString` (`M:1419`, `M:1454`), isto é, no formato de data/hora do
**servidor Delphi** (*incerto*: provavelmente `dd/mm/aaaa` e `hh:mm:ss`). Por isso o front aceita
ISO e `DD/MM/AAAA` (`DD:57-64`). No port, devolva ISO.

```ts
// T:57-66
export interface EnergyMeterConfig {
  id?: number;
  nome: string;
  ordem: number;
  ativo?: boolean;
  lancar_consumo?: boolean;
  desativado_em?: string | null;
  desativado_por?: string | null;
}

// T:169-201 — GetSettings (M:4031-4132). Com linha no banco, NULL numérico volta 0
// (não o padrão do front). Sem linha: só found=false, os booleanos, os nomes padrão e [].
export interface SettingsResponse {
  found: boolean;
  agua_mensal?: number;
  agua_diario?: number;
  gas_cozinha_diario?: number;
  ref_energia?: number;
  ref_agua?: number;
  ref_gas_cozinha?: number;
  ref_gas_ar_cond?: number;
  heatmap_energia?: number;
  heatmap_agua?: number;
  heatmap_gas_cozinha?: number;
  heatmap_gas_ar_cond?: number;
  meta_energia?: number;
  meta_agua?: number;
  meta_gas_cozinha?: number;
  meta_gas_ar?: number;
  multi_agua_ativo?: boolean;
  agua1_nome?: string;
  agua2_nome?: string;
  agua3_nome?: string;
  agua4_nome?: string;
  agua5_nome?: string;
  multi_gas_cozinha_ativo?: boolean;
  gas_cozinha1_nome?: string;
  gas_cozinha2_nome?: string;
  multi_energia_ativo?: boolean;
  energia_medidores?: EnergyMeterConfig[];
  lancar_consumo_energia?: boolean;
  lancar_consumo_agua?: boolean;
  lancar_consumo_gas_cozinha?: boolean;
  lancar_consumo_gas_ar?: boolean;
}

// T:213-231
export type TrocaUtilidade = 'energia' | 'agua' | 'gas_cozinha' | 'gas_ar';
export interface TrocaMedidor {
  id: number;
  loc_ref: string;
  utilidade: TrocaUtilidade;
  data_troca: string;          // 'yyyy-mm-dd'
  leitura_antiga_final: number;
  leitura_nova_inicial: number;
  valor_offset: number;
  observacao: string;
  usuario: string;
  ativo: boolean;
  hora_alteracao?: string | null; // 'yyyy-mm-dd hh:nn:ss'
}
export interface TrocasMedidorResponse {
  trocas: TrocaMedidor[];
}

// T:245-259 — fatura por utilidade, como volta em valoresDesvio.meses[].periodos_fatura
export type ValoresUtilKey = 'energia' | 'agua' | 'gas_cozinha' | 'gas_ar';
export interface ValoresFaturaPeriodo {
  mes_referencia?: number | null;
  ano_referencia?: number | null;
  data_inicio: string | null;
  data_fim: string | null;
  consumo?: number | null;
  valor?: number | null;
}
export interface ValoresPeriodosFatura {
  col1?: Partial<Record<ValoresUtilKey, ValoresFaturaPeriodo>>;
  col2?: Partial<Record<ValoresUtilKey, ValoresFaturaPeriodo>>;
}

// T:325-337
export type ValoresMesRef = { mes: number; ano: number };
export interface ValoresMesesPendentesResponse {
  meses: number[] | ValoresMesRef[];
}
export interface SaveValoresContaResponse {
  ok: boolean;
  mes: number;
  ano: number;
  valores_conta_id?: number;
}

// T:339-363
export type AuditTela = 'diario' | 'faturas';
export type AuditAcao = 'criacao' | 'alteracao' | 'exclusao' | 'importacao_lote';
export interface AuditChange {
  field: string;
  label: string;
  before: string;
  after: string;
}
export interface AuditEvent {
  id: number;
  loc_ref: string;
  usuario: string;
  tela: AuditTela | string;
  acao: AuditAcao | string;
  status: string;
  resumo: string;
  detalhes?: { changes?: AuditChange[] }; // importacao_lote e exclusao têm outro formato (9.3)
  criado_em: string;                      // 'YYYY-MM-DDTHH24:MI:SS.MS'
}
export interface AuditEventsResponse {
  eventos: AuditEvent[];
}
```

As respostas do comparativo (`ValoresUtilBlock`, `ValoresMesRow`, `ValoresDesvioResponse`,
`T:233-300`) e da análise de água (`AguaReducaoAnaliseResponse`, `T:302-322`) estão em
`types.ts`; os campos são montados em `M:4853-4939` e `M:5230-5263`.

### 13.2 Payloads de entrada (reconstruídos do front — não existem como interface)

```ts
// saveDaily — A:3941-3995. Cada utilidade viaja em `<campo>_leitura` (modo leitura)
// OU em `<campo>_consumo` (modo consumo); nunca nos dois.
interface SaveDailyPayload {
  id?: number;                 // presente na edição
  loc_ref: string;
  usuario: string;             // login ou nome
  responsavel: string;
  data_registro: string;       // 'YYYY-MM-DD'
  hora_registro: string;       // 'HH:MM'
  dia: number; mes: number; ano: number;
  multi_agua_ativo: boolean;          // da configuração na tela; o servidor confia nele
  multi_gas_cozinha_ativo: boolean;
  energia_medidores: Array<
    | { medidor_id: number; leitura: number }                 // medidor em modo leitura
    | { medidor_id: number; leitura: 0; consumo: number }     // medidor em modo consumo
  >;                                   // [] quando multi_energia_ativo é false
  // por utilidade, conforme o modo:
  energia_leitura?: number;  energia_consumo?: number;
  gas_ar_leitura?: number;   gas_ar_consumo?: number;
  agua_leitura?: number;     agua_consumo?: number;   // com multi: soma dos 5 relógios
  agua1_leitura?: number; /* … */ agua5_leitura?: number;
  agua1_consumo?: number; /* … */ agua5_consumo?: number;
  gas_cozinha_leitura?: number;  gas_cozinha_consumo?: number; // com multi: gc1 + gc2
  gas_cozinha1_leitura?: number; gas_cozinha2_leitura?: number;
  gas_cozinha1_consumo?: number; gas_cozinha2_consumo?: number;
}

// saveDailyBatch — A:4106-4151
interface SaveDailyBatchPayload {
  loc_ref: string;
  usuario: string;
  items: SaveDailyPayload[];   // sem `id`; mesma regra leitura × consumo
}

// saveSettings — A:1961-1999 (todas as chaves de SettingsResponse menos `found`)
interface SaveSettingsPayload extends Omit<SettingsResponse, 'found'> {
  loc_ref: string;
  usuario: string;
  energia_medidores: Array<{ id?: number; nome: string; ordem: number; ativo: boolean;
    lancar_consumo: boolean }>;
}

// saveValores — VS:676-724
interface SaveValoresPayload {
  loc_ref: string;
  usuario: string;
  mes: number; ano: number;                 // mês/ano do pagamento
  cadastro_novo?: true;                     // só no "novo"
  valor_energia: number;  valor_energia_ML: number;
  valor_agua: number;     valor_gas_cozinha: number;  valor_gas_ar: number;
  consumo_energia: number; consuo_energia_ml: number;   // grafia do banco
  consumo_agua: number;   consumo_gas_cozinha: number; consumo_gas_ar_cond: number;
  faturas: Partial<Record<'energia' | 'agua' | 'gas_cozinha' | 'gas_ar', {
    mes_referencia: number; ano_referencia: number;
    data_inicio: string; data_fim: string;  // 'YYYY-MM-DD'
    consumo: number; valor: number;         // ignorados pelo servidor (11.4)
  }>>;
}

// saveTrocaMedidor — A:3783-3791, A:3829-3838
interface SaveTrocaPayload {
  id?: number;
  loc_ref: string;
  usuario: string;
  utilidade: 'energia' | 'agua' | 'gas_cozinha' | 'gas_ar';
  data_troca: string;           // 'YYYY-MM-DD'
  leitura_antiga_final: number;
  leitura_nova_inicial: number;
  observacao: string;
}
```

---

## 14. Valores padrão de configuração (`DEFAULT_SETTINGS`, `T:365-388`)

| Campo no React | Chave JSON / coluna | Padrão no front | Sem linha no banco (`GetSettings`) | Chave ausente no `saveSettings` |
|---|---|---|---|---|
| `dailyTargets.aguaMensal` | `agua_mensal` | 25 | não devolvida (front usa 25) | 0 |
| `dailyTargets.aguaDiario` | `agua_diario` | 25 | idem | 0 |
| `dailyTargets.gasCozinhaDiario` | `gas_cozinha_diario` | 115 | idem | 0 |
| `references.energia` | `ref_energia` | 1500 | idem | 0 |
| `references.agua` | `ref_agua` | 25 | idem | 0 |
| `references.gasCozinha` | `ref_gas_cozinha` | 115 | idem | 0 |
| `references.gasArCond` | `ref_gas_ar_cond` | 50 | idem | 0 |
| `heatmapThresholds.energia` | `heatmap_energia` | 5 | idem | 0 |
| `heatmapThresholds.agua` | `heatmap_agua` | 5 | idem | 0 |
| `heatmapThresholds.gasCozinha` | `heatmap_gas_cozinha` | 5 | idem | 0 |
| `heatmapThresholds.gasArCond` | `heatmap_gas_ar_cond` | 5 | idem | 0 |
| `metaEnergia` | `meta_energia` | 95 | idem | 0 |
| `metaAgua` | `meta_agua` | 95 | idem | 0 |
| `metaGasCozinha` | `meta_gas_cozinha` | 95 | idem | 0 |
| `metaGasAr` | `meta_gas_ar` | 95 | idem | 0 |
| `multiAguaAtivo` | `multi_agua_ativo` | `false` | `false` | `false` |
| `agua1Nome` … `agua5Nome` | `agua1_nome` … `agua5_nome` | `Água Bar`, `Água Cozinha`, `Água Banheiros`, `Água Salão`, `Água Externa` | os mesmos | os mesmos |
| `multiGasCozinhaAtivo` | `multi_gas_cozinha_ativo` | `false` | `false` | `false` |
| `gasCozinha1Nome`, `gasCozinha2Nome` | `gas_cozinha1_nome`, `gas_cozinha2_nome` | `Gás Cozinha 1`, `Gás Cozinha 2` | os mesmos | os mesmos |
| `multiEnergiaAtivo` | `multi_energia_ativo` | `false` | `false` | `false` |
| `energiaMedidores` | tabela `consumo_energia_medidores` | `[]` | `[]` | não mexe nos medidores |
| `lancarConsumoEnergia` | `lancar_consumo_energia` | `false` | `false` | `false` |
| `lancarConsumoAgua` | `lancar_consumo_agua` | `false` | `false` | `false` |
| `lancarConsumoGasCozinha` | `lancar_consumo_gas_cozinha` | `false` | `false` | `false` |
| `lancarConsumoGasAr` | `lancar_consumo_gas_ar` | `false` | `false` | `false` |

---

## 15. Armadilhas para quem implementa

1. **Colunas sem DDL** (a criação/alteração não está no repositório): em `consumo_diario`, os
   relógios `agua1..5_{leitura,consumo,evolucao}` e `gas_cozinha1..2_{leitura,consumo,evolucao}`
   (25 colunas); em `consumo_configuracoes`, `multi_agua_ativo`, `agua1..5_nome`,
   `multi_gas_cozinha_ativo`, `gas_cozinha1..2_nome`, `multi_energia_ativo` e os 4
   `lancar_consumo_*`; em `consumo_valores_conta`, `consumo_energia`, `consumo_agua`,
   `consumo_gas_cozinha`, `consumo_gas_ar_cond`, `consuo_energia_ml`; e as tabelas
   `consumo_energia_medidores`, `consumo_diario_energia_medidores`, `consumo_trocas_medidor`,
   `consumo_auditoria_eventos` inteiras (só ALTERs parciais). Tipos e nulidade: pedir o dump.
2. **Grafias**: `consuo_energia_ml` (sem o "m"), `"valor_energia_ML"` (maiúsculas, exige aspas
   duplas — um ORM que gere `valor_energia_ml` falha), `gas_ar_cond` no resumo e nas
   referências × `gas_ar` no diário, nas faturas e em `meta_gas_ar`.
3. **Tamanho de `loc_ref`**: `VARCHAR(20)` em quase tudo, `VARCHAR(64)` em
   `consumo_valores_conta`, `varchar(20)` na fatura filha.
4. **Leitura zerada em modo consumo**: o upsert grava 0 nas leituras não enviadas e a cascata
   corrige depois. Sem a cascata (ou se ela falhar fora de transação), a série fica com zeros.
5. **Cascata longa**: `RecalcularLeiturasDerivadas` reescreve **todas** as linhas da loja a
   partir da data editada (meses e anos seguintes). O total do mês só é recalculado para o mês
   editado (e o de origem, se moveu); o dia 1 do mês seguinte fica desatualizado em modo
   leitura.
6. **"Consecutivo" tem duas definições**: no recálculo, pelo número do `dia` dentro do mês (e
   o dia 1 pela data exata do último dia do mês anterior); no fallback de leitura e na
   evolução do modo consumo, pela `data_registro` (com ou sem checar lacuna). Num port, escolha
   uma e documente.
7. **`data_registro` × `ano/mes/dia`**: os quatro vêm do payload e não são conferidos entre
   si; a única é por `(loc_ref, ano, mes, dia)`, mas várias consultas filtram por
   `data_registro`.
8. **Flags de multi no payload**: `multi_agua_ativo` e `multi_gas_cozinha_ativo` do save do
   diário vêm da tela, não da configuração gravada (entrada de cálculo vinda do corpo —
   contra o `conventions §17`).
9. **Fatura**: `consumo`/`valor` da fatura são recalculados no servidor e os do payload são
   ignorados; utilidade fora do payload não é apagada; tarifas gravadas com 2 casas.
10. **Medidores internos**: novo medidor sem `id` "herda" um inativo de mesma `ordem` (e o
    histórico dele); array vazio desativa todos; `TemMedidorInternoPorConsumo` e a cascata não
    olham `ativo`. A exclusão de um dia não apaga as leituras internas dele (*incerto*: FK).
11. **Auditoria**: criação grava `changes: []`; o "depois" é o payload (não o banco), então em
    modo consumo as leituras aparecem como `0 → derivado`; o `usuario` é ora nome, ora login;
    configurações e trocas não são auditadas; só há `status = 'sucesso'`.
12. **Chamada HTTP dentro da transação**: `AtualizarFaturamentoMesDW` (até 15 s por janela)
    roda com a transação aberta; num handler do portal isso vai para uma chamada separada
    (padrão 14 do workspace).
13. **Resumo de mês esvaziado**: excluir todos os dias de um mês deixa a linha antiga em
    `consumo_resumo_mensal` com os totais anteriores.
14. **Troca de medidor não entra na conta**: `valor_offset` é só informativo; o consumo do dia
    da troca sai errado em modo leitura.
15. **Datas devolvidas como texto local**: `data_registro`, `hora_registro` e `desativado_em`
    saem no formato do servidor Delphi (*incerto*); o port deve devolver ISO.

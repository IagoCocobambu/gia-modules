-- P4 — o `loc_ref` gravado no DW é a ref da OPERAÇÃO do portal ou o código TS2 da EMPRESA?
--
-- Só LÊ: as duas partes rodam numa transação somente leitura e terminam em rollback.
-- Nenhuma coluna com nome de pessoa é lida.
--
-- O módulo (0.1.0) procura a loja pela ref da operação (`ctx.operacoes()` +
-- `requireOperacao`, decisão D05). O legado gravou o DW com o `locref` da integração TS2
-- da Empresa (`GetStoresArray`, model:203-261). Onde os dois diferem, o módulo não acha o
-- histórico da loja e grava os dias novos com outra chave.
--
-- São dois bancos diferentes, então são DUAS partes:
--   PARTE 1 — no DW (a conexão do schema `acompanhamento_consumos`): gera a lista de
--             `loc_ref` em uso, já no formato de VALUES. Copie a célula do resultado.
--   PARTE 2 — no banco do PORTAL (homologação ou produção; onde ficam `gia.empresas`,
--             `gia.empresas_integracoes` e `gia.operacoes`): cole a lista no lugar marcado
--             e rode. Sai uma linha por `loc_ref` do DW com o veredito.


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 1 — rodar no DW
-- ═════════════════════════════════════════════════════════════════════════════
begin transaction read only;

with usados as (
  select loc_ref, 'diario' as origem, count(*) as linhas, max(data_registro) as ultimo
    from acompanhamento_consumos.consumo_diario group by loc_ref
  union all
  select loc_ref, 'resumo', count(*), max(make_date(ano, mes, 1))
    from acompanhamento_consumos.consumo_resumo_mensal group by loc_ref
  union all
  select loc_ref, 'configuracoes', count(*), null::date
    from acompanhamento_consumos.consumo_configuracoes group by loc_ref
  union all
  select loc_ref, 'contas', count(*), max(make_date(ano, mes, 1))
    from acompanhamento_consumos.consumo_valores_conta group by loc_ref
),
por_loja as (
  select loc_ref,
         coalesce(sum(linhas) filter (where origem = 'diario'), 0) as dias,
         max(ultimo) filter (where origem = 'diario')               as ultimo_dia,
         string_agg(distinct origem, '+' order by origem)          as tabelas
    from usados
   group by loc_ref
)
-- Uma célula só: copie e cole na PARTE 2, no lugar de <<COLE AQUI>>.
select string_agg(
         format('(%L, %s, %L, %L)', loc_ref, dias, ultimo_dia, tabelas),
         E',\n' order by dias desc, loc_ref
       ) as values_para_a_parte_2
  from por_loja;

rollback;


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 2 — rodar no banco do PORTAL
-- ═════════════════════════════════════════════════════════════════════════════
begin transaction read only;

with dw (loc_ref, dias, ultimo_dia, tabelas) as (
  values
  -- <<COLE AQUI>> a célula da PARTE 1. Exemplo do formato:
  ('lab cb', 120, '2026-11-30', 'configuracoes+diario+resumo')
),
-- Código TS2 de cada Empresa (o que o legado usa). Inclui integração inativa ou
-- excluída, para mostrar loja cujo vínculo saiu do cadastro.
ts2 as (
  select i.empresa_id, i.locref,
         lower(btrim(i.locref)) as chave,
         (coalesce(i.ativo, true) and i.deleted_at is null) as vinculo_ativo
    from gia.empresas_integracoes i
   where i.tipo = 'TS2' and nullif(btrim(i.locref), '') is not null
),
-- Ref de cada operação (o que o módulo 0.1.0 usa).
ops as (
  select o.operacao_id, o.empresa_id, o.operacao_ref, o.nome_operacao, o.ativo,
         lower(btrim(o.operacao_ref)) as chave
    from gia.operacoes o
   where nullif(btrim(o.operacao_ref), '') is not null
),
cruzado as (
  select d.loc_ref, d.dias, d.ultimo_dia, d.tabelas,
         -- TS2: igual exato, ou só com diferença de maiúscula/espaço
         t_ex.empresa_id                        as empresa_ts2,
         t_ex.vinculo_ativo                     as ts2_ativo,
         t_no.locref                            as ts2_parecido,
         -- Operação: igual exato, ou só com diferença de maiúscula/espaço
         o_ex.operacao_ref                      as operacao_igual,
         o_ex.empresa_id                        as empresa_da_operacao,
         o_no.operacao_ref                      as operacao_parecida
    from dw d
    left join ts2 t_ex on t_ex.locref = d.loc_ref
    left join ts2 t_no on t_no.chave = lower(btrim(d.loc_ref)) and t_no.locref <> d.loc_ref
    left join ops o_ex on o_ex.operacao_ref = d.loc_ref
    left join ops o_no on o_no.chave = lower(btrim(d.loc_ref)) and o_no.operacao_ref <> d.loc_ref
)
select c.loc_ref,
       c.dias,
       c.ultimo_dia,
       c.tabelas,
       e.empresa_id,
       e.nome_fantasia                                          as empresa,
       c.operacao_igual,
       -- as operações da mesma Empresa: é entre elas que a pessoa escolheria no módulo
       (select string_agg(o.operacao_ref || coalesce(' (' || o.nome_operacao || ')', ''),
                          ' | ' order by o.operacao_ref)
          from ops o where o.empresa_id = coalesce(c.empresa_ts2, c.empresa_da_operacao)
       )                                                        as operacoes_da_empresa,
       case
         when c.operacao_igual is not null and c.empresa_ts2 is not null
           then 'OK — é a ref da operação e o TS2 da Empresa'
         when c.operacao_igual is not null
           then 'OK pela operação (não é TS2 de nenhuma Empresa)'
         when c.empresa_ts2 is not null and c.operacao_parecida is not null
           then 'QUASE — TS2 da Empresa; a operação só difere em maiúscula/espaço: ' || c.operacao_parecida
         when c.empresa_ts2 is not null
           then 'DIVERGE — é o TS2 da Empresa, nenhuma operação tem esta ref: o módulo não acha esta loja'
         when c.ts2_parecido is not null or c.operacao_parecida is not null
           then 'GRAFIA — só bate ignorando maiúscula/espaço (D27): '
                || coalesce(c.ts2_parecido, c.operacao_parecida)
         else 'SEM CADASTRO — nem TS2 nem operação (loja antiga, teste ou digitação)'
       end                                                      as veredito,
       case when c.empresa_ts2 is not null and not c.ts2_ativo
            then 'vínculo TS2 inativo/excluído' end              as obs
  from cruzado c
  left join gia.empresas e on e.empresa_id = coalesce(c.empresa_ts2, c.empresa_da_operacao)
 order by
       case when c.operacao_igual is not null then 2 else 1 end,  -- problemas primeiro
       c.dias desc, c.loc_ref;

-- Resumo em números (rode junto, no mesmo banco, com a mesma lista colada acima, trocando
-- o SELECT final por este):
--   select count(*)                                             as lojas_no_dw,
--          count(*) filter (where operacao_igual is not null)    as batem_com_operacao,
--          count(*) filter (where operacao_igual is null
--                             and empresa_ts2 is not null)      as so_ts2,
--          sum(dias) filter (where operacao_igual is null)       as dias_que_o_modulo_nao_ve
--     from cruzado;

rollback;

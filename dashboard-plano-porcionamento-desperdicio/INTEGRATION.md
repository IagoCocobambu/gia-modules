# INTEGRATION.md — handoff de `Dashboards de Porcionamento e Desperdícios` (`dashboard-plano-porcionamento-desperdicio`)

## 1. Identificação

- **Módulo**: `dashboard-plano-porcionamento-desperdicio` — Dashboards de Porcionamento e Desperdícios
- **Versão do pacote**: 0.1.0
- **Autor / contato**: Iago Pereira
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.74 (fixada)

## 2. Fontes de dados

Módulo **só leitura** — não cria tabela nem migration no portal e não grava nada.

| Handler (`src/server/`) | Fonte                                                                                                                                                                                                                                                          | Acesso                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `lojas.ts`              | as lojas e o primeiro e o último mês com dado nas duas tabelas abaixo (número, nome e região `regiao_cb`), cruzados com `ctx.empresas()` para o nome do cadastro e para marcar as do acesso                                                                    | `GIA_SERVER_DATABASE_URL` |
| `porcionamento.ts`      | `planos_superset.fato_porcionamento_mat`: por conta e item (e por loja e/ou mês, conforme a visão) as somas em Kg da Quantidade Liberada, dos aproveitamentos e dos rendimentos, e o Preço de Compra × Kg liberado (para o preço médio ponderado)              | `GIA_SERVER_DATABASE_URL` |
| `desperdicio.ts`        | `planos_superset.fato_desperdicio_mat`: por conta e item (e por loja, mês ou ano) a quantidade e o valor (quantidade × custo, em todas as categorias); no Consolidado, a menor, a média e a maior perda entre as lojas da consulta, com a loja de cada extremo | `GIA_SERVER_DATABASE_URL` |

- **Fonte** (decisão do usuário, 11/12/2026: “planos_superset, inicialmente”): as tabelas
  auxiliares do Superset, as mesmas que o painel **Plano de Porcionamento e Desperdícios** lia.
  Trocar pelas tabelas de origem do lançamento é uma versão futura (o contrato dos handlers não
  muda).
- **Loja pelo número**: a chave da loja é o número antes do ponto no nome (`01.CB GOIANIA` → 1).
  Os nomes não são iguais entre as tabelas e o cadastro (`46.CB SJRP` × `46.CB SÃO JOSE DO RIO
PRETO`, `98. CB JOINVILLE` com espaço), e o número é o que casa. O nome mostrado é o do
  cadastro do portal quando a loja está nele.
- **Período**: um mês ou de um mês até outro (`{ de, ate }` em `AAAA-MM`, pedido do usuário em
  11/12/2026, no lugar do ano). No Comparativo Anos de desperdícios valem os mesmos meses do
  ano em todos os anos.
- **Uma visão por chamada** (padrão 14): a tela pede só a aba aberta. Tempo medido no `gia dev`
  em 11/12/2026, com as 91 lojas de 2026: de 0,6 s (lojas) a 8,4 s (Comparativo Anos de
  desperdícios, todos os anos). Tempo limite de 30 s por consulta.
- Ficam fora as linhas de grupo das tabelas (item igual à conta, tudo zerado) e, no BD
  Porcionamento, as linhas sem Kg liberado nem aproveitado.

### 2.1 Secrets / credenciais

- [ ] **`GIA_SERVER_DATABASE_URL`** — conexão com o **DW** (Postgres), com um usuário que tenha
      `SELECT` nas duas tabelas. É a mesma conexão dos outros dashboards de plano (Plano de
      Adega, Dashboard de Preço, Dashboard de Contas). Se o módulo passar a usar um usuário
      próprio:

  ```sql
  GRANT USAGE ON SCHEMA planos_superset TO <usuario_do_modulo>;
  GRANT SELECT ON planos_superset.fato_porcionamento_mat, planos_superset.fato_desperdicio_mat TO <usuario_do_modulo>;
  ```

**Trava de teste**: não se aplica — o módulo não cria, altera nem exclui dado.

## 3. Posição no menu

- **Grupo**: `dashboards` → sub-grupo **Planos** → **Dashboards de Porcionamento e
  Desperdícios** (ao lado do Plano de Adega e do Dashboard de Preço). O grupo e o sub-grupo são
  montados na `NAV_TREE` do host.

| Tela      | path                                         | label                                      | ícone (lucide) | permissão                                       | faqId                                       |
| --------- | -------------------------------------------- | ------------------------------------------ | -------------- | ----------------------------------------------- | ------------------------------------------- |
| Principal | `/dashboard-plano-porcionamento-desperdicio` | Dashboards de Porcionamento e Desperdícios | `ChefHat`      | `dashboard-plano-porcionamento-desperdicio.ler` | `dashboard-plano-porcionamento-desperdicio` |

## 4. Permissões e erros

- `dashboard-plano-porcionamento-desperdicio.ler` — abrir a tela, consultar as **lojas do
  acesso** do usuário (as Empresas do escopo, pelo número) e **exportar** em Excel (padrão 20).
  Quem tem o acesso a todas as Empresas vê a rede inteira.
- `dashboard-plano-porcionamento-desperdicio.ler-rede` — consultar **todas as lojas da rede**, e
  não só as do acesso. Só funciona **junto com a `.ler`**. Público sugerido: diretoria,
  controladoria e quem compara a rede. Não depende das RPCs `operacoes_da_rede`/`empresas_da_rede`:
  a lista de lojas vem das próprias tabelas do DW.
  - **Aviso para a instalação**: a chave do módulo é a loja (Empresa), e o SDK ainda não tem o
    modo de leitura por Empresa
    (`acompanhamento-consumo/docs/questionamentos-sdk/Q-03-leitura-da-rede-por-empresa.md`). A
    decisão fica nos handlers, com `ctx.hasPermission('…ler-rede')` (padrão 24), e por isso o
    **`gia install` não mostra** que o módulo lê fora do escopo. Os três handlers ampliam a
    leitura para quem tem a chave: `lojas`, `porcionamento` e `desperdicio`. Nenhum grava.
- `dashboard-plano-porcionamento-desperdicio.exportar` — **reservada**: não libera nada (não
  precisa atribuir). Só existe porque o `gia validate` exige uma chave de ação
  (`couvert/docs/questionamentos-sdk/Q-03-permissao-modulo-so-leitura.md`).

Grupo na árvore de Grupos e Papéis: Planos › Dashboards de Porcionamento e Desperdícios.

**Erros do handler**: 422 (período ausente ou inválido, mês inicial depois do final, visão inválida, nenhuma loja, lojas demais),
403 (sem permissão; loja fora do acesso sem a `.ler-rede`), 503 (falha no banco do DW), 504 (DW
passou de 30 s). O detalhe técnico fica no log com o prefixo
`[dashboard-plano-porcionamento-desperdicio]`.

## 5. Observações

- Substitui o painel **Plano de Porcionamento e Desperdícios** do Superset (8 visões). As visões
  viraram abas (`GridTabsBar`, embaixo da tabela), com o plano escolhido na barra de filtros
  (estrutura **A**, `docs/artefatos/estrutura-propostas.html`).
- **Contas corrigidas em relação ao Superset** (decisões do usuário, 11/12/2026;
  `docs/conceito.md` §5):
  - o percentual de várias lojas ou meses é a soma do Kg ÷ a soma do liberado (o Superset
    somava os percentuais: Filé mignon “636,33%” em 2026, quando o certo é 89,87%);
  - a coluna “R$” (que repetia o número do %) virou **Preço de Compra** (médio, ponderado pelo
    liberado) e **Preço Real** (Compra ÷ Aproveitamento Real);
  - o valor do desperdício conta **todas as categorias** (o Superset contava só DESPERDÍCIO);
  - as abas de desperdício do Superset saíam vazias (o filtro nativo do painel “Aproveitamento
    Real (%)” valia também para a tabela de desperdício, que não tem esse atributo); aqui elas
    têm dado;
  - menor/maior perda calculadas no período e nas lojas da consulta (o Superset usava a tabela
    inteira, de todos os anos);
  - acima do item (conta), só o valor em R$ é somado no desperdício.
- Excel gerado no navegador com `exceljs` (import dinâmico).
- `Dica` (ref. `fechamento-maestro`) e `MensagemErro` (ref. `fechamento-ifood-mensal`) são
  cópias sem alteração (padrão 16). `EscolhaDeLojasDoPlano` é **derivada** da `EscolhaDeLojas`
  do `dashboard-plano-adega` (chave pelo número da loja, sem o agrupamento por estado), com outro
  nome.

## 6. Questionamentos ao SDK

Aberto por este módulo:

- **Q-01** (`docs/questionamentos-sdk/Q-01-alinhamento-do-titulo-do-grupo-de-colunas.md`): o
  título do grupo de colunas do `DataReport` fica centrado, sem prop para alinhar à esquerda. Sem
  contorno (padrão 21).

Valem os de outros módulos:

- **`acompanhamento-consumo` Q-03** (leitura da rede por Empresa): aberto. Contorno: a
  `.ler-rede` decidida no handler com `hasPermission` (§4).
- **`dashboard-preco` Q-03** (canto entre as barras de rolagem no tema escuro): aberto.
  Contorno: `[&_*::-webkit-scrollbar-corner]:bg-transparent` no `WidthFrame` — apagar quando o
  SDK pintar o canto.
- **`couvert` Q-03** (chave de ação em módulo só de leitura): aberto. Contorno: a `.exportar`
  reservada.

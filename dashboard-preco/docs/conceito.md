# Dashboard de Preço — conceito

> Módulo `dashboard-preco` · SDK `0.1.0-alpha.74` (até a 0.1.0, alpha.72) · template `rich-api` (leitura do DW por handler)
> Situação: **confirmado em 30/11/2026** (ok para implementar); Plano Consolidado implementado na 0.1.0.
> Marque com **(suposição)** tudo que não veio do usuário.

## 1. Para que serve

Leva para o portal o painel **Plano de Preços** do Superset: os preços de compra dos
itens do plano (camarão, peixes, carnes, hortifrúti, laticínios, secos e bebidas) nas
operações escolhidas na barra de filtros (o escopo do usuário — §14). A 1ª aba, **Plano Consolidado**, mostra para cada item o
**melhor** e o **pior** preço da rede no período, com a loja e o mês em que cada um
aconteceu, o preço médio, a quantidade comprada e o total gasto.

## 2. Quem usa

| Perfil                                         | Para quê                                                       | Onde                 |
| ---------------------------------------------- | -------------------------------------------------------------- | -------------------- |
| Compras / suprimentos **(suposição)**          | achar a loja que compra mais caro e negociar pelo melhor preço | computador           |
| Diretoria e gerentes regionais **(suposição)** | acompanhar o gasto da rede com os itens do plano               | computador e celular |

## 3. Fluxo de uso

1. Abre o módulo em **Dashboards › Planos › Dashboard de Preço** (ao lado do Plano de Adega).
2. As **abas** ficam **em cima, abaixo da barra de filtros** (decisão do usuário,
   30/11/2026: igual ao Plano de Adega; exceção ao padrão 7). Abre na **Plano
   Consolidado**.
3. Escolhe o **período**: mês inicial e mês final (`SeletorDeCompetencia`), e clica
   em **Pesquisar**. O período abre no ano corrente até o último mês com dado
   **(suposição)**.
4. A tabela traz um item por linha, numa **árvore por categoria** (proposta A, seção 8):
   a linha da categoria mostra quantos itens e o total gasto, abre e fecha, e fica presa no
   topo ao rolar. Ordena (dentro de cada categoria), busca, filtra pelas colunas e
   **Exporta** o Excel (os itens, inclusive os das categorias fechadas).

No celular: a barra de filtros recolhe ao pesquisar (padrão 1) e a tabela vira
cartões do `DataReport`, com o nome de cada valor; a categoria é um cabeçalho que abre e
fecha os cartões dela, com o total gasto.

Abas da tela, na ordem do Superset (entraram uma a uma, cada uma com o seu conceito — §11 a
§19; as 9 estão na 0.1.0):

1. **Plano Consolidado**
2. Plano Individual
3. Gasto vs. Faturamento
4. Plano Comparativo
5. Análise de Consumo
6. Análise Marcas
7. Gráfico Comparativo (Lojas)
8. Gráfico Comparativo (Meses)
9. Tabela Comparativa

## 4. Dados

| Dado           | Fonte                                                                                                                                                                                                                  | Chave e período                                                                | Lê ou grava |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------- |
| Plano de preço | DW (Postgres), schema oficial `plano_preco` (`planos`, `resumo`, `indices`) e o faturamento do `plano_conta`, pelo `GIA_SERVER_DATABASE_URL` (§20; até 01/12/2026, a auxiliar `planos_superset.fato_plano_precos_mat`) | operação (`loc_ref`) + `ano` + `mes` + item (`indice_formatado` + `descricao`) | só lê       |

- **Não grava nada.** Sem trava de teste (padrão 12 não se aplica) e sem migrations.
- **Operações escolhidas** (decisão do usuário, 30/11/2026, revendo a de “toda a
  rede”): todas as abas valem para as operações marcadas na barra de filtros, entre as
  do escopo do usuário (`ctx.operacoes()`); os handlers conferem o escopo (§14).
- **A tabela** (lida em 30/11/2026): tabela comum, 89 MB, ~163 mil linhas; uma linha
  por loja × mês × item. Dados de **01/2025 a 10/2026**, atualizada até 24/11/2026.
  Colunas usadas: `ano`, `mes`, `loja`, `nivel_1` (categoria), `nivel_2` (conta),
  `indice_formatado`, `descricao_indice`, `medida`, `preco`, `quantidade`.
- **Linhas de categoria**: em cada loja e mês há uma linha por categoria (`nivel_2 =
nivel_1`, ex.: “1 CAMARÃO”) com preço e quantidade **zero** e o `total` da categoria.
  No Superset ela aparece com 0 e R$ 0,00.
- **Linhas de total** `9999 TOTAL` e `99999 TOTAL`: ficam fora, como no Superset.
- **Loja de teste** `999.VST TECH HOMOLOG`: fica fora, como no Superset.
- **Origem**: o DW também tem o schema `plano_preco` (`indices`, `planos`, `resumo`,
  `status`), que o usuário do módulo lê. A fato está em dia, então o módulo lê a fato,
  como o Superset **(suposição)**.
- **Query do Superset no Postgres**: o `ELEMENT_AT(ARRAY_AGG(...), 1)` é do
  Trino/Presto; no Postgres vira `(ARRAY_AGG(...) FILTER (...))[1]`. A versão
  corrigida está em `docs/dados/consolidado-superset-postgres.sql` e reproduz o print
  (ex.: 1.1 MIX 26-50 em 2026: R$ 40,53 · 73.PLUS CE · R$ 1.340,00 · 26.CB UBERLANDIA ·
  R$ 63,03 · 614.512).

## 5. Regras de negócio

| #   | Regra                                                                                                                                                                                                                                                                                                                                                                                                                        | Exemplo (01 a 10/2026)                                                                                                                                                                            | Origem                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| R1  | **Uma linha por item real** = número + descrição (`indice_formatado` + `descricao_indice`), não pela conta (`nivel_2`). As 7 lojas Vasto (17.VST RECIFE, 18.VASTO BSB, 25.VST BELO HORIZONTE, 48.CB VASTO SUL, 60.CB VASTO FORTALEZA, 69.VST SÃO JOSE DOS CAMPOS, 86.VST BARRA) têm outro cadastro com os mesmos números, e o Superset juntava os dois.                                                                      | “2.1 BACALHAU LOMBO”: melhor preço R$ 70,50 (49.CB DEL REY · 06/2026), e não R$ 36,90 da 17.VST RECIFE, que era **BIJUPIRÁ** — agora linha própria “2.1 BIJUPIRÁ”. 127 itens em vez de 99 contas. | usuário, 30/11/2026                                                                  |
| R2  | **Melhor preço** = menor preço diferente de zero no período, entre as operações escolhidas e os meses. **Pior preço** = o maior.                                                                                                                                                                                                                                                                                             | MIX 26-50: R$ 40,53 e R$ 1.340,00                                                                                                                                                                 | query do Superset                                                                    |
| R3  | **Loja do melhor / pior preço** = a loja e o **mês** desse preço (“73.PLUS CE · 03/2026”). Empate: a loja em ordem alfabética, depois o mês mais antigo **(suposição para o mês)**.                                                                                                                                                                                                                                          | MIX 26-50: 73.PLUS CE · 03/2026                                                                                                                                                                   | usuário, 30/11/2026 (mês); desempate da query                                        |
| R4  | **Preço médio** = média **simples** dos preços diferentes de zero (cada loja × mês pesa igual), como no Superset.                                                                                                                                                                                                                                                                                                            | MIX 26-50: R$ 62,66                                                                                                                                                                               | usuário, 30/11/2026                                                                  |
| R5  | **Quantidade** = soma das quantidades do período, na unidade do item (`medida`: KG, UND, L…).                                                                                                                                                                                                                                                                                                                                | MIX 26-50: 613.960 kg                                                                                                                                                                             | query do Superset                                                                    |
| R6  | **Total gasto** = média do preço **contando os zeros** × soma da quantidade, **igual ao Superset**. Não é a soma do que foi comprado (que daria cerca do dobro).                                                                                                                                                                                                                                                             | MIX 26-50: R$ 19.123.353,24 (soma das compras seria ~R$ 36,7 mi em 2026)                                                                                                                          | usuário, 30/11/2026                                                                  |
| R7  | **Período** = intervalo de meses (mês inicial e final).                                                                                                                                                                                                                                                                                                                                                                      | 01/2026 a 10/2026                                                                                                                                                                                 | usuário, 30/11/2026                                                                  |
| R8  | Item sem nenhum preço no período aparece com os preços em branco, quantidade 0 e total R$ 0,00 **(suposição)**.                                                                                                                                                                                                                                                                                                              | 2.3 FILÉ DE DOURADO                                                                                                                                                                               | —                                                                                    |
| R9  | Preço fora da curva é mostrado **como vem do DW**, sem destaque.                                                                                                                                                                                                                                                                                                                                                             | MIX 26-50 a R$ 1.340,00/kg na 26.CB UBERLANDIA · 01/2026; FILÉ DE SALMÃO a R$ 1.425,45 na 33.CB ELDORADO · 10/2026                                                                                | usuário, 30/11/2026                                                                  |
| R10 | Ordem: pela numeração do item (1.1, 1.2 … 1.10), como no print **(suposição)** — a query ordena por melhor preço, mas o print mostra pela conta.                                                                                                                                                                                                                                                                             | —                                                                                                                                                                                                 | print do Superset                                                                    |
| R11 | **Categoria** = linha-pai da árvore: número e nome, quantos itens e o **total gasto da categoria** (soma do total gasto dos itens, R6). Sem quantidade (mistura kg, un e L) nem preços. Abre e fecha; começa toda aberta **(suposição)**.                                                                                                                                                                                    | 1 CAMARÃO · 8 itens · R$ 31.484.631,40                                                                                                                                                            | usuário, 30/11/2026 (proposta A)                                                     |
| R12 | **Marca** do item = **CB**, **Vasto** ou **CB e Vasto** (o mesmo produto nas duas listas), pelas lojas que têm o item no período. Loja Vasto = nome com **VST** ou **VASTO** (as 7: 17.VST RECIFE, 18.VASTO BSB, 25.VST BELO HORIZONTE, 48.CB VASTO SUL, 60.CB VASTO FORTALEZA, 69.VST SÃO JOSE DOS CAMPOS, 86.VST BARRA). Coluna Marca (selo do SDK, tons do Plano de Adega) logo depois do Item; no Excel, coluna própria. | 01–10/2026: 88 CB, 31 Vasto, 1 CB e Vasto (3.7 RAQUETE BOVINA ANGUS)                                                                                                                              | usuário, 30/11/2026 (“adicione uma coluna para informar o que é CB e o que é Vasto”) |
| R13 | **Sem o número do plano na tela**: item e categoria aparecem só pelo nome (“MIX 26-50”, “CAMARÃO”), em maiúsculas como no DW. A ordem continua a do plano (pelo número). O Excel leva o número na coluna **Nº no plano**. Motivo: o mesmo número é um produto no CB e outro na Vasto; a coluna Marca já diz de que lista é o item.                                                                                           | 1.1 MIX 26-50 → MIX 26-50; 1 CAMARÃO → CAMARÃO                                                                                                                                                    | usuário, 30/11/2026                                                                  |

## 6. Permissões

| Chave                 | O que libera                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `dashboard-preco.ler` | abrir a tela, consultar o plano das operações do seu escopo e **Exportar** o Excel (padrão 20)                      |
| 2ª chave reservada    | exigida pelo `gia validate` (conferido na alpha.74) (padrão 20, Q-03 do `couvert`); não libera nada **(suposição)** |

## 7. Fora do escopo

- As abas 5 a 9 (cada uma terá o seu conceito, na ordem da tela).
- Gravar ou editar o plano de preço.
- Corrigir os dados do DW (preços fora da curva, catálogo das Vasto na `nivel_2`).

## 8. Componentes

| Peça                                          | Onde existe                                                                                                                                                                                  | Decisão                                                                                                                                                                                                                                                                            | Artefato                              |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Barra de filtros (título, período, Pesquisar) | SDK — `ListHeader`; workspace — padrões 1, 8 e 19                                                                                                                                            | usar do SDK, com recolher no celular e barra enxuta depois da pesquisa                                                                                                                                                                                                             | —                                     |
| Período (mês inicial e final)                 | SDK — `SeletorDeCompetencia` (`@gia-cb/ui`, competencia)                                                                                                                                     | usar do SDK, como entregue — **proposta A** de `periodo-propostas.html` (usuário, 30/11/2026). A proposta C (atalhos + De/Até) foi implementada e desfeita no mesmo dia: o usuário preferiu o padrão do SDK                                                                        | `artefatos/periodo-propostas.html`    |
| Abas da tela                                  | SDK — `Tabs`, `SubTabsBar`, `ScrollTrack`, `GridTabsBar`, `MenuAcoes`                                                                                                                        | **proposta C** (usuário, 30/11/2026): `Tabs` do SDK em cima, abaixo dos filtros (exceção ao padrão 7, como no Plano de Adega), dentro da `ScrollTrack` do SDK — setas no lugar da barra de rolagem, rola até a aba aberta, sem setas no celular. Eu recomendara a B (`SubTabsBar`) | `artefatos/abas-propostas.html`       |
| Tabela do consolidado                         | SDK — `DataReport` (busca, filtros por coluna, Exportar, calculadora, cartão no celular; árvore com `linhaFixa`/`secaoDaLinha`/`sorting` controlado)                                         | usar do SDK; categorias = **proposta A, árvore que recolhe** (usuário, 30/11/2026): linha-pai com itens e total gasto, `linhaFixa` + `secaoDaLinha` para ficar no topo ao rolar, `sorting` controlado (ordena dentro da categoria), Abrir/Fechar todas na barra                    | `artefatos/categorias-propostas.html` |
| Barras de rolagem (tabela, abas)              | SDK — `.custom-scrollbar` no `styles.css`, mas o `DataReport` não a usa nem deixa pôr classe no corpo (Q-02); workspace — `SCROLLBAR_ELEGANTE` (7 módulos) e `ROLAGEM_FINA` (Plano de Adega) | `ROLAGEM_FINA` do Plano de Adega, copiada sem alteração (usuário, 30/11/2026); **saiu na 0.1.1** (SDK alpha.74): o `DataReport` passou a usar a `custom-scrollbar` (Q-02 respondido, usuário, 09/12/2026), e as áreas do módulo que rolam também                                   | —                                     |
| Mensagem de erro                              | workspace — padrão 11 (`MensagemErro`, ref. `fechamento-ifood-mensal`)                                                                                                                       | cópia da referência (padrão 16)                                                                                                                                                                                                                                                    | —                                     |
| Estado vazio                                  | SDK — `EmptyState`                                                                                                                                                                           | usar do SDK                                                                                                                                                                                                                                                                        | —                                     |
| Exportar Excel                                | SDK — `exportFileName`/`onExport` do `DataReport` + `nomeArquivoExport`                                                                                                                      | usar do SDK, com a `.ler` (padrão 20)                                                                                                                                                                                                                                              | —                                     |
| Dica (tooltip)                                | workspace — padrão 2 (`Dica`, ref. `fechamento-maestro`)                                                                                                                                     | cópia da referência, se a tela tiver tooltip                                                                                                                                                                                                                                       | —                                     |
| Tour e FAQ                                    | SDK — `TourGuide`, `TourReplayButton`, `faq.ts`                                                                                                                                              | usar do SDK                                                                                                                                                                                                                                                                        | —                                     |

Categorias — escolhida a **proposta A** em 30/11/2026 (era a recomendada): mantém a
leitura por categoria do Superset, mas a linha da categoria passa a dizer algo (itens e
total gasto) e fecha o que não interessa.

Nenhuma peça desta aba falta no SDK: as 5 propostas de categoria são composições do
`DataReport` (e de `SegmentedControl`/`Badge` onde aparece). Na implementação apareceu um
defeito do `DataReport` com `linhaFixa` + coluna fixada (Q-01), contornado no módulo.

Ajustes da implementação (30/11/2026), vistos na tela com dado real:

- a linha da categoria mostra também o total gasto **curto** ao lado do nome
  (“8 itens · R$ 31,5 mi”): a coluna Total gasto fica fora da tela em monitor de até
  1440 px; o valor inteiro continua na coluna;
- sem zebrado na tabela (a faixa alternada deixava a categoria igual a um item);
- **Abrir todas** e **Fechar todas** num botão só, que alterna;
- barra completa: título e campos (período, operações, Pesquisar) lado a lado só a partir
  de 1200 px de área; abaixo, os campos descem para baixo do título; barra enxuta a partir
  de 900 px (o campo Operações cede até 8rem, com o rótulo curto “Todas”).

## 9. Questionamentos ao SDK

| Nº   | Tema                                                                                                                     | Situação                                                                                 | Solução provisória                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Q-01 | `DataReport`: célula fixada da `linhaFixa` por baixo das outras ao rolar para o lado (`docs/questionamentos-sdk/Q-01-…`) | respondido: corrigido na alpha.73                                                        | saiu na 0.1.1 (SDK alpha.74)                                     |
| Q-02 | `DataReport`: barras de rolagem do corpo da tabela sem o estilo do SDK (`docs/questionamentos-sdk/Q-02-…`)               | respondido: corrigido na alpha.73                                                        | saiu na 0.1.1 (SDK alpha.74)                                     |
| Q-03 | `custom-scrollbar`: canto entre as duas barras branco no tema escuro (`docs/questionamentos-sdk/Q-03-…`)                 | aberto                                                                                   | `[&_*::-webkit-scrollbar-corner]:bg-transparent` no `WidthFrame` |
| Q-04 | `requireOperacao` em modo leitura: uma loja por chamada e sem simulação no `gia dev` (`docs/questionamentos-sdk/Q-04-…`) | aberto                                                                                   | uma checagem por consulta (a 1ª loja de fora do escopo)          |
| —    | `gia validate` exige 2ª permissão em módulo só de leitura                                                                | aberto, citado de `couvert/docs/questionamentos-sdk/Q-03-permissao-modulo-so-leitura.md` | 2ª chave reservada (padrão 20)                                   |

## 10. Perguntas em aberto

- [x] Como mostrar as categorias: proposta A (30/11/2026).
- [ ] Quem usa (público da permissão) — seção 2 é suposição.
- [x] Ler da origem oficial `plano_preco`, não da auxiliar do Superset — usuário, 01/12/2026 (§20).
- [x] Preços fora da curva: como vêm do DW (30/11/2026).
- [x] Período inicial: janeiro do ano corrente até o mês corrente; os meses sem dado não entram na conta — 30/11/2026. As tabelas das três abas ficaram **sem subtítulo**, só com o título (usuário, 30/11/2026: o período já está na barra de filtros).

---

## 11. Aba 2 — Plano Individual

> Situação: **confirmado e implementado em 30/11/2026** — tela = proposta B de
> `artefatos/plano-individual-propostas.html`.

### 11.1 Para que serve

Mostra as **operações escolhidas, somadas, mês a mês** (era a rede inteira até a §14): o
preço, a quantidade e o gasto de cada item em cada mês do período, e quanto elas **pagaram
a mais** que o menor preço da rede, sobre o
faturamento. No Superset são dois quadros: **Gasto a mais sobre faturamento** e **Plano
Individual Mensal**.

### 11.2 Dados

O plano de preço (desde 01/12/2026, o schema oficial `plano_preco` — §20), com o mesmo período
da barra de filtros (mês inicial e final). O faturamento é o do Plano de Contas (índice 1000,
um valor por operação e mês).

### 11.3 Regras

| #   | Regra                                                                                                                                                                                                                                                                                                                                                                                            | Exemplo (2026)                                                              | Origem                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| I1  | **As operações escolhidas** na barra (§14), somadas; o menor preço do gasto a mais continua o da **rede inteira**. (Até a §14, toda a rede, como no Superset.)                                                                                                                                                                                                                                   | MIX 26-50, 01/2026: 66.071 kg somando 91 lojas                              | usuário, 30/11/2026                                                                    |
| I2  | Itens como no Consolidado: **um produto por linha** (R1), coluna **Marca** (R12), **sem o número** do plano (R13), **árvore por categoria** (R11).                                                                                                                                                                                                                                               | MIX 26-50 (CB) e CAMARAO 08/10 INTEIRO (Vasto) em linhas separadas          | usuário, 30/11/2026                                                                    |
| I3  | **Preço do mês** = média simples dos preços diferentes de zero das lojas naquele mês; **Quantidade** = soma; **Total gasto** = preço do mês × quantidade — tudo igual à query do Superset desta aba. Atenção: aqui o total usa a média **sem** os zeros; no Consolidado (R6), **com** os zeros — as duas queries do Superset são assim **cada aba fica como no Superset** (usuário, 30/11/2026). | MIX 26-50, 01/2026: R$ 82,92 · 66.071 kg · R$ 5.478.854,30 (igual ao print) | query do Superset                                                                      |
| I4  | **Gasto a mais sobre faturamento** (corrigido): por item e mês, menor preço **pago** na rede (sem zeros, por produto); por loja, (preço − menor) × quantidade; soma do mês ÷ faturamento das lojas, **uma vez por loja**. Sintoma e correção explicados em `docs/gasto-a-mais-correcao.md`.                                                                                                      | 01/2026: R$ 8,5 mi ÷ R$ 158,5 mi = **5,37%** (Superset: −0,18%)             | usuário, 30/11/2026 (“corrija, mas documente o sintoma e a correção de forma simples”) |
| I5  | **Período** do gasto a mais = total pago a mais ÷ faturamento total (não a média dos meses). O Superset mostra “Subtotal” com a média (6,27%).                                                                                                                                                                                                                                                   | 01–10/2026: R$ 97,0 mi ÷ R$ 1,56 bi = 6,23%                                 | usuário, 30/11/2026                                                                    |
| I6  | Fora, como no Consolidado: loja `999.VST TECH HOMOLOG` (sem linhas em 2026), linhas de total e de categoria.                                                                                                                                                                                                                                                                                     | —                                                                           | —                                                                                      |
| I7  | **Coluna Período** da tabela: Total gasto = soma dos totais dos meses; Quantidade = soma; Preço = média simples dos preços diferentes de zero no período **(suposição)**. Na categoria, só o Total gasto (soma dos itens), mês a mês e no período.                                                                                                                                               | MIX 26-50, 01–10/2026: 613.960 kg                                           | —                                                                                      |

### 11.4 Componentes (a decidir na tela)

| Peça                           | Onde existe                                                                                                                                            | Decisão                                                                                         | Artefato                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Matriz mês a mês por item      | SDK — `DataReport` (árvore como no Consolidado) + `SegmentedControl` (medida)                                                                          | **B**: uma medida por vez (Total gasto, Preço, Quantidade), um mês por coluna + Período         | `artefatos/plano-individual-propostas.html` |
| Gasto a mais sobre faturamento | workspace — padrão 3 (`BarraIndicadores`, cópia do Fechamento iFood Mensal), `Recolhivel` e `useCabemTotais` (padrão 10, cópias do Fechamento Maestro) | **B**: barra com 4 indicadores (só informam) + a % de cada mês; botão Totais na barra da tabela | idem                                        |
| Os dois quadros na aba         | —                                                                                                                                                      | **B**: a barra em cima, a tabela embaixo, na mesma aba                                          | idem                                        |

### 11.5 Perguntas em aberto

- [x] Tela da aba: proposta B (30/11/2026).
- [x] I3: cada aba como no Superset (30/11/2026).
- [x] I5: total ÷ faturamento total (30/11/2026).
- [ ] I7: a coluna Período (suposição).

---

## 12. Aba 3 — Gasto vs. Faturamento

> Situação: **confirmado e implementado em 30/11/2026** — tela = proposta A de
> `artefatos/gasto-faturamento-propostas.html` (tabela simples).

### 12.1 Para que serve

O gasto de **cada loja**, mês a mês, **sobre o faturamento dela**: quanto a loja pagou **a
mais** que o menor preço da rede, e quanto **gastou no total** com os itens do plano. No
Superset é um quadro só, “Gasto a mais sobre Faturamento”, com uma linha por loja.

### 12.2 Regras

| #   | Regra                                                                                                                                                                                                                                                                                                                                    | Exemplo (2026)                                                                                               | Origem                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| G1  | **Gasto a mais sobre faturamento** por loja e mês, com a conta **corrigida** da aba Plano Individual (I4): menor preço pago por produto e mês na rede; (preço − menor) × quantidade; ÷ faturamento da loja (uma vez). Sintoma e correção: `docs/gasto-a-mais-correcao.md` (o Superset dá ~−0,2% em todas as lojas pelos mesmos motivos). | 01.CB GOIANIA, 01/2026: R$ 164 mil ÷ R$ 3,39 mi = **4,85%** (Superset −0,22%)                                | usuário, 30/11/2026                          |
| G2  | **Gasto total sobre faturamento**: soma de preço × quantidade da loja nos itens do plano ÷ faturamento da loja. Um seletor na tabela troca entre G1 (padrão) e G2.                                                                                                                                                                       | 01.CB GOIANIA, 01/2026: **21,10%**                                                                           | usuário, 30/11/2026 (“os dois, com seletor”) |
| G3  | **Período** da loja = soma dos meses **com faturamento** ÷ soma do faturamento (como I5; mês sem faturamento não entra nem no numerador).                                                                                                                                                                                                | 01.CB GOIANIA, 01–10/2026: 6,47% a mais; 20,37% total                                                        | —                                            |
| G4  | Uma linha por **operação escolhida** (§14; com todas, 94 em 2026); o menor preço do gasto a mais é o da **rede inteira**.                                                                                                                                                                                                                | —                                                                                                            | Superset                                     |
| G5  | Números fora da curva **como vêm**, sem destaque; a FAQ explica as causas prováveis (loja que compra para outras, faturamento incompleto no DW).                                                                                                                                                                                         | 03.CB JK: 51,30% a mais e 83,34% total no período; 17.VST RECIFE: 178% (fev/2026 com faturamento quase zero) | usuário, 30/11/2026                          |
| G6  | Mês sem faturamento na loja: célula vazia (não há divisão).                                                                                                                                                                                                                                                                              | 4 lojas têm algum mês sem faturamento em 2026                                                                | —                                            |

### 12.3 Componentes (a decidir na tela)

| Peça                 | Onde existe                                             | Decisão                                                                                                             | Artefato                                     |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Tabela lojas × meses | SDK — `DataReport` (+ `SegmentedControl` para a medida) | **A** (usuário, 30/11/2026): uma linha por loja (ordem do número), um mês por coluna + Período; busca só no celular | `artefatos/gasto-faturamento-propostas.html` |
| Resumo da rede       | workspace — padrão 3 (`BarraIndicadores`)               | **sem** resumo nesta aba (proposta A); o gasto a mais da rede está no Plano Individual                              | idem                                         |

---

## 13. Aba 4 — Plano Comparativo

> Situação: **confirmado e implementado em 30/11/2026** — sub-aba Ano = proposta B de
> `artefatos/comparativo-propostas.html`; sub-aba Loja = lojas escolhidas lado a lado.

### 13.1 Para que serve

Duas partes no Superset: o **Comparativo por Ano** (por conta: preço médio, quantidade e total
gasto) e a **Análise do melhor/pior preço** (para um item escolhido, a loja e o mês do melhor e
do pior preço). Há também a sub-aba **Loja** (a definir).

### 13.2 Regras

| #   | Regra                                                                                                                                                                                                                                                                                                                                                                                                                  | Exemplo                                                                                                                                                         | Origem                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| C1  | **Comparar o período da barra com o mesmo período do ano anterior**, com a variação. No Superset o filtro deixa só 2026 (não compara nada).                                                                                                                                                                                                                                                                            | jan–out/2026 × jan–out/2025                                                                                                                                     | usuário, 30/11/2026    |
| C2  | **Preço médio** = média dos preços **pagos** (sem as lojas que não compraram), igual ao Consolidado (R4). O Superset usa a média com zeros.                                                                                                                                                                                                                                                                            | MIX 26-50, jan–out/2026: **R$ 62,66** (Superset, ano todo: R$ 29,66)                                                                                            | usuário, 30/11/2026    |
| C3  | **Quantidade** = soma; **Total gasto** = igual ao Consolidado (R6: média com zeros × quantidade). Atenção: por isso preço médio × quantidade não dá o total gasto.                                                                                                                                                                                                                                                     | MIX 26-50: 613.960 kg · R$ 19.123.353 (2026) × 613.934 kg · R$ 21.362.796 (2025)                                                                                | query do Superset / R6 |
| C4  | Itens como nas outras abas: **um produto por linha**, **Marca**, **sem o número**, **árvore por categoria**.                                                                                                                                                                                                                                                                                                           | —                                                                                                                                                               | R1, R12, R13           |
| C5  | **Melhor / pior loja e mês** (revista em 30/11/2026, pedido do usuário com a query do painel): **sem escolher item** — o menor e o maior preço pago no período entre **todos os itens** das operações escolhidas, com a loja e o **mês** (o painel deixava o mês vazio) e, abaixo, o item e a unidade (os itens têm unidades diferentes). Preço > 0 (C6). Antes era por item escolhido (`SearchableSelect`), que saiu. | todas as operações, jan–out/2026: melhor R$ 0,32 · 77.CB CARIOCA SHOPPING · 03/2026 (vinho branco, L); pior R$ 5.400,00 · 26.CB UBERLANDIA · 01/2026 (ovo, bdj) | usuário, 30/11/2026    |
| C6  | **Preço negativo** (2 lançamentos em 2025, ex.: R$ −10,62/kg de brócolis) é erro de lançamento e conta como **sem compra** — não vira “melhor preço” **(suposição; vale também para o Consolidado)**.                                                                                                                                                                                                                  | —                                                                                                                                                               | —                      |
| C7  | **Meses comparados**: os dois períodos usam só os meses que têm dado no período atual (até o último mês carregado), para comparar os mesmos meses nos dois anos **(suposição)**.                                                                                                                                                                                                                                       | período 01–11/2026, dado até 10/2026 → jan–out/2026 × jan–out/2025                                                                                              | —                      |
| L1  | **Sub-aba Loja**: uma coluna por **operação escolhida** na barra de filtros (§14), só as que compraram no período; o campo próprio de lojas saiu (usuário, 30/11/2026). Era um `MultiSelect` com as 3 primeiras.                                                                                                                                                                                                       | 01.CB GOIANIA e 03.CB JK: MIX 26-50 R$ 1.287.683 e R$ 2.156.979                                                                                                 | usuário, 30/11/2026    |
| L2  | **Preço médio da loja** = média dos preços **pagos** (só os meses em que comprou).                                                                                                                                                                                                                                                                                                                                     | Goiânia, MIX 26-50, 2026: **R$ 59,46** (Superset R$ 47,57)                                                                                                      | usuário, 30/11/2026    |
| L3  | **Total gasto da loja** = **o que a loja pagou**: soma de preço × quantidade de cada mês. (Diferente do Consolidado, que é a rede.)                                                                                                                                                                                                                                                                                    | Goiânia, MIX 26-50, 2026: **R$ 1.287.683** (Superset R$ 1.026.474)                                                                                              | usuário, 30/11/2026    |
| L4  | **Uma medida por vez** (Total gasto, Preço médio, Quantidade), com o seletor de medida, uma coluna por operação escolhida — confirmado pelo usuário em 30/11/2026 (a sub-aba Ano passou a mostrar as três medidas juntas; aqui seriam até 282 colunas).                                                                                                                                                                | —                                                                                                                                                               | —                      |
| L5  | **Ordem das colunas**: as lojas **Vasto** primeiro (logo depois da Marca), depois as CB, cada grupo pelo número. Os itens Vasto só têm valor nas 7 lojas Vasto, que ficavam espalhadas entre as 94 colunas.                                                                                                                                                                                                            | 17.VST RECIFE, 18.VASTO BSB, 25.VST BELO HORIZONTE, 48.CB VASTO SUL, 60.CB VASTO FORTALEZA, 69.VST SÃO JOSE DOS CAMPOS, 86.VST BARRA, 01.CB GOIANIA…            | usuário, 01/12/2026    |

### 13.3 Componentes (a decidir na tela)

| Peça                      | Onde existe                                                | Decisão                                                                                                                                                                                                                                                                                                              | Artefato                               |
| ------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Tabela ano × ano anterior | SDK — `DataReport` (árvore, grupos de colunas)             | as **três medidas lado a lado** em grupos (Total gasto, Preço médio, Quantidade — ano anterior, atual, Var.); o seletor de medida da proposta B saiu (usuário, 30/11/2026: “é um comparativo, melhor direto na tabela”); painel de melhor/pior ao lado com a área larga (≥ 1200 px), numa faixa acima com a estreita | `artefatos/comparativo-propostas.html` |
| Seletor do item           | SDK — `SearchableSelect`                                   | saiu em 30/11/2026: o painel não depende de item (C5)                                                                                                                                                                                                                                                                | —                                      |
| Cartões melhor / pior     | SDK — `StatCard`                                           | dois `StatCard` no painel (preço; loja e mês), com o item e a unidade abaixo                                                                                                                                                                                                                                         | idem                                   |
| Sub-abas Ano / Loja       | SDK — `SubTabsBar` (sub-abas acima do conteúdo, com setas) | usar do SDK, mais discreta pelo `className` (menor, sem fundo nas inativas) e colada no alto da tabela (usuário, 30/11/2026)                                                                                                                                                                                         | —                                      |
| Lojas a comparar          | as operações da barra de filtros (§14)                     | sem campo próprio (L1)                                                                                                                                                                                                                                                                                               | —                                      |

Ajustes da implementação (30/11/2026), vistos na tela: rótulos curtos no seletor de medida
(Total · Preço · Qtd.) e “Fechar todas” só com ícone, para a barra da tabela caber numa
linha; o painel de melhor/pior fica ao lado só com a área larga (≥ ~1120 px) — abaixo disso,
numa faixa acima da tabela (com o painel ao lado, a tabela de 1024 px virava cartões); a
unidade vai na legenda do `StatCard` (o valor não cabia); a **marca** do item é a do período atual (com
2025, o MIX 26-50 aparecia como “CB e Vasto”).

## 14. Operações — vale para todas as abas

Decisão do usuário (30/11/2026): “deixe o seletor de lojas junto com o de data; todas as
abas devem aplicar a seleção de operações; o seletor não é por loja, é por operação”.

### 14.1 Regras

| Nº  | Regra                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Fonte                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| O1  | Campo **Operações** na barra de filtros, **antes do período** (usuário, 30/11/2026), nas duas barras (completa e enxuta). Vale para **todas as abas** e só no próximo **Pesquisar**.                                                                                                                                                                                                                                                                               | usuário, 30/11/2026  |
| O2  | A lista é o **escopo do usuário** (`ctx.operacoes()`, handler `operacoes`), com o estado e a região da rede (`regiaoCb`) da Empresa. Abre com **todas marcadas**, menos a de teste (999).                                                                                                                                                                                                                                                                          | usuário, 30/11/2026  |
| O3  | O seletor é o do **Dashboard de Contas** (`SeletorDeOperacoes`: busca, Por operação / estado / região, Selecionar todas), **sem** o interruptor “Consolidar matriz e filiais”. Por ser outro componente, chama-se `EscolhaDeOperacoes` (padrão 16).                                                                                                                                                                                                                | usuário, 30/11/2026  |
| O4  | Os handlers recebem as `operacoes` (refs), conferem contra o escopo (fora → **403**; nenhuma → **422**) e filtram o DW.                                                                                                                                                                                                                                                                                                                                            | conventions / escopo |
| O5  | **(substituída pela §20 em 01/12/2026: a `loc_ref` do plano é a própria ref da operação.)** **Operação × loja do DW**: casavam pelo **número da loja** (sem zeros à esquerda) e por ser ou não **Vasto**. Portal `01 cb` / `33 conc` → `1\|cb` / `33\|cb`; `17 vst` → `17\|vst`. DW `17.VST RECIFE`, `48.CB VASTO SUL` → Vasto pelo nome (`VST\|VASTO`). Conferido em 30/11/2026: as 96 lojas do DW (2025–2026) casam com uma operação do cadastro, sem repetição. | DW × cadastro        |
| O6  | **Gasto a mais** (Plano Individual e Gasto vs. Faturamento): o **menor preço** de cada produto e mês é o da **rede inteira**, mesmo com poucas operações escolhidas — a referência não muda com a escolha. As somas e o faturamento são só das escolhidas.                                                                                                                                                                                                         | usuário, 30/11/2026  |
| O7  | O Excel diz, na linha de contexto, quais operações estavam escolhidas (todas, até 3 nomes ou a contagem).                                                                                                                                                                                                                                                                                                                                                          | —                    |

Conferido na tela (30/11/2026), com 01.CB GOIANIA e 03.CB JK: Gasto vs. Faturamento de
Goiânia em 01/2026 = **4,85%** (o mesmo de antes, com a rede inteira como referência);
sub-aba Loja com as duas colunas (MIX 26-50: R$ 1.287.683 e R$ 2.156.979).

### 14.2 Componentes

| Peça                 | Onde existe                                                                                             | Decisão                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Escolha de operações | SDK — não há seletor de operações; workspace — `SeletorDeOperacoes` (dashboard-contas, Dashboard de RH) | `EscolhaDeOperacoes`, derivado do `SeletorDeOperacoes` sem o interruptor (O3); dica pelo `Dica` |

## 15. Aba 5 — Análise de Consumo

Pedido do usuário (01/12/2026), com o print e a consulta do painel (por loja, conta, item e
medida: soma do faturamento e da quantidade, 2026).

### 15.1 O que a consulta do painel faz (reproduzida no DW em 01/12/2026)

- **Faturamento** é o da **loja** no período (a fato repete o faturamento do mês em toda linha
  de item; somar por item dá a soma dos meses): Goiânia jan–out/2026 = R$ 33.479.240,04 em todo
  item. Todo item tem os 10 meses, então o valor é o mesmo em todas as linhas da loja.
- O item é o `nivel_2`, que nas **lojas Vasto** traz o nome do catálogo **CB**: em 17.VST
  RECIFE, “2.3 FILÉ DE DOURADO” é SALMÃO INTEIRO (16.536 kg) e “2.1 BACALHAU LOMBO” é BIJUPIRÁ.
- 1.403 das 7.967 linhas de 2026 têm quantidade **zero**.

### 15.2 Regras

| Nº  | Regra                                                                                                                                              | Exemplo                                                    | Fonte               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------- |
| A1  | Item = **produto de verdade** (`indice_formatado` + `descricao_indice`, R1), com a Marca (R12).                                                    | 17.VST RECIFE: SALMAO INTEIRO, 16.536 kg                   | usuário, 01/12/2026 |
| A2  | **Consumo por R$ 1 mi** = quantidade ÷ faturamento da loja × 1.000.000.                                                                            | Goiânia, MIX 26-50: 21.580 kg ÷ R$ 33,48 mi = **644,6 kg** | usuário, 01/12/2026 |
| A3  | **Sem as linhas de quantidade zero.**                                                                                                              | 2026: 6.562 itens consumidos em 94 lojas                   | usuário, 01/12/2026 |
| A4  | Faturamento da loja = soma, nos meses do período, do faturamento do mês (uma vez por loja e mês). Loja sem faturamento: consumo por R$ 1 mi vazio. | Goiânia jan–out/2026 = R$ 33.479.240,04                    | consulta do painel  |
| A5  | Período e operações da barra de filtros (§14).                                                                                                     | —                                                          | §14                 |

### 15.3 Componentes

| Peça            | Onde existe                                                                                          | Decisão                                                                                                                                                                          | Artefato                           |
| --------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Tabela por loja | SDK — `DataReport` (árvore com `linhaFixa`/`secaoDaLinha`, `sorting` controlado, cartões no celular) | **proposta B** (usuário, 01/12/2026): o grupo da árvore é a **loja** (itens e faturamento na linha dela), dentro os itens com Categoria, Marca, Quantidade e Consumo por R$ 1 mi | `artefatos/consumo-propostas.html` |

## 16. Aba 6 — Análise Marcas

Pedido do usuário (01/12/2026), com o print (“Marcas por Loja”, tabela dinâmica: conta e item
nas linhas, uma dupla de colunas Melhor Preço / Marca por loja) e a consulta do painel.

### 16.1 O que a consulta do painel faz (reproduzida no DW em 01/12/2026)

- Por loja e `nivel_2`: o menor preço ≠ 0 do ano e a primeira marca em ordem alfabética entre
  as linhas com esse preço — sem dizer o mês. Bate com o print (Goiânia, MIX 26-50: R$ 57,11,
  AQUACLARA CB GYN).
- Em 2026, 6.561 pares loja × item com compra: **753** (11%) com o melhor preço só com marca
  “#N/D” ou “0” (o painel mostra “#N/D” e “R$ 0,00”); **444** com marcas diferentes no mesmo
  melhor preço (empate); 1.623 com o melhor preço em mais de um mês.
- A marca é texto livre de cada loja: **6.779** grafias em 2026 (“AQUAFORT”, “AQUA FORT”,
  “AQUAFORTE CB GYN”, “AQUAFORT - CBAF”, várias juntas “GOUMAR/AQUACLARA/…”).
- O item é o `nivel_2` (nas lojas Vasto, o nome do catálogo CB — R1).

### 16.2 Regras

| Nº  | Regra                                                                                                                                                            | Exemplo                                                               | Fonte               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------- |
| M1  | Marca **não informada** = vazia, “#N/D”, “N/D”, “0”, “-” ou só número/R$; se no mesmo melhor preço houver outra linha com a marca preenchida, vale a preenchida. | Goiânia, MIX 20-40: R$ 48,00 · não informada                          | usuário, 01/12/2026 |
| M2  | **Empate**: todas as marcas do melhor preço (sem repetir) e os **meses** em que ele saiu (“01, 02 e 04/2026”; 3+ seguidos = “01 a 04/2026”).                     | Goiânia, MIX 26-50: AQUACLARA CB GYN, AQUAFORTE CB GYN · 01 e 02/2026 | usuário, 01/12/2026 |
| M3  | Marca **como a loja digitou** (só sem espaços sobrando): arrumar pediria uma lista de marcas mantida por alguém.                                                 | —                                                                     | usuário, 01/12/2026 |
| M4  | Melhor preço = o menor preço **> 0** da loja no período (negativo = sem compra, C6); item = produto de verdade (R1).                                             | —                                                                     | R1, C6              |

### 16.3 Componentes

| Peça            | Onde existe                 | Decisão                                                                                                                               | Artefato                          |
| --------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Tabela por loja | SDK — `DataReport` (árvore) | **proposta B** (usuário, 01/12/2026): o desenho da Análise de Consumo — a loja é o grupo; dentro, Categoria, Melhor preço, Marca, Mês | `artefatos/marcas-propostas.html` |

## 17. Aba 7 — Gráfico Comparativo (Lojas)

Pedido do usuário (01/12/2026), com os prints e as seis consultas do painel (cartões de melhor e
pior preço, tabela e gráfico “Comparativo entre lojas”, cartões “Preço Médio Geral” ±40%), todas
com o filtro de loja do painel.

### 17.1 O que as consultas do painel fazem (reproduzidas no DW em 01/12/2026, Goiânia 2026)

- **Preço médio** = média simples de **todos os preços de todos os itens** da loja: R$ 31,39 é a
  média de 710 preços de 97 itens em kg, L, unidade e bandeja. Entre lojas, depende do mix: as
  Vasto (32 itens caros) dão ~R$ 75 e as CB ~R$ 41, sem pagarem mais pelo mesmo produto.
- **±40%** = 1,4 × e 0,6 × essa média (R$ 43,95 e R$ 18,84); a consulta chama o primeiro de
  “Médio + 60%”.
- **Melhor / pior preço**: o menor e o maior preço da loja entre todos os itens (R$ 1,37 é água
  mineral 330 ml; R$ 215,16 é bacalhau por kg), sem dizer o item, com “Medida: Unidade” para
  qualquer um (é o `max(medida)` da tabela).

### 17.2 Regras

| Nº  | Regra                                                                                                                                                                                                                                                                                                                                                                                                                  | Exemplo                                                                                                                                                                 | Fonte               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| GL1 | A comparação é **por item** quando um item é escolhido (campo à direita na barra da tabela Lojas).                                                                                                                                                                                                                                                                                                                     | ALHO DESCASCADO, 87 lojas                                                                                                                                               | usuário, 01/12/2026 |
| GL2 | **Preço médio da loja** = média dos preços > 0 do item na loja (só os meses com compra); mínimo, máximo e meses com compra.                                                                                                                                                                                                                                                                                            | —                                                                                                                                                                       | C2                  |
| GL3 | **Média das lojas** = média de todos os preços > 0 do item nas operações escolhidas; **faixa** = 0,6 × a 1,4 × a média (±40%); loja **fora da faixa** = preço médio fora dela.                                                                                                                                                                                                                                         | ALHO: R$ 18,85; R$ 11,31 a R$ 26,39; 6 lojas                                                                                                                            | painel / usuário    |
| GL4 | **Melhor / pior**: o menor e o maior preço > 0 do item; a primeira loja em ordem alfabética com ele, os meses e as marcas dela nesse preço (M1, M2).                                                                                                                                                                                                                                                                   | BACALHAU LOMBO: R$ 70,50 · 49.CB DEL REY · 06/2026                                                                                                                      | painel corrigido    |
| GL5 | O campo abre em **Geral (todos os itens)**: a árvore loja → itens (como a Análise de Consumo), cada item com preço médio, mínimo, máximo, meses e **Vs. média** (preço médio da loja ÷ média das lojas no mesmo item − 1); fora da faixa = mais de ±40%. Sem o gráfico (misturaria unidades). Indicadores: melhor e pior preço entre todos os itens (com o item), lojas, itens e itens de loja fora da faixa (filtra). | 2026: 94 lojas, 119 itens, 6.561 itens de loja, 1.075 fora da faixa; melhor R$ 0,32/L (vinho branco, 77.CB CARIOCA SHOPPING); pior R$ 5.400/bdj (ovo, 26.CB UBERLANDIA) | usuário, 01/12/2026 |

### 17.3 Componentes

| Peça              | Onde existe                                                                                                                                   | Decisão                                                                                                                                                                                                                                                                                                                                                  | Artefato                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Escolha do item   | SDK — `SearchableSelect`                                                                                                                      | usar do SDK, nos `filters` do DataReport Lojas — título à esquerda, item e botões à direita (usuário, 01/12/2026); no modo por item a tabela tem ≥ 57rem para a barra caber numa linha; a tabela sem os botões de colunas e de tela cheia, para a barra caber numa linha com o gráfico ao lado                                                           | `artefatos/grafico-lojas-propostas.html` |
| Indicadores       | workspace — padrão 3 (`BarraIndicadores`, já copiada), padrão 10 (`Recolhivel`, `useCabemTotais`)                                             | 5 indicadores; “fora da faixa” filtra a tabela. Recolhível pelo botão **Totais** (só ícone com mouse) na barra da tabela: abre sozinho só em **monitor grande** (janela ≥ 1600 px — `useTelaGrande`; a área do módulo é limitada pela moldura) e com as 5 linhas cabendo (padrão 10); no notebook, tablet e celular começa fechado (usuário, 01/12/2026) | idem                                     |
| Ranking das lojas | SDK — não há gráfico (`plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md`); workspace — `BarrasRanking` do dashboard-contas | **cópia sem alteração** (padrão 16) do `BarrasRanking` e do que ele usa: `graficos.ts`, `hooks/use-tamanho.ts`, `hooks/use-entrada.ts`, `DicaGrafico`, `PaginacaoGrafico`, `contexto-grafico.ts`, `paginar.ts` (usuário, 01/12/2026: proposta B)                                                                                                         | idem                                     |
| Tabela das lojas  | SDK — `DataReport`                                                                                                                            | usar do SDK; com o gráfico ao lado, pelo menos 50rem (abaixo de 48rem ele vira cartões); abaixo de 58rem o **Exportar fica só com o ícone** (`EXPORTAR_SO_ICONE`: o DataReport não tem prop para isso — regra de CSS no invólucro; usuário, 01/12/2026), para a barra caber numa linha; com a área estreita, a aba rola inteira                          | idem                                     |

## 18. Aba 8 — Gráfico Comparativo (Meses)

Pedido do usuário (01/12/2026), com o print e as cinco consultas do painel (linha “Comparativo
entre meses por loja”, cartão de melhor e pior preço, “Preço Médio”, e as colunas “preço bruto ×
melhor preço entre meses por loja”), com o filtro de loja do painel.

### 18.1 O que as consultas do painel fazem (reproduzidas no DW em 01/12/2026, Goiânia 2026)

- **Linha e colunas** = soma dos preços de **todos os itens** comprados no mês (jan R$ 2.294,17
  com 72 itens; jun R$ 1.924,87 com 65): o valor segue a **quantidade de itens**, não o preço.
- **Linha do melhor preço** = o menor preço de **qualquer item** no mês (água, ~R$ 0,33).
- **Preço médio** (R$ 37,89) = média, nas linhas da loja, da média da rede do item no mês —
  mistura itens e unidades.
- O “melhor preço do grupo” particiona só por `indice_formatado`: junta CB e Vasto (bacalhau ×
  bijupirá, R1).

### 18.2 Regras

| Nº  | Regra                                                                                                                                                                                                                           | Exemplo                                                                         | Fonte               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------- |
| GM1 | **Geral** (o campo abre nele): por mês, Σ preço × quantidade das operações escolhidas ÷ Σ menor preço da rede (do mesmo produto, no mês) × quantidade − 1 = **% pago acima do melhor preço**; o Período, com todos os meses.    | jan–out/2026, todas: R$ 276,2 mi ÷ R$ 179,1 mi = +54,2%; set +73,1%; mai +42,5% | usuário, 01/12/2026 |
| GM2 | **Por item**: o preço médio pago (média dos preços > 0) pelas operações escolhidas, por mês, × o **menor preço da rede** no mês (gráfico); a **média da rede** nos indicadores. Tabela: o preço médio de cada loja em cada mês. | MIX 26-50: menor da rede R$ 40,53 em mar/26                                     | usuário, 01/12/2026 |
| GM3 | **Rede** = todas as lojas (sem a de teste), qualquer que seja a escolha em Operações (como o O6).                                                                                                                               | —                                                                               | O6                  |
| GM4 | As operações escolhidas formam **uma linha só** no gráfico; cada loja aparece na tabela.                                                                                                                                        | —                                                                               | usuário, 01/12/2026 |

### 18.3 Componentes

| Peça              | Onde existe                                                                                 | Decisão                                                                                                                                                                                                            | Artefato                                 |
| ----------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Gráfico mês a mês | SDK — não há gráfico (Q-01 do plano-adega); workspace — `LinhasNoTempo` do dashboard-contas | **cópia sem alteração** (padrão 16), com as peças já copiadas para a aba Lojas; legenda por fora. As séries de contexto da cópia têm todas o mesmo traço: com um item, só duas linhas (escolhidas × menor da rede) | `artefatos/grafico-meses-propostas.html` |
| Indicadores       | padrão 3 + padrão 10                                                                        | recolhíveis pelo botão Totais; abrem sozinhos só em monitor grande                                                                                                                                                 | idem                                     |
| Tabela loja × mês | SDK — `DataReport`                                                                          | um mês por coluna e o Período; o item na barra (filters), como na aba Lojas                                                                                                                                        | idem                                     |

## 19. Aba 9 — Tabela Comparativa

Pedido do usuário (01/12/2026), com os prints e as quatro consultas do painel (“Tabela de Tempo
Comparativa por Lojas”, “Preço Médio e Mínimo Geral por lojas”, “Melhor e Pior Preço” e “Preço
Médio”), com o filtro de loja do painel.

### 19.1 O que as consultas do painel fazem (reproduzidas no DW em 01/12/2026, Goiânia 2026)

- **Tabela de tempo**: o menor preço de **todos os itens** em cada mês — quase sempre a **água
  330 ml** (R$ 1,37 a R$ 1,80); o “Preço Mínimo Atual” (R$ 1,47) é o de out.
- **Médio e mínimo por loja**: R$ 31,39 = média de todos os preços, misturando kg, litro e
  unidade; o mínimo, de novo a água.
- **Melhor e pior**: água (R$ 1,37) × bacalhau/kg (R$ 215,16); o **Mês sai vazio**, porque a
  consulta compara com o menor e o maior preço da tabela inteira (R$ −10,62 e R$ 16.169,36).
- **Preço médio** (R$ 37,89): a média da rede, nas linhas da loja, misturando itens e unidades.

### 19.2 Regras

| Nº  | Regra                                                                                                                                                                                                                                                                                                                                                              | Exemplo                                                                                        | Fonte               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------- |
| TC1 | O campo do item abre em **Geral**: a árvore loja → itens; cada item com o preço atual, o **minigráfico** do preço nos meses com compra (o maior e o menor ao lado), o médio, o mínimo e a **Var.** (último ÷ primeiro mês com compra − 1). Com um item, cada linha é uma loja, com o **Vs. média da rede**.                                                        | 2026, todas: 94 lojas, 119 itens, 6.561 itens de loja; 3.583 subiram e 2.325 caíram            | usuário, 01/12/2026 |
| TC2 | **Preço atual** = o do **último mês com compra**, com o mês ao lado (nunca vazio).                                                                                                                                                                                                                                                                                 | Goiânia, BACALHAU LOMBO: R$ 186,00 · 07/2026                                                   | usuário, 01/12/2026 |
| TC3 | **Média da rede** = a média dos preços > 0 do item no período em todas as lojas (sem a de teste), qualquer que seja a escolha em Operações (O6); **Vs. média da rede** = preço médio da loja ÷ média da rede − 1. Ao lado, a média das escolhidas. Em Geral não há preço médio (misturaria unidades): entram os itens que subiram e os que caíram (clique filtra). | MIX 26-50: rede R$ 62,66/kg; 73.PLUS CE −11,5%; 01.CB GOIANIA −5,1%                            | usuário, 01/12/2026 |
| TC4 | **Preço do mês** = o menor preço > 0 da loja no item no mês (há um por mês; negativo = sem compra, C6). Item = produto de verdade (R1).                                                                                                                                                                                                                            | —                                                                                              | painel corrigido    |
| TC5 | **Melhor / pior**: com um item, o menor e o maior preço entre as operações escolhidas, com a loja (empate: ordem alfabética, R3) e os meses; em Geral, entre todos os itens, com o item e a unidade.                                                                                                                                                               | MIX 26-50: R$ 40,53 · 73.PLUS CE · 03 e 04/2026; pior R$ 1.340,00 · 26.CB UBERLANDIA · 01/2026 | usuário, 01/12/2026 |

### 19.3 Componentes

| Peça                  | Onde existe                                                                             | Decisão                                                                                                    | Artefato                                      |
| --------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Minigráfico na célula | SDK — não há gráfico (Q-01 do plano-adega); workspace — `Sparkline` do dashboard-contas | **cópia sem alteração** (padrão 16); a série são só os meses com compra (a cópia corta a linha nos vazios) | `artefatos/tabela-comparativa-propostas.html` |
| Indicadores           | padrão 3 + padrão 10                                                                    | **proposta B**: recolhíveis pelo botão Totais; abrem sozinhos só em monitor grande                         | idem                                          |
| Tabela                | SDK — `DataReport` (árvore em Geral)                                                    | o item na barra (filters), como nas abas de gráfico; Excel com um mês por coluna no lugar do minigráfico   | idem                                          |

## 20. Fonte oficial — schema `plano_preco` (vale para todas as abas)

Pedido do usuário (01/12/2026): a `planos_superset.fato_plano_precos_mat` é uma tabela
**auxiliar** (a do painel); a oficial é o schema `plano_preco` do DW. O módulo só **lê**.

### 20.1 O que tem lá (conferido no DW em 01/12/2026)

- `plano_preco.planos`: um plano por operação e mês (`loc_ref` = a **ref da operação** do
  portal — `01 cb`, `36 conc`, `73 plus`, `17 vst`), com versões (`parent_id`, `is_last`),
  exclusão (`deletado_em`) e entrega (`entregue`, que a auxiliar não filtrava).
- `plano_preco.resumo`: um item por plano (`preco`, `quantidade`, `total`, `marca`).
- `plano_preco.indices`: o cadastro dos itens, com **chave própria** para Coco Bambu (`1001`…)
  e Vasto (`99101`…), `tipo_operacao`, e as categorias (`is_group`).
- O **faturamento** (a coluna `faturamento` da auxiliar) é o do Plano de Contas:
  `plano_conta.resumo`, índice **1000 FATURAMENTO**, último plano válido — igual em todos os
  903 pares operação × mês de 2026 que as duas têm.

### 20.2 Regras

| Nº  | Regra                                                                                                                                                                                                 | Exemplo / conferência                             | Fonte          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------------- |
| F1  | **Plano que vale** = o último (`is_last`) e não excluído, de cada operação e mês, entregue ou não (como a auxiliar).                                                                                  | 2026: 925 planos                                  | painel         |
| F2  | **Operação** = `loc_ref` igual à ref da operação do portal (substitui o casamento pelo número, O5). O nome da loja na tela é o do cadastro do portal; a região, a da Empresa.                         | todas as `loc_ref` dos planos existem no cadastro | DW, 01/12/2026 |
| F3  | Ficam fora a loja de teste (**999**), as categorias e o total (`is_group`) e, nos planos das lojas **Coco Bambu**, os itens do cardápio **Vasto** (os 8 planos de 2025 que os trazem, todos zerados). | 2025: 256 linhas Vasto zeradas em lojas CB        | DW, 01/12/2026 |
| F4  | Preço e quantidade **vazios contam como zero** (a auxiliar gravava zero; o total gasto R6 conta os zeros).                                                                                            | 2026: 2.312 preços vazios                         | auxiliar       |
| F5  | Item = `indice_formatado` + descrição, como antes (R1); a marca do item (R12) segue pelas lojas Vasto (nome do cadastro com VST ou VASTO — as 7 operações `vst` com plano).                           | —                                                 | R1, R12        |

### 20.3 Conferência (01/12/2026, mesmas pesquisas, auxiliar × oficial, todas as operações, 2026)

- **Iguais** em 9 das 10 consultas: Consolidado, Plano Individual, Gasto vs. Faturamento,
  Comparativo por loja, Consumo, Marcas, Gráfico (Lojas), Gráfico (Meses) e Tabela Comparativa.
- **Comparativo por ano, só o ano anterior (2025)**: 46 itens mudam — a auxiliar **duplicava**,
  em 8 planos de lojas CB de 2025, cada compra também como o item **Vasto** de mesmo número
  (ex.: 42.CB PATIO PAULISTA, 4.1 ABACAXI R$ 5,73 × 226 aparecia também como 4.1 ACELGA, e
  89.CB RECREIO, 2.1 BACALHAU LOMBO R$ 130,00 como 2.1 BIJUPIRA). A oficial não tem o erro:
  BIJUPIRA jan–out/2025 = R$ 36,90 (só a 17.VST RECIFE), e não R$ 83,45.

## 21. Aba Visão geral (03/12/2026)

Pedido do usuário em 03/12/2026: "remova os dados desnecessários e replique o modelo do Dashboard
de Contas" (`dashboard-contas`, 0.1.5). Desenho escolhido: **proposta B** de
`docs/artefatos/visao-geral-propostas.html` — a Visão geral do modelo, com os itens.

### 21.1 O que mostra

1. **Desempenho geral**: 4 cartões (`CartaoKpi`, cópia do dashboard-contas) — pago no período,
   gasto a mais, % acima do melhor preço, gasto a mais ÷ faturamento —, com a variação e o
   minigráfico do mês a mês (sem minigráfico no celular: ele cortava o rótulo). Na linha do
   título: lojas com plano, a comparação e o aviso **preços fora do padrão** (abre a lista).
   **Comparar com** (Ano anterior | Período anterior), **atualizar** e **Exportar** à direita.
2. **Evolução**: pago × pelo melhor preço da rede (`ColunasAgrupadas`, cópia) e % acima do melhor
   preço com a comparação tracejada (`LinhasNoTempo`).
3. **Composição**: gasto por categoria (`BarrasEmpilhadas`: o pago de cada categoria dividido em
   pelo melhor preço + gasto a mais, com o % acima — **proposta B** de
   `artefatos/gasto-categoria-propostas.html`, escolha do usuário em 03/12/2026; era uma tabela;
   cores: **azul do tema chapado** no pelo melhor preço e o **amarelo de alerta do tema** (`--color-warning`, o tom do aviso "operações sem plano") no
   gasto a mais e no % acima,
   escolha do usuário em 07/12/2026, depois das propostas de
   `artefatos/gasto-categoria-cores-propostas.html` (laranja saturado; azul × verde-azulado sem
   contraste, 1,03 : 1; azul suave × vermelho, a G, trocada no mesmo dia; o amarelo-claro #fdc700 e o cobre
   #e7963d, trocados a pedido);
   expandido, a árvore categoria → item na ordem do plano — o lugar do Plano Consolidado, pedido
   do usuário em 04/12/2026) e
   itens com mais gasto a mais (`BarrasRanking`, ⚠ no item com preço fora do padrão).
4. **Desempenho das lojas**: Lojas | Regiões; ranking pelo gasto a mais ÷ faturamento com a régua
   das escolhidas e a tabela (`DataReport`, 10 por página).

Sem a moldura de tela cheia e Excel por cartão do modelo (`MolduraGrafico`): a do dashboard-contas
traz no código a permissão e o nome daquele módulo, e a do reports-maestro usa outro
`contexto-grafico` com o mesmo nome do que o módulo já tem — não dá cópia idêntica (padrão 16). No
lugar, um **Exportar** da aba com 5 planilhas. Fica para quando o SDK tiver gráficos (Q-01 do
plano-adega).

### 21.2 Regras

| Nº  | Regra                                                                                                                                                                                                                           | Exemplo (todas as operações, 01–11/2026)                                                 | Fonte                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| VG1 | **Pago** = Σ preço × quantidade (o que se pagou de fato).                                                                                                                                                                       | R$ 278,5 mi                                                                              | usuário, 03/12/2026 (sai o total “média com zeros”)                             |
| VG2 | **Pelo melhor preço** = Σ menor preço pago na **rede inteira** pelo mesmo produto no mês × quantidade; **gasto a mais** = pago − pelo melhor preço; **acima do melhor preço** = pago ÷ pelo melhor − 1.                         | R$ 97,5 mi; 53,9%                                                                        | §11 (gasto a mais corrigido), §18 (GM1)                                         |
| VG3 | **Preço fora do padrão** = preço > 0 abaixo de **40% da mediana** do item no mês, na rede. Entra na conta **como vem**; só é sinalizado (aviso + lista + ⚠ no item + planilha no Excel).                                        | 553 lançamentos; gordura vegetal R$ 11 × mediana R$ 170 (preço do kg num item por balde) | usuário, 03/12/2026 (eu recomendara tirar da conta: o gasto a mais cairia ~28%) |
| VG4 | **Comparar com**: mesmo período do **ano anterior** (padrão) ou **período anterior** do mesmo tamanho, sobre os meses do período com plano. Troca na tela, sem nova consulta (o handler devolve até 12 meses antes do período). | jan–nov/2026 × jan–nov/2025, ou × fev–dez/2025                                           | modelo; sub-aba Ano                                                             |
| VG5 | A **variação** compara as **mesmas lojas** (com plano nos dois períodos); o número do período é o de todas.                                                                                                                     | 3 lojas fora da variação                                                                 | modelo                                                                          |
| VG6 | Gasto a mais ÷ faturamento soma só os meses **com faturamento** (G6).                                                                                                                                                           | 6,22%                                                                                    | §12                                                                             |

## 22. Redesenho no modelo do Dashboard de Contas (03/12/2026)

Decidido com o usuário em 03/12/2026: as 9 abas viram as **4 do Dashboard de Contas**, com a
mesma barra do topo. Ordem de entrega: Visão geral (§21, feita) → Plano de preço → Comparativos →
Por item; as abas antigas saem quando as novas cobrirem o que elas mostram.

| Aba nova       | O que mostra                                                                                                     | Vem de                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Visão geral    | §21                                                                                                              | gasto a mais do Plano Individual; Gráfico Comparativo (Meses) no Geral              |
| Plano de preço | árvore categoria → item: pago, quantidade, preço médio, melhor e pior, contra a comparação; mês a mês no período | Plano Consolidado + Plano Individual + sub-aba Ano                                  |
| Comparativos   | uma coluna por loja, região ou estado contra a média, a melhor ou a pior                                         | Comparativo por loja, Gasto vs. Faturamento, Tabela Comparativa, Análise de Consumo |
| Por item       | uma linha por loja, uma coluna por item escolhido, com o gráfico do item que ordena                              | Gráficos Comparativos (Lojas e Meses) por item                                      |

**Saem** (usuário, 03/12/2026, "Sim, os 4"): o total gasto “média com zeros × quantidade” (em
todas as abas o total vira o pago de fato — revoga R6); a aba Análise Marcas (a marca fica como
informação do melhor preço); a sub-aba Ano (vira o Comparar com); as colunas Loja do melhor/pior
preço (a comparação entre lojas fica nos Comparativos).

### 22.1 Ideia em avaliação: painel de cartões com o DataReport na tela cheia (03/12/2026)

Ideia do usuário em 03/12/2026: no lugar das abas, **uma página de cartões** no modelo do
Dashboard de Contas; cada cartão mostra o resumo e, ao expandir, abre em tela cheia com o
**DataReport** do SDK. O que vai em cada cartão e 5 propostas para o cartão expandido estão em
`docs/artefatos/painel-cartoes-propostas.html` (recomendada: B, gráfico em cima e DataReport
embaixo). Componentes: o SDK tem a `TelaCheia` (a mesma do `DataReport`) e o `DataReport`, mas não
um cartão que junte os dois — as molduras dos outros módulos mostram na tela cheia uma tabela
simples (e a do `dashboard-contas` tem a permissão e o nome dele no código). **Escolha do usuário
(03/12/2026): B** — o gráfico no alto e o `DataReport` embaixo, como a tela cheia dos outros
dashboards. Substitui as abas Plano de preço, Comparativos e Por item da tabela acima: o que elas
mostrariam vira cartões do painel.

Feito (03/12/2026): o `CartaoPainel` (`TelaCheia` + `DataReport` do SDK; a tabela só é montada em
tela cheia; no computador preenche o que sobra da tela, no celular a tela cheia rola inteira) e os
cartões da Visão geral — mês a mês, itens por categoria, itens e lojas/regiões. Cada campo da
tabela é declarado uma vez (`src/colunas-do-painel.tsx`) e vira a coluna do `DataReport` e a do
Excel do Exportar dele (linhas filtradas). Clicar numa barra ainda não marca a linha: o
`BarrasRanking` é cópia (padrão 16) e não avisa o clique — a melhoria vai na referência
(`dashboard-contas`) antes. Feito também (03/12/2026): o cartão **Preço do item nas lojas**
(`CartaoPrecoNasLojas`, dados do `grafico-lojas`): preço médio = pago ÷ quantidade (sem quantidade,
a média dos preços lançados); gasto a mais contra o menor preço da rede no mês, como VG2 — a soma
das lojas bate com o item da Visão geral. Feitos (03/12/2026): o cartão **Consumo**
(`CartaoConsumo`, dados do `consumo`; régua = Σ quantidade ÷ Σ faturamento das lojas com
faturamento; em Todos os itens, sem gráfico, porque somaria unidades diferentes) e o cartão
**Preços fora do padrão, por loja** (último da Visão geral, só com algum no período; o aviso
laranja o abre em tela cheia — a janela da lista saiu). **Abas tiradas (03/12/2026, "Sim, tirar
as abas")**: a tela é só o painel; saíram as 9 abas antigas, os 8 handlers que só elas usavam e o
que dependia deles. **Cartões cobrem as tabelas das abas (03/12/2026, "Sim, cobrir todas")**:
o que só as abas mostravam virou coluna ou cartão —

| Aba antiga                              | Onde ficou                                                                                                                                                            |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plano Consolidado (categoria → item)    | **Gasto por categoria** expandido: árvore categoria → item na ordem do plano, com menor e maior preço, a loja de cada um, preço médio, quantidade e pago (04/12/2026) |
| Plano Individual (item × mês)           | cartão novo **Preço do item mês a mês** (`CartaoItemMesAMes`): em Todos os itens, item × mês (`visao-geral`); com um item, loja × mês (`item-meses`)                  |
| Gasto vs. Faturamento                   | Desempenho das lojas: botão **Período / Mês a mês** na tabela e a coluna **Gasto total ÷ faturamento** (também no mês a mês do painel)                                |
| Plano Comparativo (por item)            | Itens: pago, quantidade e preço médio da comparação e a variação de cada um                                                                                           |
| Gráfico Meses                           | Preço do item mês a mês: preço médio pago × menor preço da rede no mês                                                                                                |
| Tabela Comparativa                      | Preço do item nas lojas: preço atual (último mês com compra), variação do 1º ao último mês, preço médio da rede e Vs. média da rede                                   |
| Gráficos Comparativos                   | Preço do item nas lojas: Vs. média e **Faixa ±40%**                                                                                                                   |
| Marca, Nº, loja/mês do melhor e do pior | Itens: Marca, Nº no plano (coluna escondida, sempre no Excel), loja e mês do menor e do maior preço                                                                   |

Duas contas mudaram em relação às abas: a comparação **por item** usa todas as operações escolhidas
nos dois períodos (os 4 números do alto seguem só as mesmas lojas), e a
**Faixa ±40%** é medida contra o preço médio da **rede inteira** no item (pago ÷ quantidade), a
mesma régua do subtítulo. Fica de fora só a Análise Marcas (decisão do usuário). Pedido do usuário (03/12/2026): o cartão **Itens com mais
gasto a mais** ganhou o seletor de **categoria** (Todas as categorias ou uma só; o mesmo
`SearchableSelect` dos outros cartões), que recorta o ranking e a tabela expandida.

**Seletor por categoria e tabela em árvore (03/12/2026, pedido do usuário)**: o cartão Preço do item
mês a mês abre em **Todos os itens**, com o % acima do melhor preço em cada mês no gráfico e, na tela
cheia, a árvore categoria → item com um mês por coluna — o desenho da árvore por categoria das abas
antigas (proposta A de `docs/artefatos/categorias-propostas.html`), agora com a medida das colunas
num botão (Preço médio / % acima / Pago / Quantidade). Os seletores dos cartões com item listam
Todos os itens, cada categoria ("Categoria inteira") e os itens dela embaixo (escolha do usuário:
"Categorias e itens"). Em Todos os itens ou numa categoria, Preço do item nas lojas e Consumo
mostram a árvore loja → categoria → item, começando com uma linha por loja (pedido "só para
testar"); depois o usuário pediu que esses dois também abram em Todos os itens ("Sim, abrir em
Todos") — os três cartões com item abrem em Todos os itens. Linha de grupo só com o que se soma entre itens (pago, gasto a
mais, % acima, faturamento da loja). Componente: o SDK não tem árvore pronta no `DataReport` (o
`arvore` do `@gia-cb/ui` é `LinhaExpansivel`/`PainelExpansivel`, para listas); a doc do SDK manda
achatar grupo + filhas no `data` com `sorting` controlado — é o `TabelaEmArvore` do módulo.

**Consumo por item (07/12/2026, pedido do usuário)**: o cartão Consumo mostra sempre **um item**. O
seletor lista só os itens (ordem do plano, categoria embaixo do nome — a busca do `SearchableSelect`
olha o nome e a descrição), sem Todos os itens nem categorias, e abre no item que mais lojas
consumiram. A árvore loja → categoria → item saiu do Consumo; continua no Preço do item nas lojas.

**Mês a mês Geral | Por loja (03/12/2026)**: na tabela dos cartões da Evolução, o botão Geral |
Por loja. Cinco propostas para o Por loja em `docs/artefatos/pago-por-loja-propostas.html` (loja →
mês, mês → loja, matriz loja × mês, região → loja → mês, lista plana); **escolha do usuário: A,
loja → mês** — uma linha por loja com o período (pelo número da loja — usuário, 03/12/2026), os meses ao abrir, as
mesmas colunas do Geral e a comparação do mês da própria loja. Geral continua o padrão. As
seções §5–§19 ficam como registro das regras das abas.

## 23. Aba Comparativos (04/12/2026)

Pedido do usuário em 04/12/2026: "precisamos de uma aba de comparativos assim como a do Dashboard
de Contas", reforçado: "é uma aba de comparativo **entre as lojas selecionadas**". Cinco propostas
em `docs/artefatos/comparativos-propostas.html`; **escolha do usuário: A, igual ao modelo**. A tela
volta a ter abas (`Tabs` do SDK, abaixo da barra de filtros, depois da pesquisa): **Visão geral**
(o painel de cartões, §21–§22) e **Comparativos**.

### 23.1 O que mostra

O plano em árvore (categoria → item, na ordem do plano; `TabelaEmArvore` não serve porque a grade
tem cabeçalho em dois níveis) e uma coluna por **operação**, **região** ou **estado** (Colunas), cada
uma com **Preço · Δ · Ganho R$** (Mostrar: um deles ou Tudo — abre em Tudo), contra a referência de
**Comparar com** (Média | Melhor | Pior). Antes das colunas, o bloco **Lojas selecionadas · N** com a
média, a melhor e a pior. Acima da grade, o resumo: colunas, lojas, quanto se pagou acima da
referência, a coluna mais cara e as operações escolhidas sem plano. Dados: o handler
`grafico-lojas` (já devolvia pago e quantidade por loja e item); a região e o estado vêm do
`operacoes` (o nome da loja que o handler devolve é o nome da operação no cadastro).

### 23.2 Regras

| Nº  | Regra                                                                                                                                                                                                                                | Fonte                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| CP1 | Só as **lojas escolhidas** entram, nas colunas e na referência. Sem "melhor preço da rede" e sem "Período" (a loja contra ela mesma).                                                                                                | usuário, 04/12/2026    |
| CP2 | **Preço** da coluna = pago ÷ quantidade; loja com preço sem quantidade = média dos preços lançados (sem peso nas somas). Região/estado = pago somado ÷ quantidade somada.                                                            | cartão Preço nas lojas |
| CP3 | Referência sempre de **lojas**, mesmo com colunas por região: **Média** = Σ pago ÷ Σ quantidade das lojas que compraram o item; **Melhor**/**Pior** = menor/maior preço entre elas. Item com **uma loja só** = sem referência ("—"). | modelo                 |
| CP4 | **Δ** = preço ÷ referência − 1; **Ganho R$** = (preço − referência) × quantidade; abaixo de R$ 100 fica em branco.                                                                                                                   | modelo (lá, R$ 500)    |
| CP5 | Linha da **categoria**: pago, Δ ponderado (pago ÷ Σ referência × quantidade − 1) e Ganho somado, só dos itens com referência.                                                                                                        | proposta A             |
| CP6 | Cor pela distância: verde abaixo, vermelho acima, degraus 2/5/10/20%; menos de 2% cinza.                                                                                                                                             | modelo (lá, em p.p.)   |
| CP7 | Com menos de duas lojas com plano, a aba pede mais operações (não mostra a grade de zeros).                                                                                                                                          | modelo                 |

### 23.3 Componentes

`DataReport` do SDK com colunas agrupadas, nome fixo à esquerda, linha da categoria fixa ao abrir e
`mobileLayout="table"` (o dado é uma matriz itens × lojas; o cartão por linha teria centenas de
campos). Cópias sem alteração do `dashboard-contas` (padrão 16): `DicaDaGrade` (uma dica para a
grade inteira, só com mouse — padrão 2), `janela-de-colunas.ts` e `use-janela-de-colunas.ts` (só as
colunas à vista são desenhadas: com as 94 lojas em Tudo e todas as categorias abertas, 36 mil
células e 3,4 s para abrir; com a janela, ~4,8 mil células e 0,9 s, medido em 04/12/2026).
Controles no formato e na posição do modelo (pedido do usuário, 04/12/2026): uma fileira com o
botão do resumo à esquerda e, à direita, **Comparar com** em pílulas e **Mostrar**/**Colunas** em
seletor; em área estreita (`@3xl` do contêiner), seletores dois a dois. Cópia sem alteração do
`Escolha` do `dashboard-contas` (padrão 16; `SegmentedControl` e `Select` do SDK). A dica de cada
opção só com mouse (padrão 2); a explicação da grade foi para o lado do título.

### 23.4 Resumo das colunas (04/12/2026)

Pedido do usuário ("Preciso do resumo das colunas"), apontando os cartões **Resumo das N colunas**
do modelo. Um cartão por coluna da grade, numa **faixa que rola de lado** (com as 94 lojas, uma
grade de cartões empurraria a tabela para fora da tela): nome (e "· N lojas" em região/estado,
com os nomes na dica), selo **Maior pago**/**Menor pago**, o **pago** grande e três indicadores.
**Conteúdo trocado em 04/12/2026** (usuário: "os cartões estão redundantes com a tabela"; **proposta
B** de `artefatos/resumo-colunas-propostas.html`, escolha do usuário): ver CP8b.
O componente do modelo lê o plano de contas: este é outro, `CartoesDoResumo` (outro nome, padrão
16), com `Badge` do SDK — o SDK não tem cartão de resumo.

| Nº   | Regra                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Fonte              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| CP8  | **Δ vs referência** = o Δ ponderado de todos os itens da coluna (CP5 somando as categorias); **Ganho R$** = a soma do Ganho; **Itens acima** = itens comprados com Δ ≥ 2% (degrau 1 de CP6).                                                                                                                                                                                                                                                                                                                                               | modelo, adaptado   |
| CP8b | **Desde 04/12/2026 (proposta B)**: faixa **do maior Ganho R$ para o menor** (sem Ganho, no fim); cartão = **posição** pelo Ganho ("1ª de 94"; "1º" em estado), **Ganho R$** grande + Δ, **item que mais pesa** (maior Ganho; com Ganho ≤ 0, o de menor Ganho: "Mais economiza em"), **Ganho ÷ faturamento** (faturamento das lojas da coluna nos meses do período, da Visão geral já em cache), **Pago** e **preços fora do padrão** das lojas da coluna no período. Saíram os selos Maior/Menor pago e os Itens acima (repetiam a grade). | usuário            |
| CP9  | Abre sozinho com **até 8 colunas** (como no modelo) e só se a grade, com ele aberto, mostrar o cabeçalho e **5 linhas** (padrão 10, `useCabeOResumo`); o botão manda depois de usado. No celular, só o botão.                                                                                                                                                                                                                                                                                                                              | modelo + padrão 10 |

O `useCabeOResumo` segue a ideia do `useCabemTotais` do `fechamento-maestro` (referência do padrão
10): mede a tela com `ResizeObserver`, a conta não depende de a faixa estar aberta (desconta a
última altura medida dela) e a trava contra o pisca-pisca guarda o espaço abaixo dos controles
ao fechar, só reabrindo com 24 px a mais. Não é cópia: o de lá lê a estrutura do `Recolhivel`.
Medido em 04/12/2026 (Colunas: Região, 5 cartões): 1440×900 abre e a grade mostra 5,5 linhas;
1440×680 e 1024×768 ficam fechados (a grade teria 1 e 2 linhas).

## 24. Aba Por índice (04/12/2026)

Pedido do usuário em 04/12/2026: "Preciso implementar um ranqueamento por índice assim como o
Dashboard de Contas". Cinco propostas em `docs/artefatos/por-indice-propostas.html`; **escolha do
usuário: A, igual ao modelo, em % do faturamento**. Terceira aba, depois da Comparativos.

> **Correção dos números das propostas.** O artefato das propostas somou, no faturamento, também
> os 12 meses antes do período (o `visao-geral` devolve as lojas desde o 1º mês da comparação), e
> os % ficaram com mais ou menos a metade do certo (Total 8,51% no artefato; 17,70% na tela, com
> o faturamento só do período). O desenho escolhido não muda; os números da tela são os do
> handler `por-indice` (PI2).

### 24.1 O que mostra

As lojas escolhidas nas **linhas** (ou regiões, estados — **Linhas**) e os **índices** escolhidos
nas **colunas**: o **TOTAL DO PLANO**, uma **categoria** ou um **item** (o `MultiSelect` do SDK,
com busca e **Selecionar todas** — que segue a busca; abre com as 7 categorias e o total; colunas sempre na ordem do plano). Clicar no
cabeçalho ordena (maior → menor → ordem da lista); abre ordenada pela 1ª coluna, do maior. A linha
**Média das linhas** fica fixa no alto. À direita, o **gráfico de ranking** (`BarrasRanking`, cópia
do modelo) do índice que ordena, com a média tracejada e páginas pelo tamanho do quadro.
**Mostrar**: % fat. | R$ | Δ média | A mais. **Gráfico**: Com gráfico | Só a tabela. Tela cheia e
Exportar. Dados: handler novo `por-indice` (só leitura) e a região/estado do `operacoes`.

### 24.2 Regras

| Nº  | Regra                                                                                                                                                                                                                 | Fonte                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| PI1 | **R$** = o pago no índice (Σ preço × quantidade dos itens dele) no período.                                                                                                                                           | VG1                  |
| PI2 | **% fat.** = o pago **só dos meses com faturamento** ÷ o faturamento desses meses (o do Plano de Contas, índice 1000, uma vez por mês). Loja sem faturamento = "—".                                                   | VG6, proposta A      |
| PI3 | **A mais** = pago − as mesmas compras pelo menor preço da rede no mês.                                                                                                                                                | VG2                  |
| PI4 | **Δ média** = % fat. da linha − a média das linhas, em p.p.; a cor pela distância **relativa** à média (degraus 2/5/10/20% de CP6), porque 1 p.p. é muito no Camarão (~5%) e pouco no Total (~18%).                   | modelo, adaptado     |
| PI5 | **Média das linhas** (a régua da tabela e do gráfico): no %, Σ pago ÷ Σ faturamento das linhas que compraram o índice; em R$ e A mais, a média simples. A régua é a das **linhas exibidas** (por região, as regiões). | modelo               |
| PI6 | Linha de região/estado = as lojas somadas (pago, A mais, faturamento). Sem dado no índice = "—" e **sempre no fim** da ordem.                                                                                         | modelo               |
| PI7 | **Verde** o menor e **vermelho** o maior da coluna, só no % fat. e no A mais (no R$, o vermelho só diria "loja grande").                                                                                              | modelo, adaptado     |
| PI8 | **⚠ faturamento a conferir**: o pago no plano inteiro passa de **50% do faturamento** da linha. A linha continua na tabela.                                                                                           | proposta A (o aviso) |

### 24.3 Componentes

Do modelo (`dashboard-contas/src/components/AbaPorIndice.tsx`), o mesmo arranjo: tabela à esquerda
(`DataReport`, `#` e o nome fixos, `summaryRow` com a média, janela de colunas), gráfico à direita,
**Ajustes** (`Modal` do SDK) e **Ver: Tabela | Gráfico** quando não cabem lado a lado, `TelaCheia`
do SDK na aba inteira, estado dos índices guardado na tela (trocar de aba não perde a escolha).
Diferenças: lado a lado pela **largura da aba** (≥ 1.136 px: 768 da tabela + 360 do gráfico + 8;
padrão 19), não da janela; títulos e valores à esquerda (padrão 21); dicas só com mouse pela
`DicaDaGrade` e pela `Dica` (padrão 2); o gráfico num quadro simples (a `MolduraGrafico` do modelo
traz a planilha de lá) que informa a altura ao `BarrasRanking` (`AlturaDoCorpoDoGrafico`); sem o
"Δ anterior" (proposta C). No celular, cada linha vira um cartão (`renderCard`) e a ordem se
escolhe em **Ordenar por** / **Primeiro**, dentro dos Ajustes (os cartões não têm cabeçalho para
clicar). As abas do topo perdem os ícones abaixo de 640 px para caberem as três.

A linha **Média das linhas** é uma média (a régua), não um total: nenhum número da aba se soma
(padrão 3). Perguntado sobre o padrão 3 (nada de linha de totais na grade), o usuário decidiu
**manter a média fixa no alto da tabela**, como no modelo (04/12/2026).

Medido em 04/12/2026 (todas as operações, 01–12/2026): `por-indice` em ~2,9 s e 227 KB (94 lojas,
119 itens, 6.561 pares loja × item); Camarão: média 5,08%, 89.CB RECREIO no topo com 13,68% (70
lojas compraram); Total: média 17,70%; ⚠ em 17.VST RECIFE (288,88%) e 03.CB JK (83,34%); 86.VST
BARRA sem faturamento.

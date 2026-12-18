# PRD — Dashboards de Porcionamento e Desperdícios (`dashboard-plano-porcionamento-desperdicio`)

## Metadata (obrigatório)

| Campo                  | Valor                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **module_id**          | `dashboard-plano-porcionamento-desperdicio`                                                                        |
| **Label visível**      | Dashboards de Porcionamento e Desperdícios (menu Dashboards › Planos › Dashboards de Porcionamento e Desperdícios) |
| **Categoria**          | outros                                                                                                             |
| **Autor**              | Iago Pereira                                                                                                       |
| **Versão do PRD**      | 1.0                                                                                                                |
| **Status**             | em-review                                                                                                          |
| **Última atualização** | 2026-12-18                                                                                                         |
| **SDK version mínima** | `@gia-cb/*` `0.1.0-alpha.78` (fixada)                                                                              |

> O entendimento completo e as decisões com data ficam em `docs/conceito.md`, no repositório do
> módulo (não vai no pacote). Este PRD resume e aponta para ele.

## 1. Problema / Contexto (obrigatório)

### 1.1 Qual o problema?

O acompanhamento do **porcionamento** (quanto da proteína liberada vira porção, e quanto custa o
Kg que virou porção) e do **desperdício** das lojas (o que vai para o lixo, em quantidade e em R$)
fica num painel do Superset fora do portal, com contas erradas: percentuais de lojas somados (o
Filé mignon aparece com “636,33%” de aproveitamento em 2026), uma coluna “R$” que repete o
percentual e as quatro visões de desperdício vazias.

### 1.2 Como é feito hoje?

No painel **Plano de Porcionamento e Desperdícios** do Superset, com 8 visões (4 de cada plano) e
filtros de ano, loja e atributo (`docs/conceito.md` §1 e §3).

### 1.3 Por que vale a pena resolver?

O dado já está no DW e é lido por quem decide compra e padrão de cozinha. Trazer para o portal,
com as contas certas e o mesmo acesso por loja dos outros dashboards de plano, tira o Superset do
caminho e torna os números confiáveis.

## 2. Personas e cenários (obrigatório)

### 2.1 Personas

- **Gerente / chef da loja** (`.ler`, as lojas do acesso): acompanha o aproveitamento e o
  desperdício da própria loja, mês a mês.
- **Regional / controladoria / diretoria** (`.ler`, com acesso a várias lojas ou a todas): compara as
  lojas, os anos e o preço real do Kg.

### 2.2 Cenários primários

1. Escolher o plano, as lojas e o período (um mês ou de um mês até outro) e consultar o Plano
   Consolidado (o período inteiro, conta → item).
2. Ver todos os atributos mês a mês (Plano Individual) ou uma loja contra a outra (comparativos).
3. Baixar a aba em Excel para conferir ou cruzar com outra planilha.

### 2.3 Edge cases / Cenários secundários

- Lojas sem plano no período (ex.: desperdício antes de 2025, ou o mês atual ainda sem dado): a aba mostra “Nada para mostrar”, com o
  motivo.
- Item sem Kg liberado num mês: o % fica “—” (não há divisão por zero).
- Lançamentos fora da curva (mar/2025 com R$ 3,28 mi de desperdício): aparecem como vêm (§10).
- Celular: filtros empilhados que recolhem ao consultar; toda tabela vira cartões (conceito §28).

## 3. Requisitos funcionais (obrigatório)

### RF-1: Filtros

Plano (Porcionamento | Desperdícios), lojas (várias, busca, Por loja / Por região, sem a 999 no
“Selecionar todas”) e período (um mês ou de um mês até outro, `SeletorDeCompetencia` do SDK —
pedido do usuário em 11/12/2026, no lugar do ano). Abre com as lojas do acesso e de janeiro até
o mês atual, como os outros dashboards de plano. Trocar o plano ou a aba não pede nova consulta. Barra completa antes da consulta, uma
linha depois (padrão 8); no celular recolhe ao consultar (padrão 1).

### RF-2: Visões do porcionamento

No formato do Superset (pedido do usuário em 14/12/2026, para comparar os dados com o painel), com os números de R1 e R2:

- **Plano Consolidado**: bloco **%** (Aprov. Global, Aprov. Real, Rend. Nobre, Secundário e
  Subproduto), bloco **Kg** (os mesmos e a Quantidade Liberada) e bloco **R$** (Preço de Compra e
  Preço Real do Kg).
- **Plano Individual**: por mês, Aprov. Global (%) e (Kg), Aprov. Real (%) e (Kg), Liberado
  (Kg), os três rendimentos em % e Kg e os dois preços (13 colunas por mês).
- **Plano Comparativo**: por loja (nome inteiro), os mesmos 13 atributos do Plano Individual
  (14/12/2026; era só o Aproveitamento Real). Com as 91 lojas são ~1.180 colunas: a tabela leva
  ~7 s para montar no `gia dev`, além de ~1 s da consulta.
- **BD Porcionamento**: Loja, Mês, Conta, Item, Atributo (Aproveitamento Real), %, Kg, Liberado
  (Kg), Preço de Compra e Preço Real, com busca, filtros por coluna e ordenação.

### RF-3: Visões do desperdício

- **Plano Consolidado**: medida, categoria, menor perda (e loja), perda média, maior perda (e
  loja), total em R$ e em quantidade.
- **Plano Individual**: por mês, quantidade, valor e custo médio.
- **Comparativo Anos**: por ano (todos os anos com dado), quantidade e valor, nos mesmos meses do
  período (jan–mar/2026 → jan–mar de cada ano; decisão do usuário, 11/12/2026).
- **Comparativo Lojas**: por loja, valor e quantidade.

### RF-4: Tabela

Cada conta é uma linha que abre e fecha, com os itens dela dentro (pedido do usuário, 15/12/2026,
conceito §24; antes, Conta e Item em duas colunas). Começam fechadas; abrem na seta, na linha, no
Abrir todas e sozinhas na busca. A conta traz a soma dos itens (no desperdício, só o valor). Busca no
nome do item e da conta, dica em cada título com o que mostra e a conta (padrão 25),
tudo alinhado à esquerda (padrão 21). Desde 14/12/2026 a tabela abre na **tela cheia** de um cartão da
Visão geral (RF-6), não mais nas abas de baixo.

### RF-6: Visão geral (14/12/2026, conceito §11, proposta A)

Depois de consultar, a Visão geral do plano, no modelo dos Dashboards de Contas, Preço e
Manutenção: **Desempenho geral** (4 números com a variação contra o ano anterior ou o período
anterior, na mesma loja e no mesmo mês, e o risquinho do mês a mês), **Evolução**, **Composição** e
**Desempenho das lojas**, em cartões de gráfico. Cada cartão expande em tela cheia com o gráfico
no alto e a tabela completa embaixo (as oito visões de RF-3, mais o preço por loja e os itens que
mais pesam). Handler `visao-geral`. A variação usa só os meses já terminados: o mês em andamento
entra nos números e fica fora das setas, nos dois planos.

**Aproveitamento, mês a mês** (15/12/2026, conceito §19, proposta B): Real, Global ou Nobre; o
percentual do período, a diferença em pontos contra a comparação (nas mesmas lojas), o melhor e o
pior mês (sem contar o mês em andamento) e a linha dos meses com a comparação tracejada, numa escala
perto dos valores, escrita na legenda. Com um mês só, sem a linha.

**Kg liberado, mês a mês** (15/12/2026, conceito §16, proposta B): uma coluna por mês, dividida
entre as lojas com plano também no mês da comparação e as que não tinham; o risco marca o que as
mesmas lojas liberaram na comparação. O total e a variação das mesmas lojas ficam escritos em cada
mês, também no celular (barras deitadas). O mês em andamento sai como “parcial”, sem variação.

**Desperdício mês a mês** (15/12/2026, conceito §20, proposta B): uma coluna por mês, com as lojas em
mês normal embaixo e, listradas, as com o mês fora da curva (a regra da Validações). O total e a
variação das mesmas lojas, sem os meses fora da curva, ficam escritos em cada mês.

**Desperdício por conta** (15/12/2026, conceito §21, proposta A): uma linha por conta, com a linha dos
meses terminados, o valor, a parte do total e a variação nas mesmas lojas, sem os meses fora da
curva.

**Ano a ano**, em Desperdícios (15/12/2026, conceito §23, variante D+E): o valor do período e o dos
mesmos meses do ano anterior, com a variação, e, pelo botão Contas | Lojas, quanto cada conta ou loja
subiu ou caiu; em Lojas, quantas subiram e quantas caíram, com as maiores mudanças de cada lado. Só
as mesmas lojas nos mesmos meses, sem os meses fora da curva e sem o mês em andamento. O total
lançado de cada ano fica escrito embaixo. Não muda com o “Comparar com”.

**Rendimento por item** (15/12/2026, conceito §17, proposta A): em que virou o liberado de cada
item: Nobre, Secundário, Subproduto e perda. A faixa tem sempre o mesmo comprimento e o peso de cada
parte fica escrito em t, kg ou g, conforme o tamanho, no computador em colunas e no celular embaixo da faixa. Na página, os
8 itens com mais Kg liberado (6 no celular e no tablet em pé); na tela cheia, todos.

**Desperdício por loja** (15/12/2026, conceito §22, proposta A): duas listas com páginas. À esquerda,
as lojas pelo valor jogado fora num mês normal, com a linha dos meses, quantas vezes a média e a
variação; à direita, os meses acima de 3× a mediana da loja, a conferir. No celular, uma embaixo da
outra. O total com todos os lançamentos está na tabela da tela cheia.

**Aproveitamento real por loja** (15/12/2026, conceito §18, proposta B): duas listas, as cinco lojas
**mais abaixo** e as cinco **mais acima** das lojas escolhidas juntas, com a linha dos meses, o
percentual e a diferença em p.p.; “Todos os itens” ou um item. Na tela cheia, todas, em páginas. As
lojas com menos de 10% do Kg liberado médio e as com aproveitamento de 0% ou acima de 100% não são
comparadas: o cartão diz quantas e, na tela cheia, quais.

**Preço real do Kg por loja** (15/12/2026, conceito §15, proposta A): cada loja contra o
**esperado** — o preço das lojas escolhidas juntas nos mesmos itens, pelo Kg aproveitado da loja —,
com Preço real, Esperado e Diferença (%), da mais cara para a mais barata; “Todos os itens” ou um
item. Sem os preços de compra fora da curva; as lojas com menos de 10% do Kg liberado médio, com
aproveitamento fora de 0–100% ou sem preço saem do gráfico e ficam no fim da tabela, com o motivo.
O número **Preço real do Kg** do topo continua com o plano como foi lançado.

### RF-7: Comparativos (14/12/2026, conceito §12, proposta A)

Aba ao lado da Visão geral: o plano em árvore nas linhas (Total do plano → conta → item) e uma
coluna por **loja**, **região** ou **estado**, cada uma contra a **Média**, a **Melhor** ou a
**Pior** loja da seleção (bloco “Lojas selecionadas”). Porcionamento: Kg liberado · Aproveitamento
real · Δ (p.p.) e Ganho R$ em compra; Desperdícios: R$ · R$ por mês · Δ e Ganho R$. Mostrar (Tudo,
% real ou R$/mês, Δ, Ganho R$), Resumo das colunas (cartões do maior Ganho para o menor), busca,
Abrir todas e Exportar. Handler `comparativos` (loja × item; no desperdício, os meses com perda
por item, conta e loja).

### RF-8: Por índice (14/12/2026, conceito §13, proposta A)

Aba ao lado dos Comparativos: uma linha por **loja**, **região** ou **estado** e uma coluna por
índice, com o gráfico de ranking do índice que ordena ao lado. Porcionamento: Aproveitamento real
e global, Rendimento nobre, secundário e subproduto, Preço real do Kg e Kg liberado; Desperdícios:
o R$ por mês no Total e em cada conta. Média das linhas fixa no alto; Mostrar (valor ou Δ média);
Índices; Com gráfico | Só a tabela; Exportar. Abre com os piores primeiro. Usa os dados do
handler `comparativos` (a mesma consulta, em cache).

### RF-9: Validações (14/12/2026, conceito §14, proposta E)

Aba com o que não fecha nos próprios planos. **Ver: Lançamentos** — uma linha por mês e loja com
algo a conferir, Conferir (“2 de 6”), uma coluna por regra com a quantidade de casos e, ao clicar,
os casos item a item. Porcionamento: Rendimentos ≠ aproveitamento, Aproveitado > liberado,
Liberado sem aproveitamento, Sem preço de compra, Preço fora da curva (⅓–3× a mediana do item) e
Mês sem plano; Desperdícios: Mês fora da curva (3× a mediana da loja, com 4 meses ou mais) e Mês
sem plano. **Ver: Cadastro** — uma linha por item: sem custo no cadastro e custo do plano fora de
½–2× do cadastro (desperdício); sem preço e preço fora da curva (porcionamento). Regras, Mostrar
(Só com casos | Todas), busca, Abrir todas e Exportar. Handler `validacoes`.

### RF-5: Exportar

Cada cartão da Visão geral tem **Baixar os dados em Excel** (15/12/2026): os números do gráfico, todas as
linhas, com o recorte do cartão (aproveitamento, item), e a imagem do desenho quando ele existe.

Excel da tabela aberta na tela cheia (uma linha por item, com a conta numa coluna; valores numéricos com formato
de Kg, % e R$), com a permissão `.ler` (padrão 20). Na aba Comparativos, a grade inteira (todas as
linhas, ou as da busca) com as colunas do Mostrar. Na aba Por índice, a média e as linhas na
ordem da tela, com o valor e o Δ média de cada índice. Na aba Validações, um caso por linha
(Lançamentos) ou um item por linha (Cadastro).

## 4. Telas e fluxos (obrigatório)

### 4.1 Mapa de telas

Uma tela (`/dashboard-plano-porcionamento-desperdicio`): barra de filtros → abas **Visão geral**
(números e cartões; cada cartão abre em tela cheia com a tabela) e **Comparativos** (a grade das
lojas lado a lado; proposta **A** de `docs/artefatos/comparativos-propostas.html`) e **Por índice**
(o ranking das lojas em cada índice; proposta **A** de `docs/artefatos/por-indice-propostas.html`)
e **Validações** (o que não fecha nos planos; proposta **E** de
`docs/artefatos/validacoes-propostas.html`).
Desenho: proposta **A** de
`docs/artefatos/estrutura-propostas.html` (os dois planos e as oito visões) e proposta **A** de
`docs/artefatos/visao-geral-propostas.html` (a Visão geral, 14/12/2026).

### 4.2 Fluxos principais

Filtros → Consultar → Visão geral (Comparar com) → expandir um cartão → tabela completa (busca só ela) → Exportar.

Filtros → Consultar → Comparativos → Comparar com / Mostrar / Colunas → abrir uma conta → passar o
mouse na célula → Exportar.

Filtros → Consultar → Por índice → clicar no título de um índice (piores primeiro) → Mostrar Δ
média → Linhas por região → Exportar.

Filtros → Consultar → Validações → abrir uma loja e mês (os casos) → Ver: Cadastro → Exportar.

### 4.3 Wireframes / Mockups

`docs/artefatos/*-propostas.html` (uma página por tela ou cartão, claro e escuro, celular).

## 5. Requisitos técnicos

### 5.1 Schema de banco

Nenhum no portal. Lê os schemas `plano_porcionamento` e `plano_desperdicio` no DW (`planos`,
`resumo` e `indices` de cada um — `INTEGRATION.md` §2).

### 5.2 Permissões (obrigatório)

| Chave                                                | O que libera                                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `dashboard-plano-porcionamento-desperdicio.ler`      | abrir a tela, consultar as lojas do acesso e exportar o Excel          |
| `dashboard-plano-porcionamento-desperdicio.exportar` | reservada — não libera nada (o `gia validate` exige uma chave de ação) |

### 5.3 Integrações externas

DW (Postgres) pelo `GIA_SERVER_DATABASE_URL`, nos handlers `lojas`, `porcionamento`,
`desperdicio` (uma visão por chamada), `visao-geral`, `comparativos` e `validacoes` (uma chamada por
aba) — tempo limite de 30 s em cada consulta.

### 5.4 BFF / processamento em segundo plano

Não há.

### 5.5 Realtime

Não há.

## 6. Regras de negócio (obrigatório)

Detalhe e confirmações em `docs/conceito.md` §5.

- **R1**: % de várias lojas ou meses = soma do Kg ÷ soma da Quantidade Liberada.
- **R2**: a coluna “R$” do Superset vira Preço de Compra (média ponderada pelo liberado) e Preço
  Real = Compra ÷ Aproveitamento Real (%).
- Aproveitamento Real = Nobre + Secundário; Global = Real + Subproduto.
- **R6**: valor do desperdício = quantidade × custo, em todas as categorias.
- **R7**: acima do item (conta), só o valor em R$ é somado no desperdício.
- **R8**: menor/média/maior perda no período e nas lojas da consulta, entre as lojas que perderam algo.
- **R10**: Comparativo Anos com todos os anos com dado, lado a lado, nos mesmos meses do período.
- Só entra a loja cujo código no DW é o de uma operação do portal; CB e Vasto da mesma Empresa somam juntas, e lojas de redes diferentes com o mesmo número nunca (o casamento é pelo `loc_ref` inteiro, §31 do conceito); a 999 fica fora do “Selecionar todas”.
- **Comparativos** (conceito §12, CP1–CP3, CD1–CD2, CR1): Média, Melhor e Pior sempre de lojas;
  aproveitamento fora de 0–100% fica fora do Melhor e do Pior (sem Δ, cor e Ganho); no
  porcionamento, o Melhor e o Pior só com as lojas que liberaram ao menos 10% do Kg médio por loja
  na linha; no desperdício, R$ por mês = valor ÷ meses com perda da loja, e o Melhor só entre as lojas com
  perda na linha em ao menos metade dos meses delas; Ganho R$ abaixo de R$ 500 em branco.
- **Por índice** (conceito §13, PI1–PI6): média das linhas = a mesma conta com as linhas somadas
  (Kg liberado: média simples); Secundário, Subproduto e Kg liberado sem cor; no porcionamento, a
  linha que liberou menos de 10% do Kg liberado médio por linha vai para o fim da ordem, sem cor;
  abre com os piores primeiro; Δ média com os degraus dos Comparativos.
- **Validações** (conceito §14, regras e tolerâncias combinadas em 14/12/2026): somas de Kg com
  tolerância de 0,01 kg; preço fora de ⅓–3× a mediana do item nas lojas e meses da consulta; mês
  de perda acima de 3× a mediana dos meses da loja (com 4 meses ou mais); custo do plano fora de
  ½–2× do cadastro; mês sem plano do 1º mês da loja no período até o mês corrente. Os itens sem
  custo no cadastro só são avisados: os números da tela continuam pelo custo do cadastro.

## 7. Critérios de aceite (obrigatório)

- [x] Filé mignon jan–nov/2026, rede inteira: Aproveitamento Global 90,13%, Real 83,67%; 1 CARNES
      80,65% / 76,40%; Aproveitamento Real da rede 77,18% (conferido no `gia dev` contra o DW em
      14/12/2026, fonte `plano_porcionamento`: as 14.436 células em Kg do Comparativo iguais).
- [x] Desperdício jan–nov/2026 da rede: R$ 6,13 mi (custo do cadastro); Comparativo Anos com 2025
      e 2026 (gia dev, 14/12/2026).
- [x] BD Porcionamento jan–nov/2026: 8.632 linhas.
- [x] As 8 visões abrem sem erro e só a aba aberta é buscada (de 0,4 s a 4,7 s com a rede).
- [x] Leitor com 2 Empresas vê só as 2 lojas; loja fora → 403; sem a `.ler` → 403; sem loja → 422 (gia dev, persona pelo cabeçalho,
      11/12/2026).
- [x] Excel da aba com os mesmos números da tela, % em fração com formato de %.
- [x] Filtros: barra completa antes, uma linha depois; no celular recolhe ao consultar e a seta
      reabre (padrões 1 e 8); FAQ explica.
- [x] Sem rolagem lateral da página em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px, antes e
      depois de consultar; Consultar sempre dentro da barra (padrão 19). Tema claro e escuro.
- [x] Dica em cada título de coluna e seção “O que é cada coluna” na FAQ (padrão 25).
- [x] FAQ e tour sem menção ao sistema anterior (padrão 4).
- [x] Visão geral (14/12/2026, gia dev): handler `visao-geral` com a rede, jan–nov/2026 contra
      jan–nov/2025, em 1,6 s (porcionamento) e 1,8 s (desperdício); Aproveitamento Real 77,18% e
      R$ 6,13 mi, os mesmos das visões; variação só nos loja-mês com par.
- [x] Cada cartão abre a tela cheia com a tabela dele (ex.: Desperdício por conta → Plano
      Consolidado, 410 linhas); a tabela só é buscada ao abrir.
- [x] Visão geral sem rolagem lateral em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px; claro e
      escuro.
- [x] Comparativos (14/12/2026, gia dev, jan–dez/2026, rede): porcionamento com 83 lojas, Média
      do total 77,17% e 6 loja-item fora de 0–100%; desperdício com 92 lojas e Média R$ 6,4 mil por
      loja-mês — os mesmos do artefato. Consulta do desperdício (16,7 mil linhas) em ~2,3 s no DW.
- [x] Comparativos por região (NE 14 lojas, NCO 16) e Resumo das colunas; claro e escuro; sem
      rolagem lateral em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px (abaixo de 900 px os
      controles viram seletores, dois por linha).
- [x] Por índice (14/12/2026, gia dev, jan–dez/2026, rede): porcionamento com 83 lojas, média do
      Aproveitamento real 77,17%, 48. Vasto Sul em 1º (49,59%) e 12 lojas com pouco volume no fim;
      desperdício com 92 lojas, média R$ 6,4 mil por mês e 02.CB Analia Franco em 1º (R$ 59,3 mil)
      — os mesmos do artefato (jan–nov). Por região: NE 14 lojas, NCO 16. Excel com a média, o Δ e
      a marca de pouco volume. Claro e escuro; cartões e Ajustes no celular; sem rolagem lateral
      em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px.
- [x] Validações (14/12/2026, gia dev, jan–dez/2026, rede): handler `validacoes` em ~1,7 s
      (porcionamento: 911 loja-mês com plano, 494 loja-mês-item com caso; desperdício: 964
      loja-mês, 371 itens no cadastro). Porcionamento: 429 de 1.009 lojas e meses com algo a
      conferir, os casos ao abrir, Cadastro com 23 itens; desperdício: Lançamentos e Cadastro;
      Excel de casos. Sem rolagem lateral em 1440 px.
- [x] Validações no celular (cartões, "Ver os casos", filtros recolhidos) e no tema escuro (1440,
      1024 e 390 px); sem rolagem lateral em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px
      (14/12/2026).
- [x] Rendimento por item (15/12/2026, gia dev, rede, jan–dez/2026): Filé mignon 61,2 nobre, 22,5
      secundário, 6,4 subproduto e 9,9 de perda, os mesmos percentuais do Plano Consolidado na tela
      cheia; sem rolagem lateral em 1440, 1280, 1024, 900, 820, 768, 640 e 390 px; claro e escuro.
- [x] Barra de filtros no tablet em pé (15/12/2026): Plano e Lojas numa linha, Período e Consultar
      na outra, as duas na largura toda, antes e depois de consultar (820, 768, 700 e 640 px); sem
      mudança em 1440, 1280, 1024, 900, 639 e 390 px.
- [x] Contas que abrem e fecham nas tabelas da tela cheia (15/12/2026, gia dev, rede, jan–dez/2026):
      1 PROTEÍNAS = soma dos seus 119 itens em jan e fev; as 9 contas somam os R$ 618 mil de
      janeiro do gráfico; Abrir todas = 410 itens + 9 contas; Excel com as contas fechadas leva todos
      os itens. Plano Comparativo com a rede: abre uma conta em ~1 s.
- [x] Baixar os dados em Excel nos 10 cartões (15/12/2026, gia dev, rede, jan–dez/2026): o Kg liberado é
      o mesmo nos quatro arquivos que o trazem (1.074.591,70 Kg), e o desperdício também
      (R$ 6.130.457,85); o do Preço real do
      Kg por loja soma menos (1.072.479,67 Kg), porque deixa fora o Kg sem preço e o preço fora da
      curva, e a planilha diz isso; imagem do gráfico certa no claro e no escuro; botão dentro do cartão em 1440,
      1280, 1024, 900, 820, 768, 640 e 390 px.
- [x] Tela baixa (padrão 26; 15/12/2026, gia dev, rede, jan–dez/2026): todas as tabelas dos dois planos
      com 4 linhas ou mais e rolagem até o rodapé em 1366×600, 1024×420 e 844×390; abas em 900, 768,
      700, 560, 460 e 360 px de altura e de volta a 900, sem piscar. A tela cheia do próprio
      `DataReport` (Comparativos e Validações) mostra 2 a 3 linhas com 390 px de altura, mas rola (SDK,
      `dashboard-plano-contas-planilha` Q-01). Celular em pé e deitado também.
- [x] Cartões que surgem ao rolar (conceito §27; 16/12/2026, gia dev, rede, jan–dez/2026): os dois planos em
      1440×900 e 390×844; ao abrir, 3 de 5 gráficos montados no computador e 1 ou 2 no celular, e todos
      até o fim da rolagem. Também 1366×600, 1024×768, 1024×420, 820, 640 e 844×390, o pulo direto
      para o fim, o teclado, a tela cheia de um cartão ainda escondido, o Excel, o movimento reduzido e o tour.
- [x] Celular sem tabela (conceito §28; 16/12/2026, gia dev, rede, jan–dez/2026): em 390×844, claro e
      escuro, nenhuma tabela à vista nos dois planos: Visão geral, as 10 telas cheias, Comparativos (Tudo,
      Ganho R$, por região, busca, tudo aberto), Por índice e Validações. Sem rolagem lateral em 390, 640,
      768, 844, 1024 e 1440 px. No computador, as mesmas tabelas de antes.
- [x] Opções das tabelas só com o ícone no celular (conceito §29; 16/12/2026, gia dev, rede): 390 px no claro e
      360 px no escuro, com toque, nos dois planos, em todas as abas e na tela cheia: ícones de 36 px na
      mesma linha, sem rolagem lateral, Abrir todas e Ajustes abrindo e fechando. Em 1440 px o texto continua.
- [x] Abas num seletor no celular (conceito §30; 16/12/2026, gia dev): seletor em 360, 390 e 640 px, com as
      quatro abas abrindo; abas inteiras, sem rolar, em 700, 768, 844, 1024 e 1440 px.
- [x] Só as lojas do acesso, sem a rede (0.1.1; 18/12/2026, gia dev, alpha.78, jan–nov/2026): com o acesso
      total e com 2 lojas, as 14 consultas iguais às da 0.1.0; com a chave `.ler-rede` na persona, só as 2
      lojas do acesso, e 403 nas outras; loja inexistente, 403 também no acesso total; loja de outra rede com
      o mesmo número não abre a do Coco Bambu.
- [x] (0.1.1; 18/12/2026, gia dev, com uma Empresa `CJL` simulada) Duas Empresas de redes diferentes com o mesmo número (ex.: `01 cb` e `01 cj loja`) aparecem como duas
      lojas, cada uma só com os planos das próprias operações; CB e Vasto da mesma Empresa continuam numa loja só.
- [ ] Na homologação: a mesma conferência de números com uma loja e com o acesso a todas.

## 8. Fora de escopo

Gravar ou editar o plano (é do sistema de lançamento), PDF, cards de totais do padrão 3 (os
números do topo da Visão geral fazem esse papel, como nos outros dashboards de plano). Na aba
Por índice, o Δ ano anterior (proposta B), as colunas por conta (D) e o mês a mês (E).
Desperdício ÷ faturamento na Comparativos (precisa de outra
fonte).

## 9. Métricas / Telemetria

Não há telemetria própria.

## 10. Riscos e mitigações

- **Custo do desperdício pelo cadastro do item** (decisão do usuário, 14/12/2026): o valor não
  acompanha mudança de preço ao longo dos meses, e item sem custo no cadastro sai com R$ 0. O
  custo gravado em cada plano não serve hoje (zerado em quase todo 2025, fora da realidade em
  2026). Mitigação: trocar pelo custo do plano quando ele for corrigido na origem.
- **Planos ainda abertos**: a fonte é o plano como está (versão final), e um plano alterado
  depois muda os números já vistos. Mitigação: a FAQ diz que os dados são lidos no momento.
- **Lançamentos fora da curva** (desperdício de mar/2025 R$ 3,28 mi, mai/2025 R$ 1,27 mi, jun/2026
  R$ 1,01 mi): aparecem como vêm. Mitigação: a FAQ diz para conferir na loja.
- **Loja com plano no DW e sem operação no portal** (0.1.1): não aparece. Mitigação: o
  `INTEGRATION.md` §2 diz o que conferir no cadastro. Em 18/12/2026, as 96 lojas do DW casavam.
- **Sem visão da rede** (0.1.1): quem compara a rede precisa do acesso a todas as lojas. Mitigação: a visão
  volta quando o time do Portal GIA liberar o novo padrão das chaves de rede.
- **Canto da barra de rolagem no escuro** (`dashboard-preco` Q-03, **aberto**): contorno no
  `WidthFrame`.
- **`Checkbox` indeterminado dentro de `<label>`** (`dashboard-plano-adega` Q-05, **aberto**): contorno na
  escolha de lojas.
- **Título do grupo de colunas centrado** (Q-01 deste módulo, **aberto**): no Plano Individual o
  mês fica no meio das 13 colunas dele; o menu de colunas e a FAQ dizem o mês. Sem contorno
  (padrão 21).
- **Altura mínima do `DataReport`** (`dashboard-plano-contas-planilha` Q-01, **aberto**): contorno no
  hook `use-altura-minima.ts`; a tela cheia do próprio `DataReport` não passa por ele.
- **Chave de ação reservada** (`couvert` Q-03, **aberto**): a `.exportar` não libera nada.

## 11. Dependências

- DW com os schemas `plano_porcionamento` e `plano_desperdicio` e o secret
  `GIA_SERVER_DATABASE_URL` (o mesmo dos outros dashboards de plano).
- `NAV_TREE` do host com o sub-grupo Planos em Dashboards.

## 12. Insumo pra FAQ (obrigatório)

Plano, lojas (busca, Por região, a 999 fora do “Selecionar todas”) e período; Consultar; a Visão
geral (os números do topo e a conta de cada um, Comparar com, a tela cheia de cada cartão e a
tabela de cada um); a aba Comparativos (réguas, colunas, cores, ⚠, controles, resumo, Exportar);
a aba Por índice (índices, média das linhas, cores, ordem, pouco volume, controles, Exportar);
a aba Validações (as regras, Lançamentos e Cadastro, itens sem custo, Exportar);
contas e itens (abrir e fechar, busca); como as contas são feitas
(% pela soma dos Kg, Aproveitamento Real e Global, Preço de Compra ponderado e Preço Real, valor
do desperdício em todas as categorias, só R$ na conta, menor/média/maior perda); o que é cada
coluna; Exportar; celular (filtros recolhem, sem dicas); por que uma pessoa vê só as lojas dela
e outra vê mais.

## 13. Insumo pra Tour (obrigatório)

Plano → lojas → período → Consultar → as abas (Visão geral, Comparativos, Por índice e Validações) → os quatro números → Evolução → Composição → Desempenho das
lojas (e a tela cheia com a tabela).

## 14. Histórico

### 2026-12-11 — v1.0 inicial

As 8 visões do Superset em dois planos (estrutura A), com as contas corrigidas (R1, R2, R6, R7,
R8, R10 do `docs/conceito.md`).

### 2026-12-14 — Visão geral

A tela passa ao modelo dos dashboards de plano (proposta A de
`docs/artefatos/visao-geral-propostas.html`): números do topo e cartões de gráfico; as tabelas
abrem na tela cheia de cada cartão. Comparativos e Por índice: próximas fases.

### 2026-12-14 — Comparativos

Aba Comparativos (proposta A de `docs/artefatos/comparativos-propostas.html`): lojas, regiões ou
estados lado a lado contra a média, a melhor ou a pior loja da seleção, com Δ, Ganho R$ e o
resumo das colunas. Decisões: aproveitamento fora de 0–100% fora do Melhor e do Pior; Melhor do
desperdício só com perda em metade dos meses; degraus de cor 0,5/2/5/10 p.p. e 5/10/25/50%;
Melhor e Pior do porcionamento só com lojas de ao menos 10% do Kg médio por loja na linha.

### 2026-12-14 — Por índice

Aba Por índice (proposta A de `docs/artefatos/por-indice-propostas.html`): o ranking das lojas,
regiões ou estados em cada índice, com o gráfico ao lado. Decisões: pouco volume no fim da ordem e
sem cor; piores primeiro; em Desperdícios, o Total e as 9 contas como colunas.

### 2026-12-14 — Validações

Aba Validações (proposta E de `docs/artefatos/validacoes-propostas.html`): o que não fecha nos
próprios planos, por mês e loja (Lançamentos) e por item (Cadastro). O Plano de Contas não serve
de régua aqui (só tem as compras de Carnes, Peixes e Camarão). Decisões: tolerâncias como
propostas; os casos do 4.1 Frango (Real = Global) ficam na validação; itens sem custo só como
aviso; o mês corrente entra no Mês sem plano.

### 2026-12-15 — SDK alpha.77

Os quatro pacotes `@gia-cb/*` passaram da alpha.74 para a alpha.77. Os handlers passaram a
considerar só as Empresas do grupo Coco Bambu, porque o portal atende mais de uma rede e a loja é
casada pelo número. Nenhum número da tela muda.

### 2026-12-15 — Kg liberado, mês a mês

O cartão passou das colunas lado a lado para a coluna dividida (proposta B de
`docs/artefatos/kg-liberado-mes-a-mes-propostas.html`, conceito §16).

### 2026-12-15 — Rendimento por item

O cartão passou para a faixa “De cada 100 kg liberados”, com a perda e os quatro números escritos
(proposta A de `docs/artefatos/rendimento-por-item-propostas.html`, conceito §17). Nenhuma conta
muda. Em aberto: o sentido do campo `referencia` do cadastro do item (proposta B).

### 2026-12-15 — Aproveitamento real por loja

O cartão passou do ranking em barras para as lojas mais abaixo e mais acima, com a linha dos meses
(proposta B de `docs/artefatos/aproveitamento-por-loja-propostas.html`, conceito §18).

### 2026-12-15 — Preço real do Kg por loja

O cartão passou do ranking em barras para cada loja contra o esperado (proposta A de
`docs/artefatos/preco-real-por-loja-propostas.html`, conceito §15). Em aberto: o número do topo
ainda inclui os preços de compra fora da curva.

### 2026-12-15 — Aproveitamento, mês a mês

O cartão passou das duas linhas na escala do 0% para o número com linha (proposta B de
`docs/artefatos/aproveitamento-mes-a-mes-propostas.html`, conceito §19). Nenhuma conta muda.

### 2026-12-15 — Variação sem o mês em andamento

As setas dos números do topo (e a do Aproveitamento, mês a mês) passaram a comparar só os meses já
terminados (conceito §11, VG1). O número de cada cartão não muda.

### 2026-12-15 — Desperdício mês a mês

O cartão passou das colunas lado a lado para a coluna dividida, com os meses fora da curva à parte
(proposta B de `docs/artefatos/desperdicio-mes-a-mes-propostas.html`, conceito §20). A
seta do Valor desperdiçado, no topo, continua com todos os lançamentos (decisão do usuário).

### 2026-12-15 — Desperdício por conta

O cartão passou da barra de categorias com o ranking para a lista com tendência (proposta A de
`docs/artefatos/desperdicio-por-conta-propostas.html`, conceito §21). O valor das contas não muda.

### 2026-12-15 — Desperdício por loja

O cartão passou do ranking em barras para as duas listas (proposta A de
`docs/artefatos/desperdicio-por-loja-propostas.html`, conceito §22). A ordem das lojas muda: agora é
pelo mês normal, sem os meses fora da curva e o mês em andamento.

### 2026-12-15 — Ano a ano

O cartão passou das barras com o total de cada ano para o que mudou por conta ou por loja (variante
D+E de `docs/artefatos/desperdicio-ano-a-ano-variantes.html`, conceito §23). O total lançado caía
26% entre 2025 e 2026 por causa dos meses fora da curva; nas mesmas lojas, a queda é de 7,3%.

### 2026-12-15 — Rendimento por item em t, kg ou g

As colunas Nobre, Secundário, Subproduto e Perda passaram de “quantos kg de cada 100” para o peso de
cada parte, na unidade do tamanho dele (pedido do usuário, conceito §17, RI5).

### 2026-12-15 — Baixar os dados em Excel em cada cartão

Pedido do usuário, como no Dashboard de Contas (conceito §25). Sem mudança nos handlers nem nas
permissões.

### 2026-12-15 — 4 linhas à vista em tela baixa e topo das tabelas enxuto

Pedidos do usuário (conceito §26). O gráfico da aba Por índice também ganhou o Baixar os dados em Excel.

### 2026-12-16 — Mês fora da curva em período curto

Com menos de 4 meses, a mediana da loja passou a usar os meses do período e da comparação juntos, nos
quatro cartões de Desperdícios que separam o mês fora da curva (conceito §20). A aba Validações não muda.

### 2026-12-16 — Os cartões da Visão geral surgem ao rolar

Pedido do usuário, como no Dashboard de Contas, e com os gráficos montados aos poucos (conceito §27).

### 2026-12-16 — No celular, cartões no lugar das tabelas

Pedido do usuário: Comparativos, tabelas da tela cheia e as listas por conta e por loja (conceito §28).

### 2026-12-16 — No celular, as opções das tabelas só com o ícone

Pedido do usuário, pelo padrão 27 (conceito §29).

### 2026-12-16 — No celular, as abas num seletor

Pedido do usuário, no lugar da faixa que rolava para o lado (conceito §30).

### 2026-12-18 — 0.1.1: devolutiva do time do Portal GIA

Sem a chave `.ler-rede` e sem a visão da rede; só lojas com operação no portal; a loja casada pela operação e
somada na Empresa, e não mais pelo número; o nome da loja vindo do servidor; SDK alpha.78 (conceito §31).

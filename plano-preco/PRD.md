# PRD — Plano de Preço (`plano-preco`)

## Metadata (obrigatório)

| Campo                  | Valor                                                      |
| ---------------------- | ---------------------------------------------------------- |
| **module_id**          | `plano-preco`                                              |
| **Label visível**      | Plano de Preço (menu Dashboards › Planos › Plano de Preço) |
| **Categoria**          | outros                                                     |
| **Autor**              | Iago Pereira                                               |
| **Versão do PRD**      | 1.0                                                        |
| **Status**             | em-review                                                  |
| **Última atualização** | 2026-11-30                                                 |
| **SDK version mínima** | `@gia-cb/*` `0.1.0-alpha.72` (fixada)                      |

> As decisões com data ficam em `docs/conceito.md`, no repositório do módulo (não vai no pacote).

## 1. Problema / Contexto (obrigatório)

### 1.1 Qual o problema?

Os preços de compra dos itens do plano de preço (camarão, peixes, carnes, hortifrúti,
laticínios, secos e bebidas) de toda a rede são acompanhados num painel do Superset com 9
abas. O painel fica fora do portal, e a aba **Plano Consolidado** junta numa mesma linha
itens diferentes das lojas Vasto, que usam os mesmos números de conta para outros produtos
(ex.: o melhor preço de “2.1 BACALHAU LOMBO” era o de BIJUPIRA).

### 1.2 Como é feito hoje?

No Superset, uma query sobre `planos_superset.fato_plano_precos_mat` (DW) agrupada pela
conta (`nivel_2`), com o ano como filtro. A query usa `ELEMENT_AT` (Trino) e não roda no
Postgres; a versão corrigida está em `docs/dados/consolidado-superset-postgres.sql`.

### 1.3 Por que vale a pena resolver?

Traz o painel para o portal (permissões, tour, FAQ, Excel), corrige a mistura de itens CB
× Vasto e acrescenta o mês do melhor e do pior preço, para a conferência com a loja.

## 2. Personas e cenários (obrigatório)

### 2.1 Personas

- **Compras / suprimentos** (suposição): acha a loja que paga mais caro e negocia pelo
  melhor preço da rede.
- **Diretoria e regionais** (suposição): acompanha o gasto da rede por categoria.

### 2.2 Cenários primários

1. Escolhe o período (mês inicial e final), pesquisa e vê, por categoria, o melhor e o
   pior preço de cada item, com a loja e o mês.
2. Fecha todas as categorias para ver só o total gasto de cada uma.
3. Exporta o Excel dos itens para tratar fora do portal.

### 2.3 Edge cases / Cenários secundários

- Período além do último mês carregado no DW: os meses sem dado não entram (nas abas mês a mês, não viram coluna).
- Período sem nenhum dado: estado vazio “Sem plano de preço no período”.
- Item sem compra no período: preços em branco, quantidade 0, total R$ 0,00.
- Preço fora da curva (ex.: R$ 1.340,00/kg): mostrado como vem do DW.
- DW fora do ar ou lento: `MensagemErro` com Tentar de novo (503/504).

## 3. Requisitos funcionais (obrigatório)

### RF-1: Período

Mês inicial e final (`SeletorDeCompetencia` do SDK); abre de janeiro do ano corrente até o
mês corrente. Antes dele, o primeiro campo da barra, **Operações** (docs/conceito.md §14): as operações do escopo
do usuário, todas marcadas ao abrir; vale para todas as abas. Nada é consultado antes do
Pesquisar.

### RF-2: Abas

As 9 abas do painel ficam no trilho de `Tabs` do SDK, abaixo dos filtros, todas com conteúdo
na 0.1.0.

### RF-3: Plano Consolidado

Árvore no `DataReport`: categoria (itens e total gasto; abre e fecha; presa no topo ao
rolar) e, abaixo, um item por linha com a marca (CB, Vasto ou CB e Vasto), melhor preço,
loja e mês do melhor, pior preço,
loja e mês do pior, preço médio, quantidade (com a unidade) e total gasto. Ordenação dentro
de cada categoria; busca; Abrir/Fechar todas.

### RF-4: Exportar

Excel (.xlsx) com um item por linha, das linhas à vista (categoria fechada vai inteira),
com a permissão `.ler` (padrão 20).

### RF-5: Celular e telas estreitas

Filtros recolhem ao pesquisar (padrão 1); cartões no lugar da tabela, com a categoria como
cabeçalho que abre e fecha; barra enxuta depois da pesquisa a partir de 900 px de área
(padrão 8).

### RF-6: Aba Plano Individual

As operações escolhidas, somadas, mês a mês (docs/conceito.md §11): barra de indicadores com o **gasto a mais
sobre faturamento** (corrigido — `docs/gasto-a-mais-correcao.md`) e a % de cada mês; tabela em
árvore por categoria com uma medida por vez (Total gasto, Preço, Quantidade), um mês por
coluna e o Período. Excel com duas planilhas (Mês a mês e Gasto a mais).

### RF-7: Aba Gasto vs. Faturamento

Por loja e mês, a porcentagem sobre o faturamento da loja: gasto a mais (conta corrigida) ou
gasto total com os itens do plano, num seletor; uma linha por loja, um mês por coluna e o
Período (docs/conceito.md §12). Excel com os valores e as duas porcentagens.

### RF-8: Aba Plano Comparativo

Sub-aba Ano: por item, o período × o mesmo período do ano anterior (os meses com dado) e a
variação das três medidas lado a lado (Total gasto, Preço médio, Quantidade, em grupos de colunas); painel ao lado da tabela com a melhor e a pior loja e mês (o menor e o maior preço pago
entre todos os itens das operações escolhidas, com o item e a unidade). Sub-aba Loja: as operações escolhidas na barra lado a lado, uma por coluna (preço médio pago, quantidade, total
pago). Excel nas duas (docs/conceito.md §13).

### RF-9: Aba Análise de Consumo

Por loja (as operações escolhidas), em árvore: a linha da loja com o número de itens e o
faturamento do período; dentro, os itens que a loja consumiu (nome real do produto, Categoria,
Marca, Quantidade e Consumo por R$ 1 mi = quantidade ÷ faturamento × 1 milhão). Sem as linhas de
quantidade zero. Excel com uma linha por loja e item (docs/conceito.md §15).

### RF-10: Aba Análise Marcas

Por loja (as operações escolhidas), em árvore: dentro da loja, cada item com o melhor preço do
período (o menor > 0), a marca desse preço (todas, no empate; “não informada” para #N/D, 0 ou
vazio) e o mês (ou meses) em que ele saiu. Marca como a loja digitou. Excel com uma linha por loja
e item (docs/conceito.md §16).

### RF-12: Aba Gráfico Comparativo (Meses)

Abre em **Geral**: mês a mês, % pago acima do melhor preço da rede (Σ preço × qtd ÷ Σ menor preço
da rede no mês × qtd − 1), numa linha só para as operações escolhidas; tabela loja × mês e
Período; indicadores (%, pago, pelo melhor preço, mês mais acima e mais perto), recolhíveis.
Com um item: preço médio pago pelas operações escolhidas × menor preço da rede por mês; tabela
loja × mês com o preço médio; indicadores com a média da rede. Gráfico de linhas copiado do
dashboard-contas (LinhasNoTempo). Excel (docs/conceito.md §18).

### RF-13: Aba Tabela Comparativa

Abre em **Geral**: árvore loja → itens com o preço atual (último mês com compra, com o mês), o
minigráfico do preço nos meses com compra (Sparkline, cópia do dashboard-contas), o médio, o
mínimo e a variação do primeiro ao último mês com compra; indicadores com o melhor e o pior preço
entre todos os itens, os itens de loja que subiram e os que caíram (clique filtra), lojas e itens.
Com um item: cada linha é uma loja, com o **Vs. média da rede**; indicadores com melhor e pior
(loja e mês), média da rede, média das escolhidas e lojas que compraram. Indicadores recolhíveis
(botão Totais). Excel com um mês por coluna (docs/conceito.md §19).

### RF-14: Aba Visão geral

Primeira aba, a tela abre nela (docs/conceito.md §21, proposta B no desenho do Dashboard de
Contas): 4 cartões (pago, gasto a mais, % acima do melhor preço da rede, gasto a mais ÷
faturamento) com a variação contra o **ano anterior** ou o **período anterior** (Comparar com),
nas mesmas lojas; aviso dos **preços fora do padrão** (abaixo de 40% da mediana do item no mês)
com a lista; evolução mês a mês (pago × melhor preço; % acima com a comparação); gasto por
categoria e itens com mais gasto a mais; lojas e regiões pelo gasto a mais ÷ faturamento.
Exportar com 5 planilhas. Handler `visao-geral`. Cada cartão de gráfico **expande em tela cheia**
com o gráfico no alto e o `DataReport` completo embaixo (conceito §22.1, proposta B): mês a mês,
itens por categoria, itens (com quantidade, preço médio, menor e maior preço, lojas) e lojas ou
regiões — busca, filtros, ordenação, calculadora e Exportar das linhas filtradas. Cartão **Preço
do item nas lojas** (no lugar do Plano Individual e dos Gráficos Comparativos): o item escolhido
(abre no de maior gasto a mais), o ranking das lojas pelo preço médio pago (pago ÷ quantidade) com
a régua das operações escolhidas e o melhor e o pior preço; expandido, as lojas do item; em Todos os
itens, cada loja em cada item. Dados do `grafico-lojas`, que passou a devolver o pago e o "pelo
melhor preço da rede" por loja e item (o gasto a mais bate com o da Visão geral). Cartão
**Consumo** (no lugar da Análise de Consumo): o item escolhido e o ranking das lojas pelo consumo
por R$ 1 mi faturado, com a régua das operações escolhidas (Σ quantidade ÷ Σ faturamento); em Todos
os itens, sem gráfico (unidades diferentes) e a tabela com cada loja em cada item. Dados do
`consumo`. Cartão **Preços fora do padrão, por loja** (só com algum no período): ranking das lojas
pela quantidade; expandido, a lista (item, loja, mês, preço lançado, mediana, preço ÷ mediana); o
aviso laranja abre o cartão expandido (no lugar da janela da lista).

### RF-11: Aba Gráfico Comparativo (Lojas)

Abre em **Geral (todos os itens)**: árvore loja → itens com preço médio, mínimo, máximo, meses e Vs. média (média das lojas no mesmo item), fora da faixa ±40% em destaque, e indicadores próprios (melhor/pior entre todos os itens, lojas, itens, fora da faixa). Escolhendo um item (SearchableSelect à direita na barra da tabela): barra de
indicadores com melhor e pior preço (loja, mês; marca na dica), média das lojas, faixa ±40% e
quantas lojas ficam fora (clique filtra a tabela) — recolhível pelo botão Totais: aberta sozinha só em monitor grande (≥ 1600 px), fechada no notebook, tablet e celular; ranking das lojas pelo preço médio pago, com a
régua na média (BarrasRanking, cópia do dashboard-contas); tabela das lojas com médio, mínimo,
máximo, meses e selo “acima/abaixo da faixa”. Excel do item (docs/conceito.md §17).

## 4. Telas e fluxos (obrigatório)

### 4.1 Mapa de telas

Uma tela (`/plano-preco`): barra de filtros → abas → tabela.

### 4.2 Fluxos principais

Período → Pesquisar → tabela por categoria → abrir/fechar, ordenar, buscar → Exportar.

### 4.3 Wireframes / Mockups

`docs/artefatos/categorias-propostas.html` (proposta A escolhida em 30/11/2026).

## 5. Requisitos técnicos

### 5.1 Schema de banco

Nenhum no portal (só leitura do DW).

### 5.2 Permissões (obrigatório)

- `plano-preco.ler` — abrir, consultar as operações do seu escopo e exportar.
- `plano-preco.exportar` — reservada (o `gia validate` exige uma chave de ação).

### 5.3 Integrações externas

DW (Postgres) por `GIA_SERVER_DATABASE_URL`, um handler por aba em `src/server/`
(`consolidado`, `individual`, `gasto-faturamento`, `comparativo`, `comparativo-lojas`,
`consumo`, `marcas`, `grafico-lojas`, `grafico-meses`, `tabela-comparativa`) e `operacoes`
(as operações do escopo).

### 5.4 BFF / processamento em segundo plano

Nenhum.

### 5.5 Realtime

Nenhum.

## 6. Regras de negócio (obrigatório)

As regras completas, com exemplos, estão no `docs/conceito.md` §5. Em resumo:

- R1: um item = número + descrição (não a conta `nivel_2`), separando CB e Vasto.
- R2/R3: melhor e pior = menor e maior preço diferente de zero, com a loja e o mês;
  empate: loja em ordem alfabética, depois o mês mais antigo.
- R4: preço médio = média simples dos preços diferentes de zero.
- R5: quantidade = soma das quantidades do período.
- R6: total gasto = média do preço contando os zeros × quantidade (igual ao Superset).
- R11: categoria = total gasto da categoria (soma dos itens) e número de itens.
- R13: na tela, item e categoria sem o número do plano (na ordem dele); o número vai no
  Excel (Nº no plano).
- R12: marca do item = CB, Vasto ou CB e Vasto, pelas lojas que têm o item no período (loja
  Vasto = nome com VST ou VASTO).
- Fora: a loja de teste (999), as linhas de categoria e de total e, nos planos das lojas
  Coco Bambu, os itens do cardápio Vasto (zerados). Fonte: schema `plano_preco` (§20).

## 7. Critérios de aceite (obrigatório)

- [x] O consolidado de 01–10/2026 reproduz a query do Superset nos itens CB (ex.: MIX
      26-50: R$ 40,53 · 73.PLUS CE; R$ 1.340,00 · 26.CB UBERLANDIA).
- [x] “2.1 BACALHAU LOMBO” e “2.1 BIJUPIRA” em linhas separadas.
- [x] A categoria fica presa no topo ao rolar e não some com a tabela rolada para o lado.
- [x] Fechar todas mostra só as 7 categorias com o total gasto.
- [x] Exportar baixa o Excel com o nome `GIA - Plano de Preço - Plano Consolidado - <período>.xlsx`.
- [x] No celular, os filtros recolhem ao pesquisar e a seta os reabre; FAQ explica.
- [x] Sem rolagem lateral da página de 390 a 1440 px, antes e depois da pesquisa.
- [x] Plano Individual reproduz a query do Superset (MIX 26-50, 01/2026: R$ 82,92 · 66.071 kg
      · R$ 5.478.854,30).
- [x] Gasto a mais corrigido: 01/2026 = 5,37%; período 01–10/2026 = 6,23% (R$ 97,0 mi ÷
      R$ 1,56 bi).
- [x] O Excel do Plano Individual sai com as planilhas Mês a mês e Gasto a mais.
- [x] Gasto vs. Faturamento: 01.CB GOIANIA, 01/2026 = 4,85% a mais e 21,10% de gasto total;
      período 6,47% e 20,37%.
- [x] Comparativo por ano: MIX 26-50, jan–out/2025 × jan–out/2026 = R$ 21.362.796 ×
      R$ 19.123.353 (preço R$ 60,01 × R$ 62,66); painel, todas as operações, 01–10/2026:
      melhor R$ 0,32 · 77.CB CARIOCA SHOPPING · 03/2026 (vinho branco, L); pior R$ 5.400,00 ·
      26.CB UBERLANDIA · 01/2026 (ovo, bdj).
- [x] Comparativo por loja: MIX 26-50, 2026 = R$ 1.287.683 (Goiânia), R$ 1.514.870 (Analia
      Franco), R$ 2.156.979 (JK).
- [x] Análise de consumo, 2026, todas as operações: 94 lojas e 6.562 itens consumidos;
      01.CB GOIANIA com faturamento R$ 33.479.240,04 e MIX 26-50 21.580 kg = 644,6 kg por
      R$ 1 mi; 17.VST RECIFE com SALMAO INTEIRO (16.536 kg), e não “FILÉ DE DOURADO”.
- [x] Análise marcas, 2026, todas as operações: 6.561 pares loja × item; 753 com marca não
      informada; 01.CB GOIANIA, MIX 26-50: R$ 57,11 · AQUACLARA CB GYN, AQUAFORTE CB GYN ·
      01 e 02/2026.
- [x] Gráfico por meses, 2026, todas as operações: Geral 54,2% acima do melhor preço (R$ 276,2 mi ×
      R$ 179,1 mi), set 73,1%, mai 42,5%; 01.CB GOIANIA jan 29,8%, período 46,6%; MIX 26-50: menor
      preço da rede R$ 40,53 em mar.
- [x] Tabela comparativa, 2026, todas as operações: Geral com 94 lojas, 119 itens, 3.583 itens de
      loja que subiram e 2.325 que caíram; 01.CB GOIANIA 78 itens (51 subiram), BACALHAU LOMBO
      atual R$ 186,00 · 07/2026; MIX 26-50: média da rede R$ 62,66/kg, melhor R$ 40,53 (73.PLUS CE,
      03 e 04/2026), pior R$ 1.340,00 (26.CB UBERLANDIA, 01/2026), 73.PLUS CE −11,5% da rede.
- [x] Gráfico por lojas, 2026, todas as operações: ALHO DESCASCADO (87 lojas) média R$ 18,85/kg,
      faixa R$ 11,31 a R$ 26,39, 6 lojas fora; BACALHAU LOMBO média R$ 157,70, melhor R$ 70,50
      (49.CB DEL REY, 06/2026), pior R$ 239,75 (40.CB IGUATEMI FORTALEZA, 01/2026).
- [x] Campo Operações ao lado do período, abrindo com todas as do escopo marcadas; com todas,
      os números são os da rede (MIX 26-50: R$ 40,53 · 73.PLUS CE).
- [x] Só 01.CB GOIANIA e 03.CB JK: todas as abas recortam; Goiânia 01/2026 = 4,85% (menor
      preço da rede inteira); sub-aba Loja com as duas colunas.
- [x] Fonte oficial (`plano_preco` + faturamento do `plano_conta`), 01/12/2026: as mesmas
      pesquisas dão os mesmos números da auxiliar em 9 das 10 consultas; no Comparativo por ano,
      o ano anterior corrige a duplicação da auxiliar em 2025 (BIJUPIRA jan–out/2025 R$ 36,90).
- [ ] Operação fora do escopo no corpo do pedido → 403; nenhuma → 422 (conferido no código,
      não na homologação).

- [x] Visão geral, todas as operações, 01–11/2026 × 01–11/2025: pago R$ 278,5 mi (+6,5% nas
      mesmas lojas), gasto a mais R$ 97,5 mi, 53,9% acima do melhor preço, 6,22% do faturamento;
      553 preços fora do padrão; Período anterior compara com 02–12/2025.
- [x] Visão geral sem rolagem lateral em 1440, 1280, 1024, 820, 768 e 390 px; no celular os
      cartões ficam um por linha e cada loja vira cartão com o gasto a mais e a porcentagem.

## 8. Fora de escopo

As abas 5 a 9; gravar ou editar o plano; corrigir dados do DW.

## 9. Métricas / Telemetria

Sem telemetria própria (o portal registra o acesso à tela).

## 10. Riscos e mitigações

- **Total gasto igual ao Superset** (≈ metade da soma do que foi pago): decisão do
  usuário em 30/11/2026; **revogada em 03/12/2026** — sai no redesenho das abas
  (docs/conceito.md §22), que ainda está em andamento.
- **Preços fora do padrão** (preço de outra unidade): entram na conta como vêm (decisão do usuário,
  03/12/2026) e podem virar o “menor preço da rede”, aumentando o gasto a mais (~R$ 27 mi em
  01–10/2026). Mitigação: aviso, lista e planilha na Visão geral, para corrigir na origem.
- **Redesenho em andamento** (03/12/2026): as abas Plano de preço, Comparativos e Por item ainda
  não existem; até lá, as 9 abas antigas ficam no trilho ao lado da Visão geral.
- **Fonte oficial** (desde 01/12/2026): o módulo lê o schema `plano_preco` e o faturamento do
  `plano_conta` (não mais a auxiliar do Superset). O usuário do banco em produção precisa de
  `SELECT` nessas tabelas (INTEGRATION §2.1) — sem ele, toda aba responde com erro do banco.
- **Q-01 aberto** (SDK): célula fixada da `linhaFixa` por baixo das outras ao rolar para o
  lado — contornado no módulo.
- **Q-02 aberto** (SDK): barras de rolagem do `DataReport` sem o estilo do SDK — contornado com
  a `ROLAGEM_FINA`.
- **Checkbox do SDK com "−" desfaz o próprio clique** (Selecionar todas, grupos por estado e
  região): questionamento Q-05 do módulo `dashboard-plano-adega`, aberto; contornado no painel
  das operações — conferir ao subir o SDK.
- **Escopo por operação**: cada pessoa vê só as operações do seu acesso; o **menor preço** do
  gasto a mais continua o da rede inteira (o valor aparece só dentro da conta, não por loja).
- **Operação × plano**: pela `loc_ref` do plano, igual à ref da operação (docs/conceito.md §20).
  Um plano com `loc_ref` que não exista no cadastro só entra nas referências da rede.

## 11. Dependências

### Outros módulos do GIA

Nenhum (componentes `Dica` e `MensagemErro` copiados das referências do workspace).

### Serviços externos

DW (Postgres), leitura dos schemas `plano_preco` (planos, resumo, indices) e `plano_conta`
(planos, resumo — o faturamento).

### Decisões pendentes

- Público das permissões (quem usa).

## 12. Insumo pra FAQ (obrigatório)

Período e Pesquisar; abas; a Visão geral (os 4 números, Comparar com, preços fora do padrão,
evolução, composição, lojas); a árvore (abrir/fechar, presa no topo, ordenar dentro da
categoria, busca); as colunas e as contas (preço médio simples, total gasto com zeros);
itens das lojas Vasto; Exportar; celular.

## 13. Insumo pra Tour (obrigatório)

Filtros (período) → Pesquisar → abas → Visão geral (cartões, evolução, composição, lojas) → tabela → ações (busca, Fechar todas, Exportar).

## 14. Histórico

### 2026-11-30 — v1.0 inicial

Plano Consolidado (aba 1 de 9) e Plano Individual (aba 2), a partir das queries do Superset.
O gasto a mais sobre faturamento foi corrigido: a conta do Superset dava ~−0,18% todo mês
(menor preço zero, sinal trocado, faturamento somado 101 vezes); ver
`docs/gasto-a-mais-correcao.md`.

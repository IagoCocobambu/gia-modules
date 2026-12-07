# Dashboard de Preço

Módulo do portal GIA (`dashboard-preco`, menu **Dashboards › Planos › Dashboard de Preço**): os preços de
compra dos itens do plano nas operações do acesso de cada pessoa (campo **Operações**, ao lado do
período). Uma página só, o **painel de cartões** no modelo do Dashboard de Contas: cada cartão
mostra o resumo e expande em tela cheia com o gráfico e a tabela completa (`DataReport`). Só
leitura. Dados do DW (schema oficial `plano_preco` e o faturamento do `plano_conta`).

- Conceito e decisões: `docs/conceito.md` (no repositório; não vai no pacote)
- Requisitos: [`PRD.md`](PRD.md) · Handoff: [`INTEGRATION.md`](INTEGRATION.md)

## Desenvolver

```bash
npm install
npm run dev        # gia dev — http://localhost:6010
npm run validate   # gia validate — 0 erros antes de entregar
```

Copie o `.env.example` para `.env` e preencha a conexão de leitura do DW.

## Estrutura

| Arquivo                                                                                                         | O quê                                                                                    |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/views/DashboardPrecoView.tsx`                                                                              | a tela: barra de filtros e o painel                                                      |
| `src/components/FiltrosBar.tsx`, `EscolhaDeOperacoes.tsx`                                                       | período, operações e Pesquisar (padrões 1, 8 e 19)                                       |
| `src/components/AbaVisaoGeral.tsx` + `src/visao-geral.ts`                                                       | o painel (números, evolução, composição, lojas, consumo, fora do padrão)                 |
| `src/components/CartaoPainel.tsx`, `TabelaDoCartao.tsx`                                                         | o cartão que expande em tela cheia com o `DataReport`                                    |
| `src/components/CartaoPrecoNasLojas.tsx`, `CartaoItemMesAMes.tsx`, `CartaoConsumo.tsx`                          | os cartões com seletor de item                                                           |
| `src/colunas-do-painel.tsx`                                                                                     | os campos das tabelas dos cartões (coluna do `DataReport` e do Excel)                    |
| `src/components/TabelaEmArvore.tsx`, `src/arvore.ts`, `src/seletor-por-categoria.tsx`                           | a tabela em árvore (categoria → item, loja → categoria → item) e o seletor por categoria |
| `src/components/TabelaMesAMes.tsx`                                                                              | a tabela da Evolução com o botão Geral / Por loja (árvore loja → mês)                    |
| `src/server/visao-geral.ts`, `grafico-lojas.ts`, `item-meses.ts`, `consumo.ts`, `por-indice.ts`, `operacoes.ts` | os handlers (DW e escopo do usuário)                                                     |
| `src/exportar.ts`                                                                                               | o Excel do painel e o das tabelas dos cartões                                            |
| `src/components/graficos/`, `src/graficos.ts`, `src/formato.ts`                                                 | cópias do `dashboard-contas` (padrão 16), sem alteração — menos o `BarrasEmpilhadas`     |
| `src/components/graficos/BarrasEmpilhadas.tsx`                                                                  | do módulo (não é cópia): barras com o pago dividido em partes (Gasto por categoria)      |
| `src/hooks/use-largura-area.ts`                                                                                 | largura da área (padrão 19)                                                              |
| `src/components/Dica.tsx`, `MensagemErro.tsx`                                                                   | cópias do workspace (padrões 2, 11 e 16), sem alteração                                  |

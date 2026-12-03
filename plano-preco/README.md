# Plano de Preço

Módulo do portal GIA (`plano-preco`, menu **Dashboards › Planos › Plano de Preço**): os preços de
compra dos itens do plano nas operações do acesso de cada pessoa (campo **Operações**, ao lado do
período, vale para todas as abas). Na 0.1.0, a **Visão geral** (a tela abre nela; começo do redesenho no modelo do Dashboard de Contas) e as abas Plano Consolidado, Plano Individual, Gasto
vs. Faturamento, Plano Comparativo, Análise de Consumo, Análise Marcas, os Gráficos
Comparativos (Lojas e Meses) e a Tabela Comparativa — as 9 abas. Só leitura. Dados do DW (schema oficial
`plano_preco` e o faturamento do `plano_conta`).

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

| Arquivo                                                                                                                           | O quê                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `src/server/consolidado.ts`                                                                                                       | o consolidado da rede no período, um item por linha                   |
| `src/server/comparativo.ts`, `comparativo-lojas.ts`                                                                               | o comparativo por ano e por loja                                      |
| `src/components/AbaComparativo.tsx`, `ComparativoAno.tsx`, `ComparativoLojas.tsx`, `PecasDaArvore.tsx`, `src/hooks/use-arvore.ts` | a aba Plano Comparativo e a árvore por categoria dela                 |
| `src/server/gasto-faturamento.ts`                                                                                                 | por loja e mês: gasto a mais, gasto total e faturamento               |
| `src/components/AbaGastoFaturamento.tsx`                                                                                          | a aba Gasto vs. Faturamento                                           |
| `src/server/individual.ts`                                                                                                        | a rede mês a mês e o gasto a mais sobre faturamento                   |
| `src/components/AbaIndividual.tsx`                                                                                                | a aba Plano Individual (indicadores + tabela por medida)              |
| `src/components/BarraIndicadores.tsx`, `Recolhivel.tsx`, `src/hooks/use-medidas-tela.ts`                                          | cópias do workspace (padrões 3 e 10), sem alteração                   |
| `src/views/PlanoPrecoView.tsx`                                                                                                    | a tela                                                                |
| `src/components/FiltrosBar.tsx`                                                                                                   | período e Pesquisar (padrões 1, 8 e 19)                               |
| `src/components/AbaVisaoGeral.tsx` + `src/visao-geral.ts`                                                                         | a Visão geral (cartões, evolução, composição, lojas) e as contas dela |
| `src/components/AbasDoPlano.tsx`                                                                                                  | as 9 abas (`Tabs` na `ScrollTrack` do SDK)                            |
| `src/components/TabelaConsolidado.tsx`                                                                                            | a árvore por categoria no `DataReport`                                |
| `src/hooks/use-largura-area.ts`                                                                                                   | largura da área (padrão 19)                                           |
| `src/components/Dica.tsx`, `MensagemErro.tsx`                                                                                     | cópias do workspace (padrões 2, 11 e 16), sem alteração               |
| `src/exportar.ts`                                                                                                                 | o Excel                                                               |

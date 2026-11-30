# Plano de Preço

Módulo do portal GIA (`plano-preco`, menu **Dashboards › Planos › Plano de Preço**): os preços de
compra dos itens do plano em toda a rede. Na 0.1.0, a aba **Plano Consolidado** — melhor e pior
preço de cada item com a loja e o mês, preço médio, quantidade e total gasto, por categoria. Só
leitura. Dados do DW (`planos_superset.fato_plano_precos_mat`).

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

| Arquivo                                       | O quê                                                   |
| --------------------------------------------- | ------------------------------------------------------- |
| `src/server/consolidado.ts`                   | o consolidado da rede no período, um item por linha     |
| `src/views/PlanoPrecoView.tsx`                | a tela                                                  |
| `src/components/FiltrosBar.tsx`               | período e Pesquisar (padrões 1, 8 e 19)                 |
| `src/components/PeriodoComAtalhos.tsx`        | atalhos + De e Até (proposta C), só peças do SDK        |
| `src/components/AbasDoPlano.tsx`              | as 9 abas (`Tabs` do SDK)                               |
| `src/components/TabelaConsolidado.tsx`        | a árvore por categoria no `DataReport`                  |
| `src/hooks/use-largura-area.ts`               | largura da área (padrão 19)                             |
| `src/components/Dica.tsx`, `MensagemErro.tsx` | cópias do workspace (padrões 2, 11 e 16), sem alteração |
| `src/exportar.ts`                             | o Excel                                                 |

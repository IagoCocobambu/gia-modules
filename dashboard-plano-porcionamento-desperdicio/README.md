# Dashboards de Porcionamento e Desperdícios

Módulo GIA (`dashboard-plano-porcionamento-desperdicio`) — menu **Dashboards › Planos ›
Dashboards de Porcionamento e Desperdícios**. Mostra, por loja e por mês, o porcionamento das
proteínas (aproveitamento, rendimentos e preço real do Kg) e o desperdício (quantidade e R$),
lidos do DW. Só leitura.

- O que o módulo é e as regras: [`docs/conceito.md`](docs/conceito.md) e [`PRD.md`](PRD.md).
- Instalação (DW, permissões, menu): [`INTEGRATION.md`](INTEGRATION.md).
- Contexto para a IA: `AGENTS.md` (do módulo e da raiz do workspace).

## Desenvolver

```bash
npm install
cp .env.example .env   # GIA_SERVER_DATABASE_URL do DW (leitura)
npm run dev            # gia dev — http://localhost:6010
npm run validate       # gia validate
npm run pack           # gia pack — gera o .tgz (+ Edge Functions dos handlers)
```

## Peças

- `src/server/lojas.ts`, `porcionamento.ts`, `desperdicio.ts` — os handlers (uma visão por chamada);
  `visao-geral.ts` — os números e os cartões da Visão geral (período e comparação numa chamada);
  `comparativos.ts` — lojas × itens para as abas Comparativos e Por índice;
  `validacoes.ts` — os casos da aba Validações.
- `src/views/DashboardPlanoPorcionamentoDesperdicioView.tsx` — a tela: filtros e as abas Visão
  geral, Comparativos, Por índice e Validações.
- `src/components/AbaComparativos.tsx` (+ `src/comparativos.ts`, as contas, e
  `CartoesDoComparativo.tsx`, o resumo das colunas) — a grade das lojas lado a lado.
- `src/components/AbaPorIndice.tsx` (+ `src/por-indice.ts`, as contas) — o ranking das lojas em
  cada índice, com o gráfico ao lado.
- `src/components/AbaValidacoes.tsx` (+ `src/validacoes.ts`, as regras) — o mapa por mês e loja e a
  vista Cadastro.
- `src/components/AbaVisaoGeral.tsx` (+ `src/visao-geral.ts`, as contas) — números e cartões; cada
  cartão abre em tela cheia com `TabelaDaVisao.tsx` ou `TabelaPlana.tsx`.
- `src/components/TabelaPorConta.tsx` — a tabela por conta e item (cada conta abre e fecha) sobre o `DataReport`.
- `src/colunas.ts` — as colunas de cada visão; `src/helpers.ts` — contas e textos das dicas
  (os mesmos da FAQ).
- `src/exportar.ts` — o Excel das abas e dos cartões; `src/planilhas-da-visao.ts` — o que vai no Excel de
  cada cartão da Visão geral; `src/imagem-do-grafico.ts` — a imagem do desenho.

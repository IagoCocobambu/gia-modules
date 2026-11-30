# Changelog — Plano de Preço (`plano-preco`)

## 0.1.0 — 30/11/2026

Primeira versão, a partir do painel **Plano de Preços** do Superset sobre
`planos_superset.fato_plano_precos_mat`.

- **Seletor de período com atalhos (30/11/2026)**: proposta C de
  `docs/artefatos/periodo-propostas.html` — Este ano, Últimos 3 meses e Último mês
  (`SegmentedControl` do SDK), que terminam no mês anterior ao corrente, e os meses De e Até
  (`DatePicker` de mês do SDK, sem setas). Substitui o `SeletorDeCompetencia` (~610 px, oito
  setas). A tela abre em Este ano.
- As 9 abas do painel no trilho de `Tabs` do SDK, abaixo dos filtros; só o **Plano
  Consolidado** com conteúdo (as outras, “em breve”).
- **Plano Consolidado**: período por intervalo de meses; árvore por categoria no
  `DataReport` (proposta A de `docs/artefatos/categorias-propostas.html`) com o total gasto
  e o número de itens da categoria, presa no topo ao rolar; Abrir/Fechar todas; ordenação
  dentro da categoria; busca; Excel.
- Diferenças em relação à query do Superset: um item por número + descrição (as lojas Vasto
  não se misturam com as CB); loja **e mês** do melhor e do pior preço; a query corrigida
  para o Postgres (`ELEMENT_AT` do Trino) em `docs/dados/`.
- Preço médio (média simples) e total gasto (média com zeros × quantidade) iguais ao
  Superset, por decisão do usuário.

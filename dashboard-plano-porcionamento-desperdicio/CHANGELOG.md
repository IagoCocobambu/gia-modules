# Changelog — Dashboards de Porcionamento e Desperdícios (`dashboard-plano-porcionamento-desperdicio`)

## 0.1.0 — 11/12/2026

Primeira versão: migração do painel **Plano de Porcionamento e Desperdícios** do Superset.

- **Dois planos, oito visões** (estrutura A): o plano (Porcionamento | Desperdícios) na barra de
  filtros e as quatro visões de cada um nas abas embaixo da tabela. Porcionamento: Plano
  Consolidado, Plano Individual (todos os atributos, mês a mês), Plano Comparativo (todos os atributos,
  loja a loja) e BD Porcionamento. Desperdícios: Plano Consolidado (menor, média e maior
  perda), Plano Individual, Comparativo Anos e Comparativo Lojas.
- **Filtros**: lojas (várias, por região) e **período** — um mês, ou de um mês até outro
  (`SeletorDeCompetencia` do SDK; pedido do usuário em 11/12/2026, no lugar do ano). A tela abre
  com as lojas do acesso e de janeiro até o mês atual, como os outros dashboards de plano; o
  Comparativo Anos mostra os mesmos meses do período em cada ano; trocar o plano ou a aba não pede nova consulta.
- **Contas corrigidas** em relação ao Superset (R1, R2, R6, R7, R8 do `docs/conceito.md`): % pela
  soma dos Kg ÷ liberado, Preço de Compra e Preço Real no lugar da coluna “R$”, valor do
  desperdício em todas as categorias, perdas no período e nas lojas da consulta.
- **Tabelas no formato do Superset** (pedido do usuário em 14/12/2026, para comparar os dados com o painel): Conta e Item
  em duas colunas fixas, uma linha por item, sem linha de total da conta; no Consolidado, os
  blocos % · Kg · R$; no Individual, todos os atributos de cada mês (sem o seletor de Medida); no
  Comparativo, todos os atributos de cada loja, com o nome inteiro dela; no BD, Loja, Mês, Conta, Item, Atributo, %, Kg, Liberado e
  os dois preços. Os números seguem R1 e R2.
- Tabela sobre o `DataReport`, com dica em cada título de coluna
  (padrão 25), Exportar em Excel pela permissão `.ler` (padrão 20) e `.ler-rede` para a rede
  inteira (padrão 24, pelo `hasPermission` — Q-03 do `acompanhamento-consumo`).
- Fonte: `planos_superset.fato_porcionamento_mat` e `fato_desperdicio_mat` no DW
  (`GIA_SERVER_DATABASE_URL`). Só leitura.
- SDK `@gia-cb/*` 0.1.0-alpha.74 (fixada).

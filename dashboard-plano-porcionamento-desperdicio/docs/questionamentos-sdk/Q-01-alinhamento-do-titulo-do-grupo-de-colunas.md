# Q-01 — Alinhar à esquerda o título do grupo de colunas no `DataReport`

|                    |                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Módulo             | `dashboard-plano-porcionamento-desperdicio` — Dashboards de Porcionamento e Desperdícios |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.74`                                                             |
| Data               | 14/12/2026                                                                               |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA                                            |
| Situação           | aberto (conferido na alpha.77 em 15/12/2026: continua centrado)                          |
| Bloqueia o módulo? | não — há solução provisória (seção 6)                                                    |

## 1. Contexto

O dashboard mostra o plano de porcionamento num `DataReport` com grupos de colunas
(`ColumnDef` com `columns`). No **Plano Individual**, cada mês é um grupo com 13 colunas
(percentuais, Kg e preços do Kg), no mesmo formato do painel que a tela substitui, para quem usa
comparar os números.

## 2. O que precisamos

Que o título do grupo (o mês) fique **à esquerda**, no começo das colunas dele. Hoje ele fica
centrado: sobre 13 colunas, o mês cai no meio do bloco, fora da tela até a pessoa rolar para o
lado. O padrão do workspace (padrão 21) pede todos os títulos de tabela à esquerda.

## 3. Onde procuramos

| Onde                                                          | O que encontramos                                                                                                  | Por que não serve                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `@gia-cb/ui` `0.1.0-alpha.74` — `dist/data-report/index.d.ts` | `DataReportProps` não tem prop de alinhamento de cabeçalho; `columnSeparators` só controla as linhas entre colunas | nada muda o alinhamento                                |
| HTML gerado pelo `DataReport`                                 | o `<th colspan>` do grupo leva `text-center` e o conteúdo vai num `div.inline-flex`                                | o `header` do grupo não consegue ocupar a largura toda |
| `dev-shell/docs/api-reference.md` e `conventions.md`          | nada sobre o alinhamento do cabeçalho de grupo                                                                     | —                                                      |
| Outros módulos do workspace                                   | `dashboard-preco` usa grupos com poucas colunas, onde o centro ainda fica visível                                  | o problema só aparece com grupos largos                |

## 4. Impacto

Em grupos largos o título do grupo some da tela, e a pessoa não sabe de que mês é a coluna que
está vendo sem rolar. Forçar o alinhamento com CSS por cima do componente quebraria quando o SDK
mudar o cabeçalho, e o padrão 21 do workspace não permite.

## 5. Propostas

- **A** — Título do grupo sempre à esquerda (`text-left`), como os títulos das colunas.
- **B** — Uma prop no `meta` da coluna de grupo (ex.: `meta: { alinhamento: 'esquerda' }`).
- **C** — Título do grupo `sticky` à esquerda dentro do `<th>`, para continuar visível enquanto a
  pessoa rola o bloco.

## 6. Solução provisória no módulo

Nenhuma: o título do grupo fica como o SDK entrega (centrado). A dica de cada coluna e o nome no
menu de colunas (`meta.label`, “jan/26 · Aproveitamento Global (%)”) dizem o mês. O ponto do
código está em `src/components/TabelaPorConta.tsx`, com comentário citando este Q-01. Trocar
depois custa uma linha (a prop, se for a proposta B).

## 7. Perguntas

1. O título do grupo de colunas do `DataReport` pode ficar à esquerda, como os das colunas? (sim /
   não / previsão)
2. Se sim, vale para todos (A) ou por prop (B)?
3. A proposta C (título preso à esquerda ao rolar) faz sentido para o portal?

## 8. Resposta

_(preencher quando a equipe responder: data, quem respondeu, decisão, versão do SDK que
resolve)_

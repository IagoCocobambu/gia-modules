# Q-01 — DataReport: a célula fixada da `linhaFixa` fica por baixo das outras ao rolar para o lado

|                    |                                               |
| ------------------ | --------------------------------------------- |
| Módulo             | `dashboard-preco` — Dashboard de Preço        |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                  |
| Data               | 30/11/2026                                    |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA |
| Situação           | respondido — corrigido na alpha.73            |
| Bloqueia o módulo? | não — há solução provisória (seção 6)         |

## 1. Contexto

A aba **Plano Consolidado** mostra uma árvore no `DataReport`: cada categoria é uma
linha-pai, presa no topo ao rolar (`linhaFixa` + `secaoDaLinha`), e a 1ª coluna (Item,
com o nome da categoria) é fixada à esquerda (`columnPinning: { left: ['item'] }`). A
tabela tem 8 colunas e, em monitor de até 1440 px, a pessoa rola para o lado para ver o
**Total gasto**.

## 2. O que precisamos

Que a célula da coluna fixada continue à vista na linha fixa quando a tabela rola para
o lado, como acontece nas linhas comuns.

## 3. Onde procuramos

| Onde                                                                                                         | O que encontramos                                                                                                                                                                                                                                                                                                                                                                                      | Por que não serve                                                             |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.72` — `dist/data-report/index.d.ts` (`linhaFixa`, `secaoDaLinha`, `columnPinning`) | A doc da `linhaFixa` diz que ela fixa “célula por célula, como o cabeçalho”, mas não fala da combinação com coluna fixada.                                                                                                                                                                                                                                                                             | —                                                                             |
| A tela, no `gia dev` (Chromium)                                                                              | Na linha fixa, **todas** as células recebem `position: sticky; top: 41px` e a classe `z-[15]`; a célula fixada recebe também `left: 0`, com o **mesmo** `z-[15]`. Com a mesma camada, as células seguintes (que vêm depois no DOM) passam por cima dela ao rolar para o lado, e o nome da categoria some. Nas linhas comuns, a célula fixada tem `z-10` e as outras não têm camada, por isso funciona. | É comportamento do componente; o módulo não tem prop para a camada da célula. |
| Outros módulos do workspace                                                                                  | Ninguém usa `linhaFixa` com `columnPinning` (o `dashboard-contas` monta a árvore sem `linhaFixa`).                                                                                                                                                                                                                                                                                                     | —                                                                             |

## 4. Impacto

Qualquer tela com `linhaFixa` e coluna fixada perde o rótulo da linha fixa ao rolar para
o lado — justamente a linha que existe para dizer “de quem” são as linhas de baixo.

## 5. Propostas

- **A** — Na linha fixa, a célula de coluna fixada recebe uma camada acima das outras
  (ex.: `z-[16]`, abaixo do cabeçalho), como o cabeçalho já faz com a coluna fixada.
- **B** — Uma prop para a classe da célula por linha e coluna (mais genérica; resolve
  este caso e outros de estilo).

## 6. Solução provisória no módulo

`src/components/TabelaConsolidado.tsx`: o `rowClassName` da linha da categoria leva
`[&>td:first-child]:!z-[16]` (a 1ª célula é a coluna fixada). Funciona porque a coluna
fixada é a 1ª; trocar é apagar a classe quando o SDK corrigir.

## 7. Perguntas

1. É um defeito a corrigir no `DataReport` (proposta **A**)? (sim / não / previsão)
2. Até lá, a solução provisória (seção 6) é aceitável?

## 8. Resposta

- **Data**: 09/12/2026, devolutiva da equipe do SDK.
- **Decisão**: defeito corrigido no SDK **0.1.0-alpha.73** (publicada; a mais nova é a alpha.74). A célula fixada da linha fixa ganhou um degrau a mais de sobreposição no próprio `DataReport` (proposta **A**).
  No portal a correção já vale, porque a `@gia-cb/ui` é a do portal.
- **No módulo**: O `[&>td:first-child]:!z-[16]` saiu do `rowClassName` em `AbaComparativos.tsx` e `TabelaEmArvore.tsx` na 0.1.1 do módulo, que passou para a alpha.74.

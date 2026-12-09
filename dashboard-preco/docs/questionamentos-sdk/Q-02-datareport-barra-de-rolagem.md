# Q-02 — DataReport: barras de rolagem do corpo da tabela sem o estilo do SDK

|                    |                                               |
| ------------------ | --------------------------------------------- |
| Módulo             | `dashboard-preco` — Dashboard de Preço        |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                  |
| Data               | 30/11/2026                                    |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA |
| Situação           | respondido — corrigido na alpha.73            |
| Bloqueia o módulo? | não — há solução provisória (seção 6)         |

## 1. Contexto

A tabela do Plano Consolidado (`DataReport`) rola por dentro nas duas direções: 127 linhas e
8 colunas que não cabem em monitor de até 1440 px. O corpo que rola mostra a barra de rolagem
do navegador — no Windows, grossa e com as setinhas ▲▼◀▶ —, que destoa do resto do portal.

## 2. O que precisamos

Que a área que rola dentro do `DataReport` tenha a barra de rolagem do design system, igual em
todos os módulos, sem cada um escrever o seu CSS.

## 3. Onde procuramos

| Onde                                              | O que encontramos                                                                                                                                                                                                                                                    | Por que não serve                                                                                                                                                                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.72` — `dist/styles.css` | A classe `.custom-scrollbar` (8 px, trilho transparente, barra na cor `--color-border`, `--color-muted-foreground` ao passar o mouse) e a `.no-scrollbar`.                                                                                                           | A `custom-scrollbar` vale só no elemento que tem a classe; o `DataReport` não a põe no corpo da tabela (o SDK a usa no `SearchableSelect` e no `DatePicker`). Não tem regra para Firefox (`scrollbar-width`) nem esconde as setas. |
| `@gia-cb/ui` — `dist/data-report/index.d.ts`      | `className` (vai no card), `maxBodyHeight`, `fillHeight`.                                                                                                                                                                                                            | Nenhuma prop põe classe no elemento que rola.                                                                                                                                                                                      |
| `dev-shell/docs/*.md`                             | Nada sobre barra de rolagem.                                                                                                                                                                                                                                         | —                                                                                                                                                                                                                                  |
| Outros módulos do workspace                       | Dois estilos copiados de módulo em módulo, por seletor no contêiner da tela: `SCROLLBAR_ELEGANTE` (Fechamento Maestro, iFood Diário e Mensal, 99Food Mensal, Reports Maestro, Dashboard Simphony, Pagamento eCheck) e `ROLAGEM_FINA` (Plano de Adega, sem as setas). | É a mesma necessidade resolvida 8 vezes, com dois desenhos diferentes.                                                                                                                                                             |

## 4. Impacto

Cada módulo copia um bloco de ~14 classes arbitrárias (`[&_*::-webkit-scrollbar]…`) para o
contêiner da tela, e o portal fica com barras diferentes de uma tela para outra.

## 5. Propostas

- **A** — O `DataReport` (e as outras áreas que rolam no SDK) usa a `custom-scrollbar` no
  elemento que rola, com o equivalente do Firefox e sem as setas.
- **B** — Uma classe utilitária no `styles.css` que vale para os descendentes (ex.:
  `.rolagem-fina *`), para o módulo pôr no contêiner da tela.

## 6. Solução provisória no módulo

`src/helpers.ts` (`ROLAGEM_FINA`, cópia da do Plano de Adega, escolhida pelo usuário em
30/11/2026), aplicada no `WidthFrame` da tela em `src/views/DashboardPrecoView.tsx`. Trocar é
apagar a constante e a classe quando o SDK tiver A ou B.

## 7. Perguntas

1. O `DataReport` vai ter a barra de rolagem do design system (proposta **A**)? (sim / não /
   previsão)
2. Se não, o SDK aceita uma classe para os descendentes (proposta **B**)?
3. Qual desenho vale para o portal: o da `custom-scrollbar` (8 px) ou um mais fino?

## 8. Resposta

- **Data**: 09/12/2026, devolutiva da equipe do SDK.
- **Decisão**: defeito corrigido no SDK **0.1.0-alpha.73** (publicada; a mais nova é a alpha.74). O corpo da tabela (e a lista de cards no celular) passou a usar a `custom-scrollbar` do design system.
  No portal a correção já vale, porque a `@gia-cb/ui` é a do portal.
- **No módulo**: A `ROLAGEM_FINA` saiu do `WidthFrame` (e de `helpers.ts`) na 0.1.1 do módulo, que passou para a alpha.74 — escolha do usuário em 09/12/2026, depois de ver os prints da barra atual e da do SDK.

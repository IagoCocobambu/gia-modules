# Q-03 — `custom-scrollbar`: o canto entre as duas barras fica branco no tema escuro

|                    |                                               |
| ------------------ | --------------------------------------------- |
| Módulo             | `dashboard-preco` — Dashboard de Preço        |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.74`                  |
| Data               | 10/12/2026                                    |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA |
| Situação           | aberto                                        |
| Bloqueia o módulo? | não — há solução provisória (seção 6)         |

## 1. Contexto

Seguimento do Q-02 (respondido na alpha.73). O módulo subiu para a alpha.74 e tirou o
próprio estilo de barra (`ROLAGEM_FINA`): o corpo do `DataReport` agora usa a
`custom-scrollbar` do SDK. Na aba Comparativos e na árvore do cartão Gasto por categoria, a
tabela rola nas duas direções. No **tema escuro**, onde a barra vertical encontra a
horizontal, aparece um **quadrado branco de 8×8 px**, no computador e no celular (emulado
no `gia dev`). No tema claro ele existe, mas fica branco sobre branco.

## 2. O que precisamos

Que o canto entre as duas barras tenha a cor do fundo (ou seja transparente) nos dois
temas, como o trilho da `custom-scrollbar` já é.

## 3. Onde procuramos

| Onde                                                        | O que encontramos                                                                                                                                                                                   | Por que não serve                                                                                                                 |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.74` — `dist/styles.css`           | `.custom-scrollbar` define `::-webkit-scrollbar` (8 px), `::-webkit-scrollbar-track` (transparente) e `::-webkit-scrollbar-thumb` (`--color-border`, `--color-muted-foreground` ao passar o mouse). | Não há regra para `::-webkit-scrollbar-corner`. Com a barra estilizada, o navegador pinta o canto com a cor padrão dele (branco). |
| `@gia-cb/ui` `0.1.0-alpha.74` — `dist/data-report/*.js`     | O corpo da tabela é `custom-scrollbar overflow-auto overscroll-x-contain` (e a lista de cards no celular, `custom-scrollbar overflow-auto @3xl:hidden`).                                            | É a correção do Q-02; o canto vem junto.                                                                                          |
| `dev-shell/docs/*.md`                                       | Nada sobre barra de rolagem.                                                                                                                                                                        | —                                                                                                                                 |
| Outros módulos do workspace (`*/docs/questionamentos-sdk/`) | Ninguém perguntou sobre o canto. Os estilos próprios dos módulos (`ROLAGEM_FINA`, Plano de Adega) já deixavam o canto transparente.                                                                 | —                                                                                                                                 |

Medido no `gia dev` (Chromium 131): no elemento que rola, `offsetWidth − clientWidth = 8` e
`offsetHeight − clientHeight = 8`; o quadrado fica no canto inferior direito da tabela.

## 4. Impacto

Todo `DataReport` que rola nas duas direções mostra o quadrado branco no tema escuro, em
qualquer módulo na alpha.73 ou mais nova (no portal já vale, porque a `@gia-cb/ui` é a do
portal). Em celular com barra sobreposta (sem trilho) o canto em geral não aparece; no
computador, sim.

## 5. Propostas

- **A** — Acrescentar ao `styles.css`:
  `.custom-scrollbar::-webkit-scrollbar-corner { background: transparent; }`
  (vale para todo componente do SDK que usa a classe).
- **B** — Pintar o canto com o fundo do tema (`var(--color-surface)`), se o transparente
  deixar aparecer algo por baixo em algum componente.

## 6. Solução provisória no módulo

`src/views/DashboardPrecoView.tsx`: o `WidthFrame` da tela leva
`[&_*::-webkit-scrollbar-corner]:bg-transparent` (a mesma regra que a `ROLAGEM_FINA` tinha
para o canto), escolha do usuário em 10/12/2026. Trocar é apagar a classe quando o SDK
pintar o canto.

## 7. Perguntas

1. A `custom-scrollbar` vai pintar o canto (proposta **A** ou **B**)? (sim / não / previsão)
2. Até lá, a solução provisória (seção 6) é aceitável?

## 8. Resposta

_(preencher quando a equipe responder: data, quem respondeu, decisão, versão do SDK que
resolve)_

# Q-06 — `FormModal` aberto sobre um `Modal`: o formulário não recebe clique

|                    |                                                      |
| ------------------ | ---------------------------------------------------- |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.74`                         |
| Data               | 11/12/2026                                           |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA        |
| Situação           | aberto                                               |
| Bloqueia o módulo? | não — há solução provisória (seção 6)                |

## 1. Contexto

A aba Diário tem o botão **Trocas de medidor**, que abre um `Modal` com a lista das trocas da
loja. O botão **Registrar troca** (e o **Editar** de cada linha) abre um `FormModal` com o
formulário, por cima da lista.

Com os dois abertos, **nenhum campo do formulário recebe o clique**: o seletor de utilidade não
abre, os campos de leitura não ganham o foco. O clique atravessa o formulário e cai na lista,
atrás dele. Achado no teste do usuário em 11/12/2026.

## 2. O que precisamos

Abrir um formulário (`FormModal`) a partir de um diálogo (`Modal`) e continuar vendo o diálogo
atrás, com o formulário funcionando: o caso “lista num diálogo → editar um item”.

## 3. Onde procuramos

| Onde                                                                   | O que encontramos                                                                                   | Por que não serve                                                    |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.74` — `Modal`                                | Radix Dialog modal: enquanto aberto, `pointer-events: none` no `body` e foco preso no conteúdo dele | o `FormModal` não faz parte da árvore do Radix, então herda o `none` |
| `@gia-cb/ui` — `FormModal`                                             | `createPortal` próprio no `body` (camada `z-65`), sem Radix                                         | fica fora do conteúdo do `Modal`: sem clique e fora da trava de foco |
| `dev-shell/docs/api-reference.md` (tabela de componentes, `FormModal`) | “Renderiza via portal”, sem `open`/`onOpenChange`                                                   | nada sobre abrir sobre um `Modal`                                    |
| `dev-shell/docs/conventions.md`                                        | nada sobre diálogos empilhados                                                                      | —                                                                    |
| Workspace — `*/docs/questionamentos-sdk/`                              | nenhum questionamento sobre `FormModal` ou diálogo empilhado                                        | —                                                                    |

`Modal` sobre `Modal` (e `ConfirmDialog` sobre `Modal`) funciona, porque o Radix empilha os
seus próprios diálogos. O problema é só misturar o `FormModal` com um diálogo do Radix aberto.

## 4. Impacto

- Formulário que parece normal, mas não aceita clique nem toque: o usuário acha que o campo
  está desabilitado.
- Nem o `gia validate` nem o TypeScript pegam: só aparece usando a tela.
- Cada módulo com “lista num diálogo → editar” vai contornar de um jeito.

## 5. Propostas

1. O `FormModal` passar a usar o Radix Dialog (como o `Modal`): empilha com qualquer diálogo do
   SDK, com foco e `Esc` certos.
2. Ou: um aviso na doc do `FormModal` (“não abra sobre um `Modal`; use `Modal` com `<form>`”) e
   um exemplo de formulário dentro do `Modal`.

## 6. Solução provisória no módulo

`src/components/TrocasDialog.tsx`: o `Modal` da lista fica com `open={open && editando === null}`
— enquanto o formulário está aberto, a lista sai da tela; ao salvar ou cancelar, ela volta (com
a troca nova). O comentário no código aponta para este arquivo. Se o SDK resolver (proposta 1),
o módulo volta a deixar a lista aberta atrás do formulário na versão seguinte.

## 7. Perguntas

1. O `FormModal` pode passar a empilhar com o `Modal` (proposta 1)? Em que versão?
2. Se não, qual é o jeito recomendado de abrir um formulário a partir de um diálogo do SDK?
3. A solução da seção 6 (esconder o diálogo de trás) é aceitável enquanto isso?

## 8. Resposta

_(aguardando)_

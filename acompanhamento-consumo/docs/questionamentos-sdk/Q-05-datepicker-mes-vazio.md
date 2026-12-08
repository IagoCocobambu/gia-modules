# Q-05 — `DatePicker` no modo mês: campo vazio aparece como o mês atual

|                    |                                                                         |
| ------------------ | ----------------------------------------------------------------------- |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo                    |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                                            |
| Data               | 08/12/2026                                                              |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA                           |
| Situação           | aberto                                                                  |
| Bloqueia o módulo? | não — há solução provisória (seção 6)                                   |

## 1. Contexto

No assistente de faturas (Q-04), a IA preenche o **mês de pagamento** e o **mês de referência**
de cada fatura. Quando ela não lê um deles, o campo fica **vazio** e a pessoa tem de escolher o
mês. O mesmo vale no formulário da conta, para o mês de referência de cada utilidade.

O `DatePicker` com `mode="month"` mostra o **mês atual** quando `value` é `''` (ex.: “Dez/26”),
e o rótulo acessível vira “Selecionar mês — atual Dez/26”. Na tela, o campo parece preenchido,
com o aviso “Preencha.” embaixo; a pessoa acha que o mês foi lido e não entende por que o
**Confirmar** não liga.

## 2. O que precisamos

Que o modo mês mostre o campo **vazio** quando não há valor: um texto de exemplo (como o
`placeholder` do modo data) e as setas desligadas ou partindo do mês atual só depois da escolha.

## 3. Onde procuramos

| Onde                                                                   | O que encontramos                                                                      | Por que não serve                                       |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.72` — `dist/date-picker/index.d.ts`          | `MonthModeProps`: `value`, `onChange`, `size`, `controls`, `defaultOpen`, `min`, `max` | sem `placeholder`; o modo data tem                      |
| `@gia-cb/ui` — implementação do `MonthMode`                            | sem `value` válido, o rótulo usa `new Date()` (mês atual)                              | o vazio não aparece                                     |
| `dev-shell/docs/conventions.md` e `api-reference.md`                   | nada sobre mês vazio                                                                   | —                                                       |
| Workspace — `dashboard-plano-adega/docs/questionamentos-sdk/Q-02-…`    | questionamento sobre os meses permitidos no `DatePicker`                               | outro tema (meses habilitados), não o campo vazio       |

## 4. Impacto

- Campo obrigatório vazio parece preenchido; a pessoa não vê o que falta.
- Leitor de tela anuncia um mês que não foi escolhido.
- Cada módulo com mês opcional vai contornar de um jeito.

## 5. Propostas

1. `placeholder?: string` no `MonthModeProps` (ex.: “Escolher o mês”): sem `value`, o rótulo
   mostra o texto em cinza e o `aria-label` diz que nenhum mês foi escolhido.
2. Sem `value`, as setas `‹ ›` ficam desligadas (ou a primeira seta escolhe o mês atual).

## 6. Solução provisória no módulo

`src/components/SeletorMes.tsx`: com `value` vazio, um botão **Escolher o mês** (mesma altura e
borda do controle, borda de erro quando `invalid`); o clique troca pelo `DatePicker` do SDK com
`defaultOpen`. Fechado sem escolher, volta o botão (o módulo observa o `data-state` do gatilho
da grade, porque o `DatePicker` não expõe `onOpenChange`). Com valor, é o `DatePicker` como o
SDK entrega. Se o SDK der o `placeholder`, o módulo apaga o `SeletorMes` na versão seguinte.

## 7. Perguntas

1. O modo mês pode ganhar `placeholder` (proposta 1)? Em que versão?
2. Enquanto isso, a solução da seção 6 é aceitável, ou há outro jeito recomendado de mostrar um
   mês vazio?
3. O `DatePicker` pode expor `onOpenChange` (o módulo hoje observa o `data-state` do gatilho)?

## 8. Resposta

_(em aberto)_

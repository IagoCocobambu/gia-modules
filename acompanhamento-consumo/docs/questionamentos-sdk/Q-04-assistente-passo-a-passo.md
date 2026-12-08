# Q-04 — Assistente passo a passo (etapas) e prévia do arquivo enviado

|                    |                                                                                  |
| ------------------ | -------------------------------------------------------------------------------- |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo                             |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                                                     |
| Data               | 08/12/2026                                                                       |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA                                    |
| Situação           | aberto                                                                           |
| Bloqueia o módulo? | não — há solução provisória (seção 6), com o visual escolhido pelo usuário (B)  |

## 1. Contexto

Na aba **Valores de conta**, a pessoa envia várias faturas de uma vez (PDF ou foto). Uma IA
lê cada uma e preenche os campos (Q-02). A pessoa **confere uma fatura por tela**, sem
rolar: a fatura fica ao lado dos campos, e uma seta leva à próxima. Marcas de **etapas**
mostram quantos passos são e quais já foram conferidos. O último passo, **Revisar e
enviar**, junta tudo e grava de uma vez.

O visual foi escolhido pelo usuário entre cinco propostas
(`docs/artefatos/assistente-faturas-propostas.html`, proposta **B**). As etapas são bolinhas
numeradas no rodapé, entre o **Anterior** e o **Confirmar e próxima**, com a cor do estado
de cada passo:

- conferido;
- pronto para conferir;
- falta campo;
- a IA não leu;
- a IA ainda está lendo.

## 2. O que precisamos

1. Um componente de **etapas** (stepper), com:
   - um item por passo e o passo atual marcado (`aria-current="step"`);
   - um estado por passo (concluído, pendente, com aviso, com erro, carregando);
   - clique para ir a um passo;
   - quebra de linha (ou outro recurso) para muitos passos — 30 ou mais faturas.
2. Um **assistente em modal** (wizard), ou a orientação de compor o `Modal` com o
   componente de etapas: corpo de altura fixa, rodapé com Anterior, as etapas e a ação do
   passo.
3. Uma **prévia de arquivo** escolhido pelo usuário (PDF e imagem), dentro da tela, com o que
   fazer quando o navegador não mostra PDF embutido.

## 3. Onde procuramos

| Onde                                                                | O que encontramos                                                                                    | Por que não serve                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@gia-cb/ui` `0.1.0-alpha.72` — `dist/index.d.ts` (todos os exports) | nenhum `Stepper`, `Steps`, `Wizard` ou equivalente                                                   | —                                                                                                   |
| `@gia-cb/ui` — `Modal` (`size="2xl"` = `md:max-w-5xl`, tela cheia < md) | o contêiner do assistente                                                                            | serve como contêiner; falta a peça das etapas                                                       |
| `@gia-cb/ui` — `GridTabsBar`, `SubTabsBar`, `Tabs`, `SegmentedControl` | navegação entre abas                                                                                 | aba não tem estado de passo (concluído, aviso, erro) nem a ideia de “próximo”                       |
| `@gia-cb/ui` — `ImportPreviewModal`                                 | prévia de importação de planilha, com abas de destino                                                | é de linhas de planilha; não tem passos nem prévia de arquivo                                       |
| `dev-shell/docs/conventions.md` e `api-reference.md`                | nada sobre assistente passo a passo nem prévia de arquivo                                            | —                                                                                                   |
| Workspace — `plano-adega-r7/src/components/Stepper.tsx`             | etapas próprias daquele módulo                                                                       | quatro etapas fixas, sem estado por passo; não é reaproveitável como está                           |

## 4. Impacto

- O módulo criou o `EtapasFaturas` (bolinhas) e o `PreviaFatura` (PDF em `<iframe>`, imagem
  em `<img>`, a partir de `URL.createObjectURL`). Outros módulos que precisarem de um
  assistente vão criar o seu, cada um de um jeito.
- A prévia do PDF depende do navegador: no Chrome do Android, o PDF embutido não aparece. O
  módulo mostra **Abrir a fatura** quando `navigator.pdfViewerEnabled` é `false`.
- Não sabemos se a política de segurança (CSP) do portal em produção permite `blob:` em
  `frame-src` e `img-src`. Se não permitir, a prévia fica em branco (o botão **Abrir em outra
  aba** continua funcionando).
- O `Modal` é sempre de vidro (`glass-modal`, fundo de 18–20% de opacidade). Uma janela de erro
  aberta por cima do assistente deixava a fatura (PDF) de trás aparecer através da mensagem, e
  o usuário pediu fundo sólido para toda janela de alerta aberta por cima da fatura. O
  `ConfirmDialog` não recebe `className`, e o `Modal` dos detalhes técnicos fica dentro de um
  componente copiado entre módulos (que não pode ser alterado).

## 5. Propostas

1. Um `Stepper` no `@gia-cb/ui` com `passos: { rotulo, estado }[]`, `atual` e `onIr`. Teria
   duas formas: bolinhas numeradas (compacta) e com rótulo, e quebra ou rolagem para muitos
   passos.
2. Um `WizardModal` (ou um exemplo na doc) que componha `Modal` + `Stepper` + rodapé padrão.
3. Um `PreviaDeArquivo` (PDF e imagem) com o plano B do celular, e a confirmação da CSP do
   portal para `blob:`.
4. Uma variante sólida no `Modal` e no `ConfirmDialog` (ex.: `surface="solida"`), para janela
   aberta por cima de outra com conteúdo carregado (PDF, imagem, grade).

## 6. Solução provisória no módulo

- `src/components/EtapasFaturas.tsx`: bolinhas numeradas, cor do estado por token, `Dica`
  só com mouse (padrão 2), `aria-label` com o nome e o estado de cada passo.
- `src/components/PreviaFatura.tsx`: `<iframe>` para PDF (aberto com `#navpanes=0&view=FitH`),
  `<img>` para foto, **Tela cheia** (Fullscreen API na prévia, só onde
  `document.fullscreenEnabled`), **Abrir em outra aba** sempre à vista e **Abrir a fatura** quando
  o navegador não mostra PDF. A tela cheia depende de o portal não carregar o módulo num
  `<iframe>` sem `allow="fullscreen"`.
- `src/components/AssistenteFaturas.tsx`: `Modal size="2xl"` do SDK, com `Field`, `Input`,
  `DatePicker`, `Select`, `Checkbox`, `SegmentedControl`, `ConfirmDialog` e `MensagemErro`.
- Janelas abertas por cima do assistente sólidas: enquanto ele está aberto, o módulo põe um
  `<style>` com `.glass-modal:is([role="dialog"],[role="alertdialog"]):not([data-assistente-faturas])`
  → `background-color: var(--color-surface)` e sem `backdrop-filter`. O próprio assistente leva a
  marca `data-assistente-faturas` e continua de vidro; o cabeçalho do portal (também
  `glass-modal`) fica de fora. Contraria o “use `glass-modal`” do `conventions.md` §7 de
  propósito, por pedido do usuário. Depende de a CSP do portal aceitar `<style>` (`style-src`).

Se o SDK passar a ter as peças, o módulo troca as suas pelas do SDK na versão seguinte.

## 7. Perguntas

1. Há (ou haverá) um componente de etapas no `@gia-cb/ui`? Qual das propostas da seção 5?
2. A CSP do portal em produção permite `blob:` em `frame-src` e `img-src` (prévia de um
   arquivo que o usuário escolheu e que ainda não foi enviado)?
3. Existe orientação para mostrar PDF no celular (onde o navegador não o mostra embutido)?
4. Janela sólida é aceita no padrão visual do portal quando ela abre por cima de um PDF ou de
   uma imagem? Se sim, o SDK pode dar a variante (proposta 4) no `Modal` e no `ConfirmDialog`,
   para o módulo tirar o `<style>`? A CSP do portal aceita `<style>` vindo do módulo?

## 8. Resposta

_(em aberto)_

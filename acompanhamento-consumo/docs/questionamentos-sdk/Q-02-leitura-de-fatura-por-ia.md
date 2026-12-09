# Q-02 — Ler uma fatura enviada pelo usuário com IA e pré-preencher o formulário

|                    |                                                                             |
| ------------------ | --------------------------------------------------------------------------- |
| Módulo             | `acompanhamento-consumo` — Acompanhamento de Consumo                        |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.72`                                                |
| Data               | 08/12/2026                                                                  |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA                               |
| Situação           | aberto                                                                      |
| Bloqueia o módulo? | não — há solução provisória (seção 6), escolhida pelo usuário em 08/12/2026 |

## 1. Contexto

Na aba **Valores de conta**, a loja cadastra as contas pagas no mês (energia, água, gás):
mês de referência, início e fim da leitura, consumo e valor de cada uma. A decisão do
negócio (08/12/2026) é que a pessoa **envie uma ou mais faturas pagas** (PDF ou foto) e a
**IA leia os dados e preencha os campos**; a pessoa revisa, corrige se precisar e
**aprova**. Só a aprovação grava (por handler, no banco externo do módulo).

## 2. O que precisamos

1. **Enviar o arquivo** da fatura (PDF ou imagem, alguns MB, uma ou várias de uma vez) a
   partir da tela do módulo.
2. **Extrair campos estruturados** do arquivo com um modelo de IA (multimodal), com um
   esquema que o módulo define (utilidade, mês de referência, período de leitura, consumo,
   valor), devolvendo os valores e a confiança de cada um para a tela.
3. Respeitar as regras do portal: cota de uso, registro de quem usou, dados pessoais (a
   fatura traz nome, endereço e CPF/CNPJ do titular), e a IA **não grava** nada — quem grava
   é o usuário, ao aprovar.
4. (A decidir pelo negócio) **guardar o arquivo** da fatura junto do lançamento, para
   consulta e auditoria.

## 3. Onde procuramos

| Onde                                                                | O que encontramos                                                                                                                                                | Por que não serve                                                                                                                                                                                |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@gia-cb/sdk` `0.1.0-alpha.72` — `dist/ai/index.d.ts`               | `useAiChat`, `useAiChatStream`, `useAiConfig`, `useAiUsageToday`: cliente da Edge Function `manage-ai`, mensagens de **texto** (`AiChatMessage.content: string`) | não aceita arquivo nem imagem; não há chamada de extração com esquema; é o chat do shell                                                                                                         |
| `dev-shell/docs/api-reference.md` §1.9                              | “Maioria dos módulos não precisa. Use só se módulo registra tools próprias pra IA”; “Na v1 a IA só lê/explica; mutations pela IA não são permitidas”             | não diz se um módulo pode usar a IA para extrair dados de um documento (a IA não gravaria: só sugere)                                                                                            |
| `dev-shell/docs/api-reference.md` — `bffUpload`, `bffUploadBinario` | envio multipart ou binário para rotas do **BFF** (ex.: `/ged/documentos/:id/arquivo`)                                                                            | são rotas de serviços do portal; não há rota para o módulo receber um arquivo e passá-lo à IA, nem como o handler do módulo lê esse arquivo                                                      |
| `dev-shell/docs/dados-externos.md`, `conventions.md` §17            | handler server-side com `ctx.body` (JSON), `ctx.credencial(...)` para API externa                                                                                | não diz o limite de tamanho do corpo do handler (Edge Function) nem se arquivo em base64 no `ctx.body` é aceito; não diz se o módulo pode chamar um provedor de IA externo com credencial do hub |
| Outros módulos do workspace                                         | nenhum envia arquivo para handler nem usa IA                                                                                                                     | —                                                                                                                                                                                                |

## 4. Impacto

Sem resposta, o módulo entrega só o cadastro manual das faturas (como hoje) e a leitura
por IA fica para depois. Se cada módulo resolver sozinho (provedor de IA próprio pelo
handler), o portal perde o controle de cota, custo, dados pessoais e auditoria que o
`manage-ai` já centraliza.

## 5. Propostas

- **A** — O SDK oferecer uma **extração por IA** no servidor: `ctx.ai.extrair({ arquivo,
esquema, instrucoes })` (ou rota do BFF), passando pelo `manage-ai` (cota, auditoria,
  política de dados pessoais), devolvendo JSON no esquema pedido. O arquivo chega pelo
  `bffUploadBinario` ou por um `ctx.arquivo` no handler.
- **B** — O módulo chamar um provedor de IA **pelo handler**, com a credencial cadastrada
  no hub (`ctx.credencial('<provedor>')`), como qualquer API externa (§17). O arquivo vai em
  base64 no `ctx.body`, dentro do limite da Edge Function. Cota e auditoria ficam por conta
  do módulo.
- **C** — O **GED do portal** guardar o arquivo (`bffUploadBinario`) e um serviço do
  portal fazer a leitura por IA do documento guardado, devolvendo os campos ao módulo.

## 6. Solução provisória no módulo

Proposta **B**, decidida pelo usuário em 08/12/2026: o handler do módulo manda o arquivo a um
modelo **Gemini** da API do **Google AI Studio**, com o esquema dos campos e saída em JSON, e
devolve os valores à tela. A chave fica no **hub de Credenciais** do portal, como integração
por chave de API (`ctx.credencial('<id>')`, a cadastrar pelo time do Portal GIA), nunca no
navegador nem no log. O arquivo vai em base64 no `ctx.body`, um por chamada, e não é gravado.
Usa-se uma chave de conta **paga** da API do Gemini (no nível gratuito o Google pode usar o
conteúdo enviado para melhorar os produtos dele; a fatura traz dados pessoais do titular).
A IA não grava: só a aprovação da pessoa, pelo handler de faturas, grava. O cadastro manual
continua disponível.

Trocar depois: se o SDK oferecer a extração (A) ou o GED + serviço (C), muda só o handler de
leitura; a tela de revisão e aprovação fica igual.

## 7. Perguntas

1. Um módulo pode usar IA para **extrair dados de um documento** e pré-preencher um
   formulário que o usuário aprova? (sim / não)
2. Se sim, por qual caminho: **A** (extração do SDK via `manage-ai`), **B** (provedor pelo
   handler, com credencial do hub) ou **C** (GED + serviço do portal)?
3. Como o arquivo chega ao servidor: `bffUploadBinario` para qual rota, ou base64 no
   `ctx.body` do handler? Qual o limite de tamanho?
4. A fatura traz dados pessoais do titular (nome, endereço, documento). Que regra de dados
   pessoais vale para o envio à IA e para guardar o arquivo?
5. Onde guardar o arquivo da fatura, se o negócio quiser guardar: GED do portal ou outro?
6. Até lá, a solução provisória (seção 6) é aceitável? Podem cadastrar no hub uma
   integração por chave de API para o Gemini (Google AI Studio), e com que id?
7. O server-client guarda o corpo da chamada que falhou (até 512 KB) no diário da aba e no
   `.requisicao` do erro, e escreve no console. Com a fatura em base64 no corpo, o arquivo inteiro
   iria para os detalhes técnicos e o diagnóstico baixado. O módulo hoje troca o conteúdo por
   “[conteúdo da fatura omitido · N KB]” no `.requisicao` logo na falha (`semConteudoDaFatura` em
   `src/api/acompanhamento-consumo.ts`), mas o console ainda mostra o corpo. O `call` pode ganhar
   uma opção para não guardar nem escrever certos campos (ex.: `{ naoRegistrar: ['arquivo.base64'] }`)?

## 8. Resposta

_(preencher quando a equipe responder: data, quem respondeu, decisão, versão do SDK que
resolve)_

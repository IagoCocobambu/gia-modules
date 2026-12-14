# INTEGRATION.md — handoff de `Acompanhamento de Consumo` (`acompanhamento-consumo`)

## 1. Identificação

- **Módulo**: `acompanhamento-consumo` — Acompanhamento de Consumo
- **Versão do pacote**: 0.2.1
- **Autor / contato**: time de tecnologia (módulos GIA)
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.77 (fixada desde a 0.2.1, 14/12/2026; a 0.2.0
  usava a alpha.74)
- **Mais de uma rede (alpha.76)**: o módulo não pede liberação para outra rede. Recebe só lojas
  do Coco Bambu, e a credencial `gemini` é pedida sem `empresaId` (a do Coco Bambu). A
  `acompanhamento-consumo.ler-rede` passa a responder também pelas variantes `-gcb`/`-cjl`.
- **Substitui**: a tela Acompanhamento de Consumos do GIA legado (React no UniGUI, model
  Delphi), nas **mesmas tabelas** do DW.

## 2. Banco de dados

### 2.1 Migrations incluídas

Nenhuma no Postgres do portal. O módulo não cria tabela.

### 2.2 Fontes a conectar

- **DW** (`GIA_SERVER_DATABASE_URL`), schema `acompanhamento_consumos` — as tabelas já
  existem e são usadas pelo legado (`docs/contrato-dw.md`). O usuário do módulo precisa de:
  - `SELECT, INSERT, UPDATE, DELETE` em `consumo_diario`, `consumo_diario_energia_medidores`,
    `consumo_resumo_mensal`, `consumo_configuracoes`, `consumo_energia_medidores`,
    `consumo_trocas_medidor`, `consumo_valores_conta`, `consumo_valores_conta_fatura`;
  - `SELECT, INSERT` em `consumo_auditoria_eventos`;
  - `USAGE` nas sequences dessas tabelas.
    Nenhum SQL novo no DW nesta versão (sem `sql-dw/`). `dev/schema-local.sql` é **só** para o
    Postgres local do `gia dev` — não rodar no DW.
- **Hub de Credenciais**: integração **`gemini`** (chave de API do Google AI Studio, no
  **nível pago** — as faturas têm dado de terceiros e o nível gratuito pode usar o conteúdo
  para treino). Parâmetro opcional `modelo` (padrão `gemini-3.5-flash-lite`; os `gemini-2.5-flash` e
  `-flash-lite` não atendem chave nova, e os flash 3.x passaram de 100 s por fatura em
  08/12/2026). Quando o modelo responde 500/503 (sobrecarregado) ou passa de 20 s, o handler
  tenta uma vez o reserva `gemini-3.1-flash-lite` (até 25 s); em 09/12/2026 o 3.1-flash-lite
  ficou sobrecarregado no Google, e o 3.5-flash-lite leu as 9 faturas-modelo em ~2 s. No
  `gia dev`: `GIA_DEV_CRED_GEMINI_BASE_URL` e `GIA_DEV_CRED_GEMINI_TOKEN` (e, se quiser,
  `GIA_DEV_CRED_GEMINI_PARAM_MODELO`) no `.env`.
  Sem a integração, a leitura por IA responde 503 e o cadastro manual continua.
  A IA é a **reserva**: o PDF com texto de concessionária que tem modelo (Comgás, Bahiagás,
  Ultragaz, NF-e de GLP) é lido no navegador, sem chamar o handler (dependência `unpdf` 2.2.2,
  carregada só ao ler um PDF). O log do `ler-fatura` diz por que cada fatura chegou à IA
  (`leitura por IA: motivo sem-modelo, application/pdf.`) — é o que indica o próximo modelo a
  fazer. Como adicionar um modelo: `docs/leitura-de-faturas.md`.
- **Cadastro de Empresas do portal**: cada loja precisa do vínculo **TS2**
  (`gia.empresas_integracoes`) — é o `loc_ref` com que o DW guarda a loja (o mesmo que a tela
  antiga grava). Empresa sem TS2 não aparece no seletor.

## 3. Menu / navegação

- **Caminho**: **Controle de Qualidade › Acompanhamento de Consumo** (o mesmo lugar do legado).
- **navGroup**: `controle-de-qualidade` — grupo novo; na instalação, dar o rótulo
  "Controle de Qualidade" (sem isso o portal deriva do id).

| Tela      | path                      | label                     | ícone (lucide) | permissão                    | faqId                    |
| --------- | ------------------------- | ------------------------- | -------------- | ---------------------------- | ------------------------ |
| Principal | `/acompanhamento-consumo` | Acompanhamento de Consumo | `gauge`        | `acompanhamento-consumo.ler` | `acompanhamento-consumo` |

## 4. Edge functions & secrets

- `edge-functions/acompanhamento-consumo/` — gerada pelo `gia pack` a partir de `src/server/`
  (`lojas`, `lojas-rede`, `painel`, `painel-dias`, `diario`, `contas`, `analise-agua`, `auditoria`, `configuracoes`,
  `gravar-diario`, `gravar-troca`, `gravar-conta`, `gravar-configuracoes`, `gravar-faturas`,
  `ler-fatura`, `modo-leitura`). O `gravar-faturas` (assistente de faturas) pede `.aprovar`, passa pela trava
  de teste e grava todos os meses enviados numa transação só (até 36 meses e 120 faturas).
- Secrets: `GIA_SERVER_DATABASE_URL` e `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` (trava, abaixo). Integração do hub: `gemini`.
- **Trava de teste — `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE`** (**fechada por padrão** desde a
  0.2.1, pedido da devolutiva da rodada 2). Homologação e produção gravam no **mesmo DW**, então
  esquecer a variável nunca libera a gravação. Todo handler que grava confere **antes** de tocar
  o banco; as consultas continuam em qualquer loja.

  | Valor                  | Quem grava                                                                                                                             | Onde usar                                                                              |
  | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
  | ausente ou vazia       | só a loja de teste: a de código `lab cb` no DW (TS2 da `999.CB TECH HOMOLOG`); as outras recebem **403** ("Este ambiente é de teste…") | — (padrão seguro)                                                                      |
  | id numérico da Empresa | só essa Empresa; as outras, **403**                                                                                                    | **homologação**: o id da `999.CB TECH HOMOLOG` (93 no `gia dev`; conferir no cadastro) |
  | `producao`             | todas as lojas                                                                                                                         | **produção** — obrigatório: sem ele, a produção só grava na loja de teste              |
  | outro valor            | nenhuma loja (**503**, motivo no log)                                                                                                  | —                                                                                      |
  - Na **0.2.0** a regra era a contrária (sem a variável, todas gravavam). **Ao instalar a 0.2.1
    em produção, definir `producao` antes**, senão o Diário, as contas, as faturas, as
    configurações e as trocas passam a ser recusadas em todas as lojas.
  - O `.env.example` não vai no pacote: o valor tem de estar cadastrado nas variáveis do
    ambiente da Edge Function. Para conferir, gravar algo numa loja que não seja a 999: tem de
    voltar "Este ambiente é de teste" em homologação.
  - **Declarada no `config.secrets`** dos 5 handlers que gravam (desde a 0.2.1): o `gia install`
    a lista nos `secrets_required` da Edge Function, ao lado do `GIA_SERVER_DATABASE_URL`, para
    ser cadastrada **em cada ambiente** (homologação: o id da 999; produção: `producao`). Na
    0.2.0 ela ficava fora dessa lista, e por isso não foi cadastrada.

- **Teste da IA — `ACOMPANHAMENTO_CONSUMO_TESTE_IA`** (opcional): com `1` (ou `true`, `sim`,
  `verdadeiro`), o assistente de faturas manda **toda** fatura para a IA, sem os modelos de
  concessionária, e mostra a faixa "Modo de teste da IA" — para apresentar ou testar a IA. O
  handler `modo-leitura` (pede `.aprovar`) diz à tela se está ligada; o log do `ler-fatura` traz
  o motivo `teste-ia`. `0`, `false`, vazia ou ausente: normal. **Produção**: não definir (cada
  fatura iria à IA, mais lenta e com custo). Lida com `envOptional`, fora do `config.secrets`.
- **Erros**: detalhe técnico (erro do Postgres, resposta do Gemini) só no **log da Edge
  Function**, com o prefixo `[acompanhamento-consumo/<handler>]`; a tela mostra uma frase
  curta. Status usados: 422 (entrada a ajustar, data futura, faixa inválida), 403 (escopo,
  permissão, trava de teste), 404 (lançamento que não existe mais), 409 (dia já lançado, conta
  já cadastrada, troca repetida), 413 (fatura grande demais), 424 (chave do Gemini recusada),
  502 (Gemini fora ou resposta ilegível), 503 (banco indisponível ou não preparado; integração
  ausente; limite de uso ou IA sobrecarregada — o assistente tenta de novo sozinho até 3 vezes,
  com 3, 8 e 15 s de espera), 504 (tempo limite: 25 s no banco; 30 s no Gemini, ou 20 s no
  modelo principal + 25 s no reserva).

## 5. Permissões declaradas

- `acompanhamento-consumo.ler` — consultar todas as abas; Exportar e PDF.
- `acompanhamento-consumo.lancar` — lançar, editar, excluir, importar, trocas de medidor.
- `acompanhamento-consumo.aprovar` — enviar faturas pelo assistente (IA), gravar e editar contas.
- `acompanhamento-consumo.configurar` — configurações da loja.
- `acompanhamento-consumo.ler-rede` — Análise de Água com a rede inteira (só leitura). **Amplia a
  leitura além do escopo de lojas** (handlers `lojas-rede` e `analise-agua`): quem a tiver
  compara qualquer loja do DW. É conferida no módulo (`ctx.hasPermission`), não pelo
  `modo: 'leitura'` do SDK, então o `gia install` não a lista (Q-03). **Nesta versão a Análise
  de Água está desativada** (a aba não abre), então a `.ler-rede` ainda não libera nada na tela;
  dá para atribuí-la já ou só quando a aba for liberada.

Público sugerido: `PRD.md` §6.

## 6. Realtime

Não usa.

## 7. Pendências / decisões abertas

- [ ] **TS2 no cadastro**: conferir que toda Empresa que lança consumo tem o vínculo TS2 (a
      chave do DW; P4 resolvida em 08/12/2026 — o módulo usa o TS2 da Empresa, não a ref da
      operação).
- [ ] **Faturamento (P5)**: tabela/visão do DW de onde sai o `Total_Pagamento`. Até lá, o
      módulo usa o faturamento guardado no resumo do mês pelo legado.
- [ ] **Integração `gemini` no hub**: cadastrar a chave (nível pago) antes de liberar o envio
      de faturas.
- [ ] **Data da virada**: combinar; até lá, se as duas telas gravarem o mesmo dia, vale a
      última gravação. A tela antiga grava a auditoria no mesmo formato, mas sem as
      configurações e as trocas. Depois, **desligar a tela antiga** (D25).
- [ ] **Ordem da instalação**: (1) instalar em homologação com
      `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` = id da 999 (ou sem a variável: só a loja de
      teste grava); (2) só então dar os GRANTs de escrita ao usuário do módulo no DW;
      (3) testar a gravação só na 999.
- [ ] **Produção (0.2.1)**: definir `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE=producao` **antes** de
      instalar a 0.2.1 — a trava passou a ser fechada por padrão.
- [ ] Questionamentos ao SDK Q-01 a Q-06 (`docs/questionamentos-sdk/`).
- [ ] **CSP do portal**: a prévia da fatura no assistente usa `blob:` (`frame-src` e `img-src`).
      Conferir em homologação que o PDF e a foto aparecem ao lado dos campos (Q-04).
- [ ] Perguntas em aberto do conceito (§10), D24, D26–D36, P1–P7.

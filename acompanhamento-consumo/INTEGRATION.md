# INTEGRATION.md — handoff de `Acompanhamento de Consumo` (`acompanhamento-consumo`)

## 1. Identificação

- **Módulo**: `acompanhamento-consumo` — Acompanhamento de Consumo
- **Versão do pacote**: 0.1.0
- **Autor / contato**: time de tecnologia (módulos GIA)
- **Versão do SDK usada**: `@gia-cb/*` 0.1.0-alpha.72 (fixada)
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
  para treino). Parâmetro opcional `modelo` (padrão `gemini-2.5-flash`). No `gia dev`:
  `GIA_DEV_CRED_GEMINI_TOKEN` (e, se quiser, `GIA_DEV_CRED_GEMINI_PARAM_MODELO`) no `.env`.
  Sem a integração, a leitura por IA responde 503 e o cadastro manual continua.
- **RPC do portal** `operacoes_da_rede` (a mesma do Dashboard de Contas e do Dashboard de
  Preço): lista da rede para quem tem `acompanhamento-consumo.ler-rede`.

## 3. Menu / navegação

- **Caminho**: **Controle de Qualidade › Acompanhamento de Consumo** (o mesmo lugar do legado).
- **navGroup**: `controle-de-qualidade` — grupo novo; na instalação, dar o rótulo
  "Controle de Qualidade" (sem isso o portal deriva do id).

| Tela      | path                      | label                     | ícone (lucide) | permissão                    | faqId                    |
| --------- | ------------------------- | ------------------------- | -------------- | ---------------------------- | ------------------------ |
| Principal | `/acompanhamento-consumo` | Acompanhamento de Consumo | `gauge`        | `acompanhamento-consumo.ler` | `acompanhamento-consumo` |

## 4. Edge functions & secrets

- `edge-functions/acompanhamento-consumo/` — gerada pelo `gia pack` a partir de `src/server/`
  (`lojas`, `painel`, `diario`, `contas`, `analise-agua`, `auditoria`, `configuracoes`,
  `gravar-diario`, `gravar-troca`, `gravar-conta`, `gravar-configuracoes`, `ler-fatura`).
- Secret: `GIA_SERVER_DATABASE_URL`. Integração do hub: `gemini`.
- **Trava de teste — `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE`** (opcional, id numérico da
  Empresa no portal). Homologação e produção gravam no **mesmo DW**:
  - **Homologação**: definir com o id da Empresa `999.CB TECH HOMOLOG` (93 no cadastro usado
    no `gia dev`; conferir no cadastro de homologação). Todo handler que grava recusa outra
    Empresa com **403** ("Este ambiente é de teste…") **antes** de tocar o banco. As consultas
    continuam em qualquer loja.
  - **Produção**: **não** definir. Sem a variável nada muda.
  - Valor que não é um id **recusa toda gravação** (503, motivo no log).
  - Fica fora do `config.secrets` de propósito; é lida com `envOptional`.
- **Erros**: detalhe técnico (erro do Postgres, resposta do Gemini) só no **log da Edge
  Function**, com o prefixo `[acompanhamento-consumo/<handler>]`; a tela mostra uma frase
  curta. Status usados: 422 (entrada a ajustar, data futura, faixa inválida), 403 (escopo,
  permissão, trava de teste), 404 (lançamento que não existe mais), 409 (dia já lançado, conta
  já cadastrada, troca repetida), 413 (fatura grande demais), 424 (chave do Gemini recusada),
  502 (Gemini fora ou resposta ilegível), 503 (banco indisponível ou não preparado; integração
  ausente; limite de uso da IA), 504 (tempo limite: 25 s no banco, 30 s no Gemini).

## 5. Permissões declaradas

- `acompanhamento-consumo.ler` — consultar todas as abas; Exportar e PDF.
- `acompanhamento-consumo.lancar` — lançar, editar, excluir, importar, trocas de medidor.
- `acompanhamento-consumo.aprovar` — enviar e aprovar faturas (IA) e editar contas.
- `acompanhamento-consumo.configurar` — configurações da loja.
- `acompanhamento-consumo.ler-rede` — Análise de Água com a rede inteira (só leitura).

Público sugerido: `PRD.md` §6.

## 6. Realtime

Não usa.

## 7. Pendências / decisões abertas

- [ ] **Chave da loja (P4)** — pré-requisito da virada: conferir loja a loja se a ref da
      operação do portal é igual ao `loc_ref` que o legado grava (TS2 da Empresa). Onde não
      for, o histórico não aparece no módulo.
- [ ] **Faturamento (P5)**: tabela/visão do DW de onde sai o `Total_Pagamento`. Até lá, o
      módulo usa o faturamento guardado no resumo do mês pelo legado.
- [ ] **Integração `gemini` no hub**: cadastrar a chave (nível pago) antes de liberar o envio
      de faturas.
- [ ] **Data da virada**: combinar; até lá, se as duas telas gravarem o mesmo dia, vale a
      última gravação. A tela antiga grava a auditoria no mesmo formato, mas sem as
      configurações e as trocas. Depois, **desligar a tela antiga** (D25).
- [ ] **Ordem da instalação**: (1) instalar em homologação com
      `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE` definida; (2) só então dar os GRANTs de escrita
      ao usuário do módulo no DW; (3) testar a gravação só na 999.
- [ ] Questionamentos ao SDK Q-01 e Q-02 (`docs/questionamentos-sdk/`).
- [ ] Perguntas em aberto do conceito (§10), D24, D26–D36, P1–P7.

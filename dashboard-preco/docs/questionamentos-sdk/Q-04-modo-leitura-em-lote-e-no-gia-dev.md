# Q-04 — `requireOperacao` em modo leitura: muitas lojas de uma vez e simulação no `gia dev`

|                    |                                               |
| ------------------ | --------------------------------------------- |
| Módulo             | `dashboard-preco` — Dashboard de Preço        |
| SDK usado          | `@gia-cb/*` `0.1.0-alpha.74`                  |
| Data               | 10/12/2026                                    |
| Para               | Equipe de desenvolvimento do SDK / Portal GIA |
| Situação           | aberto                                        |
| Bloqueia o módulo? | não — há solução provisória (seção 6)         |

## 1. Contexto

O painel compara o plano de preço das lojas escolhidas no campo **Operações**. Quem tem a
permissão `dashboard-preco.ler-rede` (diretoria) escolhe entre **todas as lojas da rede** —
hoje ~100 —, e cada pesquisa manda essas refs para os cinco handlers de leitura. Na 0.1.1 o
módulo passou a usar o modo de leitura do SDK (`ctx.requireOperacao(ref, { modo: 'leitura' })`)
como porta da rede, no lugar de decidir sozinho com `ctx.hasPermission`, para que o `gia install`
mostre que o módulo lê fora do escopo.

## 2. O que precisamos

1. Conferir **muitas lojas de uma vez** em modo leitura (as ~100 refs de uma pesquisa), com o
   nome do cadastro de cada uma, sem uma busca da lista de operações por loja.
2. Testar no `gia dev` o caso da diretoria: persona com poucas lojas no escopo **e** a permissão
   `<id>.ler-rede`, consultando lojas de fora do escopo.

## 3. Onde procuramos

| Onde                                                                                                                                      | O que encontramos                                                                                                                                                                         | Por que não serve                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `dev-shell/docs/api-reference.md` §1.12 (“Ler a rede sem poder gravar nela”) e `@gia-cb/sdk` `dist/server/index.d.ts` (`requireOperacao`) | `requireOperacao(ref, { modo: 'leitura' })`: com `<id>.ler-rede`, alcança qualquer loja ativa e devolve a `GiaOperacao`; sem a chave, 403 igual ao estrito. Um ref por chamada.           | Não há forma em lote nem um `operacoes({ modo: 'leitura' })` para listar a rede.                                                                       |
| `@gia-cb/cli` `0.1.0-alpha.74` — `dist/index.js` (wrapper gerado)                                                                         | No modo leitura, cada chamada faz `__giaOperacoes({ all: true })`: um `fetch` ao PostgREST da tabela inteira de operações (com integrações, planos e rankings), sem cache por requisição. | Conferir as ~100 lojas de uma pesquisa seriam ~100 buscas da tabela inteira por handler, em cinco handlers.                                            |
| `@gia-cb/dev-shell` `0.1.0-alpha.74` — `gia-dev-bff.ts`                                                                                   | O `requireOperacao` do dev-shell recebe só `ref`: ignora `opcoes.modo` e sempre confere contra as operações da persona.                                                                   | No `gia dev`, a persona com poucas lojas + `ler-rede` recebe 403 nas lojas de fora — o contrário do portal. O caso só pode ser testado na homologação. |
| Outros módulos (`*/docs/questionamentos-sdk/`)                                                                                            | `acompanhamento-consumo` Q-03 (“Leitura da rede por Empresa”): pede o modo leitura por **Empresa** e um jeito de listar a rede.                                                           | Tema vizinho (listar a rede); este pede **lote** e **dev-shell** no modo por operação.                                                                 |

## 4. Impacto

- Módulo que deixa a diretoria comparar a rede inteira tem de escolher entre conferir cada loja
  (lento) ou conferir só a porta (a primeira loja de fora do escopo) e confiar no rótulo que a
  tela manda para as outras.
- Sem o modo no `gia dev`, o caminho mais sensível do módulo (quem vê a rede) não é testável
  antes da homologação, e o teste de acesso que o módulo fazia com `LOJAS_DE_TESTE` no
  `gia.config.ts` deixa de valer para a persona com `ler-rede`.

## 5. Propostas

- **A** — `ctx.requireOperacoes(refs, { modo: 'leitura' })`: confere várias refs numa busca só e
  devolve as `GiaOperacao` (ou 403 na primeira que não passa).
- **B** — Cache da lista de operações por requisição no wrapper (a mesma busca para todas as
  chamadas do handler), mantendo o `requireOperacao` de uma ref.
- **C** — `ctx.operacoes({ modo: 'leitura' })`: a rede inteira para quem tem `<id>.ler-rede`
  (o escopo, para quem não tem) — resolve também o “listar a rede” do Q-03 do
  `acompanhamento-consumo` e dispensaria as RPCs `operacoes_da_rede`/`empresas_da_rede` na tela.
- **Dev-shell (qualquer das três)**: o `requireOperacao` do `gia-dev-bff.ts` respeitar
  `opcoes.modo === 'leitura'` com a permissão `<id>.ler-rede` da persona, alcançando todas as
  `operacoes` do `gia.config.ts` (como o wrapper de prod alcança todas as do portal). Testado no
  módulo em 10/12/2026, como cópia local temporária do trecho do wrapper de prod (`@gia-cb/cli`
  alpha.74), no começo do `requireOperacao` de `buildDevContext`:

  ```ts
  const requireOperacao = async (ref: string, opcoes?: { modo?: 'leitura' }) => {
    const alvo = normRef(ref)
    if (!alvo) throw httpError(400, 'loja não informada')
    if (opcoes?.modo === 'leitura' && moduleId && (await hasPermission(`${moduleId}.ler-rede`))) {
      ops ??= loadDevOperacoes(server)
      const achada = (await ops).find((o) => normRef(o.ref) === alvo)
      if (achada) return achada
      throw httpError(403, `loja "${ref}" fora do seu escopo de acesso`)
    }
    // … segue o caminho estrito de hoje
  ```

## 6. Solução provisória no módulo

Os cinco handlers de leitura (`src/server/{visao-geral,grafico-lojas,item-meses,consumo,por-indice}.ts`,
função `lojasDaRede`) chamam `ctx.requireOperacao(ref, { modo: 'leitura' })` **uma vez por
consulta**, na primeira loja pedida que não está no escopo: sem `ler-rede`, 403; com ela, as
demais lojas de fora valem com o nome e a região que a tela mandou (só rótulo — ref que não
existe só não acha plano no DW). Escolha do usuário em 10/12/2026. Trocar é conferir todas as
refs quando houver **A**, **B** ou **C**.

No `gia dev`, o caso da diretoria (persona com poucas lojas + `ler-rede`) recebe 403 até o
dev-shell respeitar o modo. Em 10/12/2026 ele foi testado com a simulação da seção 5 aplicada
localmente e desfeita em seguida: os cinco handlers devolveram, para a diretoria, a mesma resposta
de quem tem o acesso inteiro; na tela, 94 lojas sem erro (sem a chave, as 3 do acesso). O dry-run
do `gia install` mostrou o aviso dos cinco handlers.

## 7. Perguntas

1. O SDK vai oferecer a conferência em lote ou o cache por requisição (proposta **A**, **B** ou
   **C**)? (sim / não / previsão)
2. O dev-shell vai simular o `modo: 'leitura'` com a permissão `<id>.ler-rede` da persona?
3. Até lá, conferir só a primeira loja de fora do escopo (seção 6) é aceitável?

## 8. Resposta

_(preencher quando a equipe responder: data, quem respondeu, decisão, versão do SDK que
resolve)_

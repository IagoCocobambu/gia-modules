# Trava de teste — código de referência

Troque `MEU_MODULO` pelo id do módulo em maiúsculas (`conciliacao-pix` →
`CONCILIACAO_PIX`) e `[meu-modulo/salvar]` pelo id e pelo handler.

## Handler (`src/server/<handler que grava>.ts`)

A função vai **dentro de cada** handler que cria, atualiza ou exclui (handler é
auto-contido: só importa de `@gia-cb/sdk/server`).

```ts
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'

const MODULO = '[meu-modulo/salvar]'
/** Código da loja de teste (999.CB TECH HOMOLOG) na chave que o módulo grava: o mesmo em todo ambiente. */
const LOJA_DE_TESTE = '<código da 999 na fonte, ex.: lab cb>'

/**
 * Trava de teste da gravação, FECHADA POR PADRÃO (padrão 12). Homologação e produção
 * gravam no MESMO banco: esquecer a variável nunca pode abrir a gravação.
 *
 * `MEU_MODULO_EMPRESA_TESTE`:
 * - ausente ou vazia: só a loja de teste grava; as outras, 403;
 * - id numérico da Empresa (homologação, a 999): só essa Empresa grava;
 * - `producao`: todas as lojas gravam (produção);
 * - outro valor: recusa TODA gravação (503) — erro de configuração não abre a trava.
 *
 * Declarada no `config.secrets` (vira `secrets_required`, que o `gia install` mostra ao
 * time GIA para cadastrar em cada ambiente).
 */
function travaDeTeste(empresaId: number, loja: string): void {
  const valor = envOptional('MEU_MODULO_EMPRESA_TESTE')?.trim().toLowerCase() ?? ''
  if (valor === 'producao') return
  let liberada: boolean
  if (valor === '') {
    liberada = loja.trim().toLowerCase() === LOJA_DE_TESTE
    if (!liberada)
      console.error(
        `${MODULO} MEU_MODULO_EMPRESA_TESTE não definida: só a loja de teste (${LOJA_DE_TESTE}) grava. Em produção, defina "producao".`
      )
  } else {
    const permitida = /^\d+$/.test(valor) ? Number(valor) : NaN
    if (!Number.isSafeInteger(permitida) || permitida <= 0) {
      console.error(
        `${MODULO} MEU_MODULO_EMPRESA_TESTE inválida (esperado o id numérico da Empresa ou "producao"); gravação recusada.`
      )
      throw new HttpError(
        503,
        'Gravação desativada neste ambiente: a loja de teste está mal configurada. Avise o time do Portal GIA.'
      )
    }
    liberada = empresaId === permitida
  }
  if (!liberada) {
    throw new HttpError(
      403,
      'Este ambiente é de teste: só a loja de teste pode ser alterada aqui. As outras lojas podem ser consultadas, mas não alteradas.'
    )
  }
}

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('meu-modulo.editar')
  const empresaId = Number(ctx.body.empresaId)
  if (!Number.isInteger(empresaId) || empresaId <= 0) throw new HttpError(422, 'Informe a loja.')
  await ctx.requireEmpresa(empresaId)
  // O código da loja sai do cadastro (ex.: `locRefs.TS2` de ctx.empresas()), nunca do corpo.
  const loja = (await ctx.empresas()).find((e) => e.id === empresaId)?.locRefs?.TS2 ?? ''
  // Antes de qualquer acesso ao banco.
  travaDeTeste(empresaId, loja)

  const db = await getDbClient()
  // ... transação
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'MEU_MODULO_EMPRESA_TESTE'] }
```

Chave pela operação:

```ts
// LOJA_DE_TESTE = '999 cb' (ou uma lista, se o módulo tem `999 cb` e `999 vst`)
const op = await ctx.requireOperacao(ctx.body.locRef)
travaDeTeste(op.empresaId, op.operacao_ref)
```

## Tela

`src/helpers.ts`:

```ts
/**
 * A gravação foi recusada porque o ambiente é de teste (trava
 * `MEU_MODULO_EMPRESA_TESTE`, fechada por padrão). É um 403, que a `MensagemErro`
 * mostraria como falta de acesso — e o gestor não tem o que liberar.
 */
export function ehRecusaDeAmbienteDeTeste(erro: unknown): string | null {
  const m =
    erro instanceof Error ? erro.message : (erro as { message?: unknown } | null)?.message
  return typeof m === 'string' && m.includes('Este ambiente é de teste') ? m : null
}
```

No erro de gravação (o server-client do SDK repassa a mensagem do servidor como
`message`):

```tsx
const recusaDeTeste = ehRecusaDeAmbienteDeTeste(erroSalvar)

<MensagemErro
  erro={erroSalvar}
  origem="Salvar"
  {...(recusaDeTeste ? { titulo: 'Ambiente de teste', descricao: recusaDeTeste } : {})}
  onTentarDeNovo={...}
/>
```

## `.env.example`

```bash
# Trava de teste da gravação, FECHADA POR PADRÃO (padrão 12). Homologação e produção
# gravam no MESMO banco. As outras lojas sempre podem ser consultadas; a gravação:
#   ausente ou vazia -> só a loja de teste (999.CB TECH HOMOLOG) grava;
#   id da Empresa    -> só essa Empresa grava (homologação: <id do gia.config.ts>);
#   producao         -> todas as lojas gravam (SÓ em produção);
#   outro valor      -> nenhuma gravação (503).
# No dev, deixe definida com a 999 sempre que o banco for de verdade.
MEU_MODULO_EMPRESA_TESTE=<id da 999>
```

## FAQ (`qa`, categoria da gravação)

```ts
{
  q: 'Ao salvar apareceu "Este ambiente é de teste". O que é?',
  a: 'Você está no ambiente de teste do portal, e nele só a loja de teste pode ser alterada — os dados das outras lojas são os reais e não podem ser mudados por um teste. Consultar qualquer loja funciona normalmente. Para alterar de verdade, use o portal oficial. Se aparecer no portal oficial, avise o time do Portal GIA: a liberação da gravação não foi configurada.',
},
```

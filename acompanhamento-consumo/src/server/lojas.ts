import { defineHandler } from '@gia-cb/sdk/server'

// As lojas (operações) do escopo do usuário, para o seletor da barra de filtros. Sem
// consulta ao DW: é o `ctx.operacoes()` — o mesmo escopo que os outros handlers conferem
// com `requireOperacao`. A ref da operação é o `loc_ref` do DW (decisão D05). Loja inativa
// fica: o histórico dela continua consultável.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Loja {
  ref: string
  nome: string
}

export default defineHandler<Record<string, never>, Loja[]>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.ler')
  const operacoes = await ctx.operacoes()
  return operacoes
    .map((o) => ({ ref: o.ref, nome: o.nome || o.ref }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})

export const config = { secrets: [] }

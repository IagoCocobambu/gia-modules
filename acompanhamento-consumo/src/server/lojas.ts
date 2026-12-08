import { defineHandler } from '@gia-cb/sdk/server'

// As lojas do escopo do usuário, para o seletor da barra de filtros: as Empresas do
// `ctx.empresas()` (já recortado pelo escopo) que têm o vínculo **TS2** no cadastro — o
// código com que o DW guarda cada loja (`loc_ref`), o mesmo que a tela antiga grava.
// Empresa sem TS2 fica fora: não teria o que consultar. Sem consulta ao DW. Empresa
// inativa fica: o histórico dela continua consultável.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Loja {
  empresaId: number
  /** Código da loja no DW (TS2). */
  ref: string
  nome: string
}

export default defineHandler<Record<string, never>, Loja[]>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.ler')
  // ctx.empresas() já vem recortado pelo escopo; a checagem explícita deixa o ONDE visível.
  const escopo = await ctx.empresaScope()
  const lojas: Loja[] = []
  for (const e of await ctx.empresas()) {
    if (!escopo.all && !escopo.empresaIds.includes(e.id)) continue
    const ref = e.locRefs?.TS2
    if (!ref) continue
    lojas.push({ empresaId: e.id, ref, nome: e.nome || ref })
  }
  return lojas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
})

export const config = { secrets: [] }

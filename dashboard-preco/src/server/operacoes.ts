import { defineHandler } from '@gia-cb/sdk/server'

// As operações do escopo do usuário, para a escolha de operações da barra de filtros
// (docs/conceito.md §14). Sem consulta ao DW: a lista é o `ctx.operacoes()` — o mesmo
// escopo que os outros handlers conferem —, com o estado e a região da rede da Empresa de
// cada uma (o seletor agrupa por eles). A loja inativa fica: o plano tem meses antigos.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface OperacaoOut {
  ref: string
  nome: string
  estado: string
  regiao: string
}

export default defineHandler<Record<string, never>, OperacaoOut[]>(async (ctx) => {
  await ctx.requirePermission('dashboard-preco.ler')
  const [operacoes, empresas] = await Promise.all([ctx.operacoes(), ctx.empresas()])
  const porId = new Map(empresas.map((e) => [e.id, e]))
  return operacoes.map((o) => {
    const e = porId.get(o.empresaId)
    return {
      ref: o.ref,
      nome: o.nome,
      estado: e?.endereco?.uf ?? '',
      regiao: e?.regiaoCb ?? '',
    }
  })
})

import { defineHandler, getDbClient, HttpError } from '@gia-cb/sdk/server'

// As lojas da rede para a Análise de Água, para quem tem `acompanhamento-consumo.ler-rede`
// (só leitura): os códigos de loja (`loc_ref`, o vínculo TS2 da Empresa) que têm resumo do
// mês ou fatura de água no DW. O SDK só dá o TS2 das Empresas do escopo (Q-03), então a lista
// sai do próprio DW e a tela mostra o nome do cadastro para as lojas do escopo e o código
// para as demais. Sem a permissão, ou com escopo total (o escopo já é a rede): lista vazia.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

const MODULO = '[acompanhamento-consumo/lojas-rede]'
const TIMEOUT_MS = 25_000

interface Sql {
  unsafe: <T>(query: string, params?: unknown[]) => Promise<T>
}

export default defineHandler<Record<string, never>, string[]>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.ler')
  // Escopo total: as lojas do escopo (handler `lojas`) já são a rede inteira, com o nome.
  if ((await ctx.empresaScope()).all) return []
  if (!(await ctx.hasPermission('acompanhamento-consumo.ler-rede'))) return []

  let timer: ReturnType<typeof setTimeout> | undefined
  const limite = new Promise<never>((_, rejeitar) => {
    timer = setTimeout(
      () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
      TIMEOUT_MS
    )
  })
  try {
    const db = (await getDbClient()) as unknown as Sql
    const linhas = await Promise.race([
      db.unsafe<{ loc_ref: string }[]>(
        `SELECT loc_ref FROM acompanhamento_consumos.consumo_resumo_mensal
          UNION
         SELECT loc_ref FROM acompanhamento_consumos.consumo_valores_conta_fatura
          WHERE utilidade = 'agua'`
      ),
      limite,
    ])
    return linhas
      .map((l) => String(l.loc_ref))
      .filter((r) => r.trim() !== '')
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  } catch (e) {
    if (e instanceof HttpError) throw e
    console.error(`${MODULO} erro ao consultar o DW:`, e)
    const code = (e as { code?: string })?.code
    if (code === '42P01' || code === '42703')
      throw new HttpError(
        503,
        'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
      )
    throw new HttpError(
      503,
      'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
    )
  } finally {
    clearTimeout(timer)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

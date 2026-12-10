import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Dias do Painel: o consumo de cada dia lançado no período, por utilidade — as linhas de dia
// da grade "Resumo mês a mês" quando a chave do cabeçalho está em **Diário** (acordeão: o
// mês abre os dias; pedido do usuário, 10/12/2026). Fica fora do `painel` para não pesar a
// consulta de quem não usa o Diário: a tela só chama este handler com a chave em Diário.
// Uma consulta só para o período (até 12 meses ≈ 372 linhas de 4 números).
//
// Fonte: `consumo_diario` (o mesmo de onde o `painel` tira a soma do mês). Consumo vazio
// (leitura sem a da véspera) fica `null` — sem dado, nunca zero.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface Body {
  empresaId: number
  de: string
  ate: string
}

interface DiaDoPainel {
  /** `AAAA-MM-DD` */
  data: string
  consumo: PorUtilidade
}

interface Resposta {
  dias: DiaDoPainel[]
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/painel-dias]'
const TIMEOUT_MS = 25_000

const pad = (n: number) => String(n).padStart(2, '0')

function mesAtualSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
    .format(new Date())
    .slice(0, 7)
}

function mesValido(v: unknown): v is string {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
  return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
}

function mesesDoPeriodo(de: string, ate: string): string[] {
  const out: string[] = []
  let [a, m] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  while (a < a2 || (a === a2 && m <= m2)) {
    out.push(`${a}-${pad(m)}`)
    m += 1
    if (m > 12) {
      m = 1
      a += 1
    }
  }
  return out
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// ── Erros (cópia do painel.ts) ─────────────────────────────────────────────

async function comTempoLimite<T>(consulta: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limite = new Promise<never>((_, rejeitar) => {
    timer = setTimeout(
      () => rejeitar(new HttpError(504, 'O banco demorou demais para responder. Tente de novo.')),
      TIMEOUT_MS
    )
  })
  try {
    return await Promise.race([consulta(), limite])
  } finally {
    clearTimeout(timer)
  }
}

function erroDeBanco(e: unknown): never {
  if (e instanceof HttpError) throw e
  const err = e as { code?: string }
  if (typeof err?.code !== 'string') {
    // Erro sem código do Postgres (ex.: o secret do banco não está definido, ou a conexão
    // caiu antes da consulta): o detalhe fica só no log (AGENTS.md, padrão 14).
    console.error(`${MODULO} falha antes de chegar ao banco:`, e)
    throw new HttpError(
      503,
      'O banco do acompanhamento de consumo não está disponível agora. Tente de novo em alguns minutos; se continuar, avise o suporte.'
    )
  }
  console.error(`${MODULO} erro ao consultar o DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'O banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  throw new HttpError(
    503,
    'Não foi possível consultar agora (falha no banco de dados). Tente de novo em alguns minutos.'
  )
}

// ── Loja ───────────────────────────────────────────────────────────────────

/**
 * A loja do pedido: confere o acesso à Empresa (`requireEmpresa`) e devolve o código dela
 * no DW — o vínculo **TS2** do cadastro de Empresas (`locRefs.TS2`), a mesma chave que a
 * tela antiga grava em `loc_ref`. O código sai do cadastro, nunca do corpo.
 */
async function lojaDaEmpresa(
  ctx: ServerContext<unknown>,
  valor: unknown
): Promise<{ empresaId: number; loc: string }> {
  const empresaId = typeof valor === 'number' ? valor : NaN
  if (!Number.isInteger(empresaId) || empresaId <= 0) throw new HttpError(422, 'Escolha a loja.')
  await ctx.requireEmpresa(empresaId)
  const empresa = (await ctx.empresas()).find((e) => e.id === empresaId)
  const loc = empresa?.locRefs?.TS2
  if (!loc)
    throw new HttpError(
      422,
      `A loja ${empresa?.nome ?? empresaId} não tem o código TS2 no cadastro de Empresas. Peça ao administrador do portal para cadastrar.`
    )
  return { empresaId, loc }
}

// ── Handler ────────────────────────────────────────────────────────────────

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.ler')
  const { empresaId, de, ate } = ctx.body ?? ({} as Body)
  const { loc } = await lojaDaEmpresa(ctx, empresaId)
  if (!mesValido(de) || !mesValido(ate) || de > ate)
    throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
  if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
  if (mesesDoPeriodo(de, ate).length > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const inicio = Number(de.slice(0, 4)) * 100 + Number(de.slice(5))
      const fim = Number(ate.slice(0, 4)) * 100 + Number(ate.slice(5))
      const linhas = await db<Linha[]>`
        SELECT ano, mes, dia, energia_consumo, agua_consumo, gas_cozinha_consumo, gas_ar_consumo
          FROM acompanhamento_consumos.consumo_diario
         WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}
         ORDER BY ano, mes, dia`
      return {
        dias: linhas.map((l) => ({
          data: `${Number(l.ano)}-${pad(Number(l.mes))}-${pad(Number(l.dia))}`,
          consumo: {
            energia: num(l.energia_consumo),
            agua: num(l.agua_consumo),
            gasCozinha: num(l.gas_cozinha_consumo),
            gasAr: num(l.gas_ar_consumo),
          },
        })),
      }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

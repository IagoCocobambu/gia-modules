import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Auditoria da loja: os eventos de `consumo_auditoria_eventos` (contrato-dw §9) entre `de`
// 00:00 e `ate` 23:59:59, os mais novos primeiro, no máximo 1.000 (`limitado` avisa quando
// passou). Lê também os eventos que o GIA antigo grava na mesma tabela.
//
// `mudancas` vem de `detalhes.changes` (`{field, label, before, after}`); outros formatos de
// `detalhes` (importação `{quantidade, meses}`, exclusão antiga `{id, mes, ano}`) ficam sem
// mudanças — o resumo do evento já diz o que houve. `origemIa` = leitura por IA aprovada
// (R20, `detalhes.origem = 'ia'`).
//
// `criadoEm`: a data e hora como gravadas (`TIMESTAMP` sem fuso, no relógio do banco), em
// `AAAA-MM-DDTHH:MM:SS` — o mesmo formato dos outros "alterado em" do módulo.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  empresaId: number
  de: string
  ate: string
}

interface MudancaAuditoria {
  campo: string
  rotulo: string
  antes: string
  depois: string
}

interface EventoAuditoria {
  id: number
  usuario: string
  tela: string
  acao: string
  resumo: string
  mudancas: MudancaAuditoria[]
  origemIa: boolean
  criadoEm: string
}

interface Resposta {
  eventos: EventoAuditoria[]
  limitado: boolean
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/auditoria]'
const TIMEOUT_MS = 25_000
const LIMITE = 1000

const pad = (n: number) => String(n).padStart(2, '0')

function dataValida(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m || +m[1] < 2000 || +m[1] > 2100) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

/** `AAAA-MM-DD`, ou `AAAA-MM` (1º dia em `de`, último em `ate`); `null` se inválida. */
function dataDoPeriodo(v: unknown, ponta: 'inicio' | 'fim'): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  const m = /^(\d{4})-(\d{2})$/.exec(t)
  if (m) {
    if (+m[2] < 1 || +m[2] > 12) return null
    const ultimo = new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate()
    const d = `${m[1]}-${m[2]}-${ponta === 'inicio' ? '01' : pad(ultimo)}`
    return dataValida(d) ? d : null
  }
  return dataValida(t) ? t : null
}

function texto(v: unknown): string {
  if (v === null || v === undefined) return ''
  return typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v)
}

function lerDetalhes(v: unknown): Record<string, unknown> | null {
  let d = v
  // jsonb vem como objeto; texto (ou o "JSON duplo" de gravações antigas) é aberto aqui.
  for (let i = 0; i < 2 && typeof d === 'string'; i++) {
    try {
      d = JSON.parse(d)
    } catch {
      return null
    }
  }
  return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : null
}

function mudancasDe(detalhes: Record<string, unknown> | null): MudancaAuditoria[] {
  const lista = detalhes?.changes
  if (!Array.isArray(lista)) return []
  const out: MudancaAuditoria[] = []
  for (const c of lista) {
    if (!c || typeof c !== 'object') continue
    const r = c as Record<string, unknown>
    const campo = texto(r.field)
    out.push({
      campo,
      rotulo: texto(r.label) || campo,
      antes: texto(r.before),
      depois: texto(r.after),
    })
  }
  return out
}

// ── Erros ──────────────────────────────────────────────────────────────────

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
  const { loc } = await lojaDaEmpresa(ctx, ctx.body?.empresaId)
  const de = dataDoPeriodo(ctx.body?.de, 'inicio')
  const ate = dataDoPeriodo(ctx.body?.ate, 'fim')
  if (!de || !ate || de > ate)
    throw new HttpError(422, 'Período inválido: escolha a data inicial e a final.')

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const linhas = await db<Linha[]>`
        SELECT id, COALESCE(usuario, '') AS usuario, COALESCE(tela, '') AS tela,
               COALESCE(acao, '') AS acao, COALESCE(resumo, '') AS resumo, detalhes,
               to_char(criado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS criado_em
          FROM acompanhamento_consumos.consumo_auditoria_eventos
         WHERE loc_ref = ${loc}
           AND criado_em >= ${de}::date
           AND criado_em < ${ate}::date + 1
         ORDER BY criado_em DESC, id DESC
         LIMIT ${LIMITE + 1}::int`
      const eventos = linhas.slice(0, LIMITE).map((l): EventoAuditoria => {
        const detalhes = lerDetalhes(l.detalhes)
        return {
          id: Number(l.id),
          usuario: String(l.usuario),
          tela: String(l.tela),
          acao: String(l.acao),
          resumo: String(l.resumo),
          mudancas: mudancasDe(detalhes),
          origemIa: detalhes?.origem === 'ia',
          criadoEm: String(l.criado_em ?? ''),
        }
      })
      return { eventos, limitado: linhas.length > LIMITE }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

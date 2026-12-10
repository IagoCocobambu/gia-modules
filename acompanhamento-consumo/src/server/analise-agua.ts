import { defineHandler, getDbClient, HttpError } from '@gia-cb/sdk/server'

// Análise de Água (R22): por loja, o período contra os mesmos meses um ano antes.
//
// Por loja e período:
// - `consumoDiario`: soma de `consumo_resumo_mensal.agua` dos meses (o total do diário,
//   recalculado a cada gravação — R5);
// - `consumoConta` / `valorConta`: soma do consumo e do valor das faturas de água
//   (`consumo_valores_conta_fatura`, `utilidade = 'agua'`) com mês de REFERÊNCIA no período
//   (referência vazia = mês do pagamento);
// - `faturamento`: soma de `consumo_resumo_mensal.faturamento` dos meses com valor > 0.
// Do resumo só entram os meses com algum dia lançado no diário: o GIA antigo grava o resumo
// do mês só para guardar o faturamento, com o consumo zerado, e isso viraria consumo zero com
// faturamento cheio. Sem nenhuma linha → `null` (sem dado, nunca zero). As contas (variação, redução) são da tela.
//
// Lojas: pelo código no DW (`loc_ref` = vínculo TS2 da Empresa). As do escopo são os TS2 das
// Empresas do usuário (`ctx.empresas()`); com `.ler-rede`, qualquer código do DW (a lista vem
// do handler `lojas-rede`) — o SDK não dá o TS2 das Empresas fora do escopo (Q-03), então a
// permissão é conferida aqui com `hasPermission`. Só leitura. Uma consulta por tabela para
// todas as lojas (`loc_ref = ANY(...)`).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  lojas: string[]
  de: string
  ate: string
}

interface SeriesAgua {
  consumoDiario: number | null
  consumoConta: number | null
  valorConta: number | null
  faturamento: number | null
}

interface AnaliseAguaLoja {
  ref: string
  atual: SeriesAgua
  anterior: SeriesAgua
}

interface Resposta {
  lojas: AnaliseAguaLoja[]
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}

const MODULO = '[acompanhamento-consumo/analise-agua]'
const TIMEOUT_MS = 25_000
const MAX_LOJAS = 200

function mesAtualSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
    .format(new Date())
    .slice(0, 7)
}

function mesValido(v: unknown): v is string {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
  return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
}

/** `AAAA-MM` → `AAAA * 100 + MM`. */
const chaveMes = (mes: string) => Number(mes.slice(0, 4)) * 100 + Number(mes.slice(5, 7))

function quantosMeses(de: string, ate: string): number {
  const [a1, m1] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1) + 1
}

const umAnoAntes = (mes: string) => `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

const chaveLoja = (ref: string) => ref.trim().toLowerCase()

/** As refs do corpo, sem repetição; 422 quando faltam ou passam do limite. */
function lojasDoPedido(v: unknown): string[] {
  if (!Array.isArray(v) || v.length === 0) throw new HttpError(422, 'Escolha ao menos uma loja.')
  const vistas = new Map<string, string>()
  for (const r of v) {
    if (typeof r !== 'string' || !r.trim()) throw new HttpError(422, 'Loja inválida.')
    if (!vistas.has(chaveLoja(r))) vistas.set(chaveLoja(r), r.trim())
  }
  if (vistas.size > MAX_LOJAS)
    throw new HttpError(422, `Escolha no máximo ${MAX_LOJAS} lojas de uma vez.`)
  return [...vistas.values()]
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

// ── Handler ────────────────────────────────────────────────────────────────

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('acompanhamento-consumo.ler')
  const { de, ate } = ctx.body ?? ({} as Body)
  const pedidas = lojasDoPedido(ctx.body?.lojas)
  if (!mesValido(de) || !mesValido(ate) || de > ate)
    throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
  if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
  if (quantosMeses(de, ate) > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
  // O ONDE: loja do escopo (TS2 das Empresas do usuário) ou, com `.ler-rede`, qualquer loja
  // do DW — 403 fora.
  const doEscopo = new Set(
    (await ctx.empresas())
      .map((e) => e.locRefs?.TS2)
      .filter((r): r is string => !!r)
      .map(chaveLoja)
  )
  const foraDoEscopo = pedidas.some((r) => !doEscopo.has(chaveLoja(r)))
  const escopoTotal = (await ctx.empresaScope()).all
  if (foraDoEscopo && !escopoTotal && !(await ctx.hasPermission('acompanhamento-consumo.ler-rede')))
    throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
  const refs = pedidas
  const arrayRefs = `{${refs.map((r) => `"${r.replace(/["\\]/g, '\\$&')}"`).join(',')}}`
  const faixas = [chaveMes(de), chaveMes(ate), chaveMes(umAnoAntes(de)), chaveMes(umAnoAntes(ate))]

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const periodo = (expr: string) =>
        `CASE WHEN ${expr} BETWEEN $2::int AND $3::int THEN 'atual' ELSE 'anterior' END`
      const filtro = (expr: string) =>
        `(${expr} BETWEEN $2::int AND $3::int OR ${expr} BETWEEN $4::int AND $5::int)`
      const mesResumo = 'ano * 100 + mes'
      const mesFatura = 'COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)'
      const [resumos, faturas] = await Promise.all([
        db.unsafe<Linha[]>(
          `SELECT loc_ref, ${periodo(mesResumo)} AS periodo, SUM(agua) AS agua,
                  SUM(faturamento) FILTER (WHERE faturamento > 0) AS faturamento
             FROM acompanhamento_consumos.consumo_resumo_mensal r
            WHERE loc_ref = ANY($1::text[]) AND ${filtro(mesResumo)}
              -- só mês com consumo de água no diário: o resumo guarda 0 na água do mês em
              -- que a loja não lançou água (ou só leituras sem a da véspera), e o zero não é
              -- consumo
              AND EXISTS (SELECT 1 FROM acompanhamento_consumos.consumo_diario d
                           WHERE d.loc_ref = r.loc_ref AND d.ano = r.ano AND d.mes = r.mes
                             AND d.agua_consumo IS NOT NULL)
            GROUP BY 1, 2`,
          [arrayRefs, ...faixas]
        ),
        db.unsafe<Linha[]>(
          `SELECT loc_ref, ${periodo(mesFatura)} AS periodo, SUM(consumo) AS consumo,
                  SUM(valor) AS valor
             FROM acompanhamento_consumos.consumo_valores_conta_fatura
            WHERE loc_ref = ANY($1::text[]) AND utilidade = 'agua' AND ${filtro(mesFatura)}
            GROUP BY 1, 2`,
          [arrayRefs, ...faixas]
        ),
      ])

      const vazio = (): SeriesAgua => ({
        consumoDiario: null,
        consumoConta: null,
        valorConta: null,
        faturamento: null,
      })
      const porLoja = new Map<string, AnaliseAguaLoja>(
        refs.map((ref) => [chaveLoja(ref), { ref, atual: vazio(), anterior: vazio() }])
      )
      const serie = (l: Linha) => {
        const loja = porLoja.get(chaveLoja(String(l.loc_ref)))
        if (!loja) return null
        return l.periodo === 'atual' ? loja.atual : loja.anterior
      }
      for (const l of resumos) {
        const s = serie(l)
        if (!s) continue
        s.consumoDiario = num(l.agua)
        s.faturamento = num(l.faturamento)
      }
      for (const l of faturas) {
        const s = serie(l)
        if (!s) continue
        s.consumoConta = num(l.consumo)
        s.valorConta = num(l.valor)
      }
      return { lojas: [...porLoja.values()] }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

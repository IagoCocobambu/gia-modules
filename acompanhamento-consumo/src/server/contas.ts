import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Valores de conta da loja (aba Valores de conta e os Desvios), das mesmas tabelas do GIA
// antigo (contrato-dw §6 e §7):
//
// - `contas`: os cadastros (`consumo_valores_conta`) com mês de PAGAMENTO no período, cada
//   um com as faturas dele (`consumo_valores_conta_fatura`, uma por utilidade);
// - `faturas`: todas as faturas da loja cujo mês de REFERÊNCIA está no período ou no mesmo
//   período um ano antes (os Desvios comparam pelo mês de referência — R21), com o mês de
//   pagamento da conta-mãe. Referência vazia (linha antiga) vale o mês do pagamento.
//
// Tarifa: a gravada no DW (energia = concessionária + mercado livre juntos, como o legado
// grava); gravada vazia ou ≤ 0 é refeita com valor ÷ consumo, como o legado faz ao ler
// (contrato §6.2, `M:4816-4831`). A tarifa de cada parcela de energia (R19) é conta da tela.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface Body {
  empresaId: number
  de: string
  ate: string
}

interface Fatura {
  utilidade: Utilidade
  mesReferencia: string
  inicio: string
  fim: string
  consumo: number | null
  valor: number | null
}

interface ContaMes {
  id: number
  mes: string
  valores: PorUtilidade
  consumos: PorUtilidade
  valorEnergiaML: number | null
  consumoEnergiaML: number | null
  tarifas: PorUtilidade
  faturas: Fatura[]
  usuario: string
  alteradoEm: string | null
}

interface FaturaComPagamento extends Fatura {
  mesPagamento: string
}

interface Resposta {
  contas: ContaMes[]
  faturas: FaturaComPagamento[]
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/contas]'
const TIMEOUT_MS = 25_000
/** Valor do banco → utilidade da tela. */
const DO_BANCO: Record<string, Utilidade> = {
  energia: 'energia',
  agua: 'agua',
  gas_cozinha: 'gasCozinha',
  gas_ar: 'gasAr',
}
const ORDEM: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']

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

/** Tarifa gravada; vazia ou ≤ 0 → valor ÷ consumo (consumo ≤ 1e-9 → sem tarifa). */
function tarifa(gravada: unknown, valor: number | null, consumo: number | null): number | null {
  const t = num(gravada)
  if (t !== null && t > 0) return t
  if (valor === null || consumo === null || consumo <= 1e-9) return t
  return Math.round((valor / consumo) * 10000) / 10000
}

function montarFatura(l: Linha): Fatura | null {
  const utilidade =
    DO_BANCO[
      String(l.utilidade ?? '')
        .trim()
        .toLowerCase()
    ]
  if (!utilidade) return null
  return {
    utilidade,
    mesReferencia: `${Number(l.ano_ref)}-${pad(Number(l.mes_ref))}`,
    inicio: String(l.inicio ?? ''),
    fim: String(l.fim ?? ''),
    consumo: num(l.consumo),
    valor: num(l.valor),
  }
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
  const { empresaId, de, ate } = ctx.body ?? ({} as Body)
  const { loc } = await lojaDaEmpresa(ctx, empresaId)
  if (!mesValido(de) || !mesValido(ate) || de > ate)
    throw new HttpError(422, 'Período inválido: escolha o mês inicial e o final.')
  if (ate > mesAtualSP()) throw new HttpError(422, 'O período não pode passar do mês atual.')
  if (quantosMeses(de, ate) > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
  const inicio = chaveMes(de)
  const fim = chaveMes(ate)
  const inicioAnt = chaveMes(umAnoAntes(de))
  const fimAnt = chaveMes(umAnoAntes(ate))

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const [contas, faturasDasContas, faturasReferencia] = await Promise.all([
        db<Linha[]>`
          SELECT id, ano, mes, valor_energia, valor_agua, valor_gas_cozinha, valor_gas_ar,
                 "valor_energia_ML" AS valor_energia_ml, consumo_energia, consumo_agua,
                 consumo_gas_cozinha, consumo_gas_ar_cond, consuo_energia_ml,
                 valor_tarifa_energia, valor_tarifa_agua, valor_tarifa_gas_cozinha,
                 valor_tarifa_gas_ar, COALESCE(usuario, '') AS usuario,
                 to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
            FROM acompanhamento_consumos.consumo_valores_conta
           WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio}::int AND ${fim}::int
           ORDER BY ano, mes`,
        db<Linha[]>`
          SELECT ano, mes, utilidade,
                 COALESCE(ano_referencia, ano) AS ano_ref, COALESCE(mes_referencia, mes) AS mes_ref,
                 to_char(data_inicio, 'YYYY-MM-DD') AS inicio,
                 to_char(data_fim, 'YYYY-MM-DD') AS fim, consumo, valor
            FROM acompanhamento_consumos.consumo_valores_conta_fatura
           WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio}::int AND ${fim}::int`,
        db<Linha[]>`
          SELECT ano, mes, utilidade,
                 COALESCE(ano_referencia, ano) AS ano_ref, COALESCE(mes_referencia, mes) AS mes_ref,
                 to_char(data_inicio, 'YYYY-MM-DD') AS inicio,
                 to_char(data_fim, 'YYYY-MM-DD') AS fim, consumo, valor
            FROM acompanhamento_consumos.consumo_valores_conta_fatura
           WHERE loc_ref = ${loc}
             AND (COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)
                    BETWEEN ${inicio}::int AND ${fim}::int
                  OR COALESCE(ano_referencia, ano) * 100 + COALESCE(mes_referencia, mes)
                    BETWEEN ${inicioAnt}::int AND ${fimAnt}::int)
           ORDER BY ano_ref, mes_ref, utilidade, ano, mes`,
      ])

      const mesDe = (l: Linha) => `${Number(l.ano)}-${pad(Number(l.mes))}`
      const faturasPorMes = new Map<string, Fatura[]>()
      for (const l of faturasDasContas) {
        const f = montarFatura(l)
        if (!f) continue
        const lista = faturasPorMes.get(mesDe(l)) ?? []
        lista.push(f)
        faturasPorMes.set(mesDe(l), lista)
      }

      const listaContas: ContaMes[] = contas.map((c) => {
        const valores: PorUtilidade = {
          energia: num(c.valor_energia),
          agua: num(c.valor_agua),
          gasCozinha: num(c.valor_gas_cozinha),
          gasAr: num(c.valor_gas_ar),
        }
        const consumos: PorUtilidade = {
          energia: num(c.consumo_energia),
          agua: num(c.consumo_agua),
          gasCozinha: num(c.consumo_gas_cozinha),
          gasAr: num(c.consumo_gas_ar_cond),
        }
        const valorEnergiaML = num(c.valor_energia_ml)
        const consumoEnergiaML = num(c.consuo_energia_ml)
        const soma = (a: number | null, b: number | null) =>
          a === null && b === null ? null : (a ?? 0) + (b ?? 0)
        return {
          id: Number(c.id),
          mes: mesDe(c),
          valores,
          consumos,
          valorEnergiaML,
          consumoEnergiaML,
          tarifas: {
            energia: tarifa(
              c.valor_tarifa_energia,
              soma(valores.energia, valorEnergiaML),
              soma(consumos.energia, consumoEnergiaML)
            ),
            agua: tarifa(c.valor_tarifa_agua, valores.agua, consumos.agua),
            gasCozinha: tarifa(c.valor_tarifa_gas_cozinha, valores.gasCozinha, consumos.gasCozinha),
            gasAr: tarifa(c.valor_tarifa_gas_ar, valores.gasAr, consumos.gasAr),
          },
          faturas: (faturasPorMes.get(mesDe(c)) ?? []).sort(
            (a, b) => ORDEM.indexOf(a.utilidade) - ORDEM.indexOf(b.utilidade)
          ),
          usuario: String(c.usuario),
          alteradoEm: c.alterado_em ? String(c.alterado_em) : null,
        }
      })

      const faturas: FaturaComPagamento[] = []
      for (const l of faturasReferencia) {
        const f = montarFatura(l)
        if (f) faturas.push({ ...f, mesPagamento: mesDe(l) })
      }
      return { contas: listaContas, faturas }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

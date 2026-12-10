import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Painel: o total de cada utilidade e o faturamento de cada mês do período e dos mesmos
// meses um ano antes, mais a configuração da loja (metas, referências e limites de cor).
// As contas (razão, média, trimestre, meta, mapa de calor) são da tela (`src/regras.ts`).
//
// Fonte: `consumo_resumo_mensal`, recalculado a cada gravação (R5). Mês sem resumo e com
// lançamentos no diário: soma dos consumos do diário (contrato-dw §10.4). Mês sem nenhum dos
// dois: consumo `null` (sem dado, não zero — S8). Mês com resumo mas sem nenhum dia no
// diário também é `null`: o GIA antigo grava o resumo do mês só para guardar o faturamento,
// com o consumo zerado, e isso viraria um "consumo zero" que a loja não teve. Pelo mesmo
// motivo, cada utilidade é `null` no mês em que nenhum dia tem consumo dela (a loja só lançou
// o gás, ou lançou leituras sem a da véspera, que não dão consumo): o resumo guarda 0, e o
// zero bateria qualquer meta.
//
// Faturamento (provisório, até a P5): o guardado em `consumo_resumo_mensal.faturamento`, que
// o GIA antigo grava a cada lançamento a partir da API do DW. Zero ou vazio → `null`, e a
// tela avisa que faltou (R24) — nunca mostra zero como se a loja não tivesse vendido.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface Body {
  empresaId: number
  de: string
  ate: string
}

interface ResumoMes {
  mes: string
  consumo: PorUtilidade
  /** Dias com consumo lançado no Diário, por utilidade (a média por dia da chave Diário). */
  dias: PorUtilidade<number>
  faturamento: number | null
}

interface Configuracoes {
  existe: boolean
  metas: PorUtilidade<number>
  referencias: PorUtilidade<number>
  limites: PorUtilidade<number>
  lancarConsumo: PorUtilidade<boolean>
  multiAgua: boolean
  nomesAgua: string[]
  multiGasCozinha: boolean
  nomesGasCozinha: string[]
  multiEnergia: boolean
  aguaMensal: number
  aguaDiario: number
  gasCozinhaDiario: number
  atualizadoPor: string | null
  atualizadoEm: string | null
}

/** Consumo do último dia lançado de uma utilidade no último mês do período. */
interface DiaConsumo {
  /** `AAAA-MM-DD` */
  data: string
  consumo: number
}

interface Resposta {
  meses: ResumoMes[]
  anteriores: ResumoMes[]
  config: Configuracoes
  ultimoDia: PorUtilidade<DiaConsumo | null>
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/painel]'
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

const umAnoAntes = (mes: string) => `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// ── Configuração (cópia em configuracoes.ts e diario.ts) ────────────────────

const PADRAO_REFERENCIA: PorUtilidade<number> = {
  energia: 1500,
  agua: 25,
  gasCozinha: 115,
  gasAr: 50,
}
const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']

/** Configuração da loja; coluna vazia (ou loja sem linha) fica com o padrão (contrato §14). */
async function lerConfig(db: Sql, loc: string): Promise<Configuracoes> {
  const [c] = await db<Linha[]>`
    SELECT *, to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
      FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
  const n = (k: string, padrao: number) => num(c?.[k]) ?? padrao
  const b = (k: string) => c?.[k] === true
  const t = (k: string, padrao: string) => String(c?.[k] ?? '').trim() || padrao
  return {
    existe: c !== undefined,
    metas: {
      energia: n('meta_energia', 95),
      agua: n('meta_agua', 95),
      gasCozinha: n('meta_gas_cozinha', 95),
      gasAr: n('meta_gas_ar', 95),
    },
    referencias: {
      energia: n('ref_energia', PADRAO_REFERENCIA.energia),
      agua: n('ref_agua', PADRAO_REFERENCIA.agua),
      gasCozinha: n('ref_gas_cozinha', PADRAO_REFERENCIA.gasCozinha),
      gasAr: n('ref_gas_ar_cond', PADRAO_REFERENCIA.gasAr),
    },
    limites: {
      energia: n('heatmap_energia', 5),
      agua: n('heatmap_agua', 5),
      gasCozinha: n('heatmap_gas_cozinha', 5),
      gasAr: n('heatmap_gas_ar_cond', 5),
    },
    lancarConsumo: {
      energia: b('lancar_consumo_energia'),
      agua: b('lancar_consumo_agua'),
      gasCozinha: b('lancar_consumo_gas_cozinha'),
      gasAr: b('lancar_consumo_gas_ar'),
    },
    multiAgua: b('multi_agua_ativo'),
    nomesAgua: NOMES_AGUA.map((p, i) => t(`agua${i + 1}_nome`, p)),
    multiGasCozinha: b('multi_gas_cozinha_ativo'),
    nomesGasCozinha: NOMES_GAS.map((p, i) => t(`gas_cozinha${i + 1}_nome`, p)),
    multiEnergia: b('multi_energia_ativo'),
    aguaMensal: n('agua_mensal', 25),
    aguaDiario: n('agua_diario', 25),
    gasCozinhaDiario: n('gas_cozinha_diario', 115),
    atualizadoPor: c?.usuario ? String(c.usuario) : null,
    atualizadoEm: c?.alterado_em ? String(c.alterado_em) : null,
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
  const meses = mesesDoPeriodo(de, ate)
  if (meses.length > 12) throw new HttpError(422, 'Escolha no máximo 12 meses.')
  const anteriores = meses.map(umAnoAntes)

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const inicio = Number(anteriores[0].slice(0, 4)) * 100 + Number(anteriores[0].slice(5))
      const fim = Number(ate.slice(0, 4)) * 100 + Number(ate.slice(5))
      const anoFim = Number(ate.slice(0, 4))
      const mesFim = Number(ate.slice(5))
      const [config, resumos, doDiario, dias] = await Promise.all([
        lerConfig(db, loc),
        db<Linha[]>`
          SELECT ano, mes, energia, agua, gas_cozinha, gas_ar_cond, faturamento
            FROM acompanhamento_consumos.consumo_resumo_mensal
           WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}`,
        db<Linha[]>`
          SELECT ano, mes, SUM(energia_consumo) AS energia, SUM(agua_consumo) AS agua,
                 SUM(gas_cozinha_consumo) AS gas_cozinha, SUM(gas_ar_consumo) AS gas_ar_cond,
                 -- dias com consumo de cada utilidade: leitura sem a da véspera não tem consumo
                 COUNT(energia_consumo) AS dias_energia,
                 COUNT(agua_consumo) AS dias_agua,
                 COUNT(gas_cozinha_consumo) AS dias_gas_cozinha,
                 COUNT(gas_ar_consumo) AS dias_gas_ar_cond
            FROM acompanhamento_consumos.consumo_diario
           WHERE loc_ref = ${loc} AND ano * 100 + mes BETWEEN ${inicio} AND ${fim}
           GROUP BY ano, mes`,
        // Último dia com consumo de cada utilidade no último mês do período (o "consumo do
        // dia" dos cartões e do gráfico). Um SELECT por coluna: cada utilidade tem o seu dia.
        db<Linha[]>`
          (SELECT 'energia' AS u, data_registro::text AS data, energia_consumo AS consumo
             FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
              AND energia_consumo IS NOT NULL
            ORDER BY dia DESC LIMIT 1)
          UNION ALL
          (SELECT 'agua', data_registro::text, agua_consumo
             FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
              AND agua_consumo IS NOT NULL
            ORDER BY dia DESC LIMIT 1)
          UNION ALL
          (SELECT 'gasCozinha', data_registro::text, gas_cozinha_consumo
             FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
              AND gas_cozinha_consumo IS NOT NULL
            ORDER BY dia DESC LIMIT 1)
          UNION ALL
          (SELECT 'gasAr', data_registro::text, gas_ar_consumo
             FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = ${loc} AND ano = ${anoFim} AND mes = ${mesFim}
              AND gas_ar_consumo IS NOT NULL
            ORDER BY dia DESC LIMIT 1)`,
      ])
      const chave = (l: Linha) => `${Number(l.ano)}-${pad(Number(l.mes))}`
      const porMes = new Map(resumos.map((l) => [chave(l), l]))
      const porMesDiario = new Map(doDiario.map((l) => [chave(l), l]))
      const montar = (mes: string): ResumoMes => {
        // Sem nenhum dia lançado no mês, o resumo só guarda o faturamento (consumo zerado).
        const dias = porMesDiario.get(mes)
        const r = dias ? (porMes.get(mes) ?? dias) : undefined
        const fat = num(porMes.get(mes)?.faturamento)
        // Utilidade sem nenhuma leitura no mês: sem dado (`null`), nunca o 0 do resumo.
        const valor = (coluna: string) =>
          r && Number(dias?.[`dias_${coluna}`]) > 0 ? (num(r[coluna]) ?? 0) : null
        const nDias = (coluna: string) => Number(dias?.[`dias_${coluna}`] ?? 0) || 0
        return {
          mes,
          consumo: {
            energia: valor('energia'),
            agua: valor('agua'),
            gasCozinha: valor('gas_cozinha'),
            gasAr: valor('gas_ar_cond'),
          },
          dias: {
            energia: nDias('energia'),
            agua: nDias('agua'),
            gasCozinha: nDias('gas_cozinha'),
            gasAr: nDias('gas_ar_cond'),
          },
          faturamento: fat !== null && fat > 0 ? fat : null,
        }
      }
      const ultimoDia: PorUtilidade<DiaConsumo | null> = {
        energia: null,
        agua: null,
        gasCozinha: null,
        gasAr: null,
      }
      for (const d of dias) {
        const consumo = num(d.consumo)
        if (consumo !== null)
          ultimoDia[d.u as Utilidade] = { data: String(d.data).slice(0, 10), consumo }
      }
      return {
        meses: meses.map(montar),
        anteriores: anteriores.map(montar),
        config,
        ultimoDia,
      }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

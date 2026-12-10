import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Diário de um mês: um lançamento por dia, com leitura, consumo em 24 h e evolução de cada
// utilidade (e dos relógios e medidores internos), o último lançamento antes do mês (consumo
// do dia 1 e aviso de dia anterior faltando — R14), os últimos consumos positivos de cada
// utilidade (aviso de leitura atípica — R11, só na tela), a configuração, os medidores
// internos e as trocas de medidor da loja.
//
// Consumo e evolução são os gravados pelo recálculo (`gravar-diario`); evolução volta em
// FRAÇÃO (o DW guarda em pontos percentuais).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface Body {
  empresaId: number
  mes: string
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

interface Relogios {
  leitura: (number | null)[]
  consumo: (number | null)[]
  evolucao: (number | null)[]
}

interface LancamentoDia {
  id: number
  data: string
  hora: string | null
  responsavel: string
  usuario: string
  alteradoEm: string | null
  leitura: PorUtilidade
  consumo: PorUtilidade
  evolucao: PorUtilidade
  relogiosAgua: Relogios
  relogiosGasCozinha: Relogios
  medidores: { medidorId: number; leitura: number | null; consumo: number | null }[]
}

interface MedidorEnergia {
  id: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
  desativadoEm: string | null
  desativadoPor: string | null
}

interface TrocaMedidor {
  id: number
  utilidade: Utilidade
  data: string
  leituraAntiga: number | null
  leituraNova: number | null
  diferenca: number | null
  observacao: string
  usuario: string
  ativo: boolean
  alteradoEm: string | null
}

interface Resposta {
  mes: string
  dias: LancamentoDia[]
  anterior: LancamentoDia | null
  recentes: PorUtilidade<number[]>
  config: Configuracoes
  medidores: MedidorEnergia[]
  trocas: TrocaMedidor[]
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/diario]'
const TIMEOUT_MS = 25_000

function mesValido(v: unknown): v is string {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
  return m !== null && +m[1] >= 2000 && +m[2] >= 1 && +m[2] <= 12
}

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

const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
const PREFIXO: Record<Utilidade, string> = {
  energia: 'energia',
  agua: 'agua',
  gasCozinha: 'gas_cozinha',
  gasAr: 'gas_ar',
}
const DO_BANCO: Record<string, Utilidade> = {
  energia: 'energia',
  agua: 'agua',
  gas_cozinha: 'gasCozinha',
  gas_ar: 'gasAr',
}

const fracao = (v: unknown) => {
  const n = num(v)
  return n === null ? null : n / 100
}

function relogios(l: Linha, prefixo: string, n: number): Relogios {
  const idx = Array.from({ length: n }, (_, i) => `${prefixo}${i + 1}`)
  return {
    leitura: idx.map((c) => num(l[`${c}_leitura`])),
    consumo: idx.map((c) => num(l[`${c}_consumo`])),
    evolucao: idx.map((c) => fracao(l[`${c}_evolucao`])),
  }
}

function lancamento(l: Linha, medidores: LancamentoDia['medidores']): LancamentoDia {
  const por = (sufixo: string, f: (v: unknown) => number | null) =>
    Object.fromEntries(UTILIDADES.map((u) => [u, f(l[`${PREFIXO[u]}_${sufixo}`])])) as PorUtilidade
  return {
    id: Number(l.id),
    data: String(l.data),
    hora: l.hora ? String(l.hora) : null,
    responsavel: String(l.responsavel ?? ''),
    usuario: String(l.usuario ?? ''),
    alteradoEm: l.alterado_em ? String(l.alterado_em) : null,
    leitura: por('leitura', num),
    consumo: por('consumo', num),
    evolucao: por('evolucao', fracao),
    relogiosAgua: relogios(l, 'agua', 5),
    relogiosGasCozinha: relogios(l, 'gas_cozinha', 2),
    medidores,
  }
}

const COLUNAS = `*, to_char(data_registro, 'YYYY-MM-DD') AS data, to_char(hora_registro, 'HH24:MI') AS hora,
  to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em`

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
  const { empresaId, mes } = ctx.body ?? ({} as Body)
  const { loc } = await lojaDaEmpresa(ctx, empresaId)
  if (!mesValido(mes)) throw new HttpError(422, 'Mês inválido (AAAA-MM).')
  const [ano, m] = mes.split('-').map(Number)
  const inicio = `${mes}-01`
  const fim = new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10)

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql & {
        unsafe: <T = Linha[]>(q: string, p?: unknown[]) => Promise<T>
      }
      const [config, linhas, antes, medidoresCad, trocas, recentesLinhas] = await Promise.all([
        lerConfig(db, loc),
        db.unsafe<Linha[]>(
          `SELECT ${COLUNAS} FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = $1 AND data_registro BETWEEN $2::date AND $3::date
            ORDER BY data_registro`,
          [loc, inicio, fim]
        ),
        db.unsafe<Linha[]>(
          `SELECT ${COLUNAS} FROM acompanhamento_consumos.consumo_diario
            WHERE loc_ref = $1 AND data_registro < $2::date
            ORDER BY data_registro DESC LIMIT 1`,
          [loc, inicio]
        ),
        db<Linha[]>`
          SELECT id, nome, ordem, ativo, lancar_consumo, usuario,
                 to_char(desativado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS desativado_em, desativado_por
            FROM acompanhamento_consumos.consumo_energia_medidores
           WHERE loc_ref = ${loc} ORDER BY ordem, id`,
        db<Linha[]>`
          SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
                 leitura_nova_inicial, valor_offset, observacao, usuario, ativo,
                 to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
            FROM acompanhamento_consumos.consumo_trocas_medidor
           WHERE loc_ref = ${loc} ORDER BY data_troca DESC, id DESC`,
        // Últimos 15 consumos positivos de cada utilidade até o fim do mês (R11).
        db<Linha[]>`
          SELECT u, v FROM (
            SELECT u, v, ROW_NUMBER() OVER (PARTITION BY u ORDER BY data_registro DESC) AS n
              FROM acompanhamento_consumos.consumo_diario d
              CROSS JOIN LATERAL (VALUES ('energia', d.energia_consumo), ('agua', d.agua_consumo),
                                         ('gas_cozinha', d.gas_cozinha_consumo),
                                         ('gas_ar', d.gas_ar_consumo)) AS x(u, v)
             WHERE d.loc_ref = ${loc} AND d.data_registro <= ${fim}::date AND x.v > 0
          ) t WHERE n <= 15`,
      ])
      const ids = [...linhas, ...antes].map((l) => Number(l.id))
      const leiturasMed =
        ids.length === 0
          ? []
          : await db<Linha[]>`
              SELECT consumo_diario_id, medidor_id, leitura, consumo
                FROM acompanhamento_consumos.consumo_diario_energia_medidores
               WHERE consumo_diario_id = ANY(${ids}::bigint[])`
      const medPorDia = new Map<number, LancamentoDia['medidores']>()
      for (const x of leiturasMed) {
        const lista = medPorDia.get(Number(x.consumo_diario_id)) ?? []
        lista.push({
          medidorId: Number(x.medidor_id),
          leitura: num(x.leitura),
          consumo: num(x.consumo),
        })
        medPorDia.set(Number(x.consumo_diario_id), lista)
      }
      const recentes: PorUtilidade<number[]> = { energia: [], agua: [], gasCozinha: [], gasAr: [] }
      for (const r of recentesLinhas) {
        const u = DO_BANCO[String(r.u)]
        const v = num(r.v)
        if (u && v !== null) recentes[u].push(v)
      }
      return {
        mes,
        dias: linhas.map((l) => lancamento(l, medPorDia.get(Number(l.id)) ?? [])),
        anterior: antes[0] ? lancamento(antes[0], medPorDia.get(Number(antes[0].id)) ?? []) : null,
        recentes,
        config,
        medidores: medidoresCad.map((x) => ({
          id: Number(x.id),
          nome: String(x.nome ?? ''),
          ordem: Number(x.ordem ?? 0),
          ativo: x.ativo !== false,
          lancarConsumo: x.lancar_consumo === true,
          desativadoEm: x.desativado_em ? String(x.desativado_em) : null,
          desativadoPor: x.desativado_por ? String(x.desativado_por) : null,
        })),
        trocas: trocas.map((t) => ({
          id: Number(t.id),
          utilidade: DO_BANCO[String(t.utilidade)] ?? 'energia',
          data: String(t.data),
          leituraAntiga: num(t.leitura_antiga_final),
          leituraNova: num(t.leitura_nova_inicial),
          diferenca: num(t.valor_offset),
          observacao: String(t.observacao ?? ''),
          usuario: String(t.usuario ?? ''),
          ativo: t.ativo !== false,
          alteradoEm: t.alterado_em ? String(t.alterado_em) : null,
        })),
      }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

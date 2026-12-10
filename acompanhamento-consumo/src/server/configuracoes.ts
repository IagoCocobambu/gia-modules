import { defineHandler, getDbClient, HttpError, type ServerContext } from '@gia-cb/sdk/server'

// Configurações da loja (aba Configurações e o que as outras abas precisam saber do modo de
// lançamento e dos relógios): a linha de `consumo_configuracoes` e os medidores internos de
// energia (`consumo_energia_medidores`), inclusive os desativados (o histórico deles
// continua no diário), em `ordem, id` — contrato-dw §3 e §4.
//
// Loja sem linha: `existe: false` e os padrões do contrato §14. Linha com coluna vazia: o
// padrão daquela coluna (nunca 0 no lugar de vazio).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface Body {
  empresaId: number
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

interface MedidorEnergia {
  id: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
  desativadoEm: string | null
  desativadoPor: string | null
}

interface Resposta {
  config: Configuracoes
  medidores: MedidorEnergia[]
}

type Linha = Record<string, unknown>
type Sql = <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]) => Promise<T>

const MODULO = '[acompanhamento-consumo/configuracoes]'
const TIMEOUT_MS = 25_000

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// ── Configuração (cópia em painel.ts e diario.ts) ───────────────────────────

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

/** Medidores internos de energia da loja, ativos e inativos (cópia em gravar-configuracoes.ts). */
async function lerMedidores(db: Sql, loc: string): Promise<MedidorEnergia[]> {
  const linhas = await db<Linha[]>`
    SELECT id, nome, ordem, COALESCE(ativo, TRUE) AS ativo,
           COALESCE(lancar_consumo, FALSE) AS lancar_consumo,
           to_char(desativado_em, 'YYYY-MM-DD"T"HH24:MI:SS') AS desativado_em, desativado_por
      FROM acompanhamento_consumos.consumo_energia_medidores
     WHERE loc_ref = ${loc}
     ORDER BY ordem, id`
  return linhas.map((m) => ({
    id: Number(m.id),
    nome: String(m.nome ?? '').trim() || `Energia ${Number(m.ordem) || ''}`.trim(),
    ordem: Number(m.ordem) || 0,
    ativo: m.ativo === true,
    lancarConsumo: m.lancar_consumo === true,
    desativadoEm: m.desativado_em ? String(m.desativado_em) : null,
    desativadoPor: m.desativado_por ? String(m.desativado_por) : null,
  }))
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

  try {
    return await comTempoLimite(async () => {
      const db = (await getDbClient()) as unknown as Sql
      const [config, medidores] = await Promise.all([lerConfig(db, loc), lerMedidores(db, loc)])
      return { config, medidores }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

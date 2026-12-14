// Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
// linha só (com tudo numa linha, o Prettier a quebraria em várias).
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'
import type { ServerContext } from '@gia-cb/sdk/server'

// Grava as configurações da loja no DW (`consumo_configuracoes`) e os medidores internos de
// energia (`consumo_energia_medidores`), nas mesmas tabelas do GIA antigo (contrato-dw §11.5).
//
// Tudo numa transação só (padrão 13), em fila com as outras gravações da loja pelo
// `pg_advisory_xact_lock` da loja (o mesmo do gravar-diario: não há registro-pai para o
// `FOR UPDATE`):
// - upsert de TODAS as colunas da configuração (como o legado);
// - medidores: com `id` → UPDATE (desativar grava `desativado_em/por`, reativar limpa os
//   dois); sem `id` → INSERT; medidor da loja que não veio na lista → desativado.
// - evento na auditoria (`tela = 'configuracoes'`), com o antes → depois de cada campo.
//
// Diferenças combinadas em relação ao legado (docs/conceito.md §5):
// - faixas conferidas no servidor (R17): metas e limites de cor de 0 a 100%, referências e
//   metas diárias ≥ 0, nomes até 60 caracteres, até 30 medidores;
// - campo ausente no corpo é recusado (o legado gravava 0);
// - medidor novo é sempre um medidor novo: o legado "reaproveitava" um inativo da mesma
//   `ordem` e o novo herdava o histórico dele (contrato §15.10);
// - medidor com `id` de outra loja é recusado (422);
// - configurações passam a ir para a auditoria (o legado não registrava);
// - com os medidores internos ligados, o total de energia é a soma deles (R4): os medidores
//   ativos passam a seguir o modo da energia (somar leitura com consumo não faz sentido).
// Mudar o modo de lançamento não reescreve o histórico (R2), como no legado.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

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

type EntradaConfiguracoes = Omit<Configuracoes, 'existe' | 'atualizadoPor' | 'atualizadoEm'>

interface MedidorEnergia {
  id: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
  desativadoEm: string | null
  desativadoPor: string | null
}

interface EntradaMedidor {
  id?: number
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
}

interface Body {
  empresaId: number
  config: EntradaConfiguracoes
  medidores: EntradaMedidor[]
}

interface Resposta {
  config: Configuracoes
  medidores: MedidorEnergia[]
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}
type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

const MODULO = '[acompanhamento-consumo/gravar-configuracoes]'
/** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
const LOJA_DE_TESTE = 'lab cb'
const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
const ROTULO: Record<Utilidade, string> = {
  energia: 'Energia',
  agua: 'Água',
  gasCozinha: 'Gás de cozinha',
  gasAr: 'Gás do ar',
}
/** Colunas por utilidade (atenção às grafias: `gas_ar_cond` × `gas_ar` — contrato §15.2). */
const COL_META: Record<Utilidade, string> = {
  energia: 'meta_energia',
  agua: 'meta_agua',
  gasCozinha: 'meta_gas_cozinha',
  gasAr: 'meta_gas_ar',
}
const COL_REF: Record<Utilidade, string> = {
  energia: 'ref_energia',
  agua: 'ref_agua',
  gasCozinha: 'ref_gas_cozinha',
  gasAr: 'ref_gas_ar_cond',
}
const COL_LIMITE: Record<Utilidade, string> = {
  energia: 'heatmap_energia',
  agua: 'heatmap_agua',
  gasCozinha: 'heatmap_gas_cozinha',
  gasAr: 'heatmap_gas_ar_cond',
}
const COL_MODO: Record<Utilidade, string> = {
  energia: 'lancar_consumo_energia',
  agua: 'lancar_consumo_agua',
  gasCozinha: 'lancar_consumo_gas_cozinha',
  gasAr: 'lancar_consumo_gas_ar',
}
const NOMES_AGUA = ['Água Bar', 'Água Cozinha', 'Água Banheiros', 'Água Salão', 'Água Externa']
const NOMES_GAS = ['Gás Cozinha 1', 'Gás Cozinha 2']
const PADRAO_REFERENCIA: PorUtilidade<number> = {
  energia: 1500,
  agua: 25,
  gasCozinha: 115,
  gasAr: 50,
}
const MAX_MEDIDORES = 30
/** `NUMERIC(10,2)` no DW (referências e metas diárias). */
const MAX_VALOR = 1e8

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// ── Validação ──────────────────────────────────────────────────────────────

function numeroFaixa(v: unknown, campo: string, min: number, max: number): number {
  if (v === null || v === undefined || v === '')
    throw new HttpError(422, `${campo}: informe um valor.`)
  const n = Number(v)
  if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
  if (n < min || n > max)
    throw new HttpError(
      422,
      max >= MAX_VALOR
        ? `${campo}: não pode ser negativo.`
        : `${campo}: use um valor de ${min} a ${max}.`
    )
  return Math.round(n * 100) / 100
}

function nomes(v: unknown, padroes: string[], campo: string): string[] {
  if (v !== undefined && v !== null && !Array.isArray(v))
    throw new HttpError(422, `${campo}: lista inválida.`)
  const lista = Array.isArray(v) ? v : []
  if (lista.length > padroes.length)
    throw new HttpError(422, `${campo}: no máximo ${padroes.length} nomes.`)
  return padroes.map((p, i) => {
    const t = typeof lista[i] === 'string' ? (lista[i] as string).trim() : ''
    if (t.length > 60) throw new HttpError(422, `${campo} ${i + 1}: no máximo 60 caracteres.`)
    return t || p
  })
}

interface ConfigValidada {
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
}

function validarConfig(v: unknown): ConfigValidada {
  if (!v || typeof v !== 'object') throw new HttpError(422, 'Configurações ausentes.')
  const o = v as Record<string, unknown>
  const grupo = (k: string) =>
    (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>
  const metas = grupo('metas')
  const refs = grupo('referencias')
  const limites = grupo('limites')
  const modos = grupo('lancarConsumo')
  const porU = <T>(f: (u: Utilidade) => T) =>
    Object.fromEntries(UTILIDADES.map((u) => [u, f(u)])) as PorUtilidade<T>
  return {
    metas: porU((u) => numeroFaixa(metas[u], `Meta de ${ROTULO[u].toLowerCase()} (%)`, 0, 100)),
    referencias: porU((u) =>
      numeroFaixa(refs[u], `Referência de ${ROTULO[u].toLowerCase()}`, 0, MAX_VALOR - 0.01)
    ),
    limites: porU((u) =>
      numeroFaixa(limites[u], `Limite de cor de ${ROTULO[u].toLowerCase()} (%)`, 0, 100)
    ),
    lancarConsumo: porU((u) => modos[u] === true),
    multiAgua: o.multiAgua === true,
    nomesAgua: nomes(o.nomesAgua, NOMES_AGUA, 'Relógio de água'),
    multiGasCozinha: o.multiGasCozinha === true,
    nomesGasCozinha: nomes(o.nomesGasCozinha, NOMES_GAS, 'Relógio de gás de cozinha'),
    multiEnergia: o.multiEnergia === true,
    aguaMensal: numeroFaixa(o.aguaMensal, 'Meta mensal de água', 0, MAX_VALOR - 0.01),
    aguaDiario: numeroFaixa(o.aguaDiario, 'Meta diária de água', 0, MAX_VALOR - 0.01),
    gasCozinhaDiario: numeroFaixa(
      o.gasCozinhaDiario,
      'Meta diária de gás de cozinha',
      0,
      MAX_VALOR - 0.01
    ),
  }
}

interface MedidorValidado {
  id: number | null
  nome: string
  ordem: number
  ativo: boolean
  lancarConsumo: boolean
}

function validarMedidores(v: unknown): MedidorValidado[] {
  if (!Array.isArray(v)) throw new HttpError(422, 'Lista de medidores internos inválida.')
  if (v.length > MAX_MEDIDORES)
    throw new HttpError(422, `No máximo ${MAX_MEDIDORES} medidores internos de energia.`)
  const ids = new Set<number>()
  return v.map((m, i) => {
    const r = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
    const onde = `Medidor interno ${i + 1}`
    const id = r.id === undefined || r.id === null ? null : Number(r.id)
    if (id !== null) {
      if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(422, `${onde}: inválido.`)
      if (ids.has(id)) throw new HttpError(422, `${onde}: repetido na lista.`)
      ids.add(id)
    }
    const nome = typeof r.nome === 'string' ? r.nome.trim() : ''
    if (!nome) throw new HttpError(422, `${onde}: informe o nome.`)
    if (nome.length > 80) throw new HttpError(422, `${onde}: nome com no máximo 80 caracteres.`)
    const ordem = r.ordem === undefined || r.ordem === null ? i + 1 : Number(r.ordem)
    if (!Number.isSafeInteger(ordem) || ordem < 0 || ordem > 9999)
      throw new HttpError(422, `${onde}: ordem inválida.`)
    return { id, nome, ordem, ativo: r.ativo !== false, lancarConsumo: r.lancarConsumo === true }
  })
}

// ── Leitura (cópia de configuracoes.ts) ─────────────────────────────────────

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

// ── Auditoria ──────────────────────────────────────────────────────────────

type Retrato = Record<string, { rotulo: string; valor: string }>

const NAO_INFORMADO = 'Não informado'
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))
const simNao = (v: unknown) =>
  v === null || v === undefined ? NAO_INFORMADO : v === true ? 'Sim' : 'Não'

/** O que está gravado (cru: coluna vazia aparece como "Não informado"), para o antes → depois. */
async function retrato(tx: Sql, loc: string): Promise<{ existe: boolean; r: Retrato }> {
  const r: Retrato = {}
  const [c] = await tx<Linha[]>`
    SELECT * FROM acompanhamento_consumos.consumo_configuracoes WHERE loc_ref = ${loc}`
  if (c) {
    for (const u of UTILIDADES) {
      const nome = ROTULO[u]
      r[COL_MODO[u]] = {
        rotulo: `${nome} - modo de lançamento`,
        valor:
          c[COL_MODO[u]] === null || c[COL_MODO[u]] === undefined
            ? NAO_INFORMADO
            : c[COL_MODO[u]] === true
              ? 'Consumo do dia'
              : 'Leitura do relógio',
      }
      r[COL_META[u]] = { rotulo: `${nome} - meta (%)`, valor: txt(num(c[COL_META[u]])) }
      r[COL_REF[u]] = { rotulo: `${nome} - referência diária`, valor: txt(num(c[COL_REF[u]])) }
      r[COL_LIMITE[u]] = {
        rotulo: `${nome} - limite de cor (%)`,
        valor: txt(num(c[COL_LIMITE[u]])),
      }
    }
    r.agua_mensal = { rotulo: 'Meta mensal de água', valor: txt(num(c.agua_mensal)) }
    r.agua_diario = { rotulo: 'Meta diária de água', valor: txt(num(c.agua_diario)) }
    r.gas_cozinha_diario = {
      rotulo: 'Meta diária de gás de cozinha',
      valor: txt(num(c.gas_cozinha_diario)),
    }
    r.multi_agua_ativo = { rotulo: 'Relógios de água', valor: simNao(c.multi_agua_ativo) }
    NOMES_AGUA.forEach((_, i) => {
      r[`agua${i + 1}_nome`] = {
        rotulo: `Nome do relógio de água ${i + 1}`,
        valor: txt(c[`agua${i + 1}_nome`]),
      }
    })
    r.multi_gas_cozinha_ativo = {
      rotulo: 'Relógios de gás de cozinha',
      valor: simNao(c.multi_gas_cozinha_ativo),
    }
    NOMES_GAS.forEach((_, i) => {
      r[`gas_cozinha${i + 1}_nome`] = {
        rotulo: `Nome do relógio de gás de cozinha ${i + 1}`,
        valor: txt(c[`gas_cozinha${i + 1}_nome`]),
      }
    })
    r.multi_energia_ativo = {
      rotulo: 'Medidores internos de energia',
      valor: simNao(c.multi_energia_ativo),
    }
  }
  for (const m of await lerMedidores(tx, loc)) {
    r[`medidor_${m.id}`] = {
      rotulo: `Medidor interno ${m.nome}`,
      valor: `${m.nome} (ordem ${m.ordem}, ${m.lancarConsumo ? 'consumo do dia' : 'leitura do relógio'}, ${m.ativo ? 'ativo' : 'desativado'})`,
    }
  }
  return { existe: c !== undefined, r }
}

function mudancas(antes: Retrato | null, depois: Retrato | null) {
  const chaves = new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])
  const out: { field: string; label: string; before: string; after: string }[] = []
  for (const k of chaves) {
    const a = antes?.[k]?.valor ?? NAO_INFORMADO
    const d = depois?.[k]?.valor ?? NAO_INFORMADO
    if (a !== d)
      out.push({ field: k, label: (depois?.[k] ?? antes?.[k])?.rotulo ?? k, before: a, after: d })
  }
  return out
}

async function registrarEvento(
  tx: Sql,
  loc: string,
  usuario: string,
  acao: string,
  resumo: string,
  detalhes: unknown
) {
  await tx`
    INSERT INTO acompanhamento_consumos.consumo_auditoria_eventos
           (loc_ref, usuario, tela, acao, status, resumo, detalhes)
    VALUES (${loc}, ${usuario}, 'configuracoes', ${acao}, 'sucesso', ${resumo},
            ${JSON.stringify(detalhes)}::text::jsonb)`
}

// ── Trava de teste e erros ─────────────────────────────────────────────────

/**
 * Trava de teste (padrão 12, FECHADA POR PADRÃO desde a 0.2.1 — devolutiva do time do Portal GIA,
 * rodada 2). Homologação e produção usam o MESMO DW, então esquecer a configuração nunca pode
 * abrir a gravação. `ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE`:
 * - ausente ou vazia: só a loja de teste grava, a do código `lab cb` no DW (TS2 da
 *   `999.CB TECH HOMOLOG`, o mesmo em todo ambiente); as outras recebem 403;
 * - id numérico da Empresa (homologação): só essa Empresa grava;
 * - `producao`: todas as lojas gravam (produção);
 * - outro valor: recusa toda gravação (503, motivo no log).
 * Declarada no `config.secrets` (fim do arquivo): é o `secrets_required` que o `gia install`
 * mostra ao time GIA para cadastrar em cada ambiente.
 */
function travaDeTeste(empresaId: number, loc: string): void {
  const valor = envOptional('ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE')?.trim().toLowerCase() ?? ''
  if (valor === 'producao') return
  let liberada: boolean
  if (valor === '') {
    liberada = loc.trim().toLowerCase() === LOJA_DE_TESTE
    if (!liberada)
      console.error(
        `${MODULO} ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE não definida: só a loja de teste (${LOJA_DE_TESTE}) grava. Em produção, defina "producao".`
      )
  } else {
    const permitida = /^\d+$/.test(valor) ? Number(valor) : NaN
    if (!Number.isSafeInteger(permitida) || permitida <= 0) {
      console.error(
        `${MODULO} ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE inválida (esperado o id numérico da Empresa ou "producao"); gravação recusada.`
      )
      throw new HttpError(
        503,
        'Gravação desativada neste ambiente: a loja de teste está mal configurada. Avise o time do Portal GIA.'
      )
    }
    liberada = empresaId === permitida
  }
  if (!liberada) {
    throw new HttpError(
      403,
      'Este ambiente é de teste: as configurações só são gravadas na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
    )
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
  console.error(`${MODULO} erro ao gravar as configurações no DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  if (err.code === '23505')
    throw new HttpError(
      409,
      'Outra pessoa gravou as configurações ao mesmo tempo. Atualize a tela e tente de novo.'
    )
  if (err.code === '22003')
    throw new HttpError(422, 'Um dos números é grande demais para ser gravado. Confira os valores.')
  if (err.code === '57014')
    throw new HttpError(504, 'O banco demorou demais para gravar. Tente de novo em alguns minutos.')
  throw new HttpError(
    503,
    'Não foi possível gravar agora (falha no banco de dados). Tente de novo em alguns minutos; se continuar, avise o suporte.'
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
  await ctx.requirePermission('acompanhamento-consumo.configurar')
  const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
  const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
  // Antes de qualquer acesso ao banco.
  travaDeTeste(empresaId, loc)
  const user = await ctx.user()
  const usuario = (user.email || user.id).slice(0, 60)

  // Validação do corpo inteiro antes da transação.
  const cfg = validarConfig(body.config)
  const medidores = validarMedidores(body.medidores).map((m) =>
    cfg.multiEnergia && m.ativo ? { ...m, lancarConsumo: cfg.lancarConsumo.energia } : m
  )

  try {
    const db = (await getDbClient()) as unknown as Db
    return await db.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '25s'`
      await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
      const antes = await retrato(tx, loc)

      // 1. Configuração: todas as colunas, sempre (como o legado).
      const colunas: [string, unknown, string][] = [
        ...UTILIDADES.flatMap((u): [string, unknown, string][] => [
          [COL_META[u], cfg.metas[u], 'numeric'],
          [COL_REF[u], cfg.referencias[u], 'numeric'],
          [COL_LIMITE[u], cfg.limites[u], 'numeric'],
          [COL_MODO[u], cfg.lancarConsumo[u], 'boolean'],
        ]),
        ['agua_mensal', cfg.aguaMensal, 'numeric'],
        ['agua_diario', cfg.aguaDiario, 'numeric'],
        ['gas_cozinha_diario', cfg.gasCozinhaDiario, 'numeric'],
        ['multi_agua_ativo', cfg.multiAgua, 'boolean'],
        ...cfg.nomesAgua.map((n, i): [string, unknown, string] => [`agua${i + 1}_nome`, n, 'text']),
        ['multi_gas_cozinha_ativo', cfg.multiGasCozinha, 'boolean'],
        ...cfg.nomesGasCozinha.map((n, i): [string, unknown, string] => [
          `gas_cozinha${i + 1}_nome`,
          n,
          'text',
        ]),
        ['multi_energia_ativo', cfg.multiEnergia, 'boolean'],
      ]
      const nomesCol = colunas.map((c) => c[0])
      const ph = colunas.map((c, i) => `$${i + 3}::${c[2]}`).join(', ')
      await tx.unsafe(
        `INSERT INTO acompanhamento_consumos.consumo_configuracoes
                (loc_ref, usuario, ${nomesCol.join(', ')})
         VALUES ($1, $2, ${ph})
         ON CONFLICT (loc_ref) DO UPDATE
            SET ${nomesCol.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
                usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`,
        [loc, usuario, ...colunas.map((c) => c[1])]
      )

      // 2. Medidores internos.
      const daLoja = await tx<Linha[]>`
        SELECT id FROM acompanhamento_consumos.consumo_energia_medidores WHERE loc_ref = ${loc}`
      const idsDaLoja = new Set(daLoja.map((m) => Number(m.id)))
      const mantidos: number[] = []
      for (const m of medidores) {
        if (m.id !== null) {
          if (!idsDaLoja.has(m.id))
            throw new HttpError(
              422,
              `O medidor interno "${m.nome}" não é desta loja. Atualize a tela.`
            )
          // Desativar grava quando e quem (só na hora em que desativa); reativar limpa os dois.
          await tx.unsafe(
            `UPDATE acompanhamento_consumos.consumo_energia_medidores
                SET nome = $3, ordem = $4::int, lancar_consumo = $6::boolean,
                    desativado_em = CASE WHEN $5::boolean THEN NULL
                                         WHEN COALESCE(ativo, TRUE) THEN CURRENT_TIMESTAMP
                                         ELSE COALESCE(desativado_em, CURRENT_TIMESTAMP) END,
                    desativado_por = CASE WHEN $5::boolean THEN NULL
                                          WHEN COALESCE(ativo, TRUE) THEN $7
                                          ELSE COALESCE(desativado_por, $7) END,
                    ativo = $5::boolean, usuario = $7, hora_alteracao = CURRENT_TIMESTAMP
              WHERE id = $1::bigint AND loc_ref = $2`,
            [m.id, loc, m.nome, m.ordem, m.ativo, m.lancarConsumo, usuario]
          )
          mantidos.push(m.id)
        } else {
          const [novo] = await tx.unsafe<{ id: number }[]>(
            `INSERT INTO acompanhamento_consumos.consumo_energia_medidores
                    (loc_ref, nome, ordem, ativo, lancar_consumo, desativado_em, desativado_por, usuario)
             VALUES ($1, $2, $3::int, $4::boolean, $5::boolean,
                     CASE WHEN $4::boolean THEN NULL ELSE CURRENT_TIMESTAMP END,
                     CASE WHEN $4::boolean THEN NULL ELSE $6 END, $6)
             RETURNING id`,
            [loc, m.nome, m.ordem, m.ativo, m.lancarConsumo, usuario]
          )
          mantidos.push(Number(novo.id))
        }
      }
      // Medidor da loja que não veio na lista: desativado (lista vazia desativa todos).
      await tx.unsafe(
        `UPDATE acompanhamento_consumos.consumo_energia_medidores
            SET ativo = FALSE, desativado_em = COALESCE(desativado_em, CURRENT_TIMESTAMP),
                desativado_por = COALESCE(desativado_por, $2), usuario = $2,
                hora_alteracao = CURRENT_TIMESTAMP
          WHERE loc_ref = $1 AND COALESCE(ativo, TRUE) AND NOT (id = ANY($3::text::bigint[]))`,
        [loc, usuario, `{${mantidos.join(',')}}`]
      )

      // 3. Auditoria.
      const depois = await retrato(tx, loc)
      const changes = mudancas(antes.r, depois.r)
      await registrarEvento(
        tx,
        loc,
        usuario,
        antes.existe ? 'alteracao' : 'criacao',
        antes.existe
          ? `Configurações da loja alteradas (${changes.length} campo(s)).`
          : 'Configurações da loja gravadas pela primeira vez.',
        { changes }
      )

      const config = await lerConfig(tx, loc)
      return { config, medidores: await lerMedidores(tx, loc) }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

// Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
// prettier-ignore
export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE'] }

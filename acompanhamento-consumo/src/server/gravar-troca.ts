// Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
// linha só (com tudo numa linha, o Prettier a quebraria em várias).
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'
import type { ServerContext } from '@gia-cb/sdk/server'

// Troca de medidor (relógio) da loja no DW (`consumo_trocas_medidor`), na mesma tabela do GIA
// antigo (contrato-dw §8 e §11.6):
//
// - `salvar`: nova troca ou edição (editar uma troca excluída a reativa, como no legado);
// - `excluir`: exclusão lógica (`ativo = FALSE`).
//
// A troca só REGISTRA (R15): leitura final do relógio antigo, inicial do novo e a diferença
// (`valor_offset = antiga − nova`, calculada aqui). Nenhuma conta do diário usa esses valores.
//
// Diferenças combinadas em relação ao legado (docs/conceito.md §5, D15/T6): a gravação
// passa a ter transação, a fila da loja (`pg_advisory_xact_lock`, o mesmo do gravar-diario)
// e evento na auditoria (`tela = 'trocas'`); a data não pode ser futura (fuso de Brasília);
// a utilidade vem no formato da tela e é traduzida para o do banco.
//
// Resposta: todas as trocas da loja (ativas e inativas), as mais novas primeiro.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'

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

interface EntradaTroca {
  id?: number
  utilidade: Utilidade
  data: string
  leituraAntiga: number
  leituraNova: number
  observacao: string
}

type Body =
  | { empresaId: number; acao: 'salvar'; troca: EntradaTroca }
  | { empresaId: number; acao: 'excluir'; id: number }

interface Resposta {
  trocas: TrocaMedidor[]
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}
type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

const MODULO = '[acompanhamento-consumo/gravar-troca]'
/** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
const LOJA_DE_TESTE = 'lab cb'
const T = 'acompanhamento_consumos.consumo_trocas_medidor'
/** Utilidade da tela → valor gravado no banco. */
const NO_BANCO: Record<Utilidade, string> = {
  energia: 'energia',
  agua: 'agua',
  gasCozinha: 'gas_cozinha',
  gasAr: 'gas_ar',
}
/** Valor do banco → utilidade da tela (aceita também `gas_ar_cond`). */
const DO_BANCO: Record<string, Utilidade> = {
  energia: 'energia',
  agua: 'agua',
  gas_cozinha: 'gasCozinha',
  gas_ar: 'gasAr',
  gas_ar_cond: 'gasAr',
}
const ROTULO: Record<Utilidade, string> = {
  energia: 'energia',
  agua: 'água',
  gasCozinha: 'gás de cozinha',
  gasAr: 'gás do ar',
}
/** `NUMERIC(14,2)`. */
const MAX_LEITURA = 1e11

// ── Validação ──────────────────────────────────────────────────────────────

function dataValida(v: unknown): v is string {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

function hojeSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

const fmtBR = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`

function leitura(v: unknown, campo: string): number {
  if (v === undefined || v === null || v === '')
    throw new HttpError(422, `${campo}: informe a leitura.`)
  const n = Number(v)
  if (!Number.isFinite(n) || Math.abs(n) >= MAX_LEITURA)
    throw new HttpError(422, `${campo}: valor inválido.`)
  return Math.round(n * 100) / 100
}

interface TrocaValidada {
  id: number | null
  utilidade: Utilidade
  data: string
  antiga: number
  nova: number
  observacao: string
}

function validarTroca(v: unknown): TrocaValidada {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const u = o.utilidade
  if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
    throw new HttpError(422, 'Escolha a utilidade do medidor trocado.')
  if (!dataValida(o.data)) throw new HttpError(422, 'Data da troca inválida (AAAA-MM-DD).')
  if (o.data > hojeSP())
    throw new HttpError(
      422,
      `${fmtBR(o.data)} é uma data futura. Registre só trocas que já aconteceram.`
    )
  if (o.data < '2000-01-01') throw new HttpError(422, 'Data da troca fora do intervalo.')
  const observacao = typeof o.observacao === 'string' ? o.observacao.trim() : ''
  if (observacao.length > 500) throw new HttpError(422, 'Observação: no máximo 500 caracteres.')
  const id = o.id === undefined || o.id === null ? null : Number(o.id)
  if (id !== null && (!Number.isSafeInteger(id) || id <= 0))
    throw new HttpError(422, 'Troca inválida.')
  return {
    id,
    utilidade: u,
    data: o.data,
    antiga: leitura(o.leituraAntiga, 'Leitura final do medidor antigo'),
    nova: leitura(o.leituraNova, 'Leitura inicial do medidor novo'),
    observacao,
  }
}

// ── Leitura ────────────────────────────────────────────────────────────────

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

async function listarTrocas(db: Sql, loc: string): Promise<TrocaMedidor[]> {
  const linhas = await db.unsafe<Linha[]>(
    `SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
            leitura_nova_inicial, valor_offset, COALESCE(observacao, '') AS observacao,
            COALESCE(usuario, '') AS usuario, COALESCE(ativo, TRUE) AS ativo,
            to_char(hora_alteracao, 'YYYY-MM-DD"T"HH24:MI:SS') AS alterado_em
       FROM ${T} WHERE loc_ref = $1
      ORDER BY data_troca DESC, id DESC`,
    [loc]
  )
  const out: TrocaMedidor[] = []
  for (const l of linhas) {
    const utilidade =
      DO_BANCO[
        String(l.utilidade ?? '')
          .trim()
          .toLowerCase()
      ]
    if (!utilidade) continue // valor fora das quatro utilidades: não há como mostrar
    out.push({
      id: Number(l.id),
      utilidade,
      data: String(l.data),
      leituraAntiga: num(l.leitura_antiga_final),
      leituraNova: num(l.leitura_nova_inicial),
      diferenca: num(l.valor_offset),
      observacao: String(l.observacao),
      usuario: String(l.usuario),
      ativo: l.ativo === true,
      alteradoEm: l.alterado_em ? String(l.alterado_em) : null,
    })
  }
  return out
}

// ── Auditoria ──────────────────────────────────────────────────────────────

type Retrato = Record<string, { rotulo: string; valor: string }>

const NAO_INFORMADO = 'Não informado'
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

async function retratoDaTroca(tx: Sql, id: number): Promise<Retrato | null> {
  const [l] = await tx.unsafe<Linha[]>(
    `SELECT utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, leitura_antiga_final,
            leitura_nova_inicial, valor_offset, observacao, COALESCE(ativo, TRUE) AS ativo
       FROM ${T} WHERE id = $1::bigint`,
    [id]
  )
  if (!l) return null
  const u =
    DO_BANCO[
      String(l.utilidade ?? '')
        .trim()
        .toLowerCase()
    ]
  return {
    utilidade: { rotulo: 'Utilidade', valor: u ? ROTULO[u] : txt(l.utilidade) },
    data_troca: { rotulo: 'Data da troca', valor: txt(l.data) },
    leitura_antiga_final: {
      rotulo: 'Leitura final do medidor antigo',
      valor: txt(num(l.leitura_antiga_final)),
    },
    leitura_nova_inicial: {
      rotulo: 'Leitura inicial do medidor novo',
      valor: txt(num(l.leitura_nova_inicial)),
    },
    valor_offset: { rotulo: 'Diferença (antiga − nova)', valor: txt(num(l.valor_offset)) },
    observacao: { rotulo: 'Observação', valor: txt(l.observacao) },
    ativo: { rotulo: 'Ativa', valor: l.ativo === true ? 'Sim' : 'Não' },
  }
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
    VALUES (${loc}, ${usuario}, 'trocas', ${acao}, 'sucesso', ${resumo},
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
      'Este ambiente é de teste: a troca de medidor só é gravada na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
    )
  }
}

function erroDeBanco(e: unknown, colisao: string): never {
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
  console.error(`${MODULO} erro ao gravar a troca de medidor no DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  if (err.code === '23505') throw new HttpError(409, colisao)
  if (err.code === '22003')
    throw new HttpError(
      422,
      'Uma das leituras é grande demais para ser gravada. Confira os números.'
    )
  if (err.code === '57014')
    throw new HttpError(504, 'O banco demorou demais para gravar. Tente de novo em alguns minutos.')
  throw new HttpError(
    503,
    'Não foi possível gravar agora (falha no banco de dados). Tente de novo em alguns minutos; se continuar, avise o suporte.'
  )
}

const mensagemColisao = (u: Utilidade, data: string) =>
  `Já existe uma troca de medidor de ${ROTULO[u]} em ${fmtBR(data)}. Edite a troca que já está na lista.`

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
  await ctx.requirePermission('acompanhamento-consumo.lancar')
  const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
  const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
  // Antes de qualquer acesso ao banco.
  travaDeTeste(empresaId, loc)
  const user = await ctx.user()
  const usuario = (user.email || user.id).slice(0, 60)

  // Validação do corpo inteiro antes da transação.
  let troca: TrocaValidada | null = null
  let idExcluir = 0
  if (body.acao === 'salvar') {
    troca = validarTroca(body.troca)
  } else if (body.acao === 'excluir') {
    idExcluir = Number(body.id)
    if (!Number.isSafeInteger(idExcluir) || idExcluir <= 0)
      throw new HttpError(422, 'Troca inválida.')
  } else {
    throw new HttpError(422, 'Ação inválida.')
  }

  const colisao = troca
    ? mensagemColisao(troca.utilidade, troca.data)
    : 'Já existe outra troca ativa nessa data. Atualize a tela.'
  try {
    const db = (await getDbClient()) as unknown as Db
    return await db.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '25s'`
      await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`

      if (troca === null) {
        const [l] = await tx.unsafe<Linha[]>(
          `SELECT id, utilidade, to_char(data_troca, 'YYYY-MM-DD') AS data, COALESCE(ativo, TRUE) AS ativo
             FROM ${T} WHERE id = $1::bigint AND loc_ref = $2`,
          [idExcluir, loc]
        )
        if (!l) throw new HttpError(404, 'Esta troca de medidor não existe mais. Atualize a tela.')
        // Já excluída (clique duplo, outra aba): nada a fazer.
        if (l.ativo !== true) return { trocas: await listarTrocas(tx, loc) }
        const antes = await retratoDaTroca(tx, idExcluir)
        await tx.unsafe(
          `UPDATE ${T} SET ativo = FALSE, usuario = $3, hora_alteracao = CURRENT_TIMESTAMP
            WHERE id = $1::bigint AND loc_ref = $2`,
          [idExcluir, loc, usuario]
        )
        const depois = await retratoDaTroca(tx, idExcluir)
        const u =
          DO_BANCO[
            String(l.utilidade ?? '')
              .trim()
              .toLowerCase()
          ]
        await registrarEvento(
          tx,
          loc,
          usuario,
          'exclusao',
          `Troca de medidor de ${u ? ROTULO[u] : String(l.utilidade)} em ${fmtBR(String(l.data))} excluída.`,
          { id: idExcluir, changes: mudancas(antes, depois) }
        )
        return { trocas: await listarTrocas(tx, loc) }
      }

      const t = troca
      if (t.id !== null) {
        const [existe] = await tx.unsafe<Linha[]>(
          `SELECT id FROM ${T} WHERE id = $1::bigint AND loc_ref = $2`,
          [t.id, loc]
        )
        if (!existe)
          throw new HttpError(404, 'Esta troca de medidor não existe mais. Atualize a tela.')
      }
      // Mesma utilidade e data já ativa em outra troca (o índice parcial também barra).
      const [outra] = await tx.unsafe<Linha[]>(
        `SELECT id FROM ${T}
          WHERE loc_ref = $1 AND utilidade = $2 AND data_troca = $3::date
            AND COALESCE(ativo, TRUE) AND id <> $4::bigint
          LIMIT 1`,
        [loc, NO_BANCO[t.utilidade], t.data, t.id ?? 0]
      )
      if (outra) throw new HttpError(409, mensagemColisao(t.utilidade, t.data))

      const antes = t.id !== null ? await retratoDaTroca(tx, t.id) : null
      const offset = Math.round((t.antiga - t.nova) * 100) / 100
      const params = [
        loc,
        NO_BANCO[t.utilidade],
        t.data,
        t.antiga,
        t.nova,
        offset,
        t.observacao,
        usuario,
      ]
      let id: number
      if (t.id !== null) {
        // Editar reativa uma troca excluída (como no legado).
        await tx.unsafe(
          `UPDATE ${T}
              SET utilidade = $2, data_troca = $3::date, leitura_antiga_final = $4::numeric,
                  leitura_nova_inicial = $5::numeric, valor_offset = $6::numeric, observacao = $7,
                  usuario = $8, ativo = TRUE, hora_alteracao = CURRENT_TIMESTAMP
            WHERE id = $9::bigint AND loc_ref = $1`,
          [...params, t.id]
        )
        id = t.id
      } else {
        const [novo] = await tx.unsafe<{ id: number }[]>(
          `INSERT INTO ${T}
                  (loc_ref, utilidade, data_troca, leitura_antiga_final, leitura_nova_inicial,
                   valor_offset, observacao, usuario, ativo)
           VALUES ($1, $2, $3::date, $4::numeric, $5::numeric, $6::numeric, $7, $8, TRUE)
           RETURNING id`,
          params
        )
        id = Number(novo.id)
      }
      const depois = await retratoDaTroca(tx, id)
      await registrarEvento(
        tx,
        loc,
        usuario,
        antes ? 'alteracao' : 'criacao',
        `Troca de medidor de ${ROTULO[t.utilidade]} em ${fmtBR(t.data)} ${antes ? 'alterada' : 'registrada'}.`,
        { id, changes: mudancas(antes, depois) }
      )
      return { trocas: await listarTrocas(tx, loc) }
    })
  } catch (e) {
    erroDeBanco(e, colisao)
  }
})

// Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
// prettier-ignore
export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE'] }

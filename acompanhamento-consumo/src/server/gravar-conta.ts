// Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
// linha só (com tudo numa linha, o Prettier a quebraria em várias).
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'
import type { ServerContext } from '@gia-cb/sdk/server'

// Grava a conta de um mês de pagamento no DW (`consumo_valores_conta`) e as faturas dela
// (`consumo_valores_conta_fatura`, uma por utilidade), nas mesmas tabelas do GIA antigo
// (contrato-dw §6, §7 e §11.4).
//
// Tudo numa transação só (padrão 13), em fila com as outras gravações da loja pelo
// `pg_advisory_xact_lock` da loja (o mesmo do gravar-diario):
// - `novo: true` e o mês já tem conta → 409 (a checagem fica DENTRO da transação, depois da
//   fila; o legado checava fora);
// - upsert do pai, com as tarifas calculadas aqui (conventions §17);
// - upsert de cada fatura que a tela mandou, com consumo e valor tirados do PAI (os da tela
//   nunca entram — contrato §11.4); fatura de utilidade que a tela não mandou fica como está
//   (como no legado: não há exclusão de fatura);
// - evento na auditoria (`tela = 'faturas'`), com o antes → depois e, quando a pessoa aprovou
//   uma leitura por IA (R20), `origem: 'ia'` nos detalhes e no resumo.
//
// Tarifa de energia: grava-se `(valor_energia + valor_energia_ML) ÷ (consumo_energia +
// consuo_energia_ml)` em `valor_tarifa_energia`, exatamente como o legado, para o GIA antigo
// (que lê a mesma coluna até a virada) continuar vendo o mesmo número. A tarifa de cada
// parcela pelo próprio consumo (R19, corrige S12) é calculada na tela a partir dos valores
// e consumos gravados — não há coluna para ela no DW. Consumo ≤ 1e-9 → tarifa 0 (legado).
//
// Diferenças combinadas em relação ao legado (docs/conceito.md §5): faixas conferidas no
// servidor (R17: mês 1–12, números ≥ 0, fatura com início ≤ fim e no máximo uma por
// utilidade); utilidade sem nenhum valor nem consumo grava tarifa vazia (o legado gravava
// 0 — sem dado não é zero).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface EntradaConta {
  mes: string
  novo: boolean
  valores: PorUtilidade
  consumos: PorUtilidade
  valorEnergiaML: number | null
  consumoEnergiaML: number | null
  faturas: { utilidade: Utilidade; mesReferencia: string; inicio: string; fim: string }[]
  origem: 'manual' | 'ia'
}

interface Body {
  empresaId: number
  conta: EntradaConta
}

interface Resposta {
  id: number
  mes: string
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}
type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

const MODULO = '[acompanhamento-consumo/gravar-conta]'
/** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
const LOJA_DE_TESTE = 'lab cb'
const UTILIDADES: Utilidade[] = ['energia', 'agua', 'gasCozinha', 'gasAr']
const NO_BANCO: Record<Utilidade, string> = {
  energia: 'energia',
  agua: 'agua',
  gasCozinha: 'gas_cozinha',
  gasAr: 'gas_ar',
}
const ROTULO: Record<Utilidade, string> = {
  energia: 'Energia',
  agua: 'Água',
  gasCozinha: 'Gás de cozinha',
  gasAr: 'Gás do ar',
}
/** Valores em `NUMERIC(14,2)`: cada parcela abaixo de 1e11 para a soma da energia caber. */
const MAX_VALOR = 1e11
/** A fatura guarda o consumo em `NUMERIC(14,4)` (abaixo de 1e10, somando as duas parcelas). */
const MAX_CONSUMO = 1e9

const pad = (n: number) => String(n).padStart(2, '0')
const fmtMes = (ano: number, mes: number) => `${pad(mes)}/${ano}`

// ── Validação ──────────────────────────────────────────────────────────────

function dataValida(v: unknown): v is string {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

function mesValido(v: unknown): v is string {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})$/.exec(v) : null
  return m !== null && +m[1] >= 2000 && +m[1] <= 2100 && +m[2] >= 1 && +m[2] <= 12
}

function numero(v: unknown, campo: string, max: number): number | null {
  if (v === undefined || v === null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
  if (n < 0) throw new HttpError(422, `${campo}: não pode ser negativo.`)
  if (n >= max) throw new HttpError(422, `${campo}: valor grande demais.`)
  return Math.round(n * 100) / 100
}

interface FaturaValidada {
  utilidade: Utilidade
  anoRef: number
  mesRef: number
  inicio: string
  fim: string
}

interface ContaValidada {
  ano: number
  mes: number
  novo: boolean
  valores: PorUtilidade
  consumos: PorUtilidade
  valorML: number | null
  consumoML: number | null
  faturas: FaturaValidada[]
  ia: boolean
}

function validarConta(v: unknown): ContaValidada {
  if (!v || typeof v !== 'object') throw new HttpError(422, 'Conta ausente.')
  const o = v as Record<string, unknown>
  if (!mesValido(o.mes))
    throw new HttpError(422, 'Mês de pagamento inválido (AAAA-MM, mês de 1 a 12).')
  const [ano, mes] = o.mes.split('-').map(Number)
  const grupo = (k: string) =>
    (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>
  const vIn = grupo('valores')
  const cIn = grupo('consumos')
  const valores = Object.fromEntries(
    UTILIDADES.map((u) => [u, numero(vIn[u], `${ROTULO[u]} - valor`, MAX_VALOR)])
  ) as PorUtilidade
  const consumos = Object.fromEntries(
    UTILIDADES.map((u) => [u, numero(cIn[u], `${ROTULO[u]} - consumo`, MAX_CONSUMO)])
  ) as PorUtilidade
  if (o.faturas !== undefined && o.faturas !== null && !Array.isArray(o.faturas))
    throw new HttpError(422, 'Lista de faturas inválida.')
  const lista = Array.isArray(o.faturas) ? o.faturas : []
  if (lista.length > UTILIDADES.length)
    throw new HttpError(422, 'No máximo uma fatura por utilidade.')
  const vistas = new Set<Utilidade>()
  const faturas = lista.map((f): FaturaValidada => {
    const r = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
    const u = r.utilidade
    if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
      throw new HttpError(422, 'Fatura com utilidade inválida.')
    if (vistas.has(u)) throw new HttpError(422, `${ROTULO[u]}: no máximo uma fatura por utilidade.`)
    vistas.add(u)
    if (!mesValido(r.mesReferencia))
      throw new HttpError(422, `${ROTULO[u]}: mês de referência inválido (AAAA-MM, mês de 1 a 12).`)
    if (!dataValida(r.inicio) || r.inicio < '2000-01-01')
      throw new HttpError(422, `${ROTULO[u]}: início da leitura inválido (AAAA-MM-DD).`)
    if (!dataValida(r.fim) || r.fim > '2100-12-31')
      throw new HttpError(422, `${ROTULO[u]}: fim da leitura inválido (AAAA-MM-DD).`)
    if (r.inicio > r.fim)
      throw new HttpError(422, `${ROTULO[u]}: o início da leitura não pode ser depois do fim.`)
    const [anoRef, mesRef] = r.mesReferencia.split('-').map(Number)
    return { utilidade: u, anoRef, mesRef, inicio: r.inicio, fim: r.fim }
  })
  return {
    ano,
    mes,
    novo: o.novo === true,
    valores,
    consumos,
    valorML: numero(o.valorEnergiaML, 'Energia (mercado livre) - valor', MAX_VALOR),
    consumoML: numero(o.consumoEnergiaML, 'Energia (mercado livre) - consumo', MAX_CONSUMO),
    faturas,
    ia: o.origem === 'ia',
  }
}

// ── Contas ─────────────────────────────────────────────────────────────────

const soma = (a: number | null, b: number | null) =>
  a === null && b === null ? null : Math.round(((a ?? 0) + (b ?? 0)) * 100) / 100

/** Valor ÷ consumo (legado: consumo ≤ 1e-9 → 0); utilidade sem nenhum dos dois → vazio. */
function tarifa(valor: number | null, consumo: number | null): number | null {
  if (valor === null && consumo === null) return null
  const c = consumo ?? 0
  if (c <= 1e-9) return 0
  return Math.round(((valor ?? 0) / c) * 100) / 100
}

/** Consumo e valor de cada fatura, a partir do pai (contrato §11.4). */
function daFatura(
  c: ContaValidada,
  u: Utilidade
): { consumo: number | null; valor: number | null } {
  if (u === 'energia')
    return {
      consumo: soma(c.consumos.energia, c.consumoML),
      valor: soma(c.valores.energia, c.valorML),
    }
  return { consumo: c.consumos[u], valor: c.valores[u] }
}

// ── Auditoria ──────────────────────────────────────────────────────────────

type Retrato = Record<string, { rotulo: string; valor: string }>

const NAO_INFORMADO = 'Não informado'
const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? NAO_INFORMADO : String(v))

/** As chaves do legado (contrato §9.4), lidas do banco antes e depois. */
const CAMPOS_CONTA: [string, string, string][] = [
  ['valor_energia', 'valor_energia', 'Valor energia (concessionária)'],
  ['valor_energia_ML', '"valor_energia_ML"', 'Valor energia mercado livre'],
  ['valor_agua', 'valor_agua', 'Valor água'],
  ['valor_gas_cozinha', 'valor_gas_cozinha', 'Valor gás de cozinha'],
  ['valor_gas_ar', 'valor_gas_ar', 'Valor gás do ar'],
  ['consumo_energia', 'consumo_energia', 'Consumo energia (concessionária)'],
  ['consuo_energia_ml', 'consuo_energia_ml', 'Consumo energia mercado livre'],
  ['consumo_agua', 'consumo_agua', 'Consumo água'],
  ['consumo_gas_cozinha', 'consumo_gas_cozinha', 'Consumo gás de cozinha'],
  ['consumo_gas_ar_cond', 'consumo_gas_ar_cond', 'Consumo gás do ar'],
]

async function retrato(
  tx: Sql,
  loc: string,
  ano: number,
  mes: number
): Promise<{ id: number; r: Retrato } | null> {
  const [c] = await tx.unsafe<Linha[]>(
    `SELECT id, ${CAMPOS_CONTA.map(([k, col]) => `${col} AS "${k}"`).join(', ')}
       FROM acompanhamento_consumos.consumo_valores_conta
      WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
    [loc, ano, mes]
  )
  if (!c) return null
  const r: Retrato = {}
  for (const [k, , rotulo] of CAMPOS_CONTA) r[k] = { rotulo, valor: txt(num(c[k])) }
  const faturas = await tx.unsafe<Linha[]>(
    `SELECT utilidade, mes_referencia, ano_referencia,
            to_char(data_inicio, 'YYYY-MM-DD') AS inicio, to_char(data_fim, 'YYYY-MM-DD') AS fim
       FROM acompanhamento_consumos.consumo_valores_conta_fatura
      WHERE loc_ref = $1 AND ano = $2::int AND mes = $3::int`,
    [loc, ano, mes]
  )
  // Ordem fixa (o legado comparava a ordem alfabética do banco com a do corpo).
  const ordem = Object.values(NO_BANCO)
  const texto = faturas
    .sort((a, b) => ordem.indexOf(String(a.utilidade)) - ordem.indexOf(String(b.utilidade)))
    .map(
      (f) =>
        `${String(f.utilidade)}: ${Number(f.mes_referencia ?? mes)}/${Number(f.ano_referencia ?? ano)} (${String(f.inicio)} a ${String(f.fim)})`
    )
    .join(' | ')
  r.faturas_periodo = { rotulo: 'Períodos das faturas', valor: txt(texto) }
  return { id: Number(c.id), r }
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
    VALUES (${loc}, ${usuario}, 'faturas', ${acao}, 'sucesso', ${resumo},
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
      'Este ambiente é de teste: a conta só é gravada na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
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
  console.error(`${MODULO} erro ao gravar a conta no DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  if (err.code === '23505')
    throw new HttpError(
      409,
      'Esta conta acabou de ser gravada por outra pessoa. Atualize a tela e confira.'
    )
  if (err.code === '23514')
    throw new HttpError(
      422,
      'Algum campo da conta está fora do permitido. Confira os meses e as datas das faturas.'
    )
  if (err.code === '22003')
    throw new HttpError(
      422,
      'Um dos números é grande demais para ser gravado (confira valores e consumos; uma tarifa enorme vem de consumo quase zero).'
    )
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
  await ctx.requirePermission('acompanhamento-consumo.aprovar')
  const body = (ctx.body ?? {}) as unknown as Partial<Record<string, unknown>>
  const { empresaId, loc } = await lojaDaEmpresa(ctx, body.empresaId)
  // Antes de qualquer acesso ao banco.
  travaDeTeste(empresaId, loc)
  const user = await ctx.user()
  const login = user.email || user.id
  // `usuario` tem 128 caracteres no pai, 60 na fatura e na auditoria (contrato §6, §7, §9).
  const usuario128 = login.slice(0, 128)
  const usuario = login.slice(0, 60)

  // Validação do corpo inteiro antes da transação.
  const c = validarConta(body.conta)

  try {
    const db = (await getDbClient()) as unknown as Db
    return await db.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '25s'`
      await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
      const antes = await retrato(tx, loc, c.ano, c.mes)
      if (c.novo && antes)
        throw new HttpError(
          409,
          `Já existe conta cadastrada para ${fmtMes(c.ano, c.mes)}. Abra a conta desse mês na lista para editar.`
        )

      // 1. O pai, com as tarifas calculadas aqui.
      const tarifas: PorUtilidade = {
        energia: tarifa(soma(c.valores.energia, c.valorML), soma(c.consumos.energia, c.consumoML)),
        agua: tarifa(c.valores.agua, c.consumos.agua),
        gasCozinha: tarifa(c.valores.gasCozinha, c.consumos.gasCozinha),
        gasAr: tarifa(c.valores.gasAr, c.consumos.gasAr),
      }
      const colunas: [string, number | null][] = [
        ['valor_energia', c.valores.energia],
        ['valor_agua', c.valores.agua],
        ['valor_gas_cozinha', c.valores.gasCozinha],
        ['valor_gas_ar', c.valores.gasAr],
        ['"valor_energia_ML"', c.valorML],
        ['consumo_energia', c.consumos.energia],
        ['consumo_agua', c.consumos.agua],
        ['consumo_gas_cozinha', c.consumos.gasCozinha],
        ['consumo_gas_ar_cond', c.consumos.gasAr],
        ['consuo_energia_ml', c.consumoML],
        ['valor_tarifa_energia', tarifas.energia],
        ['valor_tarifa_agua', tarifas.agua],
        ['valor_tarifa_gas_cozinha', tarifas.gasCozinha],
        ['valor_tarifa_gas_ar', tarifas.gasAr],
      ]
      const nomes = colunas.map((x) => x[0])
      const [pai] = await tx.unsafe<{ id: number }[]>(
        `INSERT INTO acompanhamento_consumos.consumo_valores_conta
                (loc_ref, ano, mes, usuario, ${nomes.join(', ')})
         VALUES ($1, $2::int, $3::int, $4, ${colunas.map((_, i) => `$${i + 5}::numeric`).join(', ')})
         ON CONFLICT (loc_ref, ano, mes) DO UPDATE
            SET ${nomes.map((n) => `${n} = EXCLUDED.${n}`).join(', ')},
                usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP
         RETURNING id`,
        [loc, c.ano, c.mes, usuario128, ...colunas.map((x) => x[1])]
      )
      const id = Number(pai.id)

      // 2. As faturas que a tela mandou (consumo e valor vêm do pai).
      for (const f of c.faturas) {
        const { consumo, valor } = daFatura(c, f.utilidade)
        await tx.unsafe(
          `INSERT INTO acompanhamento_consumos.consumo_valores_conta_fatura
                  (valores_conta_id, loc_ref, ano, mes, utilidade, mes_referencia, ano_referencia,
                   data_inicio, data_fim, consumo, valor, usuario)
           VALUES ($1::bigint, $2, $3::int, $4::int, $5, $6::int, $7::int, $8::date, $9::date,
                   $10::numeric, $11::numeric, $12)
           ON CONFLICT (loc_ref, ano, mes, utilidade) DO UPDATE
              SET valores_conta_id = EXCLUDED.valores_conta_id,
                  mes_referencia = EXCLUDED.mes_referencia,
                  ano_referencia = EXCLUDED.ano_referencia,
                  data_inicio = EXCLUDED.data_inicio, data_fim = EXCLUDED.data_fim,
                  consumo = EXCLUDED.consumo, valor = EXCLUDED.valor,
                  usuario = EXCLUDED.usuario, hora_alteracao = CURRENT_TIMESTAMP`,
          [
            id,
            loc,
            c.ano,
            c.mes,
            NO_BANCO[f.utilidade],
            f.mesRef,
            f.anoRef,
            f.inicio,
            f.fim,
            consumo,
            valor,
            usuario,
          ]
        )
      }

      // 3. Auditoria.
      const depois = await retrato(tx, loc, c.ano, c.mes)
      const changes = mudancas(antes?.r ?? null, depois?.r ?? null)
      await registrarEvento(
        tx,
        loc,
        usuario,
        antes ? 'alteracao' : 'criacao',
        `Valores de conta de ${fmtMes(c.ano, c.mes)} salvos${c.ia ? ` (leitura por IA aprovada por ${usuario})` : ''}.`,
        c.ia ? { id, changes, origem: 'ia' } : { id, changes }
      )
      return { id, mes: `${c.ano}-${pad(c.mes)}` }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

// Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
// prettier-ignore
export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE'] }

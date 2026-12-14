// Uma linha por import: o `gia pack` só tira da Edge Function o import do SDK escrito numa
// linha só (com tudo numa linha, o Prettier a quebraria em várias).
import { defineHandler, envOptional, getDbClient, HttpError } from '@gia-cb/sdk/server'
import type { ServerContext } from '@gia-cb/sdk/server'

// Grava as faturas conferidas no assistente de faturas (aba Valores de conta, R20): várias
// faturas, de um ou mais meses de pagamento, numa transação só (padrão 13) — ou grava tudo, ou
// nada. Mesmas tabelas do `gravar-conta` (contrato-dw §6, §7 e §11.4).
//
// Diferente do `gravar-conta` (que recebe a conta inteira do mês), aqui cada fatura só mexe na
// SUA utilidade: o resto da conta do mês fica como está no banco. Por mês de pagamento:
// - lê a conta gravada (se houver) DENTRO da transação, depois da fila da loja
//   (`pg_advisory_xact_lock`, o mesmo do gravar-conta e do gravar-diario);
// - troca consumo e valor das utilidades enviadas (energia da concessionária e do mercado
//   livre em separado), recalcula as tarifas aqui (conventions §17) e grava o pai (upsert);
// - grava a fatura de cada utilidade enviada, com consumo e valor tirados do PAI (os da tela
//   nunca entram — contrato §11.4). Na energia, o período é o da fatura da concessionária; só
//   com a do mercado livre, vale o período dela, a não ser que o mês já tenha a fatura de
//   energia (aí o período gravado fica e só consumo e valor mudam);
// - evento na auditoria (`tela = 'faturas'`, `origem: 'ia'`), com o antes → depois.
//
// Gás (de cozinha e do ar) SOMA (pedido do usuário, 10/12/2026): a loja compra gás mais de uma
// vez no mês (no início, na metade, por semana). Cada nota de gás do envio é somada ao que o
// mês já tem (consumo e valor), e várias notas de gás no mesmo envio também somam. A fatura do
// mês continua uma só por utilidade (o DW não guarda mais de uma): o período vai do início
// mais cedo ao fim mais tarde, e a referência é a da nota mais recente. Energia e água
// continuam trocando (a segunda fatura do mês corrige a primeira). Reenviar a única nota já
// gravada (mesmo período, consumo e valor) é recusado, para não somar em dobro — e a mesma
// nota duas vezes no mesmo envio também (pedido do usuário, 10/12/2026).
//
// Tarifas: as mesmas contas do gravar-conta (energia = (conc. + ML) ÷ (conc. + ML), como o
// legado; consumo ≤ 1e-9 → 0; utilidade sem valor nem consumo → vazio).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

type Utilidade = 'energia' | 'agua' | 'gasCozinha' | 'gasAr'
type PorUtilidade<T = number | null> = Record<Utilidade, T>

interface FaturaEntrada {
  utilidade: Utilidade
  mercadoLivre: boolean
  mesReferencia: string
  inicio: string
  fim: string
  consumo: number
  valor: number
}

interface Body {
  empresaId: number
  meses: { mes: string; faturas: FaturaEntrada[] }[]
}

interface Resposta {
  meses: { mes: string; id: number; novo: boolean }[]
}

type Linha = Record<string, unknown>
interface Sql {
  <T = Linha[]>(strings: TemplateStringsArray, ...params: unknown[]): Promise<T>
  unsafe: <T = Linha[]>(query: string, params?: unknown[]) => Promise<T>
}
type Db = Sql & { begin: <R>(fn: (tx: Sql) => Promise<R>) => Promise<R> }

const MODULO = '[acompanhamento-consumo/gravar-faturas]'
/** Código no DW (TS2) da loja de teste `999.CB TECH HOMOLOG`: a que grava com a trava fechada. */
const LOJA_DE_TESTE = 'lab cb'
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
/** Um envio: até 3 anos de contas e 5 faturas por mês (4 utilidades + o mercado livre). */
const MAX_MESES = 36
const MAX_FATURAS = 120

/** Utilidades em que as notas do mês somam (o gás é comprado mais de uma vez no mês). */
const SOMA_NO_MES = (u: Utilidade) => u === 'gasCozinha' || u === 'gasAr'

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

function numero(v: unknown, campo: string, max: number): number {
  if (v === undefined || v === null || v === '') throw new HttpError(422, `${campo}: informe.`)
  const n = Number(v)
  if (!Number.isFinite(n)) throw new HttpError(422, `${campo}: valor inválido.`)
  if (n < 0) throw new HttpError(422, `${campo}: não pode ser negativo.`)
  if (n >= max) throw new HttpError(422, `${campo}: valor grande demais.`)
  return Math.round(n * 100) / 100
}

interface FaturaValidada {
  utilidade: Utilidade
  ml: boolean
  anoRef: number
  mesRef: number
  inicio: string
  fim: string
  consumo: number
  valor: number
}

interface MesValidado {
  ano: number
  mes: number
  faturas: FaturaValidada[]
}

function validar(v: unknown): MesValidado[] {
  if (!Array.isArray(v) || v.length === 0) throw new HttpError(422, 'Nenhuma fatura para gravar.')
  if (v.length > MAX_MESES)
    throw new HttpError(422, `Envie no máximo ${MAX_MESES} meses de pagamento de cada vez.`)
  let total = 0
  const vistosMes = new Set<string>()
  // A mesma nota de gás duas vezes no envio (mesma utilidade, período, consumo e valor), em
  // qualquer mês: somaria em dobro. A tela já trava; aqui é a garantia (o navegador não é
  // confiável). Mesma regra da nota já gravada, mais abaixo.
  const notasDeGas = new Set<string>()
  const meses = v.map((m): MesValidado => {
    const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
    if (!mesValido(o.mes))
      throw new HttpError(422, 'Mês de pagamento inválido (AAAA-MM, mês de 1 a 12).')
    if (vistosMes.has(o.mes)) throw new HttpError(422, 'Mês de pagamento repetido no envio.')
    vistosMes.add(o.mes)
    const [ano, mes] = o.mes.split('-').map(Number)
    const lista = Array.isArray(o.faturas) ? o.faturas : []
    if (lista.length === 0) throw new HttpError(422, `${fmtMes(ano, mes)}: sem faturas.`)
    total += lista.length
    if (total > MAX_FATURAS)
      throw new HttpError(422, `Envie no máximo ${MAX_FATURAS} faturas de cada vez.`)
    const vistas = new Set<string>()
    const faturas = lista.map((f): FaturaValidada => {
      const r = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
      const u = r.utilidade
      if (u !== 'energia' && u !== 'agua' && u !== 'gasCozinha' && u !== 'gasAr')
        throw new HttpError(422, `${fmtMes(ano, mes)}: fatura com utilidade inválida.`)
      const ml = u === 'energia' && r.mercadoLivre === true
      const rotulo = `${fmtMes(ano, mes)} · ${ROTULO[u]}${ml ? ' (mercado livre)' : ''}`
      const chave = u + (ml ? ':ml' : '')
      if (vistas.has(chave) && !SOMA_NO_MES(u))
        throw new HttpError(422, `${rotulo}: duas faturas no mesmo mês de pagamento.`)
      vistas.add(chave)
      if (!mesValido(r.mesReferencia))
        throw new HttpError(422, `${rotulo}: mês de referência inválido (AAAA-MM, mês de 1 a 12).`)
      if (!dataValida(r.inicio) || r.inicio < '2000-01-01')
        throw new HttpError(422, `${rotulo}: início da leitura inválido (AAAA-MM-DD).`)
      if (!dataValida(r.fim) || r.fim > '2100-12-31')
        throw new HttpError(422, `${rotulo}: fim da leitura inválido (AAAA-MM-DD).`)
      if (r.inicio > r.fim)
        throw new HttpError(422, `${rotulo}: o início da leitura não pode ser depois do fim.`)
      const [anoRef, mesRef] = r.mesReferencia.split('-').map(Number)
      return {
        utilidade: u,
        ml,
        anoRef,
        mesRef,
        inicio: r.inicio,
        fim: r.fim,
        consumo: numero(r.consumo, `${rotulo} - consumo`, MAX_CONSUMO),
        valor: numero(r.valor, `${rotulo} - valor`, MAX_VALOR),
      }
    })
    for (const f of faturas) {
      if (!SOMA_NO_MES(f.utilidade)) continue
      const k = [f.utilidade, f.inicio, f.fim, f.consumo, f.valor].join('|')
      if (notasDeGas.has(k))
        throw new HttpError(
          422,
          `${fmtMes(ano, mes)} · ${ROTULO[f.utilidade]}: a mesma nota (mesmo período, consumo e valor) está duas vezes no envio. As notas de gás são somadas; tire uma delas para não contar em dobro.`
        )
      notasDeGas.add(k)
    }
    return { ano, mes, faturas }
  })
  return meses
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

interface ValoresConta {
  valores: PorUtilidade
  consumos: PorUtilidade
  valorML: number | null
  consumoML: number | null
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// ── Auditoria ──────────────────────────────────────────────────────────────

type Retrato = Record<string, { rotulo: string; valor: string }>

const NAO_INFORMADO = 'Não informado'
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

interface ContaGravada {
  id: number
  r: Retrato
  v: ValoresConta
  /** Utilidades (nome no banco) que já têm fatura no mês. */
  comFatura: Set<string>
  /** Período gravado de cada fatura do mês (nome no banco). */
  periodos: Map<string, { inicio: string; fim: string; mesRef: number; anoRef: number }>
}

async function contaGravada(
  tx: Sql,
  loc: string,
  ano: number,
  mes: number
): Promise<ContaGravada | null> {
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
  // Ordem fixa (a mesma do gravar-conta, para o antes → depois comparar igual).
  const ordem = Object.values(NO_BANCO)
  const texto = faturas
    .sort((a, b) => ordem.indexOf(String(a.utilidade)) - ordem.indexOf(String(b.utilidade)))
    .map(
      (f) =>
        `${String(f.utilidade)}: ${Number(f.mes_referencia ?? mes)}/${Number(f.ano_referencia ?? ano)} (${String(f.inicio)} a ${String(f.fim)})`
    )
    .join(' | ')
  r.faturas_periodo = { rotulo: 'Períodos das faturas', valor: txt(texto) }
  return {
    id: Number(c.id),
    r,
    v: {
      valores: {
        energia: num(c.valor_energia),
        agua: num(c.valor_agua),
        gasCozinha: num(c.valor_gas_cozinha),
        gasAr: num(c.valor_gas_ar),
      },
      consumos: {
        energia: num(c.consumo_energia),
        agua: num(c.consumo_agua),
        gasCozinha: num(c.consumo_gas_cozinha),
        gasAr: num(c.consumo_gas_ar_cond),
      },
      valorML: num(c.valor_energia_ML),
      consumoML: num(c.consuo_energia_ml),
    },
    comFatura: new Set(faturas.map((f) => String(f.utilidade))),
    periodos: new Map(
      faturas.map((f) => [
        String(f.utilidade),
        {
          inicio: String(f.inicio),
          fim: String(f.fim),
          mesRef: Number(f.mes_referencia ?? mes),
          anoRef: Number(f.ano_referencia ?? ano),
        },
      ])
    ),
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
      'Este ambiente é de teste: as faturas só são gravadas na loja de teste. Escolha a loja de teste para gravar; as outras lojas podem ser consultadas, mas não alteradas aqui.'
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
  console.error(`${MODULO} erro ao gravar as faturas no DW:`, e)
  if (err.code === '42P01' || err.code === '42703')
    throw new HttpError(
      503,
      'Não foi possível gravar: o banco do acompanhamento de consumo ainda não está preparado. Avise o suporte.'
    )
  if (err.code === '23505')
    throw new HttpError(
      409,
      'Uma destas contas acabou de ser gravada por outra pessoa. Atualize a tela e confira.'
    )
  if (err.code === '23514')
    throw new HttpError(
      422,
      'Algum campo das faturas está fora do permitido. Confira os meses e as datas.'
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
  const meses = validar(body.meses).sort((a, b) => a.ano - b.ano || a.mes - b.mes)

  try {
    const db = (await getDbClient()) as unknown as Db
    return await db.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '25s'`
      await tx`SELECT pg_advisory_xact_lock(hashtext(${'acompanhamento-consumo:' + loc}))`
      const gravados: Resposta['meses'] = []

      for (const m of meses) {
        const antes = await contaGravada(tx, loc, m.ano, m.mes)
        // 1. Os valores do mês: o que está gravado, com as utilidades das faturas trocadas.
        const v: ValoresConta = antes
          ? {
              valores: { ...antes.v.valores },
              consumos: { ...antes.v.consumos },
              valorML: antes.v.valorML,
              consumoML: antes.v.consumoML,
            }
          : {
              valores: { energia: null, agua: null, gasCozinha: null, gasAr: null },
              consumos: { energia: null, agua: null, gasCozinha: null, gasAr: null },
              valorML: null,
              consumoML: null,
            }
        for (const f of m.faturas) {
          if (f.ml) {
            v.valorML = f.valor
            v.consumoML = f.consumo
          } else if (SOMA_NO_MES(f.utilidade)) {
            // Reenvio da única nota já gravada: mesmo período, consumo e valor → recusa.
            const per = antes?.periodos.get(NO_BANCO[f.utilidade])
            if (
              per &&
              per.inicio === f.inicio &&
              per.fim === f.fim &&
              antes?.v.valores[f.utilidade] === f.valor &&
              antes?.v.consumos[f.utilidade] === f.consumo
            )
              throw new HttpError(
                422,
                `${fmtMes(m.ano, m.mes)} · ${ROTULO[f.utilidade]}: esta nota já está lançada (mesmo período, consumo e valor). As notas de gás do mês são somadas; tire-a do envio para não contar duas vezes.`
              )
            v.valores[f.utilidade] = soma(v.valores[f.utilidade], f.valor)
            v.consumos[f.utilidade] = soma(v.consumos[f.utilidade], f.consumo)
          } else {
            v.valores[f.utilidade] = f.valor
            v.consumos[f.utilidade] = f.consumo
          }
        }
        const tarifas: PorUtilidade = {
          energia: tarifa(
            soma(v.valores.energia, v.valorML),
            soma(v.consumos.energia, v.consumoML)
          ),
          agua: tarifa(v.valores.agua, v.consumos.agua),
          gasCozinha: tarifa(v.valores.gasCozinha, v.consumos.gasCozinha),
          gasAr: tarifa(v.valores.gasAr, v.consumos.gasAr),
        }
        const colunas: [string, number | null][] = [
          ['valor_energia', v.valores.energia],
          ['valor_agua', v.valores.agua],
          ['valor_gas_cozinha', v.valores.gasCozinha],
          ['valor_gas_ar', v.valores.gasAr],
          ['"valor_energia_ML"', v.valorML],
          ['consumo_energia', v.consumos.energia],
          ['consumo_agua', v.consumos.agua],
          ['consumo_gas_cozinha', v.consumos.gasCozinha],
          ['consumo_gas_ar_cond', v.consumos.gasAr],
          ['consuo_energia_ml', v.consumoML],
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
          [loc, m.ano, m.mes, usuario128, ...colunas.map((x) => x[1])]
        )
        const id = Number(pai.id)

        // 2. Uma fatura por utilidade enviada (consumo e valor vêm do pai).
        const porUtilidade = new Map<Utilidade, FaturaValidada[]>()
        for (const f of m.faturas)
          porUtilidade.set(f.utilidade, [...(porUtilidade.get(f.utilidade) ?? []), f])
        for (const [u, fs] of porUtilidade) {
          const consumo = u === 'energia' ? soma(v.consumos.energia, v.consumoML) : v.consumos[u]
          const valor = u === 'energia' ? soma(v.valores.energia, v.valorML) : v.valores[u]
          const conc = fs.find((f) => !f.ml)
          if (!conc && antes?.comFatura.has(NO_BANCO[u])) {
            // Só o mercado livre num mês que já tem a fatura de energia: o período fica.
            await tx.unsafe(
              `UPDATE acompanhamento_consumos.consumo_valores_conta_fatura
                  SET valores_conta_id = $1::bigint, consumo = $2::numeric, valor = $3::numeric,
                      usuario = $4, hora_alteracao = CURRENT_TIMESTAMP
                WHERE loc_ref = $5 AND ano = $6::int AND mes = $7::int AND utilidade = $8`,
              [id, consumo, valor, usuario, loc, m.ano, m.mes, NO_BANCO[u]]
            )
            continue
          }
          const p = conc ?? fs[0]
          let { inicio, fim, mesRef, anoRef } = p
          if (SOMA_NO_MES(u)) {
            // Notas de gás somadas: o período cobre todas (as gravadas e as do envio), e a
            // referência é a da nota que termina por último.
            const per = antes?.periodos.get(NO_BANCO[u])
            const todas = [...fs, ...(per ? [per] : [])]
            inicio = todas.map((x) => x.inicio).sort()[0]
            const ultima = [...todas].sort((a, b) => a.fim.localeCompare(b.fim))[todas.length - 1]
            fim = ultima.fim
            mesRef = ultima.mesRef
            anoRef = ultima.anoRef
          }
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
              m.ano,
              m.mes,
              NO_BANCO[u],
              mesRef,
              anoRef,
              inicio,
              fim,
              consumo,
              valor,
              usuario,
            ]
          )
        }

        // 3. Auditoria, um evento por mês.
        const depois = await contaGravada(tx, loc, m.ano, m.mes)
        const changes = mudancas(antes?.r ?? null, depois?.r ?? null)
        const qtd = m.faturas.length
        await tx`
          INSERT INTO acompanhamento_consumos.consumo_auditoria_eventos
                 (loc_ref, usuario, tela, acao, status, resumo, detalhes)
          VALUES (${loc}, ${usuario}, 'faturas', ${antes ? 'alteracao' : 'criacao'}, 'sucesso',
                  ${`Valores de conta de ${fmtMes(m.ano, m.mes)} salvos pelo envio de faturas (${qtd} ${qtd === 1 ? 'fatura' : 'faturas'}, leitura por IA conferida por ${usuario}).`},
                  ${JSON.stringify({ id, changes, origem: 'ia', faturas: qtd })}::text::jsonb)`
        gravados.push({ mes: `${m.ano}-${pad(m.mes)}`, id, novo: !antes })
      }
      return { meses: gravados }
    })
  } catch (e) {
    erroDeBanco(e)
  }
})

// Uma linha só (o codegen do `gia pack` lê o literal); a trava entra para o `gia install` mostrá-la.
// prettier-ignore
export const config = { secrets: ['GIA_SERVER_DATABASE_URL', 'ACOMPANHAMENTO_CONSUMO_EMPRESA_TESTE'] }

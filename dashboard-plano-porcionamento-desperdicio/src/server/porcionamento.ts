import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// O plano de porcionamento das lojas escolhidas num ano, na forma de uma das 4 visões do
// Superset (conceito §3):
//   - consolidado: uma linha por item, somando o ano e as lojas;
//   - individual:  uma linha por item e mês;
//   - comparativo: uma linha por item e loja;
//   - base:        uma linha por loja, mês e item com liberado ou aproveitamento (o BD).
//
// Fonte: `planos_superset.fato_porcionamento_mat` (uma linha por loja × mês × item × atributo,
// sem repetição). O handler devolve SOMAS em Kg e o numerador do preço médio; os percentuais e
// os preços são calculados na tela, do mesmo jeito para o item e para a conta (conceito §5):
//   - % = soma do Kg ÷ soma da Quantidade Liberada (R1). O Superset somava os % das lojas e
//     dos meses (o "636,33%");
//   - Preço de Compra do Kg = média ponderada pelo liberado (Σ preço × liberado ÷ Σ liberado,
//     só onde há preço); Preço Real = Preço de Compra ÷ Aproveitamento Real (R2), a mesma
//     conta da linha de cada loja.
// As linhas de grupo (item = nome da conta, ex.: `1 CARNES`, todas zeradas) ficam de fora (R3):
// o item de verdade começa por `n.n`.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `numeroDaLoja` e `lojasDoAcesso` são os mesmos do lojas.ts e do desperdicio.ts.

type Visao = 'consolidado' | 'individual' | 'comparativo' | 'base'

interface Body {
  ano: number
  /** Números das lojas (o prefixo do nome). */
  lojas: number[]
  visao: Visao
}

interface Somas {
  /** Quantidade Liberada (Kg). */
  liberado: number
  global: number
  real: number
  nobre: number
  secundario: number
  subproduto: number
  /** Σ Preço de Compra × liberado, onde há preço. */
  compraVezesLiberado: number
  /** Σ liberado onde há Preço de Compra (o peso do preço médio). */
  liberadoComPreco: number
}

interface Linha extends Somas {
  conta: string
  item: string
  /** Número da loja (comparativo e base). */
  loja?: number
  /** Mês 1–12 (individual e base). */
  mes?: number
}

interface Resposta {
  ano: number
  visao: Visao
  linhas: Linha[]
}

const MODULO = 'dashboard-plano-porcionamento-desperdicio'
const VISOES: readonly Visao[] = ['consolidado', 'individual', 'comparativo', 'base']
/** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
const MAX_LOJAS = 300

/** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
const TIMEOUT_MS = 30_000

/** Consulta ao DW com tempo limite; erro técnico só no log (padrão 14). */
async function consultar<T>(oQue: string, consulta: () => PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limite = new Promise<never>((_, rejeitar) => {
    timer = setTimeout(
      () =>
        rejeitar(new HttpError(504, 'O banco do DW demorou demais para responder. Tente de novo.')),
      TIMEOUT_MS
    )
  })
  try {
    return await Promise.race([Promise.resolve(consulta()), limite])
  } catch (e) {
    if (e instanceof HttpError) throw e
    console.error(`[${MODULO}] ${oQue}:`, e)
    throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
  } finally {
    clearTimeout(timer)
  }
}

/** O número antes do ponto (`01.CB GOIANIA` → 1, `98. CB JOINVILLE` → 98); `null` sem número. */
function numeroDaLoja(nome: string): number | null {
  const m = /^\s*(\d+)\s*\./.exec(nome)
  return m ? Number(m[1]) : null
}

/**
 * As lojas que o usuário pode consultar: `todas` (escopo total ou `.ler-rede`) ou os números
 * das Empresas do escopo. `.ler-rede` por `hasPermission`: o SDK não tem o modo leitura por
 * Empresa (acompanhamento-consumo/docs/questionamentos-sdk/Q-03-leitura-da-rede-por-empresa.md,
 * padrão 24). Trocar quando o SDK responder.
 */
async function lojasDoAcesso(ctx: {
  empresaScope: () => Promise<{ all: boolean; empresaIds: number[] }>
  empresas: () => Promise<Array<{ id: number; nome: string }>>
  hasPermission: (key: string) => Promise<boolean>
}): Promise<{ todas: boolean; doEscopo: Map<number, string> }> {
  const escopo = await ctx.empresaScope()
  const doEscopo = new Map<number, string>()
  for (const e of await ctx.empresas()) {
    if (!escopo.all && !escopo.empresaIds.includes(e.id)) continue
    const n = numeroDaLoja(e.nome)
    if (n !== null && !doEscopo.has(n)) doEscopo.set(n, e.nome.trim())
  }
  const todas = escopo.all || (await ctx.hasPermission(`${MODULO}.ler-rede`))
  return { todas, doEscopo }
}

/** `numeric` vem do driver como texto. */
const num = (v: unknown): number => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)
  const body = ctx.body ?? ({} as Body)
  const ano = Number(body.ano)
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) throw new HttpError(422, 'Escolha o ano.')
  if (!VISOES.includes(body.visao)) throw new HttpError(422, 'Visão inválida.')
  const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
  if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
    throw new HttpError(422, 'Escolha ao menos uma loja.')
  if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

  // O ONDE: loja fora do acesso só com a `.ler-rede` (ou escopo total) — 403.
  const acesso = await lojasDoAcesso(ctx)
  if (!acesso.todas && lojas.some((n) => !acesso.doEscopo.has(n)))
    throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')

  const porLoja = body.visao === 'comparativo' || body.visao === 'base'
  const porMes = body.visao === 'individual' || body.visao === 'base'

  const linhas = await consultar(
    `porcionamento (${body.visao})`,
    () => sql<Array<Record<string, unknown>>>`
      with base as (
        select
          nullif(substring(loja from '^ *([0-9]+) *[.]'), '')::int as loja,
          mes, conta, item,
          sum(valor) filter (where atributo = 'Quantidade Liberada (Kg)') as liberado,
          sum(valor) filter (where atributo = 'Aproveitamento Global (Kg)') as global,
          sum(valor) filter (where atributo = 'Aproveitamento Real (Kg)') as real,
          sum(valor) filter (where atributo = 'Rendimento Nobre (Kg)') as nobre,
          sum(valor) filter (where atributo = 'Rendimento Secundário (Kg)') as secundario,
          sum(valor) filter (where atributo = 'Rendimento Subproduto (Kg)') as subproduto,
          max(valor) filter (where atributo = 'Preço de Compra (R$)') as compra
        from planos_superset.fato_porcionamento_mat
        where ano = ${ano}
          and item ~ '^ *[0-9]+[.][0-9]+'
          and nullif(substring(loja from '^ *([0-9]+) *[.]'), '')::int = any(${lojas})
        group by 1, 2, 3, 4
      )
      select
        case when ${porLoja} then loja end as loja,
        case when ${porMes} then mes end as mes,
        conta, item,
        sum(coalesce(liberado, 0)) as liberado,
        sum(coalesce(global, 0)) as global,
        sum(coalesce(real, 0)) as real,
        sum(coalesce(nobre, 0)) as nobre,
        sum(coalesce(secundario, 0)) as secundario,
        sum(coalesce(subproduto, 0)) as subproduto,
        sum(compra * liberado) filter (where compra > 0) as compra_vezes_liberado,
        sum(liberado) filter (where compra > 0) as liberado_com_preco
      from base
      group by 1, 2, 3, 4
      having ${body.visao !== 'base'} or sum(coalesce(liberado, 0)) > 0 or sum(coalesce(real, 0)) > 0
      order by 3, 4, 1, 2
    `
  )

  return {
    ano,
    visao: body.visao,
    linhas: linhas.map((l) => ({
      conta: String(l.conta),
      item: String(l.item).trim(),
      ...(porLoja ? { loja: num(l.loja) } : {}),
      ...(porMes ? { mes: num(l.mes) } : {}),
      liberado: num(l.liberado),
      global: num(l.global),
      real: num(l.real),
      nobre: num(l.nobre),
      secundario: num(l.secundario),
      subproduto: num(l.subproduto),
      compraVezesLiberado: num(l.compra_vezes_liberado),
      liberadoComPreco: num(l.liberado_com_preco),
    })),
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

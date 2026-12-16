import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// O plano de porcionamento das lojas escolhidas num PERÍODO (um mês, ou de um mês até outro —
// pedido do usuário em 11/12/2026, no lugar do ano), na forma de uma das 4 visões do Superset
// (conceito §3):
//   - consolidado: uma linha por item, somando o período e as lojas;
//   - individual:  uma linha por item e mês (o mês vem como AAAAMM: o período pode cruzar o ano);
//   - comparativo: uma linha por item e loja;
//   - base:        uma linha por loja, mês e item com liberado ou aproveitamento (o BD).
//
// Fonte: o schema `plano_porcionamento` do DW (pedido do usuário em 14/12/2026, no lugar do
// `planos_superset.fato_porcionamento_mat`): `planos` (um plano por operação e mês; vale a
// versão `is_last`, não excluída), `resumo` (uma linha por plano e item, com os Kg, os % e os
// preços) e `indices` (o nome do item e da conta). A loja é o NÚMERO do `loc_ref` da operação
// (`01 cb` → 1, `17 vst` → 17): CB e Vasto da mesma loja somam juntas, como antes. O handler
// devolve SOMAS em Kg e o numerador do preço médio; os percentuais e
// os preços são calculados na tela, do mesmo jeito para o item e para a conta (conceito §5):
//   - % = soma do Kg ÷ soma da Quantidade Liberada (R1). O Superset somava os % das lojas e
//     dos meses (o "636,33%");
//   - Preço de Compra do Kg = média ponderada pelo liberado (Σ preço × liberado ÷ Σ liberado,
//     só onde há preço); Preço Real = Preço de Compra ÷ Aproveitamento Real (R2), a mesma
//     conta da linha de cada loja.
// As linhas de grupo (a conta, ex.: `1 CARNES`, `is_group`) ficam de fora (R3).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `numeroDaLoja` e `lojasDoAcesso` são os mesmos do lojas.ts e do desperdicio.ts.

type Visao = 'consolidado' | 'individual' | 'comparativo' | 'base'

interface Body {
  /** Meses `AAAA-MM`, as duas pontas incluídas. */
  periodo: { de: string; ate: string }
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
  /** O período da consulta, `AAAA-MM`. */
  periodo: { de: string; ate: string }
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
 * Só as Empresas do grupo Coco Bambu (`organizacao` `GCB`, SDK alpha.76). Os planos do DW são
 * dele, e a loja se casa pelo número do nome: a 1 de outra rede abriria a 01 do Coco Bambu.
 * Portal anterior à alpha.76 não manda o campo: vale o Coco Bambu.
 */
function doCocoBambu(e: { organizacao?: string }): boolean {
  return (e.organizacao ?? 'GCB') === 'GCB'
}

/**
 * As lojas que o usuário pode consultar: `todas` (escopo total ou `.ler-rede`) ou os números
 * das Empresas do escopo. `.ler-rede` por `hasPermission`: o SDK não tem o modo leitura por
 * Empresa (acompanhamento-consumo/docs/questionamentos-sdk/Q-03-leitura-da-rede-por-empresa.md,
 * padrão 24). Trocar quando o SDK tiver o modo.
 */
async function lojasDoAcesso(ctx: {
  empresaScope: () => Promise<{ all: boolean; empresaIds: number[] }>
  empresas: () => Promise<Array<{ id: number; nome: string; organizacao?: string }>>
  hasPermission: (key: string) => Promise<boolean>
}): Promise<{ todas: boolean; doEscopo: Map<number, string> }> {
  const escopo = await ctx.empresaScope()
  const doEscopo = new Map<number, string>()
  for (const e of await ctx.empresas()) {
    if (!doCocoBambu(e)) continue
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

/** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
function chaveDoMes(v: unknown): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
  if (!m) return null
  const ano = Number(m[1])
  const mes = Number(m[2])
  return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
}

/** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
function periodoDoCorpo(p: unknown): { de: number; ate: number } {
  const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
  const de = chaveDoMes(corpo.de)
  const ate = chaveDoMes(corpo.ate ?? corpo.de)
  if (de === null || ate === null)
    throw new HttpError(422, 'Escolha o período (mês inicial e final).')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
  return { de, ate }
}

/** AAAAMM → `AAAA-MM`. */
const textoDoMes = (chave: number) =>
  `${Math.floor(chave / 100)}-${String(chave % 100).padStart(2, '0')}`

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)
  const body = ctx.body ?? ({} as Body)
  const periodo = periodoDoCorpo(body.periodo)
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
          nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
          p.ano * 100 + p.mes as mes,
          coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
          r.indice_formatado || ' ' || trim(i.descricao) as item,
          r.qtd_liberada as liberado,
          r.aproveitamento_global_kg as global,
          r.aproveitamento_real_kg as real,
          r.rendimento_nobre_kg as nobre,
          r.rendimento_secundario_kg as secundario,
          r.rendimento_subproduto_kg as subproduto,
          r.preco_compra as compra
        from plano_porcionamento.planos p
        join plano_porcionamento.resumo r on r.plano_id = p.plano_id
        join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
        left join plano_porcionamento.indices g
          on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
        where p.is_last and p.deletado_em is null
          and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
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
    periodo: { de: textoDoMes(periodo.de), ate: textoDoMes(periodo.ate) },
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

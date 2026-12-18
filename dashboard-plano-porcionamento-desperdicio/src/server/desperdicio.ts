import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// O plano de desperdícios das lojas escolhidas, na forma de uma das 4 visões do Superset
// (conceito §3):
//   - consolidado: uma linha por item no período, com a menor perda, a perda média e a maior perda
//     entre as lojas, e a loja de cada uma (R8);
//   - individual:  uma linha por item e mês do período (AAAAMM);
//   - lojas:       uma linha por item e loja no período (Comparativo › Lojas);
//   - anos:        uma linha por item e ano, em TODOS os anos, nos mesmos meses do período
//                  (Comparativo › Anos, R10).
//
// Fonte: o schema `plano_desperdicio` do DW (pedido do usuário em 14/12/2026, no lugar do
// `planos_superset.fato_desperdicio_mat`): `planos` (um plano por operação e mês; vale a versão
// `is_last`, não excluída), `resumo` (`qtd_desperdicada` por plano e item) e `indices` (nome,
// conta, MEDIDA — KG, L, UNIDADE, FATIA… —, CATEGORIA em `classificacao` — DESPERDÍCIO, INSUMO,
// ITEM DE PRODUÇÃO, SOBREMESA — e o CUSTO de uma unidade). A loja é o NÚMERO do `loc_ref` da
// operação (`01 cb` → 1): CB e Vasto da mesma loja somam juntas.
//   - CUSTO do CADASTRO (`indices.custo`), decisão do usuário em 14/12/2026: o custo lançado
//     em cada plano (`resumo.custo`) vem zerado em quase todo 2025 e, em 2026, tem valores fora
//     da realidade (ex.: R$ 8.874,82 o Kg de pescada).
//   - Valor desperdiçado = quantidade × custo, em TODAS as categorias (R6). O Superset só
//     contava a categoria DESPERDÍCIO.
//   - Quantidade só se soma no item (a medida é dele); a conta e o total levam só o valor (R7).
//   - Menor, média e maior perda: o valor desperdiçado de cada loja no item, no período e nas
//     lojas da consulta, só entre as lojas que perderam algo (como no Superset) — R8. O Superset
//     calculava sobre a tabela inteira, de todos os anos.
//   - Sem o filtro de atributo "Aproveitamento Real (%)" do painel do Superset, que esvaziava
//     estas abas (R5).
// Itens sem nada jogado fora no período ficam de fora.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `operacoesPermitidas` e `refsDasLojas` são os mesmos dos outros handlers.

type Visao = 'consolidado' | 'individual' | 'lojas' | 'anos'

interface Body {
  /** Meses `AAAA-MM`, as duas pontas incluídas. Na visão `anos`, valem os MESMOS meses do ano
   *  em todos os anos (pedido do usuário em 11/12/2026). */
  periodo: { de: string; ate: string }
  /** Números das lojas (o prefixo do nome). */
  lojas: number[]
  visao: Visao
}

interface Perdas {
  /** Menor valor desperdiçado de uma loja no item (R$), só entre as que perderam. */
  menor: number
  lojaMenor: number
  /** Média entre as lojas que perderam. */
  media: number
  maior: number
  lojaMaior: number
  /** Quantas lojas perderam algo no item. */
  lojas: number
}

interface Linha {
  conta: string
  item: string
  categoria: string
  medida: string
  /** Quantidade desperdiçada, na medida do item. */
  quantidade: number
  /** Valor desperdiçado (R$) = quantidade × custo. */
  valor: number
  loja?: number
  mes?: number
  ano?: number
  perdas?: Perdas
}

interface Resposta {
  /** O período da consulta, `AAAA-MM`. */
  periodo: { de: string; ate: string }
  visao: Visao
  linhas: Linha[]
}

const MODULO = 'dashboard-plano-porcionamento-desperdicio'
const VISOES: readonly Visao[] = ['consolidado', 'individual', 'lojas', 'anos']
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

/** Quantas lojas de fora do acesso são conferidas ao mesmo tempo (padrão 24). */
const CONFERIR_JUNTAS = 10

/** A operação do portal (só os campos usados). */
interface OperacaoDoPortal {
  ref: string
  nome: string
  empresaId: number
}

/** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
const chaveDaRef = (ref: unknown): string =>
  String(ref ?? '')
    .trim()
    .toLowerCase()

/**
 * A operação do portal de cada código de loja do DW (`loc_ref`), das que o usuário pode consultar:
 * as do escopo (`ctx.operacoes()`) e, com a `.ler-rede`, as de fora dele, cada uma conferida pelo
 * modo de leitura do SDK (padrão 24). O código que o portal não conhece, ou que está fora do
 * acesso, não entra no resultado.
 */
async function operacoesPermitidas(
  ctx: {
    operacoes: () => Promise<OperacaoDoPortal[]>
    requireOperacao: (ref: string, opcoes?: { modo?: 'leitura' }) => Promise<OperacaoDoPortal>
  },
  refs: string[]
): Promise<Map<string, OperacaoDoPortal & { doAcesso: boolean }>> {
  const escopo = new Map((await ctx.operacoes()).map((o) => [chaveDaRef(o.ref), o]))
  const permitidas = new Map<string, OperacaoDoPortal & { doAcesso: boolean }>()
  const fora: string[] = []
  for (const ref of refs) {
    const op = escopo.get(chaveDaRef(ref))
    if (op) permitidas.set(ref, { ...op, doAcesso: true })
    else fora.push(ref)
  }
  for (let i = 0; i < fora.length; i += CONFERIR_JUNTAS) {
    await Promise.all(
      fora.slice(i, i + CONFERIR_JUNTAS).map(async (ref) => {
        try {
          const op = await ctx.requireOperacao(ref, { modo: 'leitura' })
          permitidas.set(ref, { ...op, doAcesso: false })
        } catch (e) {
          // 403 = fora do acesso ou desconhecida no portal; outro erro é falha de verdade.
          if ((e as { status?: unknown })?.status !== 403) throw e
        }
      })
    )
  }
  return permitidas
}

/**
 * Os códigos do DW (`loc_ref`) das lojas pedidas: é por eles que as consultas filtram, e não pelo
 * número, para o plano de uma loja que o portal não tem nunca entrar na soma. Loja sem nenhum
 * código permitido: 403, a mesma resposta para a de fora do acesso e para a que não existe.
 */
async function refsDasLojas(
  ctx: Parameters<typeof operacoesPermitidas>[0],
  lojas: number[]
): Promise<string[]> {
  const doDw = await consultar(
    'códigos das lojas',
    () => sql<Array<{ numero: number; ref: string }>>`
      select distinct numero, ref from (
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int as numero,
          lower(trim(loc_ref)) as ref
          from plano_porcionamento.planos where is_last and deletado_em is null
        union all
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int, lower(trim(loc_ref))
          from plano_desperdicio.planos where is_last and deletado_em is null
      ) x
      where numero = any(${lojas})
    `
  )
  const permitidas = await operacoesPermitidas(
    ctx,
    doDw.map((l) => l.ref)
  )
  const usadas = doDw.filter((l) => permitidas.has(l.ref))
  const comAcesso = new Set(usadas.map((l) => Number(l.numero)))
  if (lojas.some((n) => !comAcesso.has(n)))
    throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')
  return usadas.map((l) => l.ref)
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

  // O ONDE: só loja do portal, e de fora do acesso só com a `.ler-rede` — 403.
  const refs = await refsDasLojas(ctx, lojas)

  const visao = body.visao
  const todosOsAnos = visao === 'anos'
  // Comparativo Anos: os meses do ano que o período cobre (jan–mar/2026 → jan, fev e mar de
  // cada ano). Período de 12 meses ou mais cobre o ano todo.
  const mesesDoAno: number[] = []
  for (let k = periodo.de; k <= periodo.ate && mesesDoAno.length < 12;) {
    if (!mesesDoAno.includes(k % 100)) mesesDoAno.push(k % 100)
    k = k % 100 === 12 ? k + 89 : k + 1
  }

  const linhas = await consultar(
    `desperdício (${visao})`,
    () => sql<Array<Record<string, unknown>>>`
      with base as (
        select
          nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
          p.ano, p.ano * 100 + p.mes as mes,
          coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
          r.indice_formatado || ' ' || trim(i.descricao) as item,
          i.classificacao as categoria, i.medida,
          coalesce(r.qtd_desperdicada, 0) as quantidade,
          coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0) as valor
        from plano_desperdicio.planos p
        join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        left join plano_desperdicio.indices g
          on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
        where p.is_last and p.deletado_em is null
          and (
            (${todosOsAnos} and p.mes = any(${mesesDoAno}))
            or (not ${todosOsAnos} and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate})
          )
          and lower(trim(p.loc_ref)) = any(${refs})
      ),
      por_loja as (
        select item, loja, sum(valor) as valor
        from base
        where ${visao === 'consolidado'}
        group by item, loja
        having sum(valor) > 0
      ),
      perdas as (
        select
          item,
          min(valor) as menor,
          (array_agg(loja order by valor asc, loja))[1] as loja_menor,
          avg(valor) as media,
          max(valor) as maior,
          (array_agg(loja order by valor desc, loja))[1] as loja_maior,
          count(*) as lojas
        from por_loja
        group by item
      )
      select
        case when ${visao === 'lojas'} then b.loja end as loja,
        case when ${visao === 'individual'} then b.mes end as mes,
        case when ${visao === 'anos'} then b.ano end as ano,
        b.conta, b.item, b.categoria, b.medida,
        sum(b.quantidade) as quantidade,
        sum(b.valor) as valor,
        max(p.menor) as menor, max(p.loja_menor) as loja_menor, max(p.media) as media,
        max(p.maior) as maior, max(p.loja_maior) as loja_maior, max(p.lojas) as n_lojas
      from base b
      left join perdas p on p.item = b.item
      group by 1, 2, 3, 4, 5, 6, 7
      having sum(b.quantidade) > 0 or sum(b.valor) > 0
      order by 4, 5, 1, 2, 3
    `
  )

  return {
    periodo: { de: textoDoMes(periodo.de), ate: textoDoMes(periodo.ate) },
    visao,
    linhas: linhas.map((l) => ({
      conta: String(l.conta),
      item: String(l.item),
      categoria: String(l.categoria ?? ''),
      medida: String(l.medida ?? ''),
      quantidade: num(l.quantidade),
      valor: num(l.valor),
      ...(visao === 'lojas' ? { loja: num(l.loja) } : {}),
      ...(visao === 'individual' ? { mes: num(l.mes) } : {}),
      ...(visao === 'anos' ? { ano: num(l.ano) } : {}),
      ...(visao === 'consolidado' && l.n_lojas != null
        ? {
            perdas: {
              menor: num(l.menor),
              lojaMenor: num(l.loja_menor),
              media: num(l.media),
              maior: num(l.maior),
              lojaMaior: num(l.loja_maior),
              lojas: num(l.n_lojas),
            },
          }
        : {}),
    })),
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

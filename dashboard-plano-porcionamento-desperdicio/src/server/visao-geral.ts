import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// A VISÃO GERAL de um plano (conceito §11, proposta A escolhida pelo usuário em 14/12/2026):
// os números do topo, os gráficos e a comparação, numa chamada só. As tabelas completas de
// cada cartão (em tela cheia) vêm dos handlers `porcionamento` e `desperdicio`.
//
// Devolve, das lojas escolhidas:
//   - `lojaMes`: uma linha por loja e mês, no PERÍODO e na COMPARAÇÃO (o ano anterior ou o
//     período anterior, que a tela calcula). Na tela, a variação compara só a mesma loja no
//     mesmo mês (como o Dashboard de Manutenção, VG2): o plano chega loja a loja, e lojas que
//     abriram no meio do caminho inflariam a variação.
//   - porcionamento: `lojaItem`, uma linha por loja e item no período (rendimento por item e
//     aproveitamento por loja do item escolhido), com as somas `semForaDaCurva`: as mesmas, sem
//     os meses com o preço de compra fora da curva (abaixo de ⅓ ou acima de 3× a mediana do item
//     nas lojas e meses da consulta, a regra do `validacoes.ts`). É com elas que o cartão Preço
//     real do Kg por loja compara as lojas: um preço digitado errado mudaria a loja e o esperado;
//     e com os `meses` (liberado e real), a linha dos meses do cartão Aproveitamento real por loja;
//   - desperdício: `itens` (conta, item, categoria e valor no período), `itensComPerda` no
//     período e na comparação (e só nos meses já terminados, para a variação), `contaLoja` (o
//     valor de cada conta por loja e mês nas duas janelas, para o cartão Desperdício por conta, e
//     nos mesmos meses do ano anterior, para o cartão Ano a ano, que não muda com o "Comparar com").
//
// Mesma fonte e mesmas regras do `porcionamento.ts` e do `desperdicio.ts` (schemas
// `plano_porcionamento` e `plano_desperdicio`, versão final de cada plano, loja pelo número do
// `loc_ref`, R1, R2, R3, R6 e custo do cadastro do item).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `operacoesPermitidas`, `refsDasLojas`, `chaveDoMes` e `periodoDoCorpo` são os mesmos dos outros
// handlers.

type Plano = 'porcionamento' | 'desperdicio'

interface Body {
  plano: Plano
  /** Meses `AAAA-MM`, as duas pontas incluídas. */
  periodo: { de: string; ate: string }
  /** A janela da comparação, do mesmo tamanho do período. */
  comparacao: { de: string; ate: string }
  /** Números das lojas (o prefixo do nome). */
  lojas: number[]
}

interface SomasP {
  liberado: number
  global: number
  real: number
  nobre: number
  secundario: number
  subproduto: number
  compraVezesLiberado: number
  liberadoComPreco: number
}

/** As somas do preço, sem os meses com o preço de compra fora da curva. */
interface SomasDoPreco {
  liberado: number
  real: number
  compraVezesLiberado: number
  liberadoComPreco: number
  /** Quantos meses saíram por estarem fora da curva. */
  mesesFora: number
}

interface Resposta {
  plano: Plano
  /** AAAAMM das duas janelas. */
  periodo: { de: number; ate: number }
  comparacao: { de: number; ate: number }
  /** Porcionamento: as somas; desperdício: `valor`. `mes` em AAAAMM. */
  lojaMes: Array<{ loja: number; mes: number } & Partial<SomasP> & { valor?: number }>
  lojaItem?: Array<
    {
      loja: number
      conta: string
      item: string
      semForaDaCurva: SomasDoPreco
      /** Cada mês com plano, em ordem: [AAAAMM, liberado, real] — são ~8 mil na rede toda. */
      meses: Array<[number, number, number]>
    } & SomasP
  >
  itens?: Array<{
    conta: string
    item: string
    categoria: string
    medida: string
    quantidade: number
    valor: number
  }>
  itensComPerda?: {
    periodo: number
    comparacao: number
    /** Só os meses já terminados e os correspondentes a eles: é o que a variação compara. */
    terminados: { periodo: number; comparacao: number }
  }
  /** Cada conta em cada loja, nas duas janelas e no ano anterior; `meses` = [AAAAMM, valor]. */
  contaLoja?: Array<{ conta: string; loja: number; meses: Array<[number, number]> }>
}

const MODULO = 'dashboard-plano-porcionamento-desperdicio'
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

const SOMAS_P = (l: Record<string, unknown>): SomasP => ({
  liberado: num(l.liberado),
  global: num(l.global),
  real: num(l.real),
  nobre: num(l.nobre),
  secundario: num(l.secundario),
  subproduto: num(l.subproduto),
  compraVezesLiberado: num(l.compra_vezes_liberado),
  liberadoComPreco: num(l.liberado_com_preco),
})

/**
 * Até onde vão os meses já terminados do período e os correspondentes na comparação (AAAAMM). O mês
 * em andamento (horário de São Paulo) fica fora da variação: contra um mês inteiro, mostraria uma
 * queda que não existe. Sem nenhum mês terminado, a ponta fica antes do começo e nada entra.
 */
function mesesTerminados(periodo: { de: number; ate: number }, comparacao: { de: number }) {
  const [ano, mes] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number)
  const ordem = (k: number) => Math.floor(k / 100) * 12 + (k % 100) - 1
  const chave = (n: number) => Math.floor(n / 12) * 100 + (n % 12) + 1
  const ultimo = Math.min(ordem(periodo.ate), ano * 12 + mes - 2)
  return {
    periodoAte: chave(ultimo),
    comparacaoAte: chave(ordem(comparacao.de) + ultimo - ordem(periodo.de)),
  }
}

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)
  const body = ctx.body ?? ({} as Body)
  if (body.plano !== 'porcionamento' && body.plano !== 'desperdicio')
    throw new HttpError(422, 'Plano inválido.')
  const periodo = periodoDoCorpo(body.periodo)
  const comparacao = periodoDoCorpo(body.comparacao)
  const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
  if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
    throw new HttpError(422, 'Escolha ao menos uma loja.')
  if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

  // O ONDE: só loja do portal, e de fora do acesso só com a `.ler-rede` — 403.
  const refs = await refsDasLojas(ctx, lojas)

  // O `sql` do SDK executa cada template na hora: nada de pedaços de consulta aninhados (cada
  // um viraria uma consulta própria). Por isso as consultas vão por extenso.
  if (body.plano === 'porcionamento') {
    const [lojaMes, lojaItem] = await Promise.all([
      consultar(
        'visão geral do porcionamento (loja × mês)',
        () => sql<Array<Record<string, unknown>>>`
          select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja, p.ano * 100 + p.mes as mes,
            sum(coalesce(r.qtd_liberada, 0)) as liberado,
            sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
            sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
            sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
            sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
            sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
            sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
            sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
          from plano_porcionamento.planos p
          join plano_porcionamento.resumo r on r.plano_id = p.plano_id
          join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
          where p.is_last and p.deletado_em is null
            and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
            and lower(trim(p.loc_ref)) = any(${refs})
          group by 1, 2
          having sum(coalesce(r.qtd_liberada, 0)) > 0
        `
      ),
      consultar(
        'visão geral do porcionamento (loja × item)',
        () => sql<Array<Record<string, unknown>>>`
          with base as (
            select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
              p.ano * 100 + p.mes as mes,
              coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
              r.indice_formatado || ' ' || trim(i.descricao) as item,
              sum(coalesce(r.qtd_liberada, 0)) as liberado,
              sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
              sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
              sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
              sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
              sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
              sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
              sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
            from plano_porcionamento.planos p
            join plano_porcionamento.resumo r on r.plano_id = p.plano_id
            join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
            left join plano_porcionamento.indices g
              on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
            where p.is_last and p.deletado_em is null
              and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
              and lower(trim(p.loc_ref)) = any(${refs})
            group by 1, 2, 3, 4
            having sum(coalesce(r.qtd_liberada, 0)) > 0
          ),
          com_preco as (
            select b.*, b.compra_vezes_liberado / nullif(b.liberado_com_preco, 0) as preco from base b
          ),
          medianas as (
            select item, percentile_cont(0.5) within group (order by preco) as mediana
            from com_preco where preco > 0 group by item
          ),
          marcados as (
            select c.*,
              coalesce(m.mediana > 0 and (c.preco > 3 * m.mediana or c.preco < m.mediana / 3), false) as fora
            from com_preco c left join medianas m on m.item = c.item
          )
          select loja, conta, item,
            sum(liberado) as liberado, sum(global) as global, sum(real) as real,
            sum(nobre) as nobre, sum(secundario) as secundario, sum(subproduto) as subproduto,
            sum(compra_vezes_liberado) as compra_vezes_liberado,
            sum(liberado_com_preco) as liberado_com_preco,
            sum(liberado) filter (where not fora) as c_liberado,
            sum(real) filter (where not fora) as c_real,
            sum(compra_vezes_liberado) filter (where not fora) as c_compra_vezes_liberado,
            sum(liberado_com_preco) filter (where not fora) as c_liberado_com_preco,
            count(*) filter (where fora) as c_meses_fora,
            json_agg(json_build_array(mes, liberado, real) order by mes) as meses
          from marcados
          group by 1, 2, 3
        `
      ),
    ])
    return {
      plano: body.plano,
      periodo,
      comparacao,
      lojaMes: lojaMes.map((l) => ({ loja: num(l.loja), mes: num(l.mes), ...SOMAS_P(l) })),
      lojaItem: lojaItem.map((l) => ({
        loja: num(l.loja),
        conta: String(l.conta),
        item: String(l.item).trim(),
        ...SOMAS_P(l),
        semForaDaCurva: {
          liberado: num(l.c_liberado),
          real: num(l.c_real),
          compraVezesLiberado: num(l.c_compra_vezes_liberado),
          liberadoComPreco: num(l.c_liberado_com_preco),
          mesesFora: num(l.c_meses_fora),
        },
        meses: (l.meses as unknown[][]).map<[number, number, number]>(([mes, liberado, real]) => [
          num(mes),
          num(liberado),
          num(real),
        ]),
      })),
    }
  }

  // Desperdício: valor = quantidade × custo do CADASTRO do item (R6; decisão de 14/12/2026).
  const terminados = mesesTerminados(periodo, comparacao)
  const [lojaMes, itens, comPerda, contaLoja] = await Promise.all([
    consultar(
      'visão geral do desperdício (loja × mês)',
      () => sql<Array<Record<string, unknown>>>`
        select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja, p.ano * 100 + p.mes as mes, sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
        from plano_desperdicio.planos p
        join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        where p.is_last and p.deletado_em is null
          and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
          and lower(trim(p.loc_ref)) = any(${refs})
        group by 1, 2
        having sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) > 0
      `
    ),
    consultar(
      'visão geral do desperdício (itens)',
      () => sql<Array<Record<string, unknown>>>`
        select
          coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
          r.indice_formatado || ' ' || trim(i.descricao) as item,
          i.classificacao as categoria, i.medida,
          sum(coalesce(r.qtd_desperdicada, 0)) as quantidade, sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
        from plano_desperdicio.planos p
        join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        left join plano_desperdicio.indices g
          on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
        where p.is_last and p.deletado_em is null
          and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          and lower(trim(p.loc_ref)) = any(${refs})
        group by 1, 2, 3, 4
        having sum(coalesce(r.qtd_desperdicada, 0)) > 0
      `
    ),
    consultar(
      'visão geral do desperdício (itens com perda)',
      () => sql<Array<Record<string, unknown>>>`
        select
          count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}) as periodo,
          count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate}) as comparacao,
          count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${periodo.de} and ${terminados.periodoAte}) as periodo_terminado,
          count(distinct r.indice) filter (where (p.ano * 100 + p.mes) between ${comparacao.de} and ${terminados.comparacaoAte}) as comparacao_terminada
        from plano_desperdicio.planos p
        join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        where p.is_last and p.deletado_em is null
          and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate})
          and lower(trim(p.loc_ref)) = any(${refs})
          and r.qtd_desperdicada > 0
      `
    ),
    consultar(
      'visão geral do desperdício (contas por loja e mês)',
      () => sql<Array<Record<string, unknown>>>`
        with base as (
          select
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja, p.ano * 100 + p.mes as mes,
            sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) as valor
          from plano_desperdicio.planos p
          join plano_desperdicio.resumo r on r.plano_id = p.plano_id
          join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
          left join plano_desperdicio.indices g
            on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
          where p.is_last and p.deletado_em is null
            and ((p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate} or (p.ano * 100 + p.mes) between ${comparacao.de} and ${comparacao.ate}
              or (p.ano * 100 + p.mes) between ${periodo.de - 100} and ${periodo.ate - 100})
            and lower(trim(p.loc_ref)) = any(${refs})
          group by 1, 2, 3
          having sum(coalesce(r.qtd_desperdicada, 0) * coalesce(i.custo, 0)) > 0
        )
        select conta, loja, json_agg(json_build_array(mes, round(valor::numeric, 2)) order by mes) as meses
        from base
        group by 1, 2
      `
    ),
  ])
  return {
    plano: body.plano,
    periodo,
    comparacao,
    lojaMes: lojaMes.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: num(l.valor) })),
    itens: itens.map((l) => ({
      conta: String(l.conta),
      item: String(l.item).trim(),
      categoria: String(l.categoria ?? ''),
      medida: String(l.medida ?? ''),
      quantidade: num(l.quantidade),
      valor: num(l.valor),
    })),
    itensComPerda: {
      periodo: num(comPerda[0]?.periodo),
      comparacao: num(comPerda[0]?.comparacao),
      terminados: {
        periodo: num(comPerda[0]?.periodo_terminado),
        comparacao: num(comPerda[0]?.comparacao_terminada),
      },
    },
    contaLoja: contaLoja.map((l) => ({
      conta: String(l.conta),
      loja: num(l.loja),
      meses: (l.meses as unknown[][]).map<[number, number]>(([mes, valor]) => [
        num(mes),
        num(valor),
      ]),
    })),
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

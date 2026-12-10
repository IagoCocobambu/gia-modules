import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Visão geral (docs/conceito.md §21): o desempenho das operações escolhidas no período, no
// desenho da Visão geral do Dashboard de Contas (proposta B de
// docs/artefatos/visao-geral-propostas.html, 03/12/2026).
//
// Devolve os números por LOJA e MÊS (o período e os meses antes dele, para o "Comparar com"
// trocar na tela sem nova consulta), o gasto por categoria e por item no período e os preços
// fora do padrão:
// - VG1: pago = Σ preço × quantidade (o que as lojas pagaram de fato);
// - VG2: pelo melhor preço = Σ menor preço PAGO na rede pelo mesmo produto no mês × quantidade
//   (a rede inteira, como no gasto a mais — docs/gasto-a-mais-correcao.md); gasto a mais =
//   pago − pelo melhor preço;
// - VG3: preço fora do padrão = preço > 0 abaixo de 40% da mediana dos preços do item no mês na
//   rede (ex.: o preço do kg num item comprado por balde). Entra na conta COMO VEM — só é
//   sinalizado (decisão do usuário, 03/12/2026);
// - faturamento da loja, UMA vez por mês (Plano de Contas, índice 1000);
// - cada item em cada mês (o período e os meses antes dele): pago, pelo melhor preço e
//   quantidade nas operações escolhidas — o cartão Preço do item mês a mês e a comparação de
//   cada item (03/12/2026); e, nos meses do período, o menor preço e o preço médio do item na
//   REDE inteira (Σ preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços).
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar` é o mesmo do
// grafico-lojas.ts e do consumo.ts.

/** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
interface LojaDoPedido {
  ref: string
  nome: string
  regiao: string
}

interface Body {
  /** `AAAA-MM`, o primeiro mês do período. */
  de: string
  /** `AAAA-MM`, o último mês do período (incluído). */
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
  /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
  lojas?: LojaDoPedido[]
}

interface LojaNoMes {
  /** `AAAA-MM`. */
  mes: string
  loja: string
  /** Região da rede (NCO, NE, SPC, SPISE, SUL), da Empresa no portal; vazia quando não há. */
  regiao: string
  pago: number
  /** O que as mesmas compras custariam pelo menor preço da rede. */
  pelo: number
  /** `null` = sem faturamento no DW. */
  faturamento: number | null
}

interface Parte {
  nome: string
  /** Número do item no plano (`1.1`); vazio na categoria. */
  indice: string
  /** Categoria do item (vazia na linha de categoria). */
  categoria: string
  medida: string
  pago: number
  pelo: number
  /** Quantos lançamentos fora do padrão (VG3) entraram. */
  foraDoPadrao: number
  /** Quantidade comprada (só faz sentido no item: a categoria mistura unidades). */
  quantidade: number
  /** Menor e maior preço lançado no período (preço > 0), nas lojas escolhidas. */
  menor: number | null
  maior: number | null
  /** Lojas que compraram. */
  lojas: number
}

interface PrecoForaDoPadrao {
  mes: string
  loja: string
  item: string
  medida: string
  preco: number
  /** A mediana dos preços do item no mês, na rede. */
  mediana: number
  quantidade: number
}

/** Um item num mês, nas operações escolhidas. */
interface ItemNoMes {
  mes: string
  item: string
  pago: number
  pelo: number
  quantidade: number
}

/** Um item num mês do período, na rede inteira. */
interface ItemNaRede {
  mes: string
  item: string
  /** Menor preço > 0 lançado na rede. */
  menor: number
  /** Σ preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços > 0. */
  medio: number
}

interface Resposta {
  de: string
  ate: string
  /** Do 1º mês da comparação (até 12 meses antes) ao último do período. */
  lojas: LojaNoMes[]
  categorias: Parte[]
  itens: Parte[]
  foraDoPadrao: PrecoForaDoPadrao[]
  /** Do 1º mês da comparação ao último do período. */
  itensNoMes: ItemNoMes[]
  /** Só os meses do período. */
  itensNaRede: ItemNaRede[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Tempo limite da consulta ao DW (abaixo do tempo da Edge Function). */
const TIMEOUT_MS = 30_000

/** Abaixo desta fração da mediana do item no mês, o preço é sinalizado (VG3). */
const FORA_DO_PADRAO = 0.4

/**
 * As operações pedidas: as refs (a `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada
 * uma. Valem as do escopo do usuário (`ctx.operacoes()`, com o nome do cadastro) e, só para quem
 * tem `dashboard-preco.ler-rede` (`rede` não nulo, conferido pelo modo de leitura do SDK em
 * `lojasDaRede`), as de fora dele, com o nome que a tela mandou em `lojas` — a lista da rede vem
 * das RPCs do portal, porque a SDK não tem modo amplo para LISTAR. Ref inventada não abre nada: é só chave de
 * busca no DW, que não acha plano. Nenhuma → 422; alguma fora do alcance → 403.
 *
 * ⚠️ DUPLICADA nos cinco handlers de propósito (cada um é empacotado sozinho): mudou aqui, muda
 * nos cinco.
 */
function operacoesEscolhidas(
  pedidas: unknown,
  escopo: Array<{ ref: string; nome: string }>,
  rede: Map<string, LojaDoPedido> | null
): { refs: string[]; nomes: string[] } {
  if (!Array.isArray(pedidas) || pedidas.length === 0)
    throw new HttpError(422, 'Escolha ao menos uma operação.')
  const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
  const refs: string[] = []
  const nomes: string[] = []
  for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
    const nome = porRef.get(ref) ?? rede?.get(ref)?.nome
    if (nome === undefined || !ref)
      throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
    refs.push(ref)
    nomes.push(nome || ref)
  }
  return { refs, nomes }
}

/**
 * As lojas de fora do escopo que a tela mandou (`lojas`), pela ref normalizada — só para quem tem
 * `dashboard-preco.ler-rede`. A porta é o modo de leitura do SDK (`requireOperacao` com
 * `modo: 'leitura'`, api-reference §1.12): sem a chave ele responde 403, como a uma loja fora do
 * acesso, e o `gia pack` registra este handler no `_meta.json` (o `gia install` mostra que o módulo
 * lê a rede). Uma checagem por consulta, na primeira loja pedida de fora do escopo: cada chamada
 * busca a lista inteira de operações do portal, e conferir as ~100 da rede seriam ~100 buscas
 * (docs/questionamentos-sdk/Q-04). O nome e a região das de fora vêm da tela — só rótulo. Sem
 * loja de fora do escopo, `null`.
 */
async function lojasDaRede(
  ctx: {
    body: { lojas?: unknown } | undefined
    requireOperacao: (ref: string, opcoes?: { modo?: 'leitura' }) => Promise<unknown>
  },
  pedidas: unknown,
  escopo: Array<{ ref: string }>
): Promise<Map<string, LojaDoPedido> | null> {
  const doEscopo = new Set(escopo.map((o) => o.ref.trim().toLowerCase()))
  const fora = (Array.isArray(pedidas) ? pedidas : [])
    .map((p) => String(p).trim())
    .find((ref) => ref !== '' && !doEscopo.has(ref.toLowerCase()))
  if (fora === undefined) return null
  await ctx.requireOperacao(fora, { modo: 'leitura' })
  const out = new Map<string, LojaDoPedido>()
  for (const l of Array.isArray(ctx.body?.lojas) ? ctx.body.lojas : []) {
    const ref = String((l as { ref?: unknown })?.ref ?? '')
      .trim()
      .toLowerCase()
    if (!ref || ref.length > 40) continue
    out.set(ref, {
      ref,
      nome:
        String((l as { nome?: unknown }).nome ?? '')
          .trim()
          .slice(0, 120) || ref,
      regiao: String((l as { regiao?: unknown }).regiao ?? '')
        .trim()
        .slice(0, 20),
    })
  }
  return out
}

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
    console.error(`[dashboard-preco] ${oQue}:`, e)
    throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
  } finally {
    clearTimeout(timer)
  }
}

function numero(v: number | string | null): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

const textoDoMes = (am: number) => `${Math.floor(am / 100)}-${String(am % 100).padStart(2, '0')}`

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('dashboard-preco.ler')
  const de = String(ctx.body?.de ?? '')
  const ate = String(ctx.body?.ate ?? '')
  const mDe = MES.exec(de)
  const mAte = MES.exec(ate)
  if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
  const anoDe = Number(mDe[1])
  const mesDe = Number(mDe[2])
  const inicio = anoDe * 100 + mesDe
  const fim = Number(mAte[1]) * 100 + Number(mAte[2])
  // A comparação (mesmo período do ano anterior ou o período anterior, do mesmo tamanho) fica
  // nos meses antes do período: busca tantos meses antes quantos o período tem, no mínimo 12.
  const tamanho = (Number(mAte[1]) - anoDe) * 12 + Number(mAte[2]) - mesDe + 1
  const indiceDesde = anoDe * 12 + (mesDe - 1) - Math.max(12, tamanho)
  const desde = Math.floor(indiceDesde / 12) * 100 + (indiceDesde % 12) + 1

  const [escopo, empresas] = await Promise.all([ctx.operacoes(), ctx.empresas()])
  const rede = await lojasDaRede(ctx, ctx.body?.operacoes, escopo)
  const escolha = operacoesEscolhidas(ctx.body?.operacoes, escopo, rede)
  // A região da rede de cada operação escolhida: a da Empresa dela no cadastro do portal.
  const regiaoDaEmpresa = new Map(empresas.map((e) => [e.id, e.regiaoCb ?? '']))
  const regiaoDaRef = new Map(
    escopo.map((o) => [o.ref.trim().toLowerCase(), regiaoDaEmpresa.get(o.empresaId) ?? ''])
  )
  // Loja de fora do escopo (só com `.ler-rede`): a região que a tela mandou — é só o rótulo do
  // agrupamento por região, não entra em nenhuma conta nem em nenhum acesso.
  const regioes = escolha.refs.map((r) => regiaoDaRef.get(r) ?? rede?.get(r)?.regiao ?? '')

  const linhas = await consultar(
    'visão geral',
    () => sql<
      Array<{
        tipo: 'loja' | 'categoria' | 'item' | 'fora' | 'imes' | 'rede'
        am: number | null
        nome: string | null
        extra: string | null
        medida: string | null
        v1: string | null
        v2: string | null
        v3: string | null
        n: string | null
        v4: string | null
        v5: string | null
        v6: string | null
        idx: string | null
      }>
    >`
      with base as (
        select ano * 100 + mes as am, loja, regiao_cb, nivel_1 as categoria,
               indice_formatado as idx, descricao_indice as d, medida, preco, quantidade,
               faturamento, loc_ref = any(${escolha.refs}) as escolhida
        from (
          -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
          -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
          -- quantidade vazios contam como zero.
          select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                 coalesce(o.nome, p.loc_ref) as loja,
                 g.descricao as nivel_1,
                 i.indice_formatado, i.descricao as descricao_indice, i.medida,
                 nullif(o.regiao, '') as regiao_cb,
                 coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                 f.faturamento
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          left join plano_preco.indices g
            on g.is_group and g.tipo_operacao = i.tipo_operacao
           and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
          left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[], ${regioes}::text[])
            as o(ref, nome, regiao)
            on o.ref = lower(trim(p.loc_ref))
          left join (
            select cp.loc_ref, cp.ano, cp.mes, max(cr.valor) as faturamento
            from plano_conta.planos cp
            join plano_conta.resumo cr on cr.plano_id = cp.id and cr.indice = 1000
            where cp.is_last and cp.deletado_em is null
            group by cp.loc_ref, cp.ano, cp.mes
          ) f on f.loc_ref = p.loc_ref and f.ano = p.ano and f.mes = p.mes
          where p.is_last and p.deletado_em is null
            and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
            -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
            and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
        ) as fato
        where ano * 100 + mes between ${desde} and ${fim}
      ),
      -- O menor preço e a mediana de cada produto no mês, na rede inteira (preço > 0).
      est as (
        select am, idx, d, min(preco) as menor,
               percentile_cont(0.5) within group (order by preco) as mediana,
               case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                    else avg(preco) end as medio
        from base where preco > 0 group by am, idx, d
      ),
      compras as (
        select b.am, b.loja, b.categoria, b.idx, b.d, b.medida, b.preco, b.quantidade,
               e.menor, e.mediana, b.preco < ${FORA_DO_PADRAO} * e.mediana as fora
        from base b join est e using (am, idx, d)
        where b.preco > 0 and b.escolhida
      ),
      lojas as (
        select am, loja, max(regiao_cb) as regiao, max(faturamento) as faturamento
        from base where escolhida group by am, loja
      )
      select 'loja' as tipo, l.am, l.loja as nome, l.regiao as extra, null as medida,
             coalesce(c.pago, 0)::text as v1, coalesce(c.pelo, 0)::text as v2,
             l.faturamento::text as v3, null as n,
             null as v4, null as v5, null as v6, null as idx
      from lojas l
      left join (
        select am, loja, sum(preco * quantidade) as pago, sum(menor * quantidade) as pelo
        from compras group by am, loja
      ) c using (am, loja)
      union all
      select 'categoria', null, categoria, null, null,
             sum(preco * quantidade)::text, sum(menor * quantidade)::text,
             sum(quantidade)::text, count(*) filter (where fora)::text,
             min(preco)::text, max(preco)::text, count(distinct loja)::text, null
      from compras where am between ${inicio} and ${fim}
      group by categoria
      union all
      select 'item', null, d, max(categoria), max(medida),
             sum(preco * quantidade)::text, sum(menor * quantidade)::text,
             sum(quantidade)::text, count(*) filter (where fora)::text,
             min(preco)::text, max(preco)::text, count(distinct loja)::text, idx
      from compras where am between ${inicio} and ${fim}
      group by idx, d
      union all
      select 'fora', am, loja, d, medida, preco::text, mediana::text, quantidade::text, null,
             null, null, null, null
      from compras where am between ${inicio} and ${fim} and fora
      union all
      select 'imes', am, d, null, null,
             sum(preco * quantidade)::text, sum(menor * quantidade)::text,
             sum(quantidade)::text, null, null, null, null, idx
      from compras group by am, idx, d
      union all
      select 'rede', am, d, null, null, menor::text, medio::text, null, null,
             null, null, null, idx
      from est where am between ${inicio} and ${fim}
    `
  )

  const lojas: LojaNoMes[] = []
  const categorias: Parte[] = []
  const itens: Parte[] = []
  const foraDoPadrao: PrecoForaDoPadrao[] = []
  const itensNoMes: ItemNoMes[] = []
  const itensNaRede: ItemNaRede[] = []
  for (const l of linhas) {
    if (l.tipo === 'imes') {
      itensNoMes.push({
        mes: textoDoMes(Number(l.am)),
        item: (l.nome ?? '').trim(),
        pago: numero(l.v1),
        pelo: numero(l.v2),
        quantidade: numero(l.v3),
      })
    } else if (l.tipo === 'rede') {
      itensNaRede.push({
        mes: textoDoMes(Number(l.am)),
        item: (l.nome ?? '').trim(),
        menor: numero(l.v1),
        medio: numero(l.v2),
      })
    } else if (l.tipo === 'loja') {
      const fat = l.v3 === null ? null : numero(l.v3)
      lojas.push({
        mes: textoDoMes(Number(l.am)),
        loja: (l.nome ?? '').trim(),
        regiao: (l.extra ?? '').trim(),
        pago: numero(l.v1),
        pelo: numero(l.v2),
        faturamento: fat !== null && fat > 0 ? fat : null,
      })
    } else if (l.tipo === 'fora') {
      foraDoPadrao.push({
        mes: textoDoMes(Number(l.am)),
        loja: (l.nome ?? '').trim(),
        item: (l.extra ?? '').trim(),
        medida: (l.medida ?? '').trim(),
        preco: numero(l.v1),
        mediana: numero(l.v2),
        quantidade: numero(l.v3),
      })
    } else {
      const parte: Parte = {
        nome: (l.nome ?? '').trim() || 'Sem categoria',
        indice: (l.idx ?? '').trim(),
        categoria: l.tipo === 'item' ? (l.extra ?? '').trim() : '',
        medida: (l.medida ?? '').trim(),
        pago: numero(l.v1),
        pelo: numero(l.v2),
        foraDoPadrao: numero(l.n),
        quantidade: numero(l.v3),
        menor: l.v4 === null ? null : numero(l.v4),
        maior: l.v5 === null ? null : numero(l.v5),
        lojas: numero(l.v6),
      }
      ;(l.tipo === 'item' ? itens : categorias).push(parte)
    }
  }
  const porGastoAMais = (a: Parte, b: Parte) => b.pago - b.pelo - (a.pago - a.pelo)
  categorias.sort((a, b) => b.pago - a.pago)
  itens.sort(porGastoAMais)
  foraDoPadrao.sort(
    (a, b) =>
      b.mes.localeCompare(a.mes) ||
      a.loja.localeCompare(b.loja, 'pt-BR') ||
      a.item.localeCompare(b.item, 'pt-BR')
  )

  return { de, ate, lojas, categorias, itens, foraDoPadrao, itensNoMes, itensNaRede }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

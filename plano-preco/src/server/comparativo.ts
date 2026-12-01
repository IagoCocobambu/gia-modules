import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Plano Comparativo, sub-aba Ano (docs/conceito.md §13): por item, o período da barra ×
// o MESMO período do ano anterior, e o melhor e o pior preço do período atual com a loja e o
// mês (para o painel de melhor/pior, C5).
// - C1/C7: os dois períodos usam só os meses que têm dado no período atual (até o último
//   mês carregado), para comparar os mesmos meses nos dois anos;
// - C2: preço médio = média dos preços PAGOS (> 0);
// - C3: quantidade = soma; total gasto = como no Consolidado (R6: média do preço contando as
//   lojas sem compra como zero × quantidade);
// - C4: um item = número + descrição, com a marca (R1, R12);
// - C6: preço negativo é erro de lançamento e conta como sem compra (zero).
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  de: string
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

interface ValoresDoPeriodo {
  /** Média dos preços pagos; `null` = ninguém comprou. */
  preco: number | null
  quantidade: number
  total: number
}

interface ItemComparativo {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  atual: ValoresDoPeriodo
  anterior: ValoresDoPeriodo
  melhor: number | null
  lojaMelhor: string | null
  mesMelhor: string | null
  pior: number | null
  lojaPior: string | null
  mesPior: string | null
  /** Quantas lojas compraram no período atual. */
  lojas: number
}

interface Resposta {
  /** Os períodos comparados de fato (`AAAA-MM`); `null` = sem dado no período atual. */
  atual: { de: string; ate: string } | null
  anterior: { de: string; ate: string } | null
  itens: ItemComparativo[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
const LOJA_VASTO = '(VST|VASTO)'
const TIMEOUT_MS = 30_000

/**
 * As operações pedidas, conferidas contra o escopo do usuário (`ctx.operacoes()`): as refs (a
 * `loc_ref` dos planos — docs/conceito.md §20) e o nome de cada uma no cadastro. Nenhuma → 422;
 * alguma fora do escopo → 403.
 */
function operacoesEscolhidas(
  pedidas: unknown,
  escopo: Array<{ ref: string; nome: string }>
): { refs: string[]; nomes: string[] } {
  if (!Array.isArray(pedidas) || pedidas.length === 0)
    throw new HttpError(422, 'Escolha ao menos uma operação.')
  const porRef = new Map(escopo.map((o) => [o.ref.trim().toLowerCase(), o.nome.trim()]))
  const refs: string[] = []
  const nomes: string[] = []
  for (const ref of new Set(pedidas.map((p) => String(p).trim().toLowerCase()))) {
    const nome = porRef.get(ref)
    if (nome === undefined)
      throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
    refs.push(ref)
    nomes.push(nome || ref)
  }
  return { refs, nomes }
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
    console.error(`[plano-preco] ${oQue}:`, e)
    throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
  } finally {
    clearTimeout(timer)
  }
}

function numero(v: number | string | null): number | null {
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function partesDaCategoria(nivel1: string): [string, string] {
  const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
  return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
}

/** `loja|AAAA-MM` → loja e mês. */
function lojaEMes(v: string | null): [string | null, string | null] {
  if (!v) return [null, null]
  const i = v.lastIndexOf('|')
  return [v.slice(0, i), v.slice(i + 1)]
}

function compararIndices(a: ItemComparativo, b: ItemComparativo): number {
  const pa = a.indice.split('.').map(Number)
  const pb = b.indice.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? -1) - (pb[i] ?? -1)
    if (Number.isFinite(d) && d !== 0) return d
  }
  return (
    a.indice.localeCompare(b.indice, 'pt-BR', { numeric: true }) ||
    a.descricao.localeCompare(b.descricao, 'pt-BR')
  )
}

/** `202610` → `2026-10`. */
const aaaamm = (n: number) => `${Math.floor(n / 100)}-${String(n % 100).padStart(2, '0')}`

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('plano-preco.ler')
  const de = String(ctx.body?.de ?? '')
  const ate = String(ctx.body?.ate ?? '')
  const mDe = MES.exec(de)
  const mAte = MES.exec(ate)
  if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
  const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
  const fim = Number(mAte[1]) * 100 + Number(mAte[2])
  const escolha = operacoesEscolhidas(ctx.body?.operacoes, await ctx.operacoes())

  // C7: o último mês com dado no período atual limita os dois períodos.
  const [{ ultimo }] = await consultar(
    'último mês do plano de preço',
    () => sql<Array<{ ultimo: number | string | null }>>`
      select max(ano * 100 + mes) as ultimo
      from (
        -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
        -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
        -- quantidade vazios contam como zero.
        select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
               coalesce(o.nome, p.loc_ref) as loja,
               g.indice_formatado || ' ' || g.descricao as nivel_1,
               i.indice_formatado, i.descricao as descricao_indice, i.medida,
               coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
               r.marca
        from plano_preco.planos p
        join plano_preco.resumo r on r.plano_id = p.plano_id
        join plano_preco.indices i on i.indice = r.indice and not i.is_group
        left join plano_preco.indices g
          on g.is_group and g.tipo_operacao = i.tipo_operacao
         and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
        left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
          on o.ref = lower(trim(p.loc_ref))
        where p.is_last and p.deletado_em is null
          and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
          -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
          and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
      ) as fato
      where ano * 100 + mes between ${inicio} and ${fim}
        and loc_ref = any(${escolha.refs})
    `
  )
  const ultimoMes = Number(ultimo) || 0
  if (ultimoMes === 0) return { atual: null, anterior: null, itens: [] }
  const fimAtual = Math.min(fim, ultimoMes)
  // O mesmo mês, um ano antes: AAAAMM − 100.
  const inicioAnt = inicio - 100
  const fimAnt = fimAtual - 100

  const linhas = await consultar(
    'plano comparativo por ano',
    () => sql<
      Array<{
        nivel_1: string
        indice: string
        descricao: string
        medida: string | null
        preco_atual: string | null
        qtd_atual: string | null
        total_atual: string | null
        preco_ant: string | null
        qtd_ant: string | null
        total_ant: string | null
        melhor: string | null
        loja_melhor: string | null
        pior: string | null
        loja_pior: string | null
        lojas: number | string
        em_cb: boolean
        em_vasto: boolean
      }>
    >`
      with base as (
        select nivel_1, indice_formatado as idx, descricao_indice as d, medida, loja, ano, mes,
               greatest(coalesce(preco, 0), 0) as preco, quantidade,
               (ano * 100 + mes between ${inicio} and ${fimAtual}) as atual
        from (
          -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
          -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
          -- quantidade vazios contam como zero.
          select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                 coalesce(o.nome, p.loc_ref) as loja,
                 g.indice_formatado || ' ' || g.descricao as nivel_1,
                 i.indice_formatado, i.descricao as descricao_indice, i.medida,
                 coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                 r.marca
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          left join plano_preco.indices g
            on g.is_group and g.tipo_operacao = i.tipo_operacao
           and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
          left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
            on o.ref = lower(trim(p.loc_ref))
          where p.is_last and p.deletado_em is null
            and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
            -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
            and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
        ) as fato
        where (ano * 100 + mes between ${inicio} and ${fimAtual}
               or ano * 100 + mes between ${inicioAnt} and ${fimAnt})
          and loc_ref = any(${escolha.refs})
      )
      select
        nivel_1, idx as indice, d as descricao, max(nullif(medida, '')) as medida,
        avg(preco) filter (where atual and preco > 0) as preco_atual,
        coalesce(sum(quantidade) filter (where atual), 0) as qtd_atual,
        coalesce(avg(preco) filter (where atual) * sum(quantidade) filter (where atual), 0) as total_atual,
        avg(preco) filter (where not atual and preco > 0) as preco_ant,
        coalesce(sum(quantidade) filter (where not atual), 0) as qtd_ant,
        coalesce(avg(preco) filter (where not atual) * sum(quantidade) filter (where not atual), 0) as total_ant,
        min(preco) filter (where atual and preco > 0) as melhor,
        (array_agg(loja || '|' || ano || '-' || lpad(mes::text, 2, '0') order by preco, loja, ano, mes)
          filter (where atual and preco > 0))[1] as loja_melhor,
        max(preco) filter (where atual and preco > 0) as pior,
        (array_agg(loja || '|' || ano || '-' || lpad(mes::text, 2, '0') order by preco desc, loja, ano, mes)
          filter (where atual and preco > 0))[1] as loja_pior,
        count(distinct loja) filter (where atual and preco > 0) as lojas,
        -- A marca pelo período ATUAL (como nas outras abas); sem linha nele, pelo anterior.
        coalesce(bool_or(loja !~* ${LOJA_VASTO}) filter (where atual),
                 bool_or(loja !~* ${LOJA_VASTO})) as em_cb,
        coalesce(bool_or(loja ~* ${LOJA_VASTO}) filter (where atual),
                 bool_or(loja ~* ${LOJA_VASTO})) as em_vasto
      from base
      group by nivel_1, idx, d
    `
  )

  const itens = linhas.map<ItemComparativo>((l) => {
    const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
    const [lojaMelhor, mesMelhor] = lojaEMes(l.loja_melhor)
    const [lojaPior, mesPior] = lojaEMes(l.loja_pior)
    return {
      categoria,
      categoriaNome,
      indice: (l.indice ?? '').trim(),
      descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
      marca: l.em_cb && l.em_vasto ? 'CB e Vasto' : l.em_vasto ? 'Vasto' : 'CB',
      medida: (l.medida ?? '').trim(),
      atual: {
        preco: numero(l.preco_atual),
        quantidade: numero(l.qtd_atual) ?? 0,
        total: numero(l.total_atual) ?? 0,
      },
      anterior: {
        preco: numero(l.preco_ant),
        quantidade: numero(l.qtd_ant) ?? 0,
        total: numero(l.total_ant) ?? 0,
      },
      melhor: numero(l.melhor),
      lojaMelhor,
      mesMelhor,
      pior: numero(l.pior),
      lojaPior,
      mesPior,
      lojas: Number(l.lojas) || 0,
    }
  })
  itens.sort(
    (a, b) =>
      (Number(a.categoria) || Number.POSITIVE_INFINITY) -
        (Number(b.categoria) || Number.POSITIVE_INFINITY) || compararIndices(a, b)
  )

  return {
    atual: { de, ate: aaaamm(fimAtual) },
    anterior: { de: aaaamm(inicioAnt), ate: aaaamm(fimAnt) },
    itens,
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Análise de Consumo (docs/conceito.md §15): por LOJA (operação escolhida) e item, no período
// da barra, a quantidade consumida e o faturamento da loja; a tela divide um pelo outro
// (consumo por R$ 1 mi faturado, A2).
// - A1: o item é o produto de verdade (`indice_formatado` + `descricao_indice`, R1) — a
//   consulta do painel usava o `nivel_2`, que nas lojas Vasto traz o nome do catálogo CB
//   (“2.3 FILÉ DE DOURADO” era SALMÃO INTEIRO em 17.VST RECIFE);
// - A3: só os itens que a loja consumiu (quantidade > 0);
// - A4: faturamento da loja = soma, nos meses do período, do faturamento do mês (o do Plano de
//   Contas, §20, repetido em toda linha de item: conta-se uma vez por loja e mês);
// - marca do item como nas outras abas (R12): CB, Vasto ou as duas, pelas lojas escolhidas.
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

interface ItemConsumido {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  quantidade: number
}

interface LojaConsumo {
  loja: string
  /** Faturamento da loja no período (`null` = o DW não tem). */
  faturamento: number | null
  itens: ItemConsumido[]
}

interface Resposta {
  de: string
  ate: string
  /** Pela ordem do número da loja. */
  lojas: LojaConsumo[]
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
    console.error(`[dashboard-preco] ${oQue}:`, e)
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

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

function compararItens(a: ItemConsumido, b: ItemConsumido): number {
  const ca = Number(a.categoria) || Number.POSITIVE_INFINITY
  const cb = Number(b.categoria) || Number.POSITIVE_INFINITY
  if (ca !== cb) return ca - cb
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

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('dashboard-preco.ler')
  const de = String(ctx.body?.de ?? '')
  const ate = String(ctx.body?.ate ?? '')
  const mDe = MES.exec(de)
  const mAte = MES.exec(ate)
  if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
  const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
  const fim = Number(mAte[1]) * 100 + Number(mAte[2])
  const escolha = operacoesEscolhidas(ctx.body?.operacoes, await ctx.operacoes())

  const linhas = await consultar(
    'análise de consumo',
    () => sql<
      Array<{
        loja: string
        nivel_1: string
        indice: string
        descricao: string
        medida: string | null
        quantidade: string | null
        em_cb: boolean
        em_vasto: boolean
        faturamento: string | null
      }>
    >`
      with base as (
        select loja, mes, ano, nivel_1, indice_formatado as idx, descricao_indice as d, medida,
               quantidade, faturamento
        from (
          -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
          -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
          -- quantidade vazios contam como zero.
          select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                 coalesce(o.nome, p.loc_ref) as loja,
                 g.indice_formatado || ' ' || g.descricao as nivel_1,
                 i.indice_formatado, i.descricao as descricao_indice, i.medida,
                 coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                 r.marca,
                 f.faturamento
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          left join plano_preco.indices g
            on g.is_group and g.tipo_operacao = i.tipo_operacao
           and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
          left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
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
        where ano * 100 + mes between ${inicio} and ${fim}
          and loc_ref = any(${escolha.refs})
      ),
      fat as (
        select loja, sum(f) as faturamento
        from (select loja, ano, mes, max(faturamento) as f from base group by loja, ano, mes) m
        group by loja
      ),
      marca as (
        select idx, d, bool_or(loja !~* ${LOJA_VASTO}) as em_cb, bool_or(loja ~* ${LOJA_VASTO}) as em_vasto
        from base group by idx, d
      )
      select b.loja, b.nivel_1, b.idx as indice, b.d as descricao,
             max(nullif(b.medida, '')) as medida, sum(b.quantidade) as quantidade,
             bool_or(m.em_cb) as em_cb, bool_or(m.em_vasto) as em_vasto,
             max(f.faturamento) as faturamento
      from base b
      join marca m using (idx, d)
      join fat f using (loja)
      group by b.loja, b.nivel_1, b.idx, b.d
      having sum(b.quantidade) > 0
    `
  )

  const porLoja = new Map<string, LojaConsumo>()
  for (const l of linhas) {
    const nome = (l.loja ?? '').trim()
    let loja = porLoja.get(nome)
    if (!loja) {
      const f = numero(l.faturamento)
      loja = { loja: nome, faturamento: f !== null && f > 0 ? f : null, itens: [] }
      porLoja.set(nome, loja)
    }
    const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
    loja.itens.push({
      categoria,
      categoriaNome,
      indice: (l.indice ?? '').trim(),
      descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
      marca: l.em_cb && l.em_vasto ? 'CB e Vasto' : l.em_vasto ? 'Vasto' : 'CB',
      medida: (l.medida ?? '').trim(),
      quantidade: numero(l.quantidade) ?? 0,
    })
  }
  const lojas = [...porLoja.values()].sort(
    (a, b) => numeroDaLoja(a.loja) - numeroDaLoja(b.loja) || a.loja.localeCompare(b.loja, 'pt-BR')
  )
  for (const l of lojas) l.itens.sort(compararItens)
  return { de, ate, lojas }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

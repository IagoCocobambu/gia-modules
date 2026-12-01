import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Plano Individual: a REDE INTEIRA mês a mês (docs/conceito.md §11):
// - itens: por item e mês, o preço (média simples dos preços diferentes de zero), a
//   quantidade (soma) e o total gasto (preço × quantidade) — a query do Superset desta aba
//   (I3), com os itens separados por produto e a marca, como no Consolidado (I2 = R1, R12);
// - gasto a mais sobre faturamento, CORRIGIDO (I4, docs/gasto-a-mais-correcao.md): por item
//   e mês, o menor preço PAGO na rede (sem zeros, por produto); por loja, (preço − menor) ×
//   quantidade; a soma do mês ÷ o faturamento das lojas, contado UMA vez por loja e mês.
//   O período = total pago a mais ÷ faturamento total (I5).
// Ficam fora a loja de teste, as linhas de total e as de categoria (I6).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar` é o mesmo do
// consolidado.ts.

interface Body {
  /** `AAAA-MM`, o primeiro mês do período. */
  de: string
  /** `AAAA-MM`, o último mês do período (incluído). */
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

interface ValoresDoMes {
  /** Média simples dos preços diferentes de zero; `null` = nenhuma loja comprou. */
  preco: number | null
  quantidade: number
  /** Preço × quantidade (`0` sem compra). */
  total: number
}

interface ItemMensal {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Por mês (`AAAA-MM`); mês sem linha do item fica de fora. */
  meses: Record<string, ValoresDoMes>
  /** O período: preço = média dos preços ≠ 0 de todas as lojas e meses; quantidade e total = somas (I7). */
  periodo: ValoresDoMes
}

interface GastoDoMes {
  mes: string
  /** Soma de (preço − menor preço da rede) × quantidade. */
  aMais: number
  /** Faturamento das lojas, uma vez por loja. */
  faturamento: number
  /** aMais ÷ faturamento (fração; 0,0537 = 5,37%); `null` sem faturamento. */
  percentual: number | null
}

interface Resposta {
  de: string
  ate: string
  /** Os meses do período com dado no DW, em ordem (`AAAA-MM`). */
  meses: string[]
  itens: ItemMensal[]
  gasto: { meses: GastoDoMes[]; periodo: Omit<GastoDoMes, 'mes'> }
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
/** Loja da Vasto, pelo nome (R12). */
const LOJA_VASTO = '(VST|VASTO)'

/** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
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

function compararIndices(a: ItemMensal, b: ItemMensal): number {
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

const chaveMes = (ano: number | string, mes: number | string) =>
  `${ano}-${String(mes).padStart(2, '0')}`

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

  const [linhas, gastos] = await Promise.all([
    consultar(
      'plano individual por mês',
      () => sql<
        Array<{
          nivel_1: string
          indice: string
          descricao: string
          medida: string | null
          ano: number
          mes: number
          soma_precos: string | null
          n_precos: number | string
          quantidade: string | null
          em_cb: boolean
          em_vasto: boolean
        }>
      >`
        select
          nivel_1,
          indice_formatado as indice,
          descricao_indice as descricao,
          max(nullif(medida, '')) as medida,
          ano,
          mes,
          sum(nullif(preco, 0)) as soma_precos,
          count(nullif(preco, 0)) as n_precos,
          coalesce(sum(quantidade), 0) as quantidade,
          bool_or(loja !~* ${LOJA_VASTO}) as em_cb,
          bool_or(loja ~* ${LOJA_VASTO}) as em_vasto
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
        group by nivel_1, indice_formatado, descricao_indice, ano, mes
      `
    ),
    consultar(
      'gasto a mais sobre faturamento',
      () => sql<
        Array<{ ano: number; mes: number; a_mais: string | null; faturamento: string | null }>
      >`
        with base as (
          select ano, mes, loja, indice_formatado as idx, descricao_indice as d, preco,
                 quantidade, faturamento,
          loc_ref = any(${escolha.refs}) as escolhida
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
        ),
        menor as (
          select ano, mes, idx, d, min(preco) as menor
          from base where preco > 0 group by ano, mes, idx, d
        ),
        a_mais as (
          select b.ano, b.mes, sum((b.preco - m.menor) * b.quantidade) as a_mais
          from base b join menor m using (ano, mes, idx, d)
          where b.preco > 0 and b.escolhida
          group by b.ano, b.mes
        ),
        fat as (
          select ano, mes, sum(faturamento) as faturamento
          from (select ano, mes, loja, max(faturamento) as faturamento
                from base where escolhida group by ano, mes, loja) por_loja
          group by ano, mes
        )
        select f.ano, f.mes, coalesce(a.a_mais, 0) as a_mais, f.faturamento
        from fat f left join a_mais a using (ano, mes)
        order by f.ano, f.mes
      `
    ),
  ])

  const meses = new Set<string>()
  const porItem = new Map<
    string,
    ItemMensal & { somaPrecos: number; nPrecos: number; emCb: boolean; emVasto: boolean }
  >()
  for (const l of linhas) {
    const mes = chaveMes(l.ano, l.mes)
    meses.add(mes)
    const indice = (l.indice ?? '').trim()
    const descricao = (l.descricao ?? '').replace(/\s+/g, ' ').trim()
    const chave = `${indice}|${descricao}`
    let item = porItem.get(chave)
    if (!item) {
      const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
      item = {
        categoria,
        categoriaNome,
        indice,
        descricao,
        marca: 'CB',
        medida: (l.medida ?? '').trim(),
        meses: {},
        periodo: { preco: null, quantidade: 0, total: 0 },
        somaPrecos: 0,
        nPrecos: 0,
        emCb: false,
        emVasto: false,
      }
      porItem.set(chave, item)
    }
    const soma = numero(l.soma_precos) ?? 0
    const n = Number(l.n_precos) || 0
    const quantidade = numero(l.quantidade) ?? 0
    const preco = n > 0 ? soma / n : null
    const total = preco === null ? 0 : preco * quantidade
    item.meses[mes] = { preco, quantidade, total }
    item.somaPrecos += soma
    item.nPrecos += n
    item.periodo.quantidade += quantidade
    item.periodo.total += total
    item.emCb ||= l.em_cb
    item.emVasto ||= l.em_vasto
    if (!item.medida && l.medida) item.medida = l.medida.trim()
  }

  const itens: ItemMensal[] = [...porItem.values()].map(
    ({ somaPrecos, nPrecos, emCb, emVasto, ...item }) => ({
      ...item,
      marca: emCb && emVasto ? 'CB e Vasto' : emVasto ? 'Vasto' : 'CB',
      periodo: { ...item.periodo, preco: nPrecos > 0 ? somaPrecos / nPrecos : null },
    })
  )
  itens.sort(
    (a, b) =>
      (Number(a.categoria) || Number.POSITIVE_INFINITY) -
        (Number(b.categoria) || Number.POSITIVE_INFINITY) || compararIndices(a, b)
  )

  const gastoMeses: GastoDoMes[] = gastos.map((g) => {
    const aMais = numero(g.a_mais) ?? 0
    const faturamento = numero(g.faturamento) ?? 0
    return {
      mes: chaveMes(g.ano, g.mes),
      aMais,
      faturamento,
      percentual: faturamento > 0 ? aMais / faturamento : null,
    }
  })
  const aMaisTotal = gastoMeses.reduce((s, g) => s + g.aMais, 0)
  const faturamentoTotal = gastoMeses.reduce((s, g) => s + g.faturamento, 0)

  return {
    de,
    ate,
    meses: [...meses].sort(),
    itens,
    gasto: {
      meses: gastoMeses,
      periodo: {
        aMais: aMaisTotal,
        faturamento: faturamentoTotal,
        percentual: faturamentoTotal > 0 ? aMaisTotal / faturamentoTotal : null,
      },
    },
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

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
const LOJA_TESTE = '999.VST TECH HOMOLOG'
const LINHAS_TOTAL = ['9999 TOTAL', '99999 TOTAL']
/** Loja da Vasto, pelo nome (R12). */
const LOJA_VASTO = '(VST|VASTO)'

/** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
const TIMEOUT_MS = 30_000

/**
 * A chave que casa a operação do portal com a “loja” do DW (docs/conceito.md §14): o número
 * da loja, sem zeros à esquerda, e se é Vasto. `01 cb` → `1|cb`; `17 vst` → `17|vst`;
 * `33 conc` → `33|cb`. No DW a mesma chave sai do nome (`17.VST RECIFE` → `17|vst`).
 */
function chaveDaOperacao(ref: string): string {
  const [num = '', sufixo = ''] = ref.trim().toLowerCase().split(/\s+/)
  return `${num.replace(/^0+(?=\d)/, '')}|${sufixo === 'vst' ? 'vst' : 'cb'}`
}

/**
 * As operações pedidas, conferidas contra o escopo do usuário (`ctx.operacoes()`), em
 * chaves do DW. Nenhuma → 422; alguma fora do escopo → 403.
 */
function chavesDasOperacoes(pedidas: unknown, escopo: Array<{ ref: string }>): string[] {
  if (!Array.isArray(pedidas) || pedidas.length === 0)
    throw new HttpError(422, 'Escolha ao menos uma operação.')
  const permitidas = new Set(escopo.map((o) => o.ref))
  const chaves = new Set<string>()
  for (const p of pedidas) {
    const ref = String(p)
    if (!permitidas.has(ref))
      throw new HttpError(403, 'Uma das operações escolhidas não está no seu acesso.')
    chaves.add(chaveDaOperacao(ref))
  }
  return [...chaves]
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
  const chaves = chavesDasOperacoes(ctx.body?.operacoes, await ctx.operacoes())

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
        from planos_superset.fato_plano_precos_mat
        where ano * 100 + mes between ${inicio} and ${fim}
          and loja <> ${LOJA_TESTE}
          and nivel_2 <> all(${LINHAS_TOTAL})
          and nivel_2 <> nivel_1
          and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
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
          (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves}) as escolhida
          from planos_superset.fato_plano_precos_mat
          where ano * 100 + mes between ${inicio} and ${fim}
            and loja <> ${LOJA_TESTE}
            and nivel_2 <> all(${LINHAS_TOTAL})
            and nivel_2 <> nivel_1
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

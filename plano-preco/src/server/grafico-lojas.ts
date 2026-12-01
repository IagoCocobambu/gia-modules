import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Gráfico Comparativo (Lojas) (docs/conceito.md §17): POR ITEM (GL1 — o painel tirava uma
// média só de todos os itens e unidades), para cada loja escolhida: o preço médio pago (média
// dos preços > 0, só os meses com compra), o mínimo, o máximo e os meses com compra; a média
// das lojas (todos os preços > 0 do item — como o preço médio pago do Comparativo, C2) e o
// melhor e o pior preço com a loja, os meses e as marcas (regras M1/M2 da Análise Marcas).
// Devolve TODOS os itens de uma vez (~120 × ~94 lojas): trocar o item na tela é imediato.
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

interface PrecoNaLoja {
  loja: string
  medio: number
  minimo: number
  maximo: number
  /** Meses com compra no período. */
  meses: number
}

interface Extremo {
  preco: number
  loja: string
  /** `AAAA-MM`, em ordem. */
  meses: string[]
  /** Vazio = não informada. */
  marcas: string[]
}

interface ItemDoGrafico {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Média de todos os preços > 0 do item nas lojas escolhidas. */
  media: number
  /** Da loja de maior preço médio para a de menor. */
  lojas: PrecoNaLoja[]
  melhor: Extremo | null
  pior: Extremo | null
}

interface Resposta {
  de: string
  ate: string
  itens: ItemDoGrafico[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
const LOJA_TESTE = '999.VST TECH HOMOLOG'
const LINHAS_TOTAL = ['9999 TOTAL', '99999 TOTAL']
const LOJA_VASTO = '(VST|VASTO)'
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

function compararItens(a: ItemDoGrafico, b: ItemDoGrafico): number {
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

/** Marca que não diz nada (M1): “#N/D”, “0”, “-”, “N/D”, vazia ou só número/R$. */
const MARCA_VAZIA = /^(#?N\/?D|[0-9.,R$ -]*)$/i
const VASTO = /(VST|VASTO)/i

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

  const [porLoja, extremos] = await Promise.all([
    consultar(
      'gráfico por lojas',
      () => sql<
        Array<{
          nivel_1: string
          indice: string
          descricao: string
          medida: string | null
          loja: string
          soma: string
          n: number | string
          minimo: string
          maximo: string
          meses: number | string
        }>
      >`
        select max(nivel_1) as nivel_1, indice_formatado as indice, descricao_indice as descricao,
               max(nullif(medida, '')) as medida, loja,
               sum(preco) as soma, count(*) as n, min(preco) as minimo, max(preco) as maximo,
               count(distinct ano * 100 + mes) as meses
        from planos_superset.fato_plano_precos_mat
        where ano * 100 + mes between ${inicio} and ${fim}
          and loja <> ${LOJA_TESTE}
          and nivel_2 <> all(${LINHAS_TOTAL})
          and nivel_2 <> nivel_1
          and preco > 0
          and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
        group by indice_formatado, descricao_indice, loja
      `
    ),
    consultar(
      'melhor e pior preço por item',
      () => sql<
        Array<{
          indice: string
          descricao: string
          loja: string
          ano: number
          mes: number
          preco: string
          marca: string | null
          tipo: 'melhor' | 'pior'
        }>
      >`
        with b as (
          select indice_formatado as idx, descricao_indice as d, loja, ano, mes, preco, marca,
                 min(preco) over (partition by indice_formatado, descricao_indice) as mn,
                 max(preco) over (partition by indice_formatado, descricao_indice) as mx
          from planos_superset.fato_plano_precos_mat
          where ano * 100 + mes between ${inicio} and ${fim}
            and loja <> ${LOJA_TESTE}
            and nivel_2 <> all(${LINHAS_TOTAL})
            and nivel_2 <> nivel_1
            and preco > 0
            and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
        )
        select idx as indice, d as descricao, loja, ano, mes, preco, marca,
               case when preco = mn then 'melhor' else 'pior' end as tipo
        from b where preco = mn
        union all
        select idx, d, loja, ano, mes, preco, marca, 'pior'
        from b where preco = mx
      `
    ),
  ])

  const chave = (indice: string, descricao: string) => `${indice.trim()}|${descricao.trim()}`
  const itens = new Map<
    string,
    ItemDoGrafico & { soma: number; n: number; cb: boolean; vst: boolean }
  >()
  for (const l of porLoja) {
    const k = chave(l.indice ?? '', l.descricao ?? '')
    let it = itens.get(k)
    if (!it) {
      const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
      it = {
        categoria,
        categoriaNome,
        indice: (l.indice ?? '').trim(),
        descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
        marca: 'CB',
        medida: (l.medida ?? '').trim(),
        media: 0,
        lojas: [],
        melhor: null,
        pior: null,
        soma: 0,
        n: 0,
        cb: false,
        vst: false,
      }
      itens.set(k, it)
    }
    const soma = numero(l.soma) ?? 0
    const n = Number(l.n) || 0
    const loja = (l.loja ?? '').trim()
    it.soma += soma
    it.n += n
    if (VASTO.test(loja)) it.vst = true
    else it.cb = true
    if (!it.medida && l.medida) it.medida = l.medida.trim()
    it.lojas.push({
      loja,
      medio: n > 0 ? soma / n : 0,
      minimo: numero(l.minimo) ?? 0,
      maximo: numero(l.maximo) ?? 0,
      meses: Number(l.meses) || 0,
    })
  }

  // Melhor e pior: a primeira loja em ordem alfabética com o preço; os meses e as marcas
  // DESSA loja nesse preço (M1: marca vazia não conta; M2: todas, sem repetir).
  const linhasDe = new Map<string, typeof extremos>()
  for (const e of extremos) {
    const k = `${chave(e.indice ?? '', e.descricao ?? '')}|${e.tipo}`
    linhasDe.set(k, [...(linhasDe.get(k) ?? []), e])
  }
  const extremo = (k: string, tipo: 'melhor' | 'pior'): Extremo | null => {
    const linhas = linhasDe.get(`${k}|${tipo}`)
    if (!linhas || linhas.length === 0) return null
    const loja = linhas.map((l) => l.loja.trim()).sort((a, b) => a.localeCompare(b, 'pt-BR'))[0]
    const daLoja = linhas.filter((l) => l.loja.trim() === loja)
    const meses = [
      ...new Set(daLoja.map((l) => `${l.ano}-${String(l.mes).padStart(2, '0')}`)),
    ].sort()
    const marcas = [
      ...new Set(
        daLoja
          .map((l) => (l.marca ?? '').replace(/\s+/g, ' ').trim())
          .filter((m) => !MARCA_VAZIA.test(m))
      ),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    return { preco: numero(daLoja[0].preco) ?? 0, loja, meses, marcas }
  }

  const lista: ItemDoGrafico[] = []
  for (const [k, it] of itens) {
    const { soma, n, cb, vst, ...item } = it
    item.media = n > 0 ? soma / n : 0
    item.marca = cb && vst ? 'CB e Vasto' : vst ? 'Vasto' : 'CB'
    item.lojas.sort((a, b) => b.medio - a.medio || a.loja.localeCompare(b.loja, 'pt-BR'))
    item.melhor = extremo(k, 'melhor')
    item.pior = extremo(k, 'pior')
    lista.push(item)
  }
  lista.sort(compararItens)
  return { de, ate, itens: lista }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

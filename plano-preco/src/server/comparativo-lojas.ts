import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Plano Comparativo, sub-aba Loja (docs/conceito.md §13): por item e LOJA, no período da
// barra, o preço médio pago (L2: média dos preços > 0, só os meses em que comprou), a
// quantidade e o total que a loja pagou (L3: soma de preço × quantidade de cada mês).
// Devolve as operações escolhidas com dado no período (L1), as lojas VASTO primeiro e depois
// as CB, cada grupo pelo número (L5: os itens Vasto só têm valor nas lojas Vasto, que ficavam
// espalhadas entre as 94 colunas).
// Itens como nas outras abas (R1, R12); preço negativo conta como sem compra (C6). Ficam fora
// a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  de: string
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

/** `[preço médio pago | null, quantidade, total pago]` de uma loja; `null` = sem linha. */
type ValoresDaLoja = [number | null, number, number] | null

interface ItemPorLoja {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** Na ordem de `lojas`. */
  valores: ValoresDaLoja[]
}

interface Resposta {
  de: string
  ate: string
  /** As lojas do período: as Vasto primeiro, depois as CB, cada grupo pelo número. */
  lojas: string[]
  itens: ItemPorLoja[]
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

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

function compararIndices(a: ItemPorLoja, b: ItemPorLoja): number {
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

  const linhas = await consultar(
    'plano comparativo por loja',
    () => sql<
      Array<{
        nivel_1: string
        indice: string
        descricao: string
        medida: string | null
        loja: string
        preco: string | null
        quantidade: string | null
        total: string | null
      }>
    >`
      select nivel_1, indice_formatado as indice, descricao_indice as descricao,
             max(nullif(medida, '')) as medida, loja,
             avg(preco) filter (where preco > 0) as preco,
             coalesce(sum(quantidade), 0) as quantidade,
             coalesce(sum(preco * quantidade) filter (where preco > 0), 0) as total
      from planos_superset.fato_plano_precos_mat
      where ano * 100 + mes between ${inicio} and ${fim}
        and loja <> ${LOJA_TESTE}
        and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
        and nivel_2 <> all(${LINHAS_TOTAL})
        and nivel_2 <> nivel_1
      group by nivel_1, indice_formatado, descricao_indice, loja
    `
  )

  const ehVasto = (loja: string) => new RegExp(LOJA_VASTO, 'i').test(loja)
  const lojas = [...new Set(linhas.map((l) => (l.loja ?? '').trim()))].sort(
    (a, b) =>
      Number(ehVasto(b)) - Number(ehVasto(a)) ||
      numeroDaLoja(a) - numeroDaLoja(b) ||
      a.localeCompare(b, 'pt-BR')
  )
  const posicao = new Map(lojas.map((l, i) => [l, i]))
  const vasto = new RegExp(LOJA_VASTO, 'i')

  const porItem = new Map<string, ItemPorLoja & { emCb: boolean; emVasto: boolean }>()
  for (const l of linhas) {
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
        valores: lojas.map(() => null),
        emCb: false,
        emVasto: false,
      }
      porItem.set(chave, item)
    }
    const loja = (l.loja ?? '').trim()
    item.valores[posicao.get(loja)!] = [
      numero(l.preco),
      numero(l.quantidade) ?? 0,
      numero(l.total) ?? 0,
    ]
    if (vasto.test(loja)) item.emVasto = true
    else item.emCb = true
    if (!item.medida && l.medida) item.medida = l.medida.trim()
  }

  const itens: ItemPorLoja[] = [...porItem.values()].map(({ emCb, emVasto, ...i }) => ({
    ...i,
    marca: emCb && emVasto ? 'CB e Vasto' : emVasto ? 'Vasto' : 'CB',
  }))
  itens.sort(
    (a, b) =>
      (Number(a.categoria) || Number.POSITIVE_INFINITY) -
        (Number(b.categoria) || Number.POSITIVE_INFINITY) || compararIndices(a, b)
  )
  return { de, ate, lojas, itens }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

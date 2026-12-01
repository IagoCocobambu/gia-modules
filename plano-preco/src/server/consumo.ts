import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Análise de Consumo (docs/conceito.md §15): por LOJA (operação escolhida) e item, no período
// da barra, a quantidade consumida e o faturamento da loja; a tela divide um pelo outro
// (consumo por R$ 1 mi faturado, A2).
// - A1: o item é o produto de verdade (`indice_formatado` + `descricao_indice`, R1) — a
//   consulta do painel usava o `nivel_2`, que nas lojas Vasto traz o nome do catálogo CB
//   (“2.3 FILÉ DE DOURADO” era SALMÃO INTEIRO em 17.VST RECIFE);
// - A3: só os itens que a loja consumiu (quantidade > 0);
// - A4: faturamento da loja = soma, nos meses do período, do faturamento do mês (que a fato
//   repete em toda linha de item: conta-se uma vez por loja e mês);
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
        from planos_superset.fato_plano_precos_mat
        where ano * 100 + mes between ${inicio} and ${fim}
          and loja <> ${LOJA_TESTE}
          and nivel_2 <> all(${LINHAS_TOTAL})
          and nivel_2 <> nivel_1
          and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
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

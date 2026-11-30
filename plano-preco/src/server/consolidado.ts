import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Plano Consolidado: para cada item do plano de preço, o melhor e o pior preço da REDE no
// período (com a loja e o mês), o preço médio, a quantidade e o total gasto.
//
// Fonte: `planos_superset.fato_plano_precos_mat` no DW (a mesma do painel do Superset),
// uma linha por loja × mês × item. As contas são as da query do Superset
// (docs/dados/consolidado-superset-postgres.sql), com o que o usuário decidiu em
// 30/11/2026 (docs/conceito.md §5):
//
// - R1: um item = número + descrição (`indice_formatado` + `descricao_indice`), e não a
//   conta (`nivel_2`): as lojas Vasto têm outro cadastro com os mesmos números, e a conta
//   juntava os dois (ex.: 2.1 BACALHAU LOMBO × 2.1 BIJUPIRA);
// - R2/R3: melhor e pior = menor e maior preço diferente de zero, com a loja e o mês;
//   empate: a loja em ordem alfabética, depois o mês mais antigo;
// - R4: preço médio = média SIMPLES dos preços diferentes de zero;
// - R6: total gasto = média do preço CONTANDO os zeros × soma da quantidade, igual ao
//   Superset (não é a soma do que foi comprado);
// - R12: a marca do item — CB, Vasto ou CB e Vasto (o mesmo produto nas duas listas) —
//   pelas lojas que têm o item no período; loja Vasto = nome com VST ou VASTO (as 7 lojas
//   da Vasto em 30/11/2026);
// - toda a rede: o consolidado junta todas as lojas para quem tem a `.ler` (sem escopo);
// - ficam fora a loja de teste `999.VST TECH HOMOLOG`, as linhas `9999 TOTAL` /
//   `99999 TOTAL` e as linhas de categoria (`nivel_2 = nivel_1`, preço e quantidade zero).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  /** `AAAA-MM`, o primeiro mês do período. */
  de: string
  /** `AAAA-MM`, o último mês do período (incluído). */
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

/** De que lista de compras é o item (R12). */
type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

interface ItemConsolidado {
  /** Número da categoria (`1`), do `nivel_1` (`1 CAMARÃO`). */
  categoria: string
  categoriaNome: string
  /** `1.1` */
  indice: string
  descricao: string
  marca: Marca
  /** Unidade do item (`KG`, `UND`, `L`…); vazia quando o DW não diz. */
  medida: string
  melhor: number | null
  lojaMelhor: string | null
  /** `AAAA-MM` do melhor preço. */
  mesMelhor: string | null
  pior: number | null
  lojaPior: string | null
  mesPior: string | null
  medio: number | null
  quantidade: number
  gasto: number
  /** Quantas lojas tiveram preço do item no período. */
  lojas: number
}

interface Resposta {
  de: string
  ate: string
  /** O último mês do período com dado no DW (`AAAA-MM`); `null` = nenhum. */
  ultimoMes: string | null
  itens: ItemConsolidado[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Loja da Vasto, pelo nome (`17.VST RECIFE`, `48.CB VASTO SUL`…) — R12. */
const LOJA_VASTO = '(VST|VASTO)'

/** Loja de teste da tecnologia, fora do consolidado (como no Superset). */
const LOJA_TESTE = '999.VST TECH HOMOLOG'
const LINHAS_TOTAL = ['9999 TOTAL', '99999 TOTAL']

/** Tempo limite da consulta ao DW (abaixo do tempo da Edge Function). */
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

/** Número do banco (`numeric` vem como texto) ou `null`. */
function numero(v: number | string | null): number | null {
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** `loja|AAAA-MM` (o `array_agg` do SQL) → loja e mês. */
function lojaEMes(v: string | null): [string | null, string | null] {
  if (!v) return [null, null]
  const i = v.lastIndexOf('|')
  return [v.slice(0, i), v.slice(i + 1)]
}

/** `1 CAMARÃO` → `['1', 'CAMARÃO']`. */
function partesDaCategoria(nivel1: string): [string, string] {
  const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
  return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
}

/** Ordem pela numeração (1.2 antes de 1.10), depois pela descrição. */
function compararIndices(a: ItemConsolidado, b: ItemConsolidado): number {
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
    'plano consolidado',
    () => sql<
      Array<{
        nivel_1: string
        indice: string
        descricao: string
        medida: string | null
        melhor: string | null
        loja_melhor: string | null
        pior: string | null
        loja_pior: string | null
        medio: string | null
        quantidade: string | null
        gasto: string | null
        lojas: number | string
        em_cb: boolean
        em_vasto: boolean
        ultimo: number | string | null
      }>
    >`
      select
        nivel_1,
        indice_formatado as indice,
        descricao_indice as descricao,
        max(nullif(medida, '')) as medida,
        min(nullif(preco, 0)) as melhor,
        (array_agg(loja || '|' || ano || '-' || lpad(mes::text, 2, '0')
           order by preco asc, loja, ano, mes)
           filter (where preco is not null and preco <> 0 and loja is not null))[1] as loja_melhor,
        max(nullif(preco, 0)) as pior,
        (array_agg(loja || '|' || ano || '-' || lpad(mes::text, 2, '0')
           order by preco desc, loja, ano, mes)
           filter (where preco is not null and preco <> 0 and loja is not null))[1] as loja_pior,
        avg(nullif(preco, 0)) as medio,
        coalesce(sum(quantidade), 0) as quantidade,
        coalesce(avg(preco) * sum(quantidade), 0) as gasto,
        count(distinct loja) filter (where preco <> 0) as lojas,
        bool_or(loja !~* ${LOJA_VASTO}) as em_cb,
        bool_or(loja ~* ${LOJA_VASTO}) as em_vasto,
        max(ano * 100 + mes) as ultimo
      from planos_superset.fato_plano_precos_mat
      where ano * 100 + mes between ${inicio} and ${fim}
        and loja <> ${LOJA_TESTE}
        and (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves})
        and nivel_2 <> all(${LINHAS_TOTAL})
        and nivel_2 <> nivel_1
      group by nivel_1, indice_formatado, descricao_indice
    `
  )

  let ultimo = 0
  const itens = linhas.map<ItemConsolidado>((l) => {
    const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
    const [lojaMelhor, mesMelhor] = lojaEMes(l.loja_melhor)
    const [lojaPior, mesPior] = lojaEMes(l.loja_pior)
    ultimo = Math.max(ultimo, Number(l.ultimo) || 0)
    return {
      categoria,
      categoriaNome,
      indice: (l.indice ?? '').trim(),
      descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
      marca: l.em_cb && l.em_vasto ? 'CB e Vasto' : l.em_vasto ? 'Vasto' : 'CB',
      medida: (l.medida ?? '').trim(),
      melhor: numero(l.melhor),
      lojaMelhor,
      mesMelhor,
      pior: numero(l.pior),
      lojaPior,
      mesPior,
      medio: numero(l.medio),
      quantidade: numero(l.quantidade) ?? 0,
      gasto: numero(l.gasto) ?? 0,
      lojas: Number(l.lojas) || 0,
    }
  })

  const ultimoMes =
    ultimo > 0 ? `${Math.floor(ultimo / 100)}-${String(ultimo % 100).padStart(2, '0')}` : null
  itens.sort(
    (a, b) =>
      (Number(a.categoria) || Number.POSITIVE_INFINITY) -
        (Number(b.categoria) || Number.POSITIVE_INFINITY) || compararIndices(a, b)
  )
  return { de, ate, ultimoMes, itens }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

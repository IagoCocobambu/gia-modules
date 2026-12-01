import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Tabela Comparativa (docs/conceito.md §19): por item e loja escolhida, o preço de cada mês, para
// a tabela com o minigráfico (TC1), e, por item, o preço médio da REDE INTEIRA no período (TC3 —
// todas as lojas, sem a de teste; a referência não muda com a escolha, como O6).
// - preço do mês = o menor preço > 0 da loja no item e no mês (há um por mês; negativo = sem
//   compra, C6);
// - item = produto de verdade (R1) — o painel juntava todos os itens (o “mínimo” era a água).
// Ficam fora a loja de teste, as linhas de total e as de categoria. Atual, médio, mínimo,
// variação, melhor e pior saem na tela, desta resposta.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  de: string
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

interface ItemDaTabela {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  marca: Marca
  medida: string
  /** A média dos preços > 0 do item na rede inteira, no período. */
  mediaRede: number | null
  /** Por loja escolhida que comprou o item: o preço de cada mês (`null` = sem compra). */
  lojas: Array<{ loja: string; precos: Array<number | null> }>
}

interface Resposta {
  de: string
  ate: string
  /** Os meses com compra das operações escolhidas (`AAAA-MM`), em ordem. */
  meses: string[]
  itens: ItemDaTabela[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/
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

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

function compararItens(a: ItemDaTabela, b: ItemDaTabela): number {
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

const VASTO = /(VST|VASTO)/i
const aaaamm = (ano: number, mes: number) => `${ano}-${String(mes).padStart(2, '0')}`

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

  const [rede, escolhidas] = await Promise.all([
    consultar(
      'tabela comparativa (rede)',
      () => sql<Array<{ indice: string; descricao: string; media: string }>>`
        select indice_formatado as indice, descricao_indice as descricao, avg(preco) as media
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
          and preco > 0
        group by indice_formatado, descricao_indice
      `
    ),
    consultar(
      'tabela comparativa (operações escolhidas)',
      () => sql<
        Array<{
          nivel_1: string
          indice: string
          descricao: string
          medida: string | null
          loja: string
          ano: number
          mes: number
          preco: string
        }>
      >`
        select max(nivel_1) as nivel_1, indice_formatado as indice, descricao_indice as descricao,
               max(nullif(medida, '')) as medida, loja, ano, mes, min(preco) as preco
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
          and preco > 0
          and loc_ref = any(${escolha.refs})
        group by indice_formatado, descricao_indice, loja, ano, mes
      `
    ),
  ])

  const chave = (indice: string, descricao: string) => `${indice.trim()}|${descricao.trim()}`
  const meses = [...new Set(escolhidas.map((l) => aaaamm(l.ano, l.mes)))].sort()
  const posMes = new Map(meses.map((m, i) => [m, i]))
  const daRede = new Map(
    rede.map((r) => [chave(r.indice ?? '', r.descricao ?? ''), numero(r.media)])
  )

  type Acumulado = ItemDaTabela & {
    porLoja: Map<string, Array<number | null>>
    cb: boolean
    vst: boolean
  }
  const itens = new Map<string, Acumulado>()
  for (const l of escolhidas) {
    const k = chave(l.indice ?? '', l.descricao ?? '')
    const loja = (l.loja ?? '').trim()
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
        mediaRede: daRede.get(k) ?? null,
        lojas: [],
        porLoja: new Map(),
        cb: false,
        vst: false,
      }
      itens.set(k, it)
    }
    if (!it.medida && l.medida) it.medida = l.medida.trim()
    if (VASTO.test(loja)) it.vst = true
    else it.cb = true
    let precos = it.porLoja.get(loja)
    if (!precos) {
      precos = meses.map(() => null)
      it.porLoja.set(loja, precos)
    }
    precos[posMes.get(aaaamm(l.ano, l.mes))!] = numero(l.preco)
  }

  const porNumero = (a: string, b: string) =>
    numeroDaLoja(a) - numeroDaLoja(b) || a.localeCompare(b, 'pt-BR')
  const lista: ItemDaTabela[] = []
  for (const it of itens.values()) {
    const { porLoja, cb, vst, ...item } = it
    item.marca = cb && vst ? 'CB e Vasto' : vst ? 'Vasto' : 'CB'
    item.lojas = [...porLoja.entries()]
      .sort(([a], [b]) => porNumero(a, b))
      .map(([loja, precos]) => ({ loja, precos }))
    lista.push(item)
  }
  lista.sort(compararItens)

  return { de, ate, meses, itens: lista }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

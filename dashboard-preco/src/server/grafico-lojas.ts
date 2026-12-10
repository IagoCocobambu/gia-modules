import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Gráfico Comparativo (Lojas) (docs/conceito.md §17): POR ITEM (GL1 — o painel tirava uma
// média só de todos os itens e unidades), para cada loja escolhida: o preço médio pago (média
// dos preços > 0, só os meses com compra), o mínimo, o máximo e os meses com compra; a média
// das lojas (todos os preços > 0 do item — como o preço médio pago do Comparativo, C2) e o
// melhor e o pior preço com a loja, os meses e as marcas (regras M1/M2 da Análise Marcas).
// Devolve TODOS os itens de uma vez (~120 × ~94 lojas): trocar o item na tela é imediato.
// Desde 03/12/2026 cada loja traz também a quantidade, o pago e o "pelo melhor preço da rede"
// (o cartão Preço do item nas lojas da Visão geral — conceito §22.1) e o preço do primeiro e do
// último mês com compra (a variação no período); cada item traz o preço médio da REDE inteira
// (03/12/2026).
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

/** Uma operação escolhida, como a tela a manda em `lojas` (nome e região para as de fora do escopo). */
interface LojaDoPedido {
  ref: string
  nome: string
  regiao: string
}

interface Body {
  de: string
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
  /** As escolhidas com nome e região (só valem fora do escopo, com `.ler-rede`). */
  lojas?: LojaDoPedido[]
}

type Marca = 'CB' | 'Vasto' | 'CB e Vasto'

interface PrecoNaLoja {
  loja: string
  medio: number
  minimo: number
  maximo: number
  /** Meses com compra no período. */
  meses: number
  /** Quantidade comprada e o pago (preço × quantidade) no período. */
  quantidade: number
  pago: number
  /**
   * O que as mesmas compras custariam pelo MENOR preço da rede no mês (todas as lojas, não só
   * as escolhidas), × quantidade — a mesma conta do gasto a mais da Visão geral (VG2).
   */
  pelo: number
  /**
   * O preço do primeiro e do último mês com compra no período: Σ preço × quantidade ÷ Σ
   * quantidade do mês (sem quantidade, a média dos preços); `mes` = `AAAA-MM`.
   */
  primeiro: { preco: number; mes: string }
  ultimo: { preco: number; mes: string }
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
  /**
   * Preço médio do item na REDE inteira no período (todas as lojas, não só as escolhidas): Σ
   * preço × quantidade ÷ Σ quantidade; sem quantidade, a média dos preços > 0.
   */
  mediaRede: number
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
const TIMEOUT_MS = 30_000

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

function numero(v: number | string | null): number | null {
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** `202601` → `2026-01`. */
function mesDe(am: number | string): string {
  const n = Number(am) || 0
  return `${Math.floor(n / 100)}-${String(n % 100).padStart(2, '0')}`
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
  await ctx.requirePermission('dashboard-preco.ler')
  const de = String(ctx.body?.de ?? '')
  const ate = String(ctx.body?.ate ?? '')
  const mDe = MES.exec(de)
  const mAte = MES.exec(ate)
  if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
  const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
  const fim = Number(mAte[1]) * 100 + Number(mAte[2])
  const escopo = await ctx.operacoes()
  const escolha = operacoesEscolhidas(
    ctx.body?.operacoes,
    escopo,
    await lojasDaRede(ctx, ctx.body?.operacoes, escopo)
  )

  const [porLojaEMes, extremos, redeInteira] = await Promise.all([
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
          am: number | string
          quantidade: string
          pago: string
          pelo: string
        }>
      >`
        with base as (
        select * from (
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
        ),
        -- O menor preço de cada produto no mês, na rede inteira (como o est da Visão geral).
        est as (
          select ano, mes, indice_formatado, descricao_indice, min(preco) as menor
          from base group by ano, mes, indice_formatado, descricao_indice
        )
        -- Cada loja escolhida em cada mês: o handler junta o período e tira o 1º e o último mês.
        select max(nivel_1) as nivel_1, indice_formatado as indice, descricao_indice as descricao,
               max(nullif(medida, '')) as medida, loja, ano * 100 + mes as am,
               sum(preco) as soma, count(*) as n, min(preco) as minimo, max(preco) as maximo,
               sum(quantidade) as quantidade, sum(preco * quantidade) as pago,
               sum(menor * quantidade) as pelo
        from base join est using (ano, mes, indice_formatado, descricao_indice)
        where loc_ref = any(${escolha.refs})
        group by indice_formatado, descricao_indice, loja, ano * 100 + mes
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
        )
        select idx as indice, d as descricao, loja, ano, mes, preco, marca,
               case when preco = mn then 'melhor' else 'pior' end as tipo
        from b where preco = mn
        union all
        select idx, d, loja, ano, mes, preco, marca, 'pior'
        from b where preco = mx
      `
    ),
    consultar(
      'preço médio da rede por item',
      () => sql<Array<{ indice: string; descricao: string; media: string }>>`
        select i.indice_formatado as indice, i.descricao as descricao,
               case when sum(coalesce(r.quantidade, 0)) > 0
                    then sum(r.preco * coalesce(r.quantidade, 0)) / sum(coalesce(r.quantidade, 0))
                    else avg(r.preco) end as media
        from plano_preco.planos p
        join plano_preco.resumo r on r.plano_id = p.plano_id
        join plano_preco.indices i on i.indice = r.indice and not i.is_group
        where p.is_last and p.deletado_em is null
          and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
          and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
          and p.ano * 100 + p.mes between ${inicio} and ${fim}
          and r.preco > 0
        group by i.indice_formatado, i.descricao
      `
    ),
  ])

  const chave = (indice: string, descricao: string) => `${indice.trim()}|${descricao.trim()}`
  const mediaDaRede = new Map(
    redeInteira.map((r) => [chave(r.indice ?? '', r.descricao ?? ''), numero(r.media) ?? 0])
  )

  // Cada loja em cada item: a soma dos meses e o preço do primeiro e do último mês com compra.
  interface Acumulado {
    nivel1: string
    indice: string
    descricao: string
    medida: string
    loja: string
    soma: number
    n: number
    minimo: number
    maximo: number
    meses: number
    quantidade: number
    pago: number
    pelo: number
    primeiro: { preco: number; mes: string }
    ultimo: { preco: number; mes: string }
  }
  const porLoja = new Map<string, Acumulado>()
  for (const l of porLojaEMes) {
    const loja = (l.loja ?? '').trim()
    const kl = `${chave(l.indice ?? '', l.descricao ?? '')}|${loja}`
    const soma = numero(l.soma) ?? 0
    const n = Number(l.n) || 0
    const quantidade = numero(l.quantidade) ?? 0
    const pago = numero(l.pago) ?? 0
    const mes = mesDe(l.am)
    const precoDoMes = { preco: quantidade > 0 ? pago / quantidade : n > 0 ? soma / n : 0, mes }
    let a = porLoja.get(kl)
    if (!a) {
      a = {
        nivel1: l.nivel_1 ?? '',
        indice: l.indice ?? '',
        descricao: l.descricao ?? '',
        medida: (l.medida ?? '').trim(),
        loja,
        soma: 0,
        n: 0,
        minimo: Number.POSITIVE_INFINITY,
        maximo: 0,
        meses: 0,
        quantidade: 0,
        pago: 0,
        pelo: 0,
        primeiro: precoDoMes,
        ultimo: precoDoMes,
      }
      porLoja.set(kl, a)
    }
    a.soma += soma
    a.n += n
    a.minimo = Math.min(a.minimo, numero(l.minimo) ?? Number.POSITIVE_INFINITY)
    a.maximo = Math.max(a.maximo, numero(l.maximo) ?? 0)
    a.meses += 1
    a.quantidade += quantidade
    a.pago += pago
    a.pelo += numero(l.pelo) ?? 0
    if (!a.medida && l.medida) a.medida = l.medida.trim()
    if (mes < a.primeiro.mes) a.primeiro = precoDoMes
    if (mes > a.ultimo.mes) a.ultimo = precoDoMes
  }

  const itens = new Map<
    string,
    ItemDoGrafico & { soma: number; n: number; cb: boolean; vst: boolean }
  >()
  for (const l of porLoja.values()) {
    const k = chave(l.indice, l.descricao)
    let it = itens.get(k)
    if (!it) {
      const [categoria, categoriaNome] = partesDaCategoria(l.nivel1)
      it = {
        categoria,
        categoriaNome,
        indice: l.indice.trim(),
        descricao: l.descricao.replace(/\s+/g, ' ').trim(),
        marca: 'CB',
        medida: l.medida,
        media: 0,
        mediaRede: mediaDaRede.get(k) ?? 0,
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
    it.soma += l.soma
    it.n += l.n
    if (VASTO.test(l.loja)) it.vst = true
    else it.cb = true
    if (!it.medida && l.medida) it.medida = l.medida
    it.lojas.push({
      loja: l.loja,
      medio: l.n > 0 ? l.soma / l.n : 0,
      minimo: Number.isFinite(l.minimo) ? l.minimo : 0,
      maximo: l.maximo,
      meses: l.meses,
      quantidade: l.quantidade,
      pago: l.pago,
      pelo: l.pelo,
      primeiro: l.primeiro,
      ultimo: l.ultimo,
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

import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// A aba COMPARATIVOS (conceito §12, proposta A escolhida pelo usuário em 14/12/2026): as lojas
// escolhidas lado a lado, item a item. Devolve uma linha por LOJA e ITEM no período; a tela
// monta a árvore (total → conta → item), as colunas (loja, região, estado), a referência
// (média, melhor, pior) e o Δ (`src/comparativos.ts`).
//
//   - porcionamento: as somas de Kg e o preço de compra de cada loja × item (R1, R3);
//   - desperdício: o valor (quantidade × custo do cadastro, R6) de cada loja × item e os MESES
//     COM PERDA — da loja × item, da loja × conta e da loja. O R$ por mês divide pelos meses da
//     loja, e o Melhor só aceita a loja que lançou perda no item (ou na conta) em ao menos metade
//     dos meses dela (decisão de 14/12/2026). Os três níveis vêm de uma consulta só
//     (`grouping sets`): `count(distinct mês)` não se soma de um nível para o outro.
//
// Mesma fonte e mesmas regras dos outros handlers (versão final de cada plano, loja pelo número
// do `loc_ref`, CB e VST somados).
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `numeroDaLoja`, `lojasDoAcesso`, `chaveDoMes` e `periodoDoCorpo` são os mesmos dos outros
// handlers.

type Plano = 'porcionamento' | 'desperdicio'

interface Body {
  plano: Plano
  /** Meses `AAAA-MM`, as duas pontas incluídas. */
  periodo: { de: string; ate: string }
  /** Números das lojas (o prefixo do nome). */
  lojas: number[]
}

interface SomasP {
  liberado: number
  global: number
  real: number
  nobre: number
  secundario: number
  subproduto: number
  compraVezesLiberado: number
  liberadoComPreco: number
}

interface ItemDesperdicio {
  loja: number
  conta: string
  item: string
  medida: string
  quantidade: number
  valor: number
  /** Meses com perda lançada no item. */
  meses: number
}

interface Resposta {
  plano: Plano
  /** AAAAMM. */
  periodo: { de: number; ate: number }
  porcionamento?: Array<{ loja: number; conta: string; item: string } & SomasP>
  desperdicio?: {
    itens: ItemDesperdicio[]
    /** Meses com perda em algum item da conta. */
    contas: Array<{ loja: number; conta: string; meses: number }>
    /** Meses com perda em algum item. */
    lojas: Array<{ loja: number; meses: number }>
  }
}

const MODULO = 'dashboard-plano-porcionamento-desperdicio'
/** Mais lojas que isso num pedido é erro de quem chamou (a rede tem ~90). */
const MAX_LOJAS = 300

/** Tempo limite de cada consulta ao DW (abaixo do tempo da Edge Function). */
const TIMEOUT_MS = 30_000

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
    console.error(`[${MODULO}] ${oQue}:`, e)
    throw new HttpError(503, 'Falha no banco de dados do DW. Tente de novo em instantes.')
  } finally {
    clearTimeout(timer)
  }
}

/** O número antes do ponto (`01.CB GOIANIA` → 1, `98. CB JOINVILLE` → 98); `null` sem número. */
function numeroDaLoja(nome: string): number | null {
  const m = /^\s*(\d+)\s*\./.exec(nome)
  return m ? Number(m[1]) : null
}

/**
 * Só as Empresas do grupo Coco Bambu (`organizacao` `GCB`, SDK alpha.76). Os planos do DW são
 * dele, e a loja se casa pelo número do nome: a 1 de outra rede abriria a 01 do Coco Bambu.
 * Portal anterior à alpha.76 não manda o campo: vale o Coco Bambu.
 */
function doCocoBambu(e: { organizacao?: string }): boolean {
  return (e.organizacao ?? 'GCB') === 'GCB'
}

/**
 * As lojas que o usuário pode consultar: `todas` (escopo total ou `.ler-rede`) ou os números
 * das Empresas do escopo. `.ler-rede` por `hasPermission`: o SDK não tem o modo leitura por
 * Empresa (acompanhamento-consumo/docs/questionamentos-sdk/Q-03-leitura-da-rede-por-empresa.md,
 * padrão 24). Trocar quando o SDK tiver o modo.
 */
async function lojasDoAcesso(ctx: {
  empresaScope: () => Promise<{ all: boolean; empresaIds: number[] }>
  empresas: () => Promise<Array<{ id: number; nome: string; organizacao?: string }>>
  hasPermission: (key: string) => Promise<boolean>
}): Promise<{ todas: boolean; doEscopo: Map<number, string> }> {
  const escopo = await ctx.empresaScope()
  const doEscopo = new Map<number, string>()
  for (const e of await ctx.empresas()) {
    if (!doCocoBambu(e)) continue
    if (!escopo.all && !escopo.empresaIds.includes(e.id)) continue
    const n = numeroDaLoja(e.nome)
    if (n !== null && !doEscopo.has(n)) doEscopo.set(n, e.nome.trim())
  }
  const todas = escopo.all || (await ctx.hasPermission(`${MODULO}.ler-rede`))
  return { todas, doEscopo }
}

/** `numeric` vem do driver como texto. */
const num = (v: unknown): number => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

/** `AAAA-MM` → AAAAMM (`2026-03` → 202603), a chave do mês nas contas; `null` se inválido. */
function chaveDoMes(v: unknown): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(String(v ?? ''))
  if (!m) return null
  const ano = Number(m[1])
  const mes = Number(m[2])
  return ano >= 2000 && ano <= 2100 && mes >= 1 && mes <= 12 ? ano * 100 + mes : null
}

/** O período do corpo (um mês, ou de um mês até outro), validado — 422 se vier errado. */
function periodoDoCorpo(p: unknown): { de: number; ate: number } {
  const corpo = (p ?? {}) as { de?: unknown; ate?: unknown }
  const de = chaveDoMes(corpo.de)
  const ate = chaveDoMes(corpo.ate ?? corpo.de)
  if (de === null || ate === null)
    throw new HttpError(422, 'Escolha o período (mês inicial e final).')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do final.')
  return { de, ate }
}

const SOMAS_P = (l: Record<string, unknown>): SomasP => ({
  liberado: num(l.liberado),
  global: num(l.global),
  real: num(l.real),
  nobre: num(l.nobre),
  secundario: num(l.secundario),
  subproduto: num(l.subproduto),
  compraVezesLiberado: num(l.compra_vezes_liberado),
  liberadoComPreco: num(l.liberado_com_preco),
})

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)
  const body = ctx.body ?? ({} as Body)
  if (body.plano !== 'porcionamento' && body.plano !== 'desperdicio')
    throw new HttpError(422, 'Plano inválido.')
  const periodo = periodoDoCorpo(body.periodo)
  const lojas = [...new Set((Array.isArray(body.lojas) ? body.lojas : []).map(Number))]
  if (lojas.length === 0 || lojas.some((n) => !Number.isInteger(n) || n < 0))
    throw new HttpError(422, 'Escolha ao menos uma loja.')
  if (lojas.length > MAX_LOJAS) throw new HttpError(422, 'Lojas demais no pedido.')

  // O ONDE: loja fora do acesso só com a `.ler-rede` (ou escopo total) — 403.
  const acesso = await lojasDoAcesso(ctx)
  if (!acesso.todas && lojas.some((n) => !acesso.doEscopo.has(n)))
    throw new HttpError(403, 'Você não tem acesso a uma das lojas escolhidas.')

  // O `sql` do SDK executa cada template na hora: as consultas vão por extenso.
  if (body.plano === 'porcionamento') {
    const linhas = await consultar(
      'comparativos do porcionamento (loja × item)',
      () => sql<Array<Record<string, unknown>>>`
        select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
          coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
          r.indice_formatado || ' ' || trim(i.descricao) as item,
          sum(coalesce(r.qtd_liberada, 0)) as liberado,
          sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
          sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
          sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
          sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
          sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
          sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0) as compra_vezes_liberado,
          sum(r.qtd_liberada) filter (where r.preco_compra > 0) as liberado_com_preco
        from plano_porcionamento.planos p
        join plano_porcionamento.resumo r on r.plano_id = p.plano_id
        join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
        left join plano_porcionamento.indices g
          on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
        where p.is_last and p.deletado_em is null
          and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
        group by 1, 2, 3
        having sum(coalesce(r.qtd_liberada, 0)) > 0
      `
    )
    return {
      plano: body.plano,
      periodo,
      porcionamento: linhas.map((l) => ({
        loja: num(l.loja),
        conta: String(l.conta),
        item: String(l.item).trim(),
        ...SOMAS_P(l),
      })),
    }
  }

  // Desperdício: só as linhas com perda (quantidade > 0). `nivel` (o `grouping`): 0 = item, 3 = conta, 7 = loja.
  const linhas = await consultar(
    'comparativos do desperdício (loja × item)',
    () => sql<Array<Record<string, unknown>>>`
      select b.loja, b.conta, b.item, b.medida,
        grouping(b.conta, b.item, b.medida) as nivel,
        sum(b.quantidade) as quantidade, sum(b.valor) as valor, count(distinct b.mes) as meses
      from (
        select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
          coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
          r.indice_formatado || ' ' || trim(i.descricao) as item,
          coalesce(i.medida, '') as medida,
          p.ano * 100 + p.mes as mes,
          r.qtd_desperdicada as quantidade,
          r.qtd_desperdicada * coalesce(i.custo, 0) as valor
        from plano_desperdicio.planos p
        join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        left join plano_desperdicio.indices g
          on g.is_group and g.indice_formatado = split_part(r.indice_formatado, '.', 1)
        where p.is_last and p.deletado_em is null
          and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
          and r.qtd_desperdicada > 0
      ) b
      group by grouping sets ((b.loja, b.conta, b.item, b.medida), (b.loja, b.conta), (b.loja))
    `
  )
  const itens: ItemDesperdicio[] = []
  const contas: Array<{ loja: number; conta: string; meses: number }> = []
  const porLoja: Array<{ loja: number; meses: number }> = []
  for (const l of linhas) {
    const nivel = num(l.nivel)
    if (nivel === 0)
      itens.push({
        loja: num(l.loja),
        conta: String(l.conta),
        item: String(l.item).trim(),
        medida: String(l.medida ?? ''),
        quantidade: num(l.quantidade),
        valor: num(l.valor),
        meses: num(l.meses),
      })
    else if (nivel === 3)
      contas.push({ loja: num(l.loja), conta: String(l.conta), meses: num(l.meses) })
    else porLoja.push({ loja: num(l.loja), meses: num(l.meses) })
  }
  return { plano: body.plano, periodo, desperdicio: { itens, contas, lojas: porLoja } }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

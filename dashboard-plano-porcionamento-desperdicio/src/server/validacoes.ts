import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// A aba VALIDAÇÕES (conceito §14, proposta E escolhida pelo usuário em 14/12/2026): o que não
// fecha nos próprios planos. Este handler devolve os CASOS já filtrados no DW (a rede inteira
// num ano tem ~90 mil linhas de desperdício; os casos são poucos) e os meses com plano de cada
// loja. A tela monta o mapa por mês e loja, o "Mês sem plano", o "Mês fora da curva" e a vista
// Cadastro (`src/validacoes.ts`). Tolerâncias combinadas em 14/12/2026:
//
//   - porcionamento, por loja × mês × item (CB e VST somados, como no resto do painel):
//       · Nobre + Secundário ≠ Real, ou Real + Subproduto ≠ Global (0,01 kg);
//       · Real ou Global maior que o liberado (0,01 kg);
//       · liberado sem aproveitamento real;
//       · liberado sem preço de compra;
//       · preço de compra abaixo de ⅓ ou acima de 3× a MEDIANA do item nas lojas e meses da
//         consulta (o preço da loja × mês × item é a média ponderada pelo liberado);
//   - desperdício: a perda de cada loja × mês (para o "Mês fora da curva", na tela) e, por item,
//     o que é do CADASTRO: item com custo zerado (a perda entra com R$ 0 em toda a tela) e custo
//     lançado no plano abaixo da metade ou acima do dobro do custo do cadastro.
//
// Mesma fonte e mesmas regras dos outros handlers (versão final de cada plano, loja pelo número
// do `loc_ref`).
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

interface LinhaPorcionamento {
  loja: number
  /** AAAAMM. */
  mes: number
  item: string
  liberado: number
  real: number
  global: number
  nobre: number
  secundario: number
  subproduto: number
  /** Preço de compra (média ponderada pelo liberado); `null` sem preço. */
  preco: number | null
  /** Kg liberado sem preço de compra. */
  liberadoSemPreco: number
  /** Mediana do preço do item nas lojas e meses da consulta; `null` sem preço em nenhuma. */
  mediana: number | null
}

interface ItemDoCadastro {
  conta: string
  item: string
  medida: string
  custoCadastro: number
  /** Linhas (loja × mês) com perda lançada. */
  linhas: number
  lojas: number
  quantidade: number
  /** Quantidade × custo lançado no plano. */
  valorPeloPlano: number
  /** Linhas com o custo do plano abaixo da metade ou acima do dobro do cadastro. */
  divergentes: number
  lojasDivergentes: number
  /** Mediana do custo do plano nessas linhas; `null` sem nenhuma. */
  medianaDoPlano: number | null
}

interface Resposta {
  plano: Plano
  /** AAAAMM. */
  periodo: { de: number; ate: number }
  /** Os meses com plano entregue de cada loja (a perda do mês, no desperdício). */
  meses: Array<{ loja: number; mes: number; valor: number }>
  porcionamento?: LinhaPorcionamento[]
  cadastro?: ItemDoCadastro[]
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

/** `numeric` que pode vir nulo (sem preço, sem mediana). */
const numeroOuNulo = (v: unknown): number | null => (v === null || v === undefined ? null : num(v))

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
    const [meses, linhas] = await Promise.all([
      consultar(
        'validações do porcionamento (meses com plano)',
        () => sql<Array<Record<string, unknown>>>`
          select distinct nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
            p.ano * 100 + p.mes as mes
          from plano_porcionamento.planos p
          where p.is_last and p.deletado_em is null
            and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
            and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
        `
      ),
      consultar(
        'validações do porcionamento (casos)',
        () => sql<Array<Record<string, unknown>>>`
          with base as (
            select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
              p.ano * 100 + p.mes as mes,
              r.indice_formatado || ' ' || trim(i.descricao) as item,
              sum(coalesce(r.qtd_liberada, 0)) as liberado,
              sum(coalesce(r.aproveitamento_real_kg, 0)) as real,
              sum(coalesce(r.aproveitamento_global_kg, 0)) as global,
              sum(coalesce(r.rendimento_nobre_kg, 0)) as nobre,
              sum(coalesce(r.rendimento_secundario_kg, 0)) as secundario,
              sum(coalesce(r.rendimento_subproduto_kg, 0)) as subproduto,
              sum(r.preco_compra * r.qtd_liberada) filter (where r.preco_compra > 0)
                / nullif(sum(r.qtd_liberada) filter (where r.preco_compra > 0), 0) as preco,
              coalesce(sum(r.qtd_liberada) filter (where coalesce(r.preco_compra, 0) <= 0), 0)
                as liberado_sem_preco
            from plano_porcionamento.planos p
            join plano_porcionamento.resumo r on r.plano_id = p.plano_id
            join plano_porcionamento.indices i on i.indice = r.indice and not i.is_group
            where p.is_last and p.deletado_em is null
              and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
              and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
              and coalesce(r.qtd_liberada, 0) > 0
            group by 1, 2, 3
          ),
          medianas as (
            select item, percentile_cont(0.5) within group (order by preco) as mediana
            from base where preco > 0 group by item
          )
          select b.*, m.mediana
          from base b left join medianas m on m.item = b.item
          where abs(b.nobre + b.secundario - b.real) > 0.01
            or abs(b.real + b.subproduto - b.global) > 0.01
            or b.real > b.liberado + 0.01 or b.global > b.liberado + 0.01
            or b.real <= 0
            or b.liberado_sem_preco > 0
            or (m.mediana > 0 and (b.preco > 3 * m.mediana or b.preco < m.mediana / 3))
        `
      ),
    ])
    return {
      plano: body.plano,
      periodo,
      meses: meses.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: 0 })),
      porcionamento: linhas.map((l) => ({
        loja: num(l.loja),
        mes: num(l.mes),
        item: String(l.item).trim(),
        liberado: num(l.liberado),
        real: num(l.real),
        global: num(l.global),
        nobre: num(l.nobre),
        secundario: num(l.secundario),
        subproduto: num(l.subproduto),
        preco: numeroOuNulo(l.preco),
        liberadoSemPreco: num(l.liberado_sem_preco),
        mediana: numeroOuNulo(l.mediana),
      })),
    }
  }

  // Desperdício: a perda de cada loja × mês com plano (o plano sem perda entra com 0) e os itens
  // com algo a conferir no cadastro.
  const [meses, itens] = await Promise.all([
    consultar(
      'validações do desperdício (perda por loja e mês)',
      () => sql<Array<Record<string, unknown>>>`
        select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
          p.ano * 100 + p.mes as mes,
          coalesce(sum(r.qtd_desperdicada * coalesce(i.custo, 0)) filter (where r.qtd_desperdicada > 0), 0) as valor
        from plano_desperdicio.planos p
        left join plano_desperdicio.resumo r on r.plano_id = p.plano_id
        left join plano_desperdicio.indices i on i.indice = r.indice and not i.is_group
        where p.is_last and p.deletado_em is null
          and (p.ano * 100 + p.mes) between ${periodo.de} and ${periodo.ate}
          and nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int = any(${lojas})
        group by 1, 2
      `
    ),
    consultar(
      'validações do desperdício (cadastro dos itens)',
      () => sql<Array<Record<string, unknown>>>`
        select b.conta, b.item, b.medida, b.custo_cadastro,
          count(*) as linhas, count(distinct b.loja) as lojas,
          sum(b.quantidade) as quantidade,
          sum(b.quantidade * b.custo_plano) as valor_pelo_plano,
          count(*) filter (where b.diverge) as divergentes,
          count(distinct b.loja) filter (where b.diverge) as lojas_divergentes,
          percentile_cont(0.5) within group (order by b.custo_plano) filter (where b.diverge)
            as mediana_do_plano
        from (
          select nullif(substring(p.loc_ref from '^ *([0-9]+)'), '')::int as loja,
            coalesce(g.indice_formatado || ' ' || trim(g.descricao), split_part(r.indice_formatado, '.', 1)) as conta,
            r.indice_formatado || ' ' || trim(i.descricao) as item,
            coalesce(i.medida, '') as medida,
            coalesce(i.custo, 0) as custo_cadastro,
            r.qtd_desperdicada as quantidade,
            coalesce(r.custo, 0) as custo_plano,
            coalesce(i.custo, 0) > 0 and coalesce(r.custo, 0) > 0
              and (r.custo > 2 * i.custo or r.custo < i.custo / 2) as diverge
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
        group by 1, 2, 3, 4
        having b.custo_cadastro <= 0 or count(*) filter (where b.diverge) > 0
      `
    ),
  ])
  return {
    plano: body.plano,
    periodo,
    meses: meses.map((l) => ({ loja: num(l.loja), mes: num(l.mes), valor: num(l.valor) })),
    cadastro: itens.map((l) => ({
      conta: String(l.conta),
      item: String(l.item).trim(),
      medida: String(l.medida ?? ''),
      custoCadastro: num(l.custo_cadastro),
      linhas: num(l.linhas),
      lojas: num(l.lojas),
      quantidade: num(l.quantidade),
      valorPeloPlano: num(l.valor_pelo_plano),
      divergentes: num(l.divergentes),
      lojasDivergentes: num(l.lojas_divergentes),
      medianaDoPlano: numeroOuNulo(l.mediana_do_plano),
    })),
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

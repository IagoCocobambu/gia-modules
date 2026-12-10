import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Aba Por índice (docs/conceito.md §24): o ranking das lojas escolhidas em cada índice do plano
// (categoria, item ou o total). Devolve, para cada loja escolhida e cada item que ela comprou no
// período:
// - o pago (Σ preço × quantidade — VG1);
// - o "pelo melhor preço" (Σ menor preço da rede no mês × quantidade — VG2; A mais = pago − pelo);
// - o pago SÓ DOS MESES COM FATURAMENTO (VG6/PI2): a conta "% do faturamento" divide este pago
//   pelo faturamento da loja, e um mês sem faturamento entraria no numerador sem entrar no
//   denominador;
// e, de cada loja, o faturamento dos meses que têm faturamento (Plano de Contas, índice 1000, uma
// vez por mês — o mesmo da Visão geral e do Consumo).
// Os itens vão numa lista à parte, e cada loja aponta para eles pela posição: são ~94 lojas ×
// ~150 itens, e repetir nome e categoria em cada par triplicaria a resposta.
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar`,
// `operacoesEscolhidas` e `compararItens` são os mesmos do grafico-lojas.ts.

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

interface ItemDoPlano {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  medida: string
}

interface LojaPorIndice {
  loja: string
  /** Soma do faturamento dos meses do período que têm faturamento; `null` = nenhum. */
  faturamento: number | null
  /** `[posição em itens, pago, pelo melhor preço, pago só nos meses com faturamento]`. */
  valores: Array<[number, number, number, number]>
}

interface Resposta {
  de: string
  ate: string
  itens: ItemDoPlano[]
  lojas: LojaPorIndice[]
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

function partesDaCategoria(nivel1: string): [string, string] {
  const m = /^\s*(\d+)\s+(.*)$/.exec(nivel1)
  return m ? [m[1], m[2].trim()] : ['', nivel1.trim()]
}

function compararItens(a: ItemDoPlano, b: ItemDoPlano): number {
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

const numeroDaLoja = (nome: string) =>
  Number(/^\s*(\d+)/.exec(nome)?.[1] ?? Number.POSITIVE_INFINITY)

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

  const linhas = await consultar(
    'por índice',
    () => sql<
      Array<{
        tipo: 'item' | 'fat'
        loja: string
        nivel_1: string | null
        indice: string | null
        descricao: string | null
        medida: string | null
        v1: string | null
        v2: string | null
        v3: string | null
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
      -- O menor preço de cada produto no mês, na rede inteira (como o est da Visão geral).
      est as (
        select ano, mes, indice_formatado, descricao_indice, min(preco) as menor
        from base where preco > 0
        group by ano, mes, indice_formatado, descricao_indice
      ),
      compras as (
        select b.loja, b.nivel_1, b.indice_formatado, b.descricao_indice, b.medida, b.preco,
               b.quantidade, b.faturamento, e.menor
        from base b join est e using (ano, mes, indice_formatado, descricao_indice)
        where b.preco > 0 and b.loc_ref = any(${escolha.refs})
      ),
      -- O faturamento de cada loja escolhida: uma vez por mês, só os meses que têm.
      fat as (
        select loja, sum(f) as faturamento
        from (
          select loja, ano, mes, max(faturamento) as f
          from base where loc_ref = any(${escolha.refs})
          group by loja, ano, mes
        ) m
        where f > 0
        group by loja
      )
      select 'item' as tipo, loja, max(nivel_1) as nivel_1, indice_formatado as indice,
             descricao_indice as descricao, max(nullif(medida, '')) as medida,
             sum(preco * quantidade)::text as v1, sum(menor * quantidade)::text as v2,
             coalesce(sum(preco * quantidade) filter (where faturamento > 0), 0)::text as v3
      from compras
      group by loja, indice_formatado, descricao_indice
      having sum(preco * quantidade) > 0 or sum(menor * quantidade) > 0
      union all
      select 'fat', loja, null, null, null, null, faturamento::text, null, null
      from fat
    `
  )

  const chaveDoItem = (indice: string, descricao: string) =>
    `${indice.trim()}|${descricao.replace(/\s+/g, ' ').trim()}`
  const itensPorChave = new Map<string, ItemDoPlano>()
  for (const l of linhas) {
    if (l.tipo !== 'item') continue
    const k = chaveDoItem(l.indice ?? '', l.descricao ?? '')
    const atual = itensPorChave.get(k)
    if (atual) {
      if (!atual.medida && l.medida) atual.medida = l.medida.trim()
      continue
    }
    const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
    itensPorChave.set(k, {
      categoria,
      categoriaNome,
      indice: (l.indice ?? '').trim(),
      descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
      medida: (l.medida ?? '').trim(),
    })
  }
  const itens = [...itensPorChave.values()].sort(compararItens)
  const posicao = new Map(itens.map((it, i) => [`${it.indice}|${it.descricao}`, i]))

  const porLoja = new Map<string, LojaPorIndice>()
  const daLoja = (nome: string) => {
    let l = porLoja.get(nome)
    if (!l) {
      l = { loja: nome, faturamento: null, valores: [] }
      porLoja.set(nome, l)
    }
    return l
  }
  for (const l of linhas) {
    const loja = daLoja((l.loja ?? '').trim())
    if (l.tipo === 'fat') {
      const f = numero(l.v1)
      loja.faturamento = f !== null && f > 0 ? f : null
      continue
    }
    const i = posicao.get(chaveDoItem(l.indice ?? '', l.descricao ?? ''))
    if (i === undefined) continue
    loja.valores.push([i, numero(l.v1) ?? 0, numero(l.v2) ?? 0, numero(l.v3) ?? 0])
  }
  // Só as lojas que compraram algo no período (as que viram linha).
  const lojas = [...porLoja.values()]
    .filter((l) => l.valores.length > 0)
    .sort(
      (a, b) => numeroDaLoja(a.loja) - numeroDaLoja(b.loja) || a.loja.localeCompare(b.loja, 'pt-BR')
    )
  for (const l of lojas) l.valores.sort((a, b) => a[0] - b[0])
  return { de, ate, itens, lojas }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

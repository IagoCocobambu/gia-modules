import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Preço do item mês a mês (docs/conceito.md §22.1, 03/12/2026): UM item, cada loja escolhida em
// cada mês do período — o preço médio pago (Σ preço × quantidade ÷ Σ quantidade; sem
// quantidade, a média dos preços), a quantidade, o pago e o "pelo melhor preço da rede" (menor
// preço > 0 da rede inteira no mês × quantidade, a conta do gasto a mais — VG2) —, com o menor e
// o preço médio da REDE no mês. É a tabela do cartão expandido; só é pedido com o cartão em tela
// cheia e um item escolhido.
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
  /** A descrição do item (única no plano). */
  item: string
}

interface LojaNoMesDoItem {
  loja: string
  /** `AAAA-MM`. */
  mes: string
  medio: number
  quantidade: number
  pago: number
  pelo: number
  /** Menor preço > 0 da rede no mês. */
  menorRede: number
  /** Preço médio da rede no mês. */
  medioRede: number
}

interface Resposta {
  de: string
  ate: string
  item: string
  lojas: LojaNoMesDoItem[]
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

export default defineHandler<Body, Resposta>(async (ctx) => {
  await ctx.requirePermission('dashboard-preco.ler')
  const de = String(ctx.body?.de ?? '')
  const ate = String(ctx.body?.ate ?? '')
  const mDe = MES.exec(de)
  const mAte = MES.exec(ate)
  if (!mDe || !mAte) throw new HttpError(422, 'Informe o período: mês inicial e mês final.')
  if (de > ate) throw new HttpError(422, 'O mês inicial vem depois do mês final.')
  const item = String(ctx.body?.item ?? '').trim()
  if (!item || item.length > 200) throw new HttpError(422, 'Escolha um item.')
  const inicio = Number(mDe[1]) * 100 + Number(mDe[2])
  const fim = Number(mAte[1]) * 100 + Number(mAte[2])
  const escopo = await ctx.operacoes()
  const escolha = operacoesEscolhidas(
    ctx.body?.operacoes,
    escopo,
    await lojasDaRede(ctx, ctx.body?.operacoes, escopo)
  )

  const linhas = await consultar(
    'item mês a mês',
    () => sql<
      Array<{
        loja: string
        am: number | string
        medio: string
        quantidade: string
        pago: string
        pelo: string
        menor: string
        medio_rede: string
      }>
    >`
      with base as (
        select * from (
          -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
          -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
          -- quantidade vazios contam como zero.
          select p.ano * 100 + p.mes as am, lower(trim(p.loc_ref)) as loc_ref,
                 coalesce(o.nome, p.loc_ref) as loja,
                 coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[]) as o(ref, nome)
            on o.ref = lower(trim(p.loc_ref))
          where p.is_last and p.deletado_em is null
            and p.loc_ref ~ '^[0-9]+ ' and p.loc_ref !~ '^0*999 '
            -- Os planos das lojas Coco Bambu de 2025 trazem também os itens da Vasto, zerados.
            and not (i.tipo_operacao = 'Vasto' and p.loc_ref !~* ' vst$')
            and trim(i.descricao) = ${item}
        ) as fato
        where am between ${inicio} and ${fim} and preco > 0
      ),
      -- O menor e o preço médio do item no mês, na rede inteira.
      est as (
        select am, min(preco) as menor,
               case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                    else avg(preco) end as medio_rede
        from base group by am
      )
      select loja, am,
             case when sum(quantidade) > 0 then sum(preco * quantidade) / sum(quantidade)
                  else avg(preco) end as medio,
             sum(quantidade) as quantidade, sum(preco * quantidade) as pago,
             sum(menor * quantidade) as pelo, max(menor) as menor, max(medio_rede) as medio_rede
      from base join est using (am)
      where loc_ref = any(${escolha.refs})
      group by loja, am
    `
  )

  const lojas = linhas.map((l) => {
    const n = Number(l.am) || 0
    return {
      loja: (l.loja ?? '').trim(),
      mes: `${Math.floor(n / 100)}-${String(n % 100).padStart(2, '0')}`,
      medio: numero(l.medio) ?? 0,
      quantidade: numero(l.quantidade) ?? 0,
      pago: numero(l.pago) ?? 0,
      pelo: numero(l.pelo) ?? 0,
      menorRede: numero(l.menor) ?? 0,
      medioRede: numero(l.medio_rede) ?? 0,
    }
  })
  lojas.sort(
    (a, b) => a.loja.localeCompare(b.loja, 'pt-BR', { numeric: true }) || a.mes.localeCompare(b.mes)
  )
  return { de, ate, item, lojas }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

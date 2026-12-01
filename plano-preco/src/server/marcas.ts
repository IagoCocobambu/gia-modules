import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Análise Marcas (docs/conceito.md §16): por LOJA (operação escolhida) e item, no período da
// barra, o MELHOR preço que a loja pagou (o menor > 0) e a MARCA (fornecedor) desse preço.
// - M1: marca “#N/D”, “0”, “-”, vazia ou só número/R$ = não informada; se no mesmo melhor
//   preço houver outra linha com a marca preenchida, vale a preenchida;
// - M2: empate — todas as marcas do melhor preço (sem repetir) e os meses em que ele saiu;
// - M3: a marca como a loja digitou (só sem os espaços sobrando);
// - item = produto de verdade (R1) — o `nivel_2` do painel troca os nomes nas lojas Vasto.
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server.

interface Body {
  de: string
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

interface ItemComMarca {
  categoria: string
  categoriaNome: string
  indice: string
  descricao: string
  medida: string
  /** O menor preço > 0 que a loja pagou no período. */
  melhor: number
  /** As marcas do melhor preço, sem repetir; vazio = não informada. */
  marcas: string[]
  /** Os meses do melhor preço (`AAAA-MM`), em ordem. */
  meses: string[]
}

interface LojaMarcas {
  loja: string
  itens: ItemComMarca[]
}

interface Resposta {
  de: string
  ate: string
  /** Pela ordem do número da loja. */
  lojas: LojaMarcas[]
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

function compararItens(a: ItemComMarca, b: ItemComMarca): number {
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

/** Marca que não diz nada (M1): “#N/D”, “0”, “-”, “N/D” ou só número/R$. */
const MARCA_VAZIA = '^(#?N/?D|[0-9.,R$ -]*)$'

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

  const linhas = await consultar(
    'análise marcas',
    () => sql<
      Array<{
        loja: string
        nivel_1: string
        indice: string
        descricao: string
        medida: string | null
        melhor: string
        marcas: string[] | null
        meses: string[] | null
      }>
    >`
      with base as (
        select loja, nivel_1, indice_formatado as idx, descricao_indice as d, medida, ano, mes,
               preco, regexp_replace(trim(coalesce(marca, '')), '\\s+', ' ', 'g') as marca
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
      ),
      melhor as (
        select loja, idx, d, min(preco) as melhor from base group by loja, idx, d
      )
      select b.loja, max(b.nivel_1) as nivel_1, b.idx as indice, b.d as descricao,
             max(nullif(b.medida, '')) as medida, m.melhor,
             array_agg(distinct b.marca order by b.marca)
               filter (where upper(b.marca) !~ ${MARCA_VAZIA}) as marcas,
             array_agg(distinct b.ano || '-' || lpad(b.mes::text, 2, '0')) as meses
      from base b
      join melhor m using (loja, idx, d)
      where b.preco = m.melhor
      group by b.loja, b.idx, b.d, m.melhor
    `
  )

  const porLoja = new Map<string, LojaMarcas>()
  for (const l of linhas) {
    const nome = (l.loja ?? '').trim()
    let loja = porLoja.get(nome)
    if (!loja) {
      loja = { loja: nome, itens: [] }
      porLoja.set(nome, loja)
    }
    const [categoria, categoriaNome] = partesDaCategoria(l.nivel_1 ?? '')
    loja.itens.push({
      categoria,
      categoriaNome,
      indice: (l.indice ?? '').trim(),
      descricao: (l.descricao ?? '').replace(/\s+/g, ' ').trim(),
      medida: (l.medida ?? '').trim(),
      melhor: numero(l.melhor) ?? 0,
      marcas: l.marcas ?? [],
      meses: [...(l.meses ?? [])].sort(),
    })
  }
  const lojas = [...porLoja.values()].sort(
    (a, b) => numeroDaLoja(a.loja) - numeroDaLoja(b.loja) || a.loja.localeCompare(b.loja, 'pt-BR')
  )
  for (const l of lojas) l.itens.sort(compararItens)
  return { de, ate, lojas }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

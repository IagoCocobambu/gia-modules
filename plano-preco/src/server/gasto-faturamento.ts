import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// Gasto vs. Faturamento: por LOJA e mês, o que a loja pagou a mais que o menor preço da rede
// e o que gastou no total com os itens do plano, com o faturamento dela (docs/conceito.md §12):
// - G1: pago a mais = Σ (preço − menor preço PAGO na rede pelo mesmo produto no mês) ×
//   quantidade — a conta corrigida do Plano Individual (docs/gasto-a-mais-correcao.md);
// - G2: gasto total = Σ preço × quantidade da loja nos itens do plano;
// - faturamento da loja, UMA vez por mês (a coluna se repete em cada linha de item).
// As porcentagens (÷ faturamento) são feitas na tela; o período soma os meses com
// faturamento (G3, G6).
// Ficam fora a loja de teste, as linhas de total e as de categoria.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. `consultar` é o mesmo do
// consolidado.ts.

interface Body {
  /** `AAAA-MM`, o primeiro mês do período. */
  de: string
  /** `AAAA-MM`, o último mês do período (incluído). */
  ate: string
  /** As refs das operações escolhidas (`ctx.operacoes()`). */
  operacoes: string[]
}

interface ValoresDaLoja {
  /** Pago acima do menor preço da rede. */
  aMais: number
  /** Gasto total com os itens do plano. */
  gasto: number
  /** Faturamento da loja; `null` = sem faturamento no DW. */
  faturamento: number | null
}

interface LojaGasto {
  loja: string
  /** Região da rede (NCO, NE, SPC, SPISE, SUL), da Empresa no portal; vazia quando não há. */
  regiao: string
  /** Por mês (`AAAA-MM`); mês sem linha da loja fica de fora. */
  meses: Record<string, ValoresDaLoja>
  periodo: ValoresDaLoja
}

interface Resposta {
  de: string
  ate: string
  /** Os meses do período com dado no DW, em ordem (`AAAA-MM`). */
  meses: string[]
  lojas: LojaGasto[]
}

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Tempo limite da consulta ao DW (abaixo do tempo da Edge Function). */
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

/** Ordem das lojas: pelo número antes do ponto (`01.CB GOIANIA`), depois pelo nome. */
function compararLojas(a: LojaGasto, b: LojaGasto): number {
  const na = Number(/^\s*(\d+)/.exec(a.loja)?.[1] ?? Number.POSITIVE_INFINITY)
  const nb = Number(/^\s*(\d+)/.exec(b.loja)?.[1] ?? Number.POSITIVE_INFINITY)
  return na - nb || a.loja.localeCompare(b.loja, 'pt-BR')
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
  const [escopo, empresas] = await Promise.all([ctx.operacoes(), ctx.empresas()])
  const escolha = operacoesEscolhidas(ctx.body?.operacoes, escopo)
  // A região da rede de cada operação escolhida: a da Empresa dela no cadastro do portal.
  const regiaoDaEmpresa = new Map(empresas.map((e) => [e.id, e.regiaoCb ?? '']))
  const regiaoDaRef = new Map(
    escopo.map((o) => [o.ref.trim().toLowerCase(), regiaoDaEmpresa.get(o.empresaId) ?? ''])
  )
  const regioes = escolha.refs.map((r) => regiaoDaRef.get(r) ?? '')

  const linhas = await consultar(
    'gasto vs. faturamento',
    () => sql<
      Array<{
        ano: number
        mes: number
        loja: string
        regiao: string | null
        a_mais: string | null
        gasto: string | null
        faturamento: string | null
      }>
    >`
      with base as (
        select ano, mes, loja, regiao_cb, indice_formatado as idx, descricao_indice as d, preco,
               quantidade, faturamento,
        loc_ref = any(${escolha.refs}) as escolhida
        from (
          -- O plano de preço (docs/conceito.md §20): o último plano válido de cada operação e
          -- mês, um item por linha (sem as categorias), sem a loja de teste (999); preço e
          -- quantidade vazios contam como zero.
          select p.ano, p.mes, lower(trim(p.loc_ref)) as loc_ref,
                 coalesce(o.nome, p.loc_ref) as loja,
                 g.indice_formatado || ' ' || g.descricao as nivel_1,
                 i.indice_formatado, i.descricao as descricao_indice, i.medida,
                 nullif(o.regiao, '') as regiao_cb,
                 coalesce(r.preco, 0) as preco, coalesce(r.quantidade, 0) as quantidade,
                 r.marca,
                 f.faturamento
          from plano_preco.planos p
          join plano_preco.resumo r on r.plano_id = p.plano_id
          join plano_preco.indices i on i.indice = r.indice and not i.is_group
          left join plano_preco.indices g
            on g.is_group and g.tipo_operacao = i.tipo_operacao
           and g.indice_formatado = split_part(i.indice_formatado, '.', 1)
          left join unnest(${escolha.refs}::text[], ${escolha.nomes}::text[], ${regioes}::text[])
            as o(ref, nome, regiao)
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
      menor as (
        select ano, mes, idx, d, min(preco) as menor
        from base where preco > 0 group by ano, mes, idx, d
      ),
      compras as (
        select b.ano, b.mes, b.loja,
               sum((b.preco - m.menor) * b.quantidade) as a_mais,
               sum(b.preco * b.quantidade) as gasto
        from base b join menor m using (ano, mes, idx, d)
        where b.preco > 0 and b.escolhida
        group by b.ano, b.mes, b.loja
      ),
      lojas as (
        select ano, mes, loja, max(regiao_cb) as regiao, max(faturamento) as faturamento
        from base where escolhida group by ano, mes, loja
      )
      select l.ano, l.mes, l.loja, l.regiao,
             coalesce(c.a_mais, 0) as a_mais, coalesce(c.gasto, 0) as gasto, l.faturamento
      from lojas l left join compras c using (ano, mes, loja)
    `
  )

  const meses = new Set<string>()
  const porLoja = new Map<string, LojaGasto>()
  for (const l of linhas) {
    const mes = `${l.ano}-${String(l.mes).padStart(2, '0')}`
    meses.add(mes)
    const nome = (l.loja ?? '').trim()
    let loja = porLoja.get(nome)
    if (!loja) {
      loja = {
        loja: nome,
        regiao: (l.regiao ?? '').trim(),
        meses: {},
        periodo: { aMais: 0, gasto: 0, faturamento: null },
      }
      porLoja.set(nome, loja)
    }
    const aMais = numero(l.a_mais) ?? 0
    const gasto = numero(l.gasto) ?? 0
    const fat = numero(l.faturamento)
    const faturamento = fat !== null && fat > 0 ? fat : null
    loja.meses[mes] = { aMais, gasto, faturamento }
    // O período soma só os meses COM faturamento (G6): um mês sem faturamento entraria no
    // numerador sem entrar no denominador e subiria a porcentagem do período.
    if (faturamento !== null) {
      loja.periodo.aMais += aMais
      loja.periodo.gasto += gasto
      loja.periodo.faturamento = (loja.periodo.faturamento ?? 0) + faturamento
    }
    if (!loja.regiao && l.regiao) loja.regiao = l.regiao.trim()
  }

  return {
    de,
    ate,
    meses: [...meses].sort(),
    lojas: [...porLoja.values()].sort(compararLojas),
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

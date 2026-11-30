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
  /** Região da rede (`regiao_cb`: NCO, NE, SPC, SPISE, SUL); vazia quando o DW não diz. */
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
const LOJA_TESTE = '999.VST TECH HOMOLOG'
const LOJA_VASTO = '(VST|VASTO)'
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
  const chaves = chavesDasOperacoes(ctx.body?.operacoes, await ctx.operacoes())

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
        (ltrim(trim(split_part(loja, '.', 1)), '0') || '|' || case when loja ~* ${LOJA_VASTO} then 'vst' else 'cb' end) = any(${chaves}) as escolhida
        from planos_superset.fato_plano_precos_mat
        where ano * 100 + mes between ${inicio} and ${fim}
          and loja <> ${LOJA_TESTE}
          and nivel_2 <> all(${LINHAS_TOTAL})
          and nivel_2 <> nivel_1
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

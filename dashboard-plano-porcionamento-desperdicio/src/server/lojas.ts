import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// As lojas da barra de filtros e os meses com dado de cada plano.
//
// Fonte: os schemas `plano_porcionamento` e `plano_desperdicio` do DW (pedido do usuário em
// 14/12/2026, no lugar das tabelas do `planos_superset`). Os planos (`planos`, versão `is_last`
// não excluída) trazem só o código da operação (`loc_ref`: `01 cb`, `17 vst`, `49 conc`).
//
// A LOJA É O NÚMERO do `loc_ref` (`01 cb` → 1, `17 vst` → 17): CB e Vasto da mesma loja somam
// juntas, como antes. O cadastro de Empresas do portal usa o mesmo número no nome, e é por ele
// que se casa o acesso (conceito §4, como no Plano de Adega).
//
// Quem vê quais lojas:
//   - escopo total (`empresaScope().all`) ou a `.ler-rede`: todas as lojas do DW;
//   - os demais: as do DW cujo número está numa Empresa do escopo (`ctx.empresas()`).
// A `.ler-rede` é decidida aqui com `ctx.hasPermission`, e não pelo modo leitura do SDK
// (`requireOperacao(ref, { modo: 'leitura' })`), porque a chave do módulo é a Empresa, e o SDK
// ainda não tem o modo por Empresa: acompanhamento-consumo/docs/questionamentos-sdk/
// Q-03-leitura-da-rede-por-empresa.md (padrão 24). Trocar quando o SDK responder.
//
// Nome, região (`regiaoCb`: NCO, NE, SPC, SPISE, SUL) e estado (`endereco.uf`) vêm do cadastro de Empresas
// (`ctx.empresas()`). O DW não tem o nome da loja: a loja que o cadastro não traz (fora do
// escopo, para quem tem a `.ler-rede`) sai com o código da operação (`49 CONC`), e a tela
// completa o nome e a região pelas RPCs da rede do portal (padrão 24).
//
// Os meses com dado vão até o mês atual: há planos criados para meses futuros.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar`,
// `numeroDaLoja` e `lojasDoAcesso` são os mesmos do porcionamento.ts e do desperdicio.ts.

interface Meses {
  de: string
  ate: string
}

interface LojaDoPlano {
  /** O número da loja (o prefixo do nome). É a chave da loja em todo o módulo. */
  numero: number
  nome: string
  /** Regional da rede (`regiaoCb` do cadastro de Empresas); vazio = não informada. */
  regiao: string
  /** Sigla do estado (`endereco.uf` do cadastro); vazio = não informado. */
  uf: string
  /** Em quais planos a loja tem dado. */
  porcionamento: boolean
  desperdicio: boolean
  /** A loja está no acesso do usuário (e não só na rede, pela `.ler-rede`). */
  doAcesso: boolean
}

interface Resposta {
  lojas: LojaDoPlano[]
  /** O primeiro e o último mês (`AAAA-MM`) com dado em cada plano; `null` sem dado. */
  meses: { porcionamento: Meses | null; desperdicio: Meses | null }
  /** O usuário vê a rede inteira (escopo total ou `.ler-rede`). */
  rede: boolean
}

const MODULO = 'dashboard-plano-porcionamento-desperdicio'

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
 * das Empresas do escopo, com o nome do cadastro.
 */
async function lojasDoAcesso(ctx: {
  empresaScope: () => Promise<{ all: boolean; empresaIds: number[] }>
  empresas: () => Promise<
    Array<{
      id: number
      nome: string
      organizacao?: string
      tipoRegistro?: string
      regiaoCb?: string | null
      endereco?: { uf?: string | null } | null
    }>
  >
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
  // Leitura da rede por Empresa: Q-03 do acompanhamento-consumo (ver o topo do arquivo).
  const todas = escopo.all || (await ctx.hasPermission(`${MODULO}.ler-rede`))
  return { todas, doEscopo }
}

export default defineHandler<Record<string, never>, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)
  const acesso = await lojasDoAcesso(ctx)

  // O cadastro: nome e região por número de loja (das Empresas que o portal devolve).
  const cadastro = new Map<number, { nome: string; regiao: string; uf: string }>()
  for (const e of await ctx.empresas()) {
    if (!doCocoBambu(e)) continue
    if (e.tipoRegistro && e.tipoRegistro !== 'empresa') continue
    const n = numeroDaLoja(e.nome)
    if (n !== null && !cadastro.has(n))
      cadastro.set(n, {
        nome: e.nome.trim(),
        regiao: (e.regiaoCb ?? '').trim().toUpperCase(),
        uf: (e.endereco?.uf ?? '').trim().toUpperCase(),
      })
  }

  const [lojasDw, mesesDw] = await Promise.all([
    consultar(
      'lojas do DW',
      () => sql<Array<{ numero: number; refs: string; plano: 'p' | 'd' }>>`
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int as numero,
          string_agg(distinct upper(trim(loc_ref)), ' / ') as refs, 'p' as plano
          from plano_porcionamento.planos
          where is_last and deletado_em is null
          group by 1
        union all
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int,
          string_agg(distinct upper(trim(loc_ref)), ' / '), 'd'
          from plano_desperdicio.planos
          where is_last and deletado_em is null
          group by 1
      `
    ),
    consultar(
      'meses do DW',
      () => sql<Array<{ de: number; ate: number; plano: 'p' | 'd' }>>`
        with agora as (
          select to_char(now() at time zone 'America/Sao_Paulo', 'YYYYMM')::int as mes
        )
        select min(p.ano * 100 + p.mes) as de, max(p.ano * 100 + p.mes) as ate, 'p' as plano
          from plano_porcionamento.planos p, agora
          where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
            and exists (select 1 from plano_porcionamento.resumo r
                        where r.plano_id = p.plano_id and r.qtd_liberada > 0)
        union all
        select min(p.ano * 100 + p.mes), max(p.ano * 100 + p.mes), 'd'
          from plano_desperdicio.planos p, agora
          where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
            and exists (select 1 from plano_desperdicio.resumo r
                        where r.plano_id = p.plano_id and r.qtd_desperdicada > 0)
      `
    ),
  ])

  const porNumero = new Map<number, LojaDoPlano & { refs?: string }>()
  for (const l of lojasDw) {
    const n = l.numero === null || l.numero === undefined ? null : Number(l.numero)
    if (n === null || !Number.isInteger(n)) continue
    const doAcesso = acesso.doEscopo.has(n)
    if (!acesso.todas && !doAcesso) continue
    const atual = porNumero.get(n) ?? {
      numero: n,
      nome: '',
      regiao: cadastro.get(n)?.regiao ?? '',
      uf: cadastro.get(n)?.uf ?? '',
      porcionamento: false,
      desperdicio: false,
      doAcesso,
    }
    if (l.plano === 'p') atual.porcionamento = true
    else atual.desperdicio = true
    if (!atual.refs) atual.refs = l.refs
    porNumero.set(n, atual)
  }

  const lojas: LojaDoPlano[] = [...porNumero.values()]
    .map(({ refs, ...l }) => ({
      ...l,
      nome:
        acesso.doEscopo.get(l.numero) ?? cadastro.get(l.numero)?.nome ?? refs ?? String(l.numero),
    }))
    .sort((a, b) => a.numero - b.numero)

  const texto = (k: number) => `${Math.floor(k / 100)}-${String(k % 100).padStart(2, '0')}`
  const meses = (plano: 'p' | 'd'): Meses | null => {
    const m = mesesDw.find((x) => x.plano === plano)
    return m && m.de != null && m.ate != null
      ? { de: texto(Number(m.de)), ate: texto(Number(m.ate)) }
      : null
  }

  return {
    lojas,
    meses: { porcionamento: meses('p'), desperdicio: meses('d') },
    rede: acesso.todas,
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// As lojas da barra de filtros e os meses com dado de cada plano.
//
// Fonte: os schemas `plano_porcionamento` e `plano_desperdicio` do DW (pedido do usuário em
// 14/12/2026, no lugar das tabelas do `planos_superset`). Os planos (`planos`, versão `is_last`
// não excluída) trazem só o código da operação (`loc_ref`: `01 cb`, `17 vst`, `49 conc`).
//
// A LOJA É O NÚMERO do `loc_ref` (`01 cb` → 1, `17 vst` → 17): CB e Vasto da mesma loja somam
// juntas, como antes. Mas só entra a loja DO PORTAL: o `loc_ref` tem de ser o `operacao_ref` de
// uma operação do cadastro (devolutiva do time do Portal GIA, 18/12/2026). Até a 0.1.0 valia todo
// número que existisse no DW, e a loja sem cadastro aparecia com o código (`49 CONC`).
//
// Quem vê quais lojas:
//   - todos: as operações do escopo (`ctx.operacoes()`; no escopo total, todas do portal);
//   - com a `.ler-rede`: também as de fora do escopo, cada uma conferida pelo modo de leitura do
//     SDK (`requireOperacao` com `modo`, padrão 24). O `hasPermission` aqui só evita conferir loja
//     a loja para quem não tem a chave; quem decide é o modo.
//
// Nome, região (`regiaoCb`: NCO, NE, SPC, SPISE, SUL) e estado (`endereco.uf`) vêm da Empresa da
// operação (`ctx.empresas()`). Ele só traz as Empresas do escopo: a loja de fora sai com o nome da
// operação, e a tela completa o nome da Empresa, a região e o estado pela RPC `empresas_da_rede`.
//
// Os meses com dado vão até o mês atual: há planos criados para meses futuros.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar` e
// `operacoesPermitidas` são os mesmos dos outros handlers.

interface Meses {
  de: string
  ate: string
}

interface LojaDoPlano {
  /** O número da loja (o prefixo do nome). É a chave da loja em todo o módulo. */
  numero: number
  /** A Empresa da loja no portal: por ela a tela completa o cadastro da loja de fora do acesso. */
  empresaId: number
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

/** Quantas lojas de fora do acesso são conferidas ao mesmo tempo (padrão 24). */
const CONFERIR_JUNTAS = 10

/** A operação do portal (só os campos usados). */
interface OperacaoDoPortal {
  ref: string
  nome: string
  empresaId: number
}

/** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
const chaveDaRef = (ref: unknown): string =>
  String(ref ?? '')
    .trim()
    .toLowerCase()

/**
 * A operação do portal de cada código de loja do DW (`loc_ref`), das que o usuário pode consultar:
 * as do escopo (`ctx.operacoes()`) e, com a `.ler-rede`, as de fora dele, cada uma conferida pelo
 * modo de leitura do SDK (padrão 24). O código que o portal não conhece, ou que está fora do
 * acesso, não entra no resultado.
 */
async function operacoesPermitidas(
  ctx: {
    operacoes: () => Promise<OperacaoDoPortal[]>
    requireOperacao: (ref: string, opcoes?: { modo?: 'leitura' }) => Promise<OperacaoDoPortal>
  },
  refs: string[]
): Promise<Map<string, OperacaoDoPortal & { doAcesso: boolean }>> {
  const escopo = new Map((await ctx.operacoes()).map((o) => [chaveDaRef(o.ref), o]))
  const permitidas = new Map<string, OperacaoDoPortal & { doAcesso: boolean }>()
  const fora: string[] = []
  for (const ref of refs) {
    const op = escopo.get(chaveDaRef(ref))
    if (op) permitidas.set(ref, { ...op, doAcesso: true })
    else fora.push(ref)
  }
  for (let i = 0; i < fora.length; i += CONFERIR_JUNTAS) {
    await Promise.all(
      fora.slice(i, i + CONFERIR_JUNTAS).map(async (ref) => {
        try {
          const op = await ctx.requireOperacao(ref, { modo: 'leitura' })
          permitidas.set(ref, { ...op, doAcesso: false })
        } catch (e) {
          // 403 = fora do acesso ou desconhecida no portal; outro erro é falha de verdade.
          if ((e as { status?: unknown })?.status !== 403) throw e
        }
      })
    )
  }
  return permitidas
}

export default defineHandler<Record<string, never>, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)

  const lojasDw = await consultar(
    'lojas do DW',
    () => sql<Array<{ numero: number; ref: string; plano: 'p' | 'd' }>>`
      select distinct numero, ref, plano from (
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int as numero,
          lower(trim(loc_ref)) as ref, 'p' as plano
          from plano_porcionamento.planos where is_last and deletado_em is null
        union all
        select nullif(substring(loc_ref from '^ *([0-9]+)'), '')::int, lower(trim(loc_ref)), 'd'
          from plano_desperdicio.planos where is_last and deletado_em is null
      ) x
      where numero is not null
      order by numero, ref, plano
    `
  )

  // Só as lojas do portal: as do escopo e, com a `.ler-rede`, as de fora dele.
  const refsDw = [...new Set(lojasDw.map((l) => l.ref))]
  const lerRede = await ctx.hasPermission(`${MODULO}.ler-rede`)
  const doEscopo = new Set((await ctx.operacoes()).map((o) => chaveDaRef(o.ref)))
  const permitidas = await operacoesPermitidas(
    ctx,
    lerRede ? refsDw : refsDw.filter((ref) => doEscopo.has(chaveDaRef(ref)))
  )

  const empresas = new Map((await ctx.empresas()).map((e) => [e.id, e]))
  const porNumero = new Map<number, LojaDoPlano>()
  for (const l of lojasDw) {
    const op = permitidas.get(l.ref)
    if (!op) continue
    const numero = Number(l.numero)
    const empresa = empresas.get(op.empresaId)
    const loja = porNumero.get(numero) ?? {
      numero,
      empresaId: op.empresaId,
      nome: (empresa?.nome ?? op.nome).trim(),
      regiao: (empresa?.regiaoCb ?? '').trim().toUpperCase(),
      uf: (empresa?.endereco?.uf ?? '').trim().toUpperCase(),
      porcionamento: false,
      desperdicio: false,
      doAcesso: op.doAcesso,
    }
    if (l.plano === 'p') loja.porcionamento = true
    else loja.desperdicio = true
    porNumero.set(numero, loja)
  }
  const lojas = [...porNumero.values()].sort((a, b) => a.numero - b.numero)

  // Os meses com dado das lojas que a pessoa vê.
  const refs = [...permitidas.keys()]
  const mesesDw = await consultar(
    'meses do DW',
    () => sql<Array<{ de: number; ate: number; plano: 'p' | 'd' }>>`
      with agora as (
        select to_char(now() at time zone 'America/Sao_Paulo', 'YYYYMM')::int as mes
      )
      select min(p.ano * 100 + p.mes) as de, max(p.ano * 100 + p.mes) as ate, 'p' as plano
        from plano_porcionamento.planos p, agora
        where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
          and lower(trim(p.loc_ref)) = any(${refs})
          and exists (select 1 from plano_porcionamento.resumo r
                      where r.plano_id = p.plano_id and r.qtd_liberada > 0)
      union all
      select min(p.ano * 100 + p.mes), max(p.ano * 100 + p.mes), 'd'
        from plano_desperdicio.planos p, agora
        where p.is_last and p.deletado_em is null and p.ano * 100 + p.mes <= agora.mes
          and lower(trim(p.loc_ref)) = any(${refs})
          and exists (select 1 from plano_desperdicio.resumo r
                      where r.plano_id = p.plano_id and r.qtd_desperdicada > 0)
    `
  )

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
    rede: lerRede || (await ctx.empresaScope()).all,
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

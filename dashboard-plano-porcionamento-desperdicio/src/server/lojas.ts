import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// As lojas da barra de filtros e os meses com dado de cada plano.
//
// A LOJA É O NÚMERO antes do ponto no nome (`01.CB GOIANIA` → 1). As duas tabelas do DW
// (`planos_superset.fato_porcionamento_mat` e `fato_desperdicio_mat`) não têm o id da Empresa,
// e o mesmo número aparece com nomes diferentes de uma tabela para a outra (`46.CB SÃO JOSE DO
// RIO PRETO` × `46.CB SJRP`; `98. CB JOINVILLE`, com espaço). O cadastro de Empresas do portal
// usa o mesmo número no nome, e é por ele que se casa o acesso (conceito §4, como no Plano de
// Adega).
//
// Quem vê quais lojas:
//   - escopo total (`empresaScope().all`) ou a `.ler-rede`: todas as lojas do DW;
//   - os demais: as do DW cujo número está numa Empresa do escopo (`ctx.empresas()`).
// A `.ler-rede` é decidida aqui com `ctx.hasPermission`, e não pelo modo leitura do SDK
// (`requireOperacao(ref, { modo: 'leitura' })`), porque a chave do módulo é a Empresa, e o SDK
// ainda não tem o modo por Empresa: acompanhamento-consumo/docs/questionamentos-sdk/
// Q-03-leitura-da-rede-por-empresa.md (padrão 24). Trocar quando o SDK responder.
//
// O nome mostrado é o do cadastro (loja do escopo); fora dele, o do porcionamento e, se a loja
// só tem desperdício, o do desperdício. A região é a `regiao_cb` do DW (NCO, NE, SPC, SPISE,
// SUL) — a mesma do cadastro.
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
  /** Regional da rede (`regiao_cb`); vazio = não informada. */
  regiao: string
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
 * As lojas que o usuário pode consultar: `todas` (escopo total ou `.ler-rede`) ou os números
 * das Empresas do escopo, com o nome do cadastro.
 */
async function lojasDoAcesso(ctx: {
  empresaScope: () => Promise<{ all: boolean; empresaIds: number[] }>
  empresas: () => Promise<Array<{ id: number; nome: string; tipoRegistro?: string }>>
  hasPermission: (key: string) => Promise<boolean>
}): Promise<{ todas: boolean; doEscopo: Map<number, string> }> {
  const escopo = await ctx.empresaScope()
  const doEscopo = new Map<number, string>()
  for (const e of await ctx.empresas()) {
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

  const [lojasDw, mesesDw] = await Promise.all([
    consultar(
      'lojas do DW',
      () => sql<Array<{ loja: string; regiao: string | null; plano: 'p' | 'd' }>>`
        select loja, max(regiao_cb) as regiao, 'p' as plano
          from planos_superset.fato_porcionamento_mat group by loja
        union all
        select loja, max(regiao_cb) as regiao, 'd' as plano
          from planos_superset.fato_desperdicio_mat group by loja
      `
    ),
    consultar(
      'meses do DW',
      () => sql<Array<{ de: number; ate: number; plano: 'p' | 'd' }>>`
        select min(ano * 100 + mes) as de, max(ano * 100 + mes) as ate, 'p' as plano
          from planos_superset.fato_porcionamento_mat
        union all
        select min(ano * 100 + mes), max(ano * 100 + mes), 'd'
          from planos_superset.fato_desperdicio_mat
      `
    ),
  ])

  const porNumero = new Map<number, LojaDoPlano & { nomeP?: string; nomeD?: string }>()
  for (const l of lojasDw) {
    const n = numeroDaLoja(l.loja)
    if (n === null) continue
    const doAcesso = acesso.doEscopo.has(n)
    if (!acesso.todas && !doAcesso) continue
    const atual = porNumero.get(n) ?? {
      numero: n,
      nome: '',
      regiao: '',
      porcionamento: false,
      desperdicio: false,
      doAcesso,
    }
    if (l.plano === 'p') {
      atual.porcionamento = true
      atual.nomeP = l.loja.trim()
    } else {
      atual.desperdicio = true
      atual.nomeD = l.loja.trim()
    }
    if (!atual.regiao && l.regiao) atual.regiao = l.regiao.trim().toUpperCase()
    porNumero.set(n, atual)
  }

  const lojas: LojaDoPlano[] = [...porNumero.values()]
    .map(({ nomeP, nomeD, ...l }) => ({
      ...l,
      nome: acesso.doEscopo.get(l.numero) ?? nomeP ?? nomeD ?? String(l.numero),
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

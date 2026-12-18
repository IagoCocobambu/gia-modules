import { defineHandler, HttpError, sql } from '@gia-cb/sdk/server'

// As lojas da barra de filtros e os meses com dado de cada plano.
//
// Fonte: os schemas `plano_porcionamento` e `plano_desperdicio` do DW (pedido do usuário em
// 14/12/2026, no lugar das tabelas do `planos_superset`). Os planos (`planos`, versão `is_last`
// não excluída) trazem só o código da operação (`loc_ref`: `01 cb`, `17 vst`, `49 conc`).
//
// O plano casa com o portal pela OPERAÇÃO: o `loc_ref` inteiro tem de ser o `operacao_ref` de uma
// operação do cadastro. Nunca só pelo número (devolutivas do time do Portal GIA, 18/12/2026): ele
// se repete entre as redes, e a `01 cj loja` somaria na loja 01 do Coco Bambu. A LOJA DA TELA é a
// EMPRESA dessa operação, e a chave dela em todo o módulo é o id da Empresa: é o que junta o CB e o
// Vasto da mesma loja (`17 cb` e `17 vst`) sem juntar lojas de redes diferentes.
//
// Quem vê quais lojas: as operações do acesso da pessoa (`ctx.operacoes()`). Vale também no escopo
// total, em que a lista já é a das lojas do módulo. Não há visão da rede para quem não tem o acesso:
// saiu na 0.1.1, a pedido do time do Portal GIA, até o novo padrão das chaves de rede.
//
// Nome, região (`regiaoCb`: NCO, NE, SPC, SPISE, SUL) e estado (`endereco.uf`) vêm da Empresa da
// operação (`ctx.empresas()`).
//
// Os meses com dado vão até o mês atual: há planos criados para meses futuros.
//
// REGRA: handler auto-contido — só importa de @gia-cb/sdk/server. Os trechos `consultar` e
// `chaveDaRef` são os mesmos dos outros handlers.

interface Meses {
  de: string
  ate: string
}

interface LojaDoPlano {
  /** O id da Empresa no portal. É a chave da loja em todo o módulo. */
  id: number
  nome: string
  /** Regional da rede (`regiaoCb` do cadastro de Empresas); vazio = não informada. */
  regiao: string
  /** Sigla do estado (`endereco.uf` do cadastro); vazio = não informado. */
  uf: string
  /** Em quais planos a loja tem dado. */
  porcionamento: boolean
  desperdicio: boolean
  /** A loja de teste da tecnologia (operações `999 …`), fora do "Selecionar todas". */
  teste: boolean
}

interface Resposta {
  lojas: LojaDoPlano[]
  /** O primeiro e o último mês (`AAAA-MM`) com dado em cada plano; `null` sem dado. */
  meses: { porcionamento: Meses | null; desperdicio: Meses | null }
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

/** O código da loja como o SDK compara: sem espaço nas pontas e sem maiúsculas. */
const chaveDaRef = (ref: unknown): string =>
  String(ref ?? '')
    .trim()
    .toLowerCase()

export default defineHandler<Record<string, never>, Resposta>(async (ctx) => {
  await ctx.requirePermission(`${MODULO}.ler`)

  const lojasDw = await consultar(
    'lojas do DW',
    () => sql<Array<{ ref: string; plano: 'p' | 'd' }>>`
      select distinct lower(trim(loc_ref)) as ref, 'p' as plano
        from plano_porcionamento.planos where is_last and deletado_em is null
      union all
      select distinct lower(trim(loc_ref)), 'd'
        from plano_desperdicio.planos where is_last and deletado_em is null
    `
  )

  // Só as lojas do acesso, também no escopo total (conventions §16).
  const operacoes = new Map((await ctx.operacoes()).map((o) => [chaveDaRef(o.ref), o]))
  operacoes.delete('') // operação sem código não casa com plano sem loja
  const empresas = new Map((await ctx.empresas()).map((e) => [e.id, e]))
  const porEmpresa = new Map<number, LojaDoPlano>()
  for (const l of lojasDw) {
    const op = operacoes.get(l.ref)
    if (!op) continue
    const empresa = empresas.get(op.empresaId)
    const loja = porEmpresa.get(op.empresaId) ?? {
      id: op.empresaId,
      nome: (empresa?.nome ?? op.nome).trim(),
      regiao: (empresa?.regiaoCb ?? '').trim().toUpperCase(),
      uf: (empresa?.endereco?.uf ?? '').trim().toUpperCase(),
      porcionamento: false,
      desperdicio: false,
      teste: false,
    }
    if (l.plano === 'p') loja.porcionamento = true
    else loja.desperdicio = true
    if (/^999\b/.test(l.ref)) loja.teste = true
    porEmpresa.set(op.empresaId, loja)
  }
  // Pelo nome do cadastro (`01.CB …`, `02.CB …`): é a ordem das lojas em todas as telas.
  const lojas = [...porEmpresa.values()].sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })
  )

  // Os meses com dado das lojas que a pessoa vê.
  const refs = [...new Set(lojasDw.map((l) => l.ref))].filter((ref) => operacoes.has(ref))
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
  }
})

export const config = { secrets: ['GIA_SERVER_DATABASE_URL'] }

import { useMemo, useState } from 'react'
import { SegmentedControl } from '@gia-cb/ui'
import type { GrupoDaArvore } from '../arvore'
import type { Campo, MesDoPainel } from '../colunas-do-painel'
import type { Consulta, LojaNoMes } from '../types'
import { somar } from '../visao-geral'
import { formatMes } from '../helpers'
import { TabelaDoCartao } from './TabelaDoCartao'
import { TabelaEmArvore } from './TabelaEmArvore'

// A tabela dos cartões da Evolução (Pago × melhor preço da rede e Acima do melhor preço) em tela
// cheia, com o botão Geral | Por loja (pedido do usuário, 03/12/2026 — proposta A de
// docs/artefatos/pago-por-loja-propostas.html):
// - Geral (o padrão): um mês por linha, as lojas somadas — a tabela de antes;
// - Por loja: a árvore loja → mês (`TabelaEmArvore`). Uma linha por loja com o período, da que
//   pelo número da loja (01, 02, …; pedido do usuário, 03/12/2026); abrindo, os meses dela, com
//   as mesmas colunas. O mês da
//   comparação é o da própria loja (vazio se ela não tinha plano nele).

type Modo = 'geral' | 'loja'

/** Na árvore, a loja e o mês vão na 1ª coluna; a contagem de lojas não se aplica. */
const FORA_DA_ARVORE = new Set(['mes', 'lojas'])

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

const meses = (n: number) => `${n} ${n === 1 ? 'mês' : 'meses'}`

interface Props {
  campos: Campo<MesDoPainel>[]
  /** Os meses do período, as lojas somadas (Geral). */
  geral: MesDoPainel[]
  /** Cada loja em cada mês (o período e os meses da comparação). */
  lojas: LojaNoMes[]
  /** Os meses do período e os da comparação, alinhados. */
  mesesDoPeriodo: string[]
  mesesDaComparacao: string[]
  consulta: Consulta
  preencher: boolean
}

export function TabelaMesAMes({
  campos,
  geral,
  lojas,
  mesesDoPeriodo,
  mesesDaComparacao,
  consulta,
  preencher,
}: Props) {
  const [modo, setModo] = useState<Modo>('geral')

  const arvore = useMemo<GrupoDaArvore<MesDoPainel>[]>(() => {
    if (modo !== 'loja') return []
    const porLoja = new Map<string, LojaNoMes[]>()
    for (const l of lojas) {
      const lista = porLoja.get(l.loja)
      if (lista) lista.push(l)
      else porLoja.set(l.loja, [l])
    }
    const grupos = [...porLoja].flatMap(([loja, doLoja]) => {
      const tem = new Set(doLoja.map((l) => l.mes))
      const itens: MesDoPainel[] = mesesDoPeriodo
        .map((mes, k): MesDoPainel | null => {
          if (!tem.has(mes)) return null
          const comp = mesesDaComparacao[k] ?? null
          return {
            mes,
            totais: somar(doLoja, new Set([mes])),
            mesComparacao: comp,
            comparacao: comp && tem.has(comp) ? somar(doLoja, new Set([comp])) : null,
          }
        })
        .filter((m): m is MesDoPainel => m !== null)
      return itens.length ? [{ id: `loja:${loja}`, nome: loja, grupos: [], itens }] : []
    })
    // Pelo número da loja (01.CB GOIANIA primeiro); clicar no cabeçalho reordena.
    return grupos.sort(
      (a, b) => numeroDaLoja(a.nome) - numeroDaLoja(b.nome) || a.nome.localeCompare(b.nome, 'pt-BR')
    )
  }, [modo, lojas, mesesDoPeriodo, mesesDaComparacao])

  const camposDaArvore = useMemo(() => campos.filter((c) => !FORA_DA_ARVORE.has(c.id)), [campos])

  const botao = (
    <SegmentedControl<Modo>
      value={modo}
      onChange={setModo}
      ariaLabel="Mês a mês geral ou por loja"
      options={[
        { value: 'geral', label: 'Geral' },
        { value: 'loja', label: 'Por loja' },
      ]}
    />
  )

  return modo === 'geral' ? (
    <TabelaDoCartao
      campos={campos}
      dados={geral}
      nome="Mês a mês"
      contexto="pelo melhor preço = menor preço pago na rede pelo mesmo produto no mês × quantidade"
      countNoun="meses"
      busca="Buscar mês…"
      preencher={preencher}
      consulta={consulta}
      acoes={botao}
    />
  ) : (
    <TabelaEmArvore<MesDoPainel>
      grupos={arvore}
      campos={camposDaArvore}
      tituloNome="Loja / mês"
      nomeDoItem={(m) => formatMes(m.mes)}
      niveis={['Loja']}
      nome="Mês a mês por loja"
      contexto="pelo melhor preço = menor preço pago na rede pelo mesmo produto no mês × quantidade · a linha da loja soma os meses dela"
      busca="Buscar loja ou mês…"
      preencher={preencher}
      consulta={consulta}
      acoes={botao}
      largura={300}
      contagem={meses}
      colunaDoItem="Mês"
    />
  )
}

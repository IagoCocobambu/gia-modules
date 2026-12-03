import { useMemo, useState } from 'react'
import { SearchableSelect } from '@gia-cb/ui'
import { useGraficoLojas, useItemMeses } from '../api/plano-preco'
import { camposMesAMes, type LinhaItemMes, type LinhaLojaMes } from '../colunas-do-painel'
import { COR } from '../graficos'
import { formatMes, formatMoeda, formatPercentual, formatUnidade } from '../helpers'
import type { Consulta, VisaoGeralResposta } from '../types'
import { CartaoPainel } from './CartaoPainel'
import { LegendaDeSeries } from './graficos/ColunasAgrupadas'
import { LinhasNoTempo } from './graficos/LinhasNoTempo'
import { MensagemErro } from './MensagemErro'
import { TabelaDoCartao } from './TabelaDoCartao'

// Cartão "Preço do item mês a mês" do painel (docs/conceito.md §22.1, 03/12/2026): o que eram o
// Plano Individual (cada item em cada mês), o Gráfico Comparativo (Meses) com um item e a
// Tabela Comparativa (preço atual e variação). Na página: o item escolhido, com o preço médio
// pago pelas operações escolhidas em cada mês (pago ÷ quantidade) e, tracejado, o menor preço
// pago na REDE no mês; no subtítulo, o preço atual (último mês com compra), a variação do
// primeiro ao último mês e o preço médio da rede no período.
// Expandido: cada loja escolhida em cada mês do item (handler `item-meses`, pedido só com o
// cartão aberto); em "Todos os itens", cada item em cada mês — sem gráfico, porque somaria kg
// com litros e unidades.
//
// Dados do `visao-geral` (`itensNoMes`, `itensNaRede`) e, para a média da rede no período, do
// `grafico-lojas` (o mesmo cache do cartão Preço do item nas lojas).

const TODOS = '__todos'

/** `2026-01` → `jan/26`. */
function mesCurto(m: string): string {
  const [ano, mes] = m.split('-')
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${nomes[Number(mes) - 1] ?? mes}/${(ano ?? '').slice(2)}`
}

const normal = (t: string) => t.replace(/\s+/g, ' ').trim()

interface Props {
  consulta: Consulta
  dados: VisaoGeralResposta
  /** Os meses do período com plano, em ordem (o eixo do gráfico). */
  meses: string[]
  /** O item que abre escolhido (o de maior gasto a mais). */
  itemInicial: string | null
  compacto: boolean
  tourId?: string
}

export function CartaoItemMesAMes({
  consulta,
  dados,
  meses,
  itemInicial,
  compacto,
  tourId,
}: Props) {
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [cheia, setCheia] = useState(false)
  const graficoLojas = useGraficoLojas(consulta)

  const itens = useMemo(
    () => [...dados.itens].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [dados.itens]
  )
  const inicial = itens.find((i) => i.nome === itemInicial)?.nome ?? itens[0]?.nome
  const chave = escolhido ?? inicial ?? TODOS
  const item = chave === TODOS ? null : chave
  const doItem = itens.find((i) => i.nome === item) ?? null
  const un = formatUnidade(doItem?.medida ?? '')
  const porUn = un ? `/${un}` : ''

  // O mês a mês do item escolhido, nas operações escolhidas e na rede.
  const serie = useMemo(() => {
    if (!item) return null
    const pago = new Map<string, { pago: number; quantidade: number }>()
    for (const l of dados.itensNoMes) if (l.item === item) pago.set(l.mes, l)
    const rede = new Map(dados.itensNaRede.filter((l) => l.item === item).map((l) => [l.mes, l]))
    const medio = meses.map((m) => {
      const v = pago.get(m)
      return v && v.quantidade > 0 ? v.pago / v.quantidade : null
    })
    const menor = meses.map((m) => rede.get(m)?.menor ?? null)
    const comCompra = meses
      .map((m, k) => ({ mes: m, preco: medio[k] }))
      .filter((x) => x.preco !== null)
    const primeiro = comCompra[0] ?? null
    const ultimo = comCompra.at(-1) ?? null
    return { medio, menor, primeiro, ultimo }
  }, [item, dados.itensNoMes, dados.itensNaRede, meses])

  const mediaRede = useMemo(() => {
    if (!item) return null
    const g = graficoLojas.data?.itens.find((i) => normal(i.descricao) === normal(item))
    return g && g.mediaRede > 0 ? g.mediaRede : null
  }, [item, graficoLojas.data])

  // Todos os itens: cada item em cada mês do período.
  const linhasDosItens = useMemo<LinhaItemMes[]>(() => {
    if (item) return []
    const info = new Map(dados.itens.map((i) => [i.nome, i]))
    const rede = new Map(dados.itensNaRede.map((l) => [`${l.item}|${l.mes}`, l]))
    return dados.itensNoMes
      .filter((l) => l.mes >= consulta.de && l.mes <= consulta.ate)
      .map((l) => {
        const r = rede.get(`${l.item}|${l.mes}`)
        const i = info.get(l.item)
        return {
          item: l.item,
          categoria: i?.categoria ?? '',
          medida: i?.medida ?? '',
          mes: l.mes,
          pago: l.pago,
          pelo: l.pelo,
          quantidade: l.quantidade,
          menorRede: r?.menor ?? null,
          medioRede: r?.medio ?? null,
        }
      })
      .sort((a, b) => a.item.localeCompare(b.item, 'pt-BR') || a.mes.localeCompare(b.mes))
  }, [item, dados, consulta.de, consulta.ate])

  // Com o item: cada loja escolhida em cada mês (só com o cartão aberto).
  const lojasDoItem = useItemMeses(consulta, cheia && item ? item : null)

  const opcoes = useMemo(
    () => [
      { value: TODOS, label: 'Todos os itens' },
      ...itens.map((i) => ({ value: i.nome, label: i.nome, description: i.categoria })),
    ],
    [itens]
  )
  const campos = useMemo(() => camposMesAMes(item !== null), [item])

  const resumo = serie
    ? [
        serie.ultimo &&
          `Preço atual ${formatMoeda(serie.ultimo.preco ?? 0)}${porUn} (${formatMes(serie.ultimo.mes)})`,
        serie.primeiro &&
          serie.ultimo &&
          serie.ultimo.mes > serie.primeiro.mes &&
          (serie.primeiro.preco ?? 0) > 0 &&
          `${(serie.ultimo.preco ?? 0) >= (serie.primeiro.preco ?? 0) ? '+' : ''}${formatPercentual((serie.ultimo.preco ?? 0) / (serie.primeiro.preco ?? 1) - 1)} desde ${formatMes(serie.primeiro.mes)}`,
        mediaRede !== null && `preço médio da rede ${formatMoeda(mediaRede)}${porUn}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <CartaoPainel
      titulo="Preço do item mês a mês"
      descricao={
        item
          ? `Preço médio pago pelas operações escolhidas em cada mês (pago ÷ quantidade) e, tracejado, o menor preço pago na rede no mês.${resumo ? ` ${resumo}.` : ''}`
          : 'Escolha um item para ver o gráfico (somar itens de unidades diferentes não faz sentido). Expandido: cada item em cada mês, com o preço médio, o menor preço da rede, a quantidade e o pago.'
      }
      acao={
        <div className="w-full min-w-0 sm:w-72">
          <SearchableSelect<string>
            options={opcoes}
            value={chave}
            onChange={(v) => setEscolhido(v)}
            placeholder="Escolha o item"
            searchPlaceholder="Buscar item…"
            disabled={itens.length === 0}
            triggerProps={{ 'aria-label': 'Item do mês a mês' }}
          />
        </div>
      }
      compacto={compacto}
      tourId={tourId}
      cheia={cheia}
      onCheiaChange={setCheia}
      grafico={(emTelaCheia) =>
        serie ? (
          <>
            <LegendaDeSeries
              series={[
                { id: 'medio', nome: 'Preço médio pago', cor: COR.serie },
                { id: 'menor', nome: 'Menor preço da rede', cor: COR.apagada, tracejada: true },
              ]}
            />
            <LinhasNoTempo
              meses={meses.map((m) => ({ rotulo: mesCurto(m), noPeriodo: false }))}
              series={[
                { id: 'medio', nome: 'Preço médio pago', valores: serie.medio },
                { id: 'menor', nome: 'Menor preço da rede', valores: serie.menor },
              ]}
              formatar={(v) => (v === null ? '—' : `${formatMoeda(v)}${porUn}`)}
              altura={emTelaCheia ? 180 : 240}
            />
          </>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {linhasDosItens.length.toLocaleString('pt-BR')} combinações de item e mês — expanda o
            cartão para ver a tabela.
          </p>
        )
      }
      tabela={({ preencher }) =>
        item && lojasDoItem.error ? (
          <div className="flex justify-center py-6">
            <MensagemErro
              erro={lojasDoItem.error}
              origem="Preço do item mês a mês"
              onTentarDeNovo={() => void lojasDoItem.refetch()}
            />
          </div>
        ) : (
          <TabelaDoCartao<LinhaItemMes | LinhaLojaMes>
            key={chave}
            campos={campos}
            dados={item ? (lojasDoItem.data?.lojas ?? []) : linhasDosItens}
            carregando={item !== null && lojasDoItem.isLoading}
            nome={item ? `Mês a mês - ${item}` : 'Itens mês a mês'}
            contexto="preço médio = pago ÷ quantidade · menor e preço médio da rede = todas as lojas no mês"
            countNoun="linhas"
            busca={item ? 'Buscar loja ou mês…' : 'Buscar item ou mês…'}
            preencher={preencher}
            consulta={consulta}
          />
        )
      }
    />
  )
}

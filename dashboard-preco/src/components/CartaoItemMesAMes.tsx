import { useMemo, useState } from 'react'
import { SearchableSelect, SegmentedControl } from '@gia-cb/ui'
import { useGraficoLojas, useItemMeses } from '../api/dashboard-preco'
import { porCategoria } from '../arvore'
import {
  camposMesAMes,
  camposMesesDoItem,
  type ItemMesAMes,
  type LinhaLojaMes,
  type MedidaDoMes,
} from '../colunas-do-painel'
import { COR } from '../graficos'
import { formatMes, formatMoeda, formatPercentual, formatUnidade } from '../helpers'
import { lerEscolha, opcoesPorCategoria, TODOS } from '../seletor-por-categoria'
import type { Consulta, VisaoGeralResposta } from '../types'
import { CartaoPainel } from './CartaoPainel'
import { LegendaDeSeries } from './graficos/ColunasAgrupadas'
import { LinhasNoTempo } from './graficos/LinhasNoTempo'
import { MensagemErro } from './MensagemErro'
import { TabelaDoCartao } from './TabelaDoCartao'
import { TabelaEmArvore } from './TabelaEmArvore'

// Cartão "Preço do item mês a mês" do painel (docs/conceito.md §22.1, 03/12/2026): o que eram o
// Plano Individual (cada item em cada mês), o Gráfico Comparativo (Meses) com um item e a
// Tabela Comparativa (preço atual e variação). Na página: o item escolhido, com o preço médio
// pago pelas operações escolhidas em cada mês (pago ÷ quantidade) e, tracejado, o menor preço
// pago na REDE no mês; no subtítulo, o preço atual (último mês com compra), a variação do
// primeiro ao último mês e o preço médio da rede no período.
// Expandido: cada loja escolhida em cada mês do item (handler `item-meses`, pedido só com o
// cartão aberto).
//
// Abre em "Todos os itens" (pedido do usuário, 03/12/2026). Em Todos os itens ou numa categoria
// (o seletor lista as categorias e, embaixo de cada uma, os itens), o gráfico é o % pago acima
// do melhor preço da rede em cada mês (preço não se soma entre itens de unidades diferentes) e a
// tabela é a árvore categoria → item, com um mês por coluna e a medida escolhida (preço médio,
// % acima, pago ou quantidade) — o desenho da árvore por categoria das abas antigas.
//
// Dados do `visao-geral` (`itensNoMes`, `itensNaRede`) e, para a média da rede no período, do
// `grafico-lojas` (o mesmo cache do cartão Preço do item nas lojas).

const MEDIDAS: { value: MedidaDoMes; label: string }[] = [
  { value: 'preco', label: 'Preço médio' },
  { value: 'acima', label: '% acima' },
  { value: 'pago', label: 'Pago' },
  { value: 'quantidade', label: 'Quantidade' },
]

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
  compacto: boolean
  tourId?: string
}

export function CartaoItemMesAMes({ consulta, dados, meses, compacto, tourId }: Props) {
  const [chave, setChave] = useState<string>(TODOS)
  const [cheia, setCheia] = useState(false)
  const [medida, setMedida] = useState<MedidaDoMes>('preco')
  const graficoLojas = useGraficoLojas(consulta)

  const itens = useMemo(
    () => [...dados.itens].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [dados.itens]
  )
  const escolha = lerEscolha(chave)
  const item = escolha.tipo === 'item' ? escolha.valor : null
  const categoria = escolha.tipo === 'categoria' ? escolha.nome : null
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

  // Todos os itens ou a categoria: cada item com os meses do período (a árvore da tabela).
  const itensComMeses = useMemo<ItemMesAMes[]>(() => {
    if (item) return []
    const porItem = new Map<string, ItemMesAMes>()
    for (const i of dados.itens)
      if (!categoria || i.categoria === categoria)
        porItem.set(i.nome, {
          nome: i.nome,
          categoria: i.categoria,
          medida: i.medida,
          indice: i.indice,
          meses: {},
          periodo: { pago: 0, pelo: 0, quantidade: 0 },
        })
    for (const l of dados.itensNoMes) {
      const i = porItem.get(l.item)
      if (!i || l.mes < consulta.de || l.mes > consulta.ate) continue
      i.meses[l.mes] = { pago: l.pago, pelo: l.pelo, quantidade: l.quantidade }
      i.periodo.pago += l.pago
      i.periodo.pelo += l.pelo
      i.periodo.quantidade += l.quantidade
    }
    return [...porItem.values()].filter((i) => i.periodo.pago > 0 || i.periodo.quantidade > 0)
  }, [item, categoria, dados, consulta.de, consulta.ate])

  const arvore = useMemo(
    () =>
      porCategoria(
        itensComMeses,
        (i) => i.categoria,
        (i) => i.indice
      ),
    [itensComMeses]
  )

  // O gráfico de Todos os itens / da categoria: o % pago acima do melhor preço em cada mês.
  const acimaPorMes = useMemo(
    () =>
      meses.map((m) => {
        let pago = 0
        let pelo = 0
        for (const i of itensComMeses) {
          pago += i.meses[m]?.pago ?? 0
          pelo += i.meses[m]?.pelo ?? 0
        }
        return pelo > 0 ? pago / pelo - 1 : null
      }),
    [meses, itensComMeses]
  )

  // Com o item: cada loja escolhida em cada mês (só com o cartão aberto).
  const lojasDoItem = useItemMeses(consulta, cheia && item ? item : null)

  const opcoes = useMemo(
    () =>
      opcoesPorCategoria(
        itens.map((i) => ({
          valor: i.nome,
          nome: i.nome,
          categoria: i.categoria,
          indice: i.indice,
        }))
      ),
    [itens]
  )
  const campos = useMemo(() => camposMesAMes(), [])
  const camposDaArvore = useMemo(() => camposMesesDoItem(meses, medida), [meses, medida])
  const escopo = categoria ? `a categoria ${categoria}` : 'todos os itens'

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
          : `Quanto se pagou acima do melhor preço da rede em cada mês, em ${escopo} (pago ÷ as mesmas compras pelo menor preço − 1). Escolha um item para ver o preço dele. Expandido: ${categoria ? 'os itens da categoria' : 'as categorias'}, com um mês por coluna.`
      }
      acao={
        <div className="w-full min-w-0 sm:w-72">
          <SearchableSelect<string>
            options={opcoes}
            value={chave}
            onChange={(v) => setChave(v)}
            placeholder="Escolha o item"
            searchPlaceholder="Buscar categoria ou item…"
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
          <>
            <LegendaDeSeries
              series={[{ id: 'acima', nome: 'Acima do melhor preço', cor: COR.serie }]}
            />
            <LinhasNoTempo
              meses={meses.map((m) => ({ rotulo: mesCurto(m), noPeriodo: false }))}
              series={[{ id: 'acima', nome: 'Acima do melhor preço', valores: acimaPorMes }]}
              formatar={(v) => (v === null ? '—' : formatPercentual(v))}
              altura={emTelaCheia ? 180 : 240}
            />
          </>
        )
      }
      tabela={({ preencher }) =>
        !item ? (
          <TabelaEmArvore<ItemMesAMes>
            key={chave}
            grupos={arvore}
            campos={camposDaArvore}
            tituloNome="Categoria / item"
            nomeDoItem={(i) => i.nome}
            niveis={['Categoria']}
            abertosDeInicio={categoria ? arvore.map((g) => g.id) : undefined}
            nome={categoria ? `Mês a mês - ${categoria}` : 'Itens mês a mês'}
            contexto={`${MEDIDAS.find((m) => m.value === medida)?.label ?? ''} por mês · preço médio = pago ÷ quantidade · % acima = pago ÷ as mesmas compras pelo menor preço da rede − 1`}
            busca="Buscar categoria ou item…"
            preencher={preencher}
            consulta={consulta}
            acoes={
              <SegmentedControl<MedidaDoMes>
                value={medida}
                onChange={setMedida}
                ariaLabel="Medida dos meses"
                options={MEDIDAS}
              />
            }
          />
        ) : lojasDoItem.error ? (
          <div className="flex justify-center py-6">
            <MensagemErro
              erro={lojasDoItem.error}
              origem="Preço do item mês a mês"
              onTentarDeNovo={() => void lojasDoItem.refetch()}
            />
          </div>
        ) : (
          <TabelaDoCartao<LinhaLojaMes>
            key={chave}
            campos={campos}
            dados={lojasDoItem.data?.lojas ?? []}
            carregando={lojasDoItem.isLoading}
            nome={`Mês a mês - ${item}`}
            contexto="preço médio = pago ÷ quantidade · menor e preço médio da rede = todas as lojas no mês"
            countNoun="linhas"
            busca="Buscar loja ou mês…"
            preencher={preencher}
            consulta={consulta}
          />
        )
      }
    />
  )
}

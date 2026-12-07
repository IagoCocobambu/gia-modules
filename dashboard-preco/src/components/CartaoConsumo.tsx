import { useMemo, useState } from 'react'
import { SearchableSelect, Skeleton } from '@gia-cb/ui'
import { useConsumo } from '../api/dashboard-preco'
import { camposConsumo, type LinhaConsumo } from '../colunas-do-painel'
import { formatConsumo, formatMoedaCurta, formatQuantidade, formatUnidade } from '../helpers'
import { opcoesDosItens } from '../seletor-por-categoria'
import type { Consulta } from '../types'
import { CartaoPainel } from './CartaoPainel'
import { BarrasRanking, type ItemRanking } from './graficos/BarrasRanking'
import { MensagemErro } from './MensagemErro'
import { TabelaDoCartao } from './TabelaDoCartao'

// Cartão "Consumo" do painel (docs/conceito.md §22.1): o que era a Análise de Consumo (§15). Na
// página: o item escolhido e o ranking das lojas pelo CONSUMO POR R$ 1 MI FATURADO (quantidade ÷
// faturamento da loja × 1.000.000 — A2), com a régua na média das operações escolhidas (a soma
// das quantidades ÷ a soma dos faturamentos das lojas que consumiram o item). Expandido: as
// lojas do item.
//
// Sempre UM item (pedido do usuário, 07/12/2026): o seletor lista só os itens, sem "Todos os
// itens" nem categorias — somar kg com litros e unidades não faz sentido. Abre no item que mais
// lojas consumiram.
//
// Dados do `consumo` (A1–A4): só os itens que a loja consumiu; loja sem faturamento no DW fica
// com o consumo vazio e fora do ranking.

const numeroDaLoja = (loja: string) =>
  Number(/^\s*(\d+)/.exec(loja)?.[1] ?? Number.POSITIVE_INFINITY)

interface Props {
  consulta: Consulta
  compacto: boolean
  tourId?: string
}

export function CartaoConsumo({ consulta, compacto, tourId }: Props) {
  const q = useConsumo(consulta)
  const [escolhido, setEscolhido] = useState<string | null>(null)

  // Cada loja em cada item, as lojas pelo número e os itens na ordem do plano.
  const todasAsLinhas = useMemo(() => {
    const out: LinhaConsumo[] = []
    for (const l of q.data?.lojas ?? [])
      for (const i of l.itens)
        out.push({
          loja: l.loja,
          item: i.descricao,
          categoria: i.categoriaNome,
          indice: i.indice,
          medida: i.medida,
          quantidade: i.quantidade,
          faturamento: l.faturamento,
          porMilhao:
            l.faturamento !== null && l.faturamento > 0
              ? (i.quantidade / l.faturamento) * 1_000_000
              : null,
        })
    return out.sort(
      (a, b) =>
        numeroDaLoja(a.loja) - numeroDaLoja(b.loja) ||
        a.loja.localeCompare(b.loja, 'pt-BR') ||
        a.item.localeCompare(b.item, 'pt-BR')
    )
  }, [q.data])

  // Os itens, com a unidade e quantas lojas consumiram cada um.
  const itens = useMemo(() => {
    const porNome = new Map<
      string,
      { medida: string; categoria: string; indice: string; lojas: number }
    >()
    for (const l of todasAsLinhas) {
      const i = porNome.get(l.item)
      if (i) i.lojas++
      else
        porNome.set(l.item, {
          medida: l.medida,
          categoria: l.categoria,
          indice: l.indice,
          lojas: 1,
        })
    }
    return [...porNome].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [todasAsLinhas])

  // Abre no item que mais lojas consumiram (empate: o primeiro pelo nome).
  const itemPadrao = useMemo(
    () =>
      itens.reduce<(typeof itens)[number] | null>(
        (m, i) => (!m || i[1].lojas > m[1].lojas ? i : m),
        null
      )?.[0] ?? null,
    [itens]
  )
  const item =
    escolhido !== null && itens.some(([nome]) => nome === escolhido) ? escolhido : itemPadrao
  const medida = itens.find(([nome]) => nome === item)?.[1].medida ?? ''
  const un = formatUnidade(medida)

  const linhasDoItem = useMemo(
    () =>
      item
        ? todasAsLinhas
            .filter((l) => l.item === item)
            .sort((a, b) => (b.porMilhao ?? -1) - (a.porMilhao ?? -1))
        : [],
    [item, todasAsLinhas]
  )

  const { ranking, referencia } = useMemo(() => {
    const comFat = linhasDoItem.filter((l) => l.porMilhao !== null)
    const qtd = comFat.reduce((s, l) => s + l.quantidade, 0)
    const fat = comFat.reduce((s, l) => s + (l.faturamento ?? 0), 0)
    const ranking: ItemRanking[] = comFat.map((l) => ({
      chave: l.loja,
      rotulo: l.loja,
      valor: l.porMilhao,
      valorFormatado: `${formatConsumo(l.porMilhao ?? 0)}${un ? ` ${un}` : ''}`,
      detalhe: `${formatQuantidade(l.quantidade)}${un ? ` ${un}` : ''} · faturamento ${formatMoedaCurta(l.faturamento ?? 0)}`,
    }))
    return { ranking, referencia: fat > 0 ? (qtd / fat) * 1_000_000 : null }
  }, [linhasDoItem, un])

  const opcoes = useMemo(
    () =>
      opcoesDosItens(
        itens.map(([nome, i]) => ({ valor: nome, nome, categoria: i.categoria, indice: i.indice }))
      ),
    [itens]
  )
  const campos = useMemo(() => camposConsumo(false), [])

  return (
    <CartaoPainel
      titulo="Consumo"
      descricao="Quanto cada loja consumiu do item para cada R$ 1 milhão que faturou no período (quantidade ÷ faturamento × 1.000.000). A régua é a das operações escolhidas."
      acao={
        <div className="w-full min-w-0 sm:w-72">
          <SearchableSelect<string>
            options={opcoes}
            value={item}
            onChange={(v) => setEscolhido(v)}
            placeholder="Escolha o item"
            searchPlaceholder="Buscar item ou categoria…"
            disabled={itens.length === 0}
            triggerProps={{ 'aria-label': 'Item do consumo' }}
          />
        </div>
      }
      compacto={compacto}
      tourId={tourId}
      grafico={(cheia) =>
        q.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : q.error ? (
          <div className="flex justify-center py-6">
            <MensagemErro erro={q.error} origem="Consumo" onTentarDeNovo={() => void q.refetch()} />
          </div>
        ) : item ? (
          <BarrasRanking
            itens={ranking}
            referencia={referencia}
            referenciaFormatada={
              referencia === null ? undefined : `${formatConsumo(referencia)}${un ? ` ${un}` : ''}`
            }
            rotuloReferencia="operações escolhidas"
            substantivoPlural="lojas"
            porPagina={cheia && !compacto ? 5 : 10}
          />
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum item consumido no período.
          </p>
        )
      }
      tabela={
        q.data && item
          ? ({ preencher }) => (
              <TabelaDoCartao<LinhaConsumo>
                key={item}
                campos={campos}
                dados={linhasDoItem}
                nome={`Consumo - ${item}`}
                contexto="consumo por R$ 1 mi faturado = quantidade ÷ faturamento da loja no período × 1.000.000"
                countNoun="lojas"
                busca="Buscar loja…"
                preencher={preencher}
                consulta={consulta}
              />
            )
          : undefined
      }
    />
  )
}

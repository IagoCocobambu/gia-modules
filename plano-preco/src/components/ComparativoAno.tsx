import { type ReactNode, useCallback, useMemo } from 'react'
import { ArrowDown, ArrowUp, Tags, TriangleAlert, Trophy } from 'lucide-react'
import { DataReport, EmptyState, StatCard, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarComparativoAno } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMes,
  formatMoeda,
  formatMoedaInteira,
  formatPeriodo,
  formatQuantidade,
  formatUnidade,
} from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type {
  ComparativoResposta,
  Consulta,
  ItemComparativo,
  MedidaComparativo,
  ValoresDoPeriodo,
} from '../types'
import { BotaoCategorias, CartaoCategoria, CelulaItem } from './PecasDaArvore'
import { SeloMarca } from './SeloMarca'

// Plano Comparativo, sub-aba Ano — proposta B de docs/artefatos/comparativo-propostas.html
// (usuário, 30/11/2026), docs/conceito.md §13:
// - a tabela (DataReport em árvore, como nas outras abas) mostra as TRÊS medidas lado a lado,
//   em grupos de colunas (Total gasto, Preço médio, Quantidade), cada uma com o ano anterior,
//   o atual e a variação (C1, C7) — sem seletor de medida (usuário, 30/11/2026: “é um
//   comparativo, melhor direto na tabela”);
// - o painel ao lado mostra a MELHOR e a PIOR loja e mês: o menor e o maior preço pago no
//   período, entre TODOS os itens das operações escolhidas, com o item e a unidade — sem
//   escolher item (usuário, 30/11/2026, como o quadro do painel; C5 revista). O painel fica
//   ao lado da tabela com a área larga (usuário, 30/11/2026); com a área estreita, numa faixa
//   acima dela.

type Linha = LinhaDe<ItemComparativo>

const MEDIDAS: { id: MedidaComparativo; titulo: string }[] = [
  { id: 'total', titulo: 'Total gasto' },
  { id: 'preco', titulo: 'Preço médio' },
  { id: 'quantidade', titulo: 'Quantidade' },
]

type Coluna = 'anterior' | 'atual' | 'variacao'

/** O período no cabeçalho, curto: o ano (`2026`) ou, se cruza o ano, `11/25–02/26`. */
function periodoCurto(p: { de: string; ate: string } | null | undefined, padrao: string) {
  if (!p) return padrao
  if (p.de.slice(0, 4) === p.ate.slice(0, 4)) return p.de.slice(0, 4)
  const mmaa = (m: string) => `${m.slice(5, 7)}/${m.slice(2, 4)}`
  return `${mmaa(p.de)}–${mmaa(p.ate)}`
}

/** O valor de uma medida numa coluna (ano anterior, atual ou variação). */
function valorNaColuna(i: ItemComparativo, medida: MedidaComparativo, coluna: Coluna) {
  if (coluna === 'variacao') return variacao(valorDe(i.anterior, medida), valorDe(i.atual, medida))
  return valorDe(i[coluna], medida)
}

const vazio = <span className="text-muted-foreground">—</span>

function valorDe(v: ValoresDoPeriodo, medida: MedidaComparativo): number | null {
  if (medida === 'preco') return v.preco
  if (medida === 'quantidade') return v.preco === null && v.quantidade === 0 ? null : v.quantidade
  return v.preco === null && v.total === 0 ? null : v.total
}

/** Variação do anterior para o atual (fração); `null` sem base. */
function variacao(anterior: number | null, atual: number | null): number | null {
  if (anterior === null || atual === null || anterior === 0) return null
  return atual / anterior - 1
}

function Valor({ v, medida, un }: { v: number | null; medida: MedidaComparativo; un: string }) {
  if (v === null) return vazio
  if (medida === 'preco')
    return <span className="whitespace-nowrap tabular-nums">{formatMoeda(v)}</span>
  if (medida === 'quantidade')
    return (
      <span className="whitespace-nowrap tabular-nums">
        {formatQuantidade(v)}
        {un && <span className="ml-1 text-xs text-muted-foreground">{un}</span>}
      </span>
    )
  return <span className="whitespace-nowrap tabular-nums">{formatMoedaInteira(v)}</span>
}

/** A variação com a seta; no preço, subir é alerta e cair é bom. */
function Variacao({ v, medida }: { v: number | null; medida: MedidaComparativo }) {
  if (v === null) return vazio
  const sobe = v > 0
  const Icone = sobe ? ArrowUp : ArrowDown
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 whitespace-nowrap tabular-nums',
        medida === 'preco' ? (sobe ? 'text-warning' : 'text-success') : 'text-muted-foreground'
      )}
    >
      <Icone className="h-3.5 w-3.5" />
      {Math.abs(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
    </span>
  )
}

/** Soma do total gasto da categoria num período (só a medida Total gasto tem soma). */
function somaTotal(c: { itens: ItemComparativo[] }, periodo: 'atual' | 'anterior'): number {
  return c.itens.reduce((s, i) => s + i[periodo].total, 0)
}

interface Props {
  consulta: Consulta
  dados: ComparativoResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** Área estreita: o painel sai do lado e vai para uma faixa acima da tabela. */
  estreito: boolean
  /** As sub-abas Ano/Loja, coladas no alto da tabela. */
  abas?: ReactNode
  comTour: boolean
}

export function ComparativoAno({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  estreito,
  abas,
  comTour,
}: Props) {
  // O painel ao lado só com a área larga; senão, numa faixa acima da tabela (e, no celular,
  // um embaixo do outro).
  const lateral = !compacto && !estreito
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  // Ordenar: as colunas são `<medida>-<coluna>` (ex.: `preco-variacao`).
  const valor = useCallback((i: ItemComparativo, id: string): number | string | null => {
    if (id === 'marca') return i.marca
    const [medida, coluna] = id.split('-') as [MedidaComparativo, Coluna]
    return coluna ? valorNaColuna(i, medida, coluna) : null
  }, [])
  const arvore = useArvore(itens, valor)

  // A melhor e a pior loja e mês: o menor e o maior preço pago entre todos os itens (só os
  // preços > 0; empate → a loja em ordem alfabética). Os itens já vêm só das operações
  // escolhidas (o handler filtra).
  const extremos = useMemo(() => {
    let melhor: ItemComparativo | null = null
    let pior: ItemComparativo | null = null
    for (const i of itens) {
      if (i.melhor === null || i.pior === null) continue
      if (
        !melhor ||
        i.melhor < melhor.melhor! ||
        (i.melhor === melhor.melhor && (i.lojaMelhor ?? '') < (melhor.lojaMelhor ?? ''))
      )
        melhor = i
      if (
        !pior ||
        i.pior > pior.pior! ||
        (i.pior === pior.pior && (i.lojaPior ?? '') < (pior.lojaPior ?? ''))
      )
        pior = i
    }
    return { melhor, pior }
  }, [itens])

  const atual = dados?.atual
  const anterior = dados?.anterior
  const tituloAtual = atual ? formatPeriodo(atual.de, atual.ate) : 'Período'

  const curtoAnterior = periodoCurto(anterior, 'Anterior')
  const curtoAtual = periodoCurto(atual, 'Atual')
  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const daMedida = (medida: MedidaComparativo, coluna: Coluna): ColumnDef<Linha, unknown> => ({
      id: `${medida}-${coluna}`,
      header: coluna === 'variacao' ? 'Var.' : coluna === 'atual' ? curtoAtual : curtoAnterior,
      accessorFn: (l) =>
        l.tipo === 'item'
          ? valorNaColuna(l.item, medida, coluna)
          : medida !== 'total'
            ? null
            : coluna === 'variacao'
              ? variacao(somaTotal(l.categoria, 'anterior'), somaTotal(l.categoria, 'atual'))
              : somaTotal(l.categoria, coluna),
      meta: {
        mobile: 'detail',
        calculadora:
          coluna === 'variacao' ? 'percentual' : medida === 'quantidade' ? 'numero' : 'moeda',
      },
      cell: ({ row, getValue }) => {
        const l = row.original
        const v = getValue() as number | null
        if (l.tipo === 'categoria' && medida !== 'total') return null
        if (coluna === 'variacao')
          return (
            <span className="block text-right">
              <Variacao v={v} medida={medida} />
            </span>
          )
        if (l.tipo === 'categoria')
          return (
            <span className="block whitespace-nowrap text-right font-semibold tabular-nums">
              {formatMoedaInteira(v ?? 0)}
            </span>
          )
        return (
          <span className={cn('block text-right', coluna === 'atual' && 'font-semibold')}>
            <Valor v={v} medida={medida} un={formatUnidade(l.item.medida)} />
          </span>
        )
      },
    })
    return [
      {
        id: 'item',
        header: 'Item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 300,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => <CelulaItem linha={row.original} onAlternar={arvore.alternar} />,
      },
      {
        id: 'marca',
        header: 'Marca',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.marca : null),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="flex justify-center">
              <SeloMarca marca={row.original.item.marca} />
            </span>
          ) : null,
      },
      // Uma coluna de grupo por medida: ano anterior, atual e variação.
      ...MEDIDAS.map<ColumnDef<Linha, unknown>>((m) => ({
        id: m.id,
        header: m.titulo,
        columns: [daMedida(m.id, 'anterior'), daMedida(m.id, 'atual'), daMedida(m.id, 'variacao')],
      })),
    ]
  }, [arvore.alternar, curtoAnterior, curtoAtual])

  const exportar = async (visiveis: Linha[]) => {
    const lista = itensDasLinhas(visiveis)
    if (lista.length === 0 || !dados) {
      toast.error('Nenhum item para exportar.')
      return
    }
    try {
      await exportarComparativoAno(lista, dados, consulta, itens.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel do comparativo por ano:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  /** O item e a unidade do preço, abaixo do cartão. */
  const doItem = (i: ItemComparativo) => {
    const un = formatUnidade(i.medida)
    return (
      <p className="-mt-1 truncate px-1 text-xs text-muted-foreground">
        {i.descricao}
        {un ? ` · preço por ${un}` : ''}
      </p>
    )
  }
  const { melhor, pior } = extremos
  const painel = (
    <aside
      className={cn(
        'shrink-0 gap-3 rounded-lg border border-border bg-surface p-3',
        lateral
          ? 'mt-6 flex w-80 flex-col self-start' // mt-6: alinha com a tabela, abaixo das sub-abas
          : compacto
            ? 'flex flex-col'
            : 'grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,1fr)] items-start'
      )}
      data-tour={comTour ? 'plano-preco-comparativo-painel' : undefined}
    >
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-foreground">Melhor e pior loja e mês</h2>
        <p className="text-xs text-muted-foreground">
          O menor e o maior preço pago em {tituloAtual}, entre todos os itens das operações
          escolhidas.
        </p>
      </div>
      {melhor && pior ? (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            {/* O título fica fora do cartão: dentro, a legenda tem 2 linhas e cortava o mês. */}
            <span className="px-1 text-xs font-medium text-muted-foreground">
              Melhor loja e mês
            </span>
            <StatCard
              icon={Trophy}
              iconColor="green"
              value={formatMoeda(melhor.melhor!)}
              label={`${melhor.lojaMelhor ?? ''}${melhor.mesMelhor ? ` · ${formatMes(melhor.mesMelhor)}` : ''}`}
            />
            {doItem(melhor)}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            {/* O título fica fora do cartão: dentro, a legenda tem 2 linhas e cortava o mês. */}
            <span className="px-1 text-xs font-medium text-muted-foreground">Pior loja e mês</span>
            <StatCard
              icon={TriangleAlert}
              iconColor="amber"
              value={formatMoeda(pior.pior!)}
              label={`${pior.lojaPior ?? ''}${pior.mesPior ? ` · ${formatMes(pior.mesPior)}` : ''}`}
            />
            {doItem(pior)}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhuma compra no período.</p>
      )}
    </aside>
  )

  const tabela = (
    <div className={cn('flex min-w-0 flex-col', compacto ? 'shrink-0' : 'min-h-0 flex-1')}>
      {/* As sub-abas coladas no alto da tabela. */}
      {abas}
      <div
        className={cn('min-w-0', EXPORTAR_SO_ICONE, compacto ? 'shrink-0' : 'min-h-0 flex-1')}
        data-tour={comTour ? 'plano-preco-comparativo-tabela' : undefined}
      >
        <DataReport<Linha>
          fillHeight={!compacto}
          title="Comparativo por ano"
          loading={carregando}
          data={arvore.linhas}
          columns={colunas}
          getRowId={(l) => l.id}
          columnPinning={{ left: ['item'] }}
          sorting={arvore.sorting}
          onSortingChange={arvore.setSorting}
          linhaFixa={(l) => l.tipo === 'categoria' && l.aberta}
          secaoDaLinha={(l) => (l.tipo === 'item' ? l.item.categoria : l.categoria.num)}
          zebra={false}
          rowClassName={(l) =>
            l.tipo === 'categoria' ? '[&>td]:!bg-muted [&>td:first-child]:!z-[16]' : undefined
          }
          onRowClick={(l) => {
            if (l.tipo === 'categoria') arvore.alternar(l.categoria.num)
          }}
          countNoun="linhas"
          globalSearch={compacto}
          searchPlaceholder="Buscar item ou categoria…"
          columnVisibilityToggle
          fullscreenToggle={!compacto}
          pageSize={500}
          actions={
            <BotaoCategorias
              todasFechadas={arvore.todasFechadas}
              onAlternar={arvore.alternarTodas}
              desligado={carregando || arvore.categorias.length === 0}
              compacto={compacto}
              soIcone
            />
          }
          onRefresh={onAtualizar}
          refreshing={carregando}
          onExport={exportar}
          calculadora={{
            rotulo: 'Comparativo por ano',
            contexto: `${consulta.de}|${consulta.ate}`,
            linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberta,
          }}
          renderCard={(l, card) =>
            l.tipo === 'categoria' ? (
              <CartaoCategoria
                categoria={l.categoria}
                aberta={l.aberta}
                onAlternar={arvore.alternar}
              />
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-foreground">{l.item.descricao}</span>
                  {card.columnVisible('marca') && <SeloMarca marca={l.item.marca} />}
                </div>
                <dl className="grid grid-cols-1 gap-y-1 text-sm">
                  {MEDIDAS.filter((m) => card.columnVisible(`${m.id}-atual`)).map((m) => (
                    <div key={m.id} className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted-foreground">{m.titulo}</dt>
                      <dd className="flex flex-wrap items-baseline justify-end gap-x-1.5 text-right">
                        <span className="text-muted-foreground">
                          <Valor
                            v={valorDe(l.item.anterior, m.id)}
                            medida={m.id}
                            un={formatUnidade(l.item.medida)}
                          />
                        </span>
                        <span className="text-muted-foreground">→</span>
                        <span className="font-semibold">
                          <Valor
                            v={valorDe(l.item.atual, m.id)}
                            medida={m.id}
                            un={formatUnidade(l.item.medida)}
                          />
                        </span>
                        <Variacao v={valorNaColuna(l.item, m.id, 'variacao')} medida={m.id} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )
          }
          emptyState={
            <EmptyState
              icon={Tags}
              title="Sem plano de preço no período"
              description={`Não há preços no DW de ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período e pesquise de novo.`}
            />
          }
        />
      </div>
    </div>
  )

  return lateral ? (
    <div className="flex min-h-0 flex-1 gap-3">
      {tabela}
      {painel}
    </div>
  ) : (
    <div className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      {painel}
      {tabela}
    </div>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Tags, TriangleAlert, Trophy } from 'lucide-react'
import {
  DataReport,
  EmptyState,
  SearchableSelect,
  SegmentedControl,
  StatCard,
  toast,
  type ColumnDef,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarComparativoAno } from '../exportar'
import {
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
// - a tabela (DataReport em árvore, como nas outras abas) mostra UMA medida por vez (Total
//   gasto, Preço médio, Quantidade — SegmentedControl): o mesmo período do ano anterior, o
//   período atual e a variação (C1, C7);
// - o painel ao lado mostra o melhor e o pior preço do item escolhido no período, com a loja,
//   o mês e a unidade (C5) — o clique na linha escolhe o item; a lista (SearchableSelect)
//   procura pelo nome. No celular, o painel vai para cima da tabela.

type Linha = LinhaDe<ItemComparativo>

// Rótulos curtos: com o painel ao lado, a barra da tabela não cabia numa linha.
const MEDIDAS: { value: MedidaComparativo; label: string }[] = [
  { value: 'total', label: 'Total' },
  { value: 'preco', label: 'Preço' },
  { value: 'quantidade', label: 'Qtd.' },
]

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
  comTour: boolean
}

export function ComparativoAno({
  consulta,
  dados,
  carregando,
  onAtualizar,
  compacto,
  estreito,
  comTour,
}: Props) {
  const itens = useMemo(() => dados?.itens ?? [], [dados])
  const [medida, setMedida] = useState<MedidaComparativo>('total')
  // O painel ao lado só com a área larga; senão, numa faixa acima da tabela (e, no celular,
  // um embaixo do outro).
  const lateral = !compacto && !estreito
  const valor = useCallback(
    (i: ItemComparativo, coluna: string): number | string | null => {
      if (coluna === 'marca') return i.marca
      if (coluna === 'anterior') return valorDe(i.anterior, medida)
      if (coluna === 'atual') return valorDe(i.atual, medida)
      if (coluna === 'variacao')
        return variacao(valorDe(i.anterior, medida), valorDe(i.atual, medida))
      return null
    },
    [medida]
  )
  const arvore = useArvore(itens, valor)

  // O item do painel: o escolhido, ou o primeiro com compra no período.
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const chave = (i: ItemComparativo) => `${i.indice}|${i.descricao}`
  const item = useMemo(
    () => itens.find((i) => chave(i) === escolhido) ?? itens.find((i) => i.melhor !== null) ?? null,
    [itens, escolhido]
  )

  const atual = dados?.atual
  const anterior = dados?.anterior
  const tituloAtual = atual ? formatPeriodo(atual.de, atual.ate) : 'Período'
  const tituloAnterior = anterior ? formatPeriodo(anterior.de, anterior.ate) : 'Ano anterior'

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(() => {
    const dePeriodo = (id: 'anterior' | 'atual', titulo: string): ColumnDef<Linha, unknown> => ({
      id,
      header: titulo,
      accessorFn: (l) =>
        l.tipo === 'item'
          ? valorDe(l.item[id], medida)
          : medida === 'total'
            ? somaTotal(l.categoria, id)
            : null,
      meta: { mobile: 'detail', calculadora: medida === 'quantidade' ? 'numero' : 'moeda' },
      cell: ({ row, getValue }) => {
        const l = row.original
        const v = getValue() as number | null
        if (l.tipo === 'categoria')
          return medida === 'total' ? (
            <span className="block whitespace-nowrap text-right font-semibold tabular-nums">
              {formatMoedaInteira(v ?? 0)}
            </span>
          ) : null
        return (
          <span className={cn('block text-right', id === 'atual' && 'font-semibold')}>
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
        size: 340,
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
      dePeriodo('anterior', tituloAnterior),
      dePeriodo('atual', tituloAtual),
      {
        id: 'variacao',
        header: 'Variação',
        accessorFn: (l) =>
          l.tipo === 'item'
            ? variacao(valorDe(l.item.anterior, medida), valorDe(l.item.atual, medida))
            : medida === 'total'
              ? variacao(somaTotal(l.categoria, 'anterior'), somaTotal(l.categoria, 'atual'))
              : null,
        meta: { mobile: 'detail', calculadora: 'percentual' },
        cell: ({ row, getValue }) =>
          row.original.tipo === 'item' || medida === 'total' ? (
            <span className="block text-right">
              <Variacao v={getValue() as number | null} medida={medida} />
            </span>
          ) : null,
      },
    ]
  }, [medida, arvore.alternar, tituloAnterior, tituloAtual])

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

  const un = item ? formatUnidade(item.medida) : ''
  const painel = (
    <aside
      className={cn(
        'shrink-0 gap-3 rounded-lg border border-border bg-surface p-3',
        lateral
          ? 'flex w-80 flex-col self-start'
          : compacto
            ? 'flex flex-col'
            : 'grid grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,1fr)] items-start'
      )}
      data-tour={comTour ? 'plano-preco-comparativo-painel' : undefined}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Melhor e pior preço</h2>
          <p className="text-xs text-muted-foreground">
            Escolha o item (ou clique numa linha da tabela).
          </p>
        </div>
        <SearchableSelect<string>
          options={itens.map((i) => ({
            value: chave(i),
            label: i.descricao,
            description: `${i.categoriaNome} · ${i.marca}`,
          }))}
          value={item ? chave(item) : null}
          onChange={setEscolhido}
          placeholder="Escolha o item"
          searchPlaceholder="Buscar item…"
          disabled={itens.length === 0}
        />
        {item && item.melhor !== null && (
          <p className="text-xs text-muted-foreground">
            {tituloAtual} · {item.lojas.toLocaleString('pt-BR')}{' '}
            {item.lojas === 1 ? 'loja comprou' : 'lojas compraram'}
          </p>
        )}
      </div>
      {item && item.melhor !== null ? (
        <>
          {/* A unidade vai na legenda: com ela no valor, o número não cabia no painel. */}
          <StatCard
            icon={Trophy}
            iconColor="green"
            value={formatMoeda(item.melhor)}
            label={`Melhor preço${un ? ` / ${un}` : ''} · ${item.lojaMelhor ?? ''}${item.mesMelhor ? ` · ${formatMes(item.mesMelhor)}` : ''}`}
          />
          <StatCard
            icon={TriangleAlert}
            iconColor="amber"
            value={formatMoeda(item.pior ?? 0)}
            label={`Pior preço${un ? ` / ${un}` : ''} · ${item.lojaPior ?? ''}${item.mesPior ? ` · ${formatMes(item.mesPior)}` : ''}`}
          />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {item ? 'Nenhuma loja comprou este item no período.' : 'Sem itens no período.'}
        </p>
      )}
    </aside>
  )

  const tabela = (
    <div
      className={cn('min-w-0', compacto ? 'shrink-0' : 'min-h-0 flex-1')}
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
          l.tipo === 'categoria'
            ? '[&>td]:!bg-muted [&>td:first-child]:!z-[16]'
            : item && l.item === item
              ? '[&>td]:!bg-primary/10'
              : undefined
        }
        onRowClick={(l) => {
          if (l.tipo === 'categoria') arvore.alternar(l.categoria.num)
          else setEscolhido(chave(l.item))
        }}
        countNoun="linhas"
        globalSearch={compacto}
        searchPlaceholder="Buscar item ou categoria…"
        filters={
          <SegmentedControl<MedidaComparativo>
            value={medida}
            onChange={setMedida}
            ariaLabel="Medida da tabela"
            options={MEDIDAS}
          />
        }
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
          contexto: `${consulta.de}|${consulta.ate}|${medida}`,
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
                {(
                  [
                    ['anterior', tituloAnterior],
                    ['atual', tituloAtual],
                  ] as const
                ).map(([id, rotulo]) => (
                  <div key={id} className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{rotulo}</dt>
                    <dd className="text-right">
                      <Valor
                        v={valorDe(l.item[id], medida)}
                        medida={medida}
                        un={formatUnidade(l.item.medida)}
                      />
                    </dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Variação</dt>
                  <dd className="text-right">
                    <Variacao
                      v={variacao(valorDe(l.item.anterior, medida), valorDe(l.item.atual, medida))}
                      medida={medida}
                    />
                  </dd>
                </div>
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
  )

  return !lateral ? (
    <div className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      {painel}
      {tabela}
    </div>
  ) : (
    <div className="flex min-h-0 flex-1 gap-3">
      {tabela}
      {painel}
    </div>
  )
}

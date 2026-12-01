import { type ReactNode, useCallback, useMemo } from 'react'
import { Award } from 'lucide-react'
import { DataReport, EmptyState, toast, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarMarcas } from '../exportar'
import {
  EXPORTAR_SO_ICONE,
  formatMeses,
  formatMoeda,
  formatPeriodo,
  formatUnidade,
} from '../helpers'
import { itensDasLinhas, useArvore, type LinhaDe } from '../hooks/use-arvore'
import type { Consulta, MarcaDaLoja, MarcasResposta } from '../types'
import { BotaoCategorias, CartaoCategoria, CelulaItem } from './PecasDaArvore'

// Análise Marcas — proposta B de docs/artefatos/marcas-propostas.html (usuário, 01/12/2026),
// docs/conceito.md §16: o desenho da Análise de Consumo — a LOJA é o grupo da árvore; dentro,
// cada item com a categoria, o melhor preço que a loja pagou no período, a marca desse preço
// (todas, no empate; “não informada” em cinza — M1, M2) e o mês (ou meses) em que ele saiu.

type Linha = LinhaDe<MarcaDaLoja>

const NAO_INFORMADA = 'não informada'

function Marcas({ marcas }: { marcas: string[] }) {
  if (marcas.length === 0)
    return <span className="italic text-muted-foreground">{NAO_INFORMADA}</span>
  return <span className="whitespace-normal">{marcas.join(', ')}</span>
}

function Preco({ v, un }: { v: number; un: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatMoeda(v)}
      {un && <span className="ml-1 text-xs text-muted-foreground">/ {un}</span>}
    </span>
  )
}

interface Props {
  consulta: Consulta
  dados: MarcasResposta | undefined
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  comTour: boolean
}

export function AbaMarcas({ consulta, dados, carregando, onAtualizar, compacto, comTour }: Props) {
  // Uma linha por loja e item; o grupo da árvore (`categoria`) é a loja.
  const itens = useMemo<MarcaDaLoja[]>(
    () =>
      (dados?.lojas ?? []).flatMap((l) =>
        l.itens.map((i) => ({
          categoria: l.loja,
          categoriaNome: l.loja,
          indice: i.indice,
          descricao: i.descricao,
          conta: i.categoriaNome,
          medida: i.medida,
          melhor: i.melhor,
          marcas: i.marcas,
          meses: i.meses,
        }))
      ),
    [dados]
  )

  const valor = useCallback((i: MarcaDaLoja, coluna: string): number | string | null => {
    if (coluna === 'conta') return i.conta
    if (coluna === 'melhor') return i.melhor
    // Sem marca vai para o fim da ordem.
    if (coluna === 'marcas') return i.marcas.length > 0 ? i.marcas.join(', ') : null
    if (coluna === 'meses') return i.meses[0] ?? null
    return null
  }, [])
  const arvore = useArvore(itens, valor)

  const colunas = useMemo<ColumnDef<Linha, unknown>[]>(
    () => [
      {
        id: 'item',
        header: 'Loja / item',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.descricao : l.categoria.nome),
        size: 340,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => <CelulaItem linha={row.original} onAlternar={arvore.alternar} />,
      },
      {
        id: 'conta',
        header: 'Categoria',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.conta : null),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block truncate">{row.original.item.conta}</span>
          ) : null,
      },
      {
        id: 'melhor',
        header: 'Melhor preço',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.melhor : null),
        meta: { mobile: 'detail', calculadora: 'moeda' },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block text-right font-semibold">
              <Preco v={row.original.item.melhor} un={formatUnidade(row.original.item.medida)} />
            </span>
          ) : null,
      },
      {
        id: 'marcas',
        header: 'Marca',
        accessorFn: (l) => (l.tipo === 'item' ? l.item.marcas.join(', ') || NAO_INFORMADA : null),
        size: 380,
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? <Marcas marcas={row.original.item.marcas} /> : null,
      },
      {
        id: 'meses',
        header: 'Mês',
        accessorFn: (l) => (l.tipo === 'item' ? formatMeses(l.item.meses) : null),
        meta: { mobile: 'detail', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'item' ? (
            <span className="block whitespace-nowrap text-right tabular-nums">
              {formatMeses(row.original.item.meses)}
            </span>
          ) : null,
      },
    ],
    [arvore.alternar]
  )

  const exportar = async (visiveis: Linha[]) => {
    const lista = itensDasLinhas(visiveis)
    if (lista.length === 0) {
      toast.error('Nada para exportar.')
      return
    }
    try {
      await exportarMarcas(lista, consulta, itens.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel da análise marcas:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  const linhaDoCartao = (rotulo: string, conteudo: ReactNode) => (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 text-right">{conteudo}</dd>
    </div>
  )

  return (
    <div
      className={cn('min-w-0', EXPORTAR_SO_ICONE, compacto ? 'shrink-0' : 'min-h-0 flex-1')}
      data-tour={comTour ? 'plano-preco-marcas' : undefined}
    >
      <DataReport<Linha>
        fillHeight={!compacto}
        title="Marcas por loja"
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
        searchPlaceholder="Buscar loja, item ou marca…"
        columnVisibilityToggle
        fullscreenToggle={!compacto}
        pageSize={500}
        actions={
          <BotaoCategorias
            todasFechadas={arvore.todasFechadas}
            onAlternar={arvore.alternarTodas}
            desligado={carregando || arvore.categorias.length === 0}
            compacto={compacto}
            grupos="lojas"
          />
        }
        onRefresh={onAtualizar}
        refreshing={carregando}
        onExport={exportar}
        calculadora={{
          rotulo: 'Análise marcas',
          contexto: `${consulta.de}|${consulta.ate}`,
          linhaNoIntervalo: (l) => l.tipo === 'item',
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
              <span className="font-medium text-foreground">{l.item.descricao}</span>
              <dl className="grid grid-cols-1 gap-y-1 text-sm">
                {card.columnVisible('conta') && linhaDoCartao('Categoria', l.item.conta)}
                {card.columnVisible('melhor') &&
                  linhaDoCartao(
                    'Melhor preço',
                    <span className="font-semibold">
                      <Preco v={l.item.melhor} un={formatUnidade(l.item.medida)} />
                    </span>
                  )}
                {card.columnVisible('marcas') &&
                  linhaDoCartao('Marca', <Marcas marcas={l.item.marcas} />)}
                {card.columnVisible('meses') && linhaDoCartao('Mês', formatMeses(l.item.meses))}
              </dl>
            </div>
          )
        }
        emptyState={
          <EmptyState
            icon={Award}
            title="Sem compras no período"
            description={`As operações escolhidas não têm preço em ${formatPeriodo(consulta.de, consulta.ate)}. Escolha outro período ou outras operações e pesquise de novo.`}
          />
        }
      />
    </div>
  )
}

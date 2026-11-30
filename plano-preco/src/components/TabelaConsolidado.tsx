import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Tags } from 'lucide-react'
import {
  Badge,
  Button,
  DataReport,
  EmptyState,
  toast,
  type ColumnDef,
  type SortingState,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarConsolidado } from '../exportar'
import {
  agruparPorCategoria,
  formatMes,
  formatMoeda,
  formatMoedaCurta,
  formatPeriodo,
  formatQuantidade,
  formatUnidade,
  itensParaExportar,
  montarLinhas,
  nomeDaCategoria,
  nomeDoItem,
  quantosItens,
  type ColunaOrdenavel,
} from '../helpers'
import type { Consulta, ItemConsolidado, LinhaConsolidado, Marca } from '../types'
import { Dica } from './Dica'

// A tabela do Plano Consolidado: o `DataReport` do SDK numa ÁRVORE por categoria (proposta
// A de docs/artefatos/categorias-propostas.html, escolhida em 30/11/2026 — R11):
// - a linha da categoria mostra quantos itens e o total gasto, abre e fecha (clique na
//   linha ou no chevron) e fica presa no topo ao rolar (`linhaFixa` + `secaoDaLinha`);
// - a ordenação é CONTROLADA (`sorting` + `onSortingChange`): ordena os itens dentro de
//   cada categoria, sem misturar os grupos;
// - a calculadora não soma a categoria aberta junto com os itens (`linhaNoIntervalo`);
// - o Exportar leva os itens à vista e, da categoria fechada, todos os itens dela.

/** Botões da barra da tabela: só o ícone na largura média, com o rótulo no toque. */
const BOTAO_TOOLBAR = 'px-2.5 @max-lg:px-4 @5xl:px-4 [@media(hover:none)]:px-4'
const ROTULO_TOOLBAR = '@lg:hidden @5xl:inline [@media(hover:none)]:inline'

const vazio = <span className="text-muted-foreground">—</span>

/** Os campos do cartão do celular (o id da coluna, para respeitar o menu de colunas). */
const CAMPOS_CARTAO: { id: ColunaOrdenavel; rotulo: string }[] = [
  { id: 'melhor', rotulo: 'Melhor preço' },
  { id: 'pior', rotulo: 'Pior preço' },
  { id: 'medio', rotulo: 'Preço médio' },
  { id: 'quantidade', rotulo: 'Quantidade' },
  { id: 'gasto', rotulo: 'Total gasto' },
]

/** Tom do selo da marca (R12) — os mesmos do selo da adega no Plano de Adega. */
const TOM_MARCA: Record<Marca, 'info' | 'exception' | 'secondary'> = {
  CB: 'info',
  Vasto: 'exception',
  'CB e Vasto': 'secondary',
}

/** De que lista de compras é o item: CB, Vasto ou as duas (o mesmo produto). */
function SeloMarca({ marca }: { marca: Marca }) {
  // Todos da mesma largura (a do maior, “CB e Vasto”), com o texto no meio (pedido do
  // usuário em 30/11/2026).
  return (
    <Badge
      variant={TOM_MARCA[marca]}
      className="w-[5.5rem] shrink-0 justify-center whitespace-nowrap"
    >
      {marca}
    </Badge>
  )
}

function Moeda({ v }: { v: number | null }) {
  if (v === null) return vazio
  return <span className="whitespace-nowrap tabular-nums">{formatMoeda(v)}</span>
}

/** `73.PLUS CE · 03/2026` — a loja e, apagado, o mês do preço (R3). */
function LojaEMes({ loja, mes }: { loja: string | null; mes: string | null }) {
  if (!loja) return vazio
  return (
    <span className="whitespace-nowrap">
      {loja}
      {mes && <span className="text-muted-foreground"> · {formatMes(mes)}</span>}
    </span>
  )
}

function Quantidade({ item }: { item: ItemConsolidado }) {
  const un = formatUnidade(item.medida)
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatQuantidade(item.quantidade)}
      {un && <span className="ml-1 text-xs text-muted-foreground">{un}</span>}
    </span>
  )
}

/** Texto pelo qual a busca acha a linha. A categoria leva também o nome dos itens: assim
 *  ela continua à vista quando a busca acha um item dela. */
function textoDaLinha(l: LinhaConsolidado): string {
  if (l.tipo === 'item') return nomeDoItem(l.item)
  return [nomeDaCategoria(l.categoria), ...l.categoria.itens.map(nomeDoItem)].join(' ')
}

/** Valor do item numa coluna (a categoria só tem o total gasto). */
function doItem<T>(l: LinhaConsolidado, f: (i: ItemConsolidado) => T): T | null {
  return l.tipo === 'item' ? f(l.item) : null
}

function colunas(alternar: (num: string) => void): ColumnDef<LinhaConsolidado, unknown>[] {
  return [
    {
      id: 'item',
      header: 'Item',
      accessorFn: textoDaLinha,
      size: 400,
      meta: { mobile: 'primary', calculadora: false },
      cell: ({ row }) => {
        const l = row.original
        if (l.tipo === 'categoria') {
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={l.aberta}
                aria-label={`${l.aberta ? 'Fechar' : 'Abrir'} ${nomeDaCategoria(l.categoria)}`}
                onClick={(e) => {
                  e.stopPropagation()
                  alternar(l.categoria.num)
                }}
              >
                <ChevronRight
                  className={cn(
                    'h-4 w-4 transition-transform duration-fast ease-default',
                    l.aberta && 'rotate-90'
                  )}
                />
              </button>
              <span className="truncate font-semibold text-foreground">
                {nomeDaCategoria(l.categoria)}
              </span>
              {/* O total gasto também aqui, curto: a coluna Total gasto fica à direita,
                  fora da tela em monitor de até 1440 px. O valor inteiro está na coluna. */}
              <span className="shrink-0 text-xs font-normal text-muted-foreground">
                {quantosItens(l.categoria.itens.length)} ·{' '}
                <span className="tabular-nums">{formatMoedaCurta(l.categoria.gasto)}</span>
              </span>
            </span>
          )
        }
        return <span className="block truncate pl-7">{nomeDoItem(l.item)}</span>
      },
    },
    {
      // R12: a lista de compras do item, para não confundir o produto do CB com o da Vasto
      // que tem o mesmo número (pedido do usuário em 30/11/2026).
      id: 'marca',
      header: 'Marca',
      accessorFn: (l) => doItem(l, (i) => i.marca),
      meta: { mobile: 'detail', calculadora: false },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <span className="flex justify-center">
            <SeloMarca marca={row.original.item.marca} />
          </span>
        ) : null,
    },
    {
      id: 'melhor',
      header: 'Melhor preço',
      accessorFn: (l) => doItem(l, (i) => i.melhor),
      meta: { mobile: 'detail', calculadora: 'moeda' },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <span className="block text-right">
            <Moeda v={row.original.item.melhor} />
          </span>
        ) : null,
    },
    {
      id: 'lojaMelhor',
      header: 'Loja do melhor preço',
      accessorFn: (l) =>
        doItem(l, (i) =>
          [i.lojaMelhor, i.mesMelhor && formatMes(i.mesMelhor)].filter(Boolean).join(' · ')
        ),
      meta: { mobile: 'detail', calculadora: false },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <LojaEMes loja={row.original.item.lojaMelhor} mes={row.original.item.mesMelhor} />
        ) : null,
    },
    {
      id: 'pior',
      header: 'Pior preço',
      accessorFn: (l) => doItem(l, (i) => i.pior),
      meta: { mobile: 'detail', calculadora: 'moeda' },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <span className="block text-right">
            <Moeda v={row.original.item.pior} />
          </span>
        ) : null,
    },
    {
      id: 'lojaPior',
      header: 'Loja do pior preço',
      accessorFn: (l) =>
        doItem(l, (i) =>
          [i.lojaPior, i.mesPior && formatMes(i.mesPior)].filter(Boolean).join(' · ')
        ),
      meta: { mobile: 'detail', calculadora: false },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <LojaEMes loja={row.original.item.lojaPior} mes={row.original.item.mesPior} />
        ) : null,
    },
    {
      id: 'medio',
      header: 'Preço médio',
      accessorFn: (l) => doItem(l, (i) => i.medio),
      meta: { mobile: 'detail', calculadora: 'moeda' },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <span className="block text-right">
            <Moeda v={row.original.item.medio} />
          </span>
        ) : null,
    },
    {
      id: 'quantidade',
      header: 'Quantidade',
      accessorFn: (l) => doItem(l, (i) => i.quantidade),
      meta: { mobile: 'detail', calculadora: 'numero' },
      cell: ({ row }) =>
        row.original.tipo === 'item' ? (
          <span className="block text-right">
            <Quantidade item={row.original.item} />
          </span>
        ) : null,
    },
    {
      id: 'gasto',
      header: 'Total gasto',
      accessorFn: (l) => (l.tipo === 'item' ? l.item.gasto : l.categoria.gasto),
      meta: { mobile: 'detail', calculadora: 'moeda' },
      cell: ({ row }) => {
        const l = row.original
        return (
          <span className={cn('block text-right', l.tipo === 'categoria' && 'font-semibold')}>
            <Moeda v={l.tipo === 'item' ? l.item.gasto : l.categoria.gasto} />
          </span>
        )
      },
    },
  ]
}

/** O valor de um campo do cartão do celular. */
function valorDoCartao(item: ItemConsolidado, id: ColunaOrdenavel): ReactNode {
  switch (id) {
    case 'melhor':
      return (
        <>
          <Moeda v={item.melhor} />
          {item.lojaMelhor && (
            <span className="block text-xs text-muted-foreground">
              {item.lojaMelhor}
              {item.mesMelhor && ` · ${formatMes(item.mesMelhor)}`}
            </span>
          )}
        </>
      )
    case 'pior':
      return (
        <>
          <Moeda v={item.pior} />
          {item.lojaPior && (
            <span className="block text-xs text-muted-foreground">
              {item.lojaPior}
              {item.mesPior && ` · ${formatMes(item.mesPior)}`}
            </span>
          )}
        </>
      )
    case 'medio':
      return <Moeda v={item.medio} />
    case 'quantidade':
      return <Quantidade item={item} />
    case 'gasto':
      return <Moeda v={item.gasto} />
    default:
      return null
  }
}

interface Props {
  consulta: Consulta
  itens: ItemConsolidado[]
  /** O último mês do período com dado no DW. */
  ultimoMes: string | null
  carregando: boolean
  onAtualizar: () => void
  compacto: boolean
  /** Ancora o tour na tabela e nas ações (só com o resultado à vista). */
  comTour: boolean
}

export function TabelaConsolidado({
  consulta,
  itens,
  ultimoMes,
  carregando,
  onAtualizar,
  compacto,
  comTour,
}: Props) {
  const categorias = useMemo(() => agruparPorCategoria(itens), [itens])
  // Começam todas abertas (R11); a escolha fica até a próxima pesquisa (a tela remonta
  // a tabela a cada período).
  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(() => new Set())
  const [sorting, setSorting] = useState<SortingState>([])
  const ordem = sorting[0]
  const linhas = useMemo(
    () =>
      montarLinhas(
        categorias,
        fechadas,
        (ordem?.id as ColunaOrdenavel | undefined) ?? null,
        ordem?.desc ?? false
      ),
    [categorias, fechadas, ordem]
  )

  const alternar = useCallback(
    (num: string) =>
      setFechadas((atual) => {
        const nova = new Set(atual)
        if (nova.has(num)) nova.delete(num)
        else nova.add(num)
        return nova
      }),
    []
  )
  const cols = useMemo(() => colunas(alternar), [alternar])
  const todasFechadas = categorias.length > 0 && fechadas.size === categorias.length

  const exportar = async (visiveis: LinhaConsolidado[]) => {
    const paraExportar = itensParaExportar(visiveis)
    if (paraExportar.length === 0) {
      toast.error('Nenhum item para exportar.')
      return
    }
    try {
      await exportarConsolidado(paraExportar, consulta, itens.length)
    } catch (e) {
      console.error('[plano-preco] falha ao gerar o Excel:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  // Um botão só: fecha todas (resumo do gasto por categoria) ou, com todas fechadas, abre.
  const acoes = (
    <Dica
      content={
        todasFechadas
          ? 'Abrir todas as categorias'
          : 'Fechar todas as categorias: só as categorias e o total gasto de cada uma'
      }
    >
      <Button
        variant={todasFechadas ? 'default' : 'outline'}
        className={cn(BOTAO_TOOLBAR, compacto && 'h-11')}
        aria-label={todasFechadas ? 'Abrir todas' : 'Fechar todas'}
        aria-pressed={todasFechadas}
        disabled={carregando || categorias.length === 0}
        onClick={() =>
          setFechadas(todasFechadas ? new Set() : new Set(categorias.map((c) => c.num)))
        }
        data-tour={comTour ? 'plano-preco-categorias' : undefined}
      >
        {todasFechadas ? (
          <ChevronsUpDown className="h-4 w-4" />
        ) : (
          <ChevronsDownUp className="h-4 w-4" />
        )}
        <span className={ROTULO_TOOLBAR}>{todasFechadas ? 'Abrir todas' : 'Fechar todas'}</span>
      </Button>
    </Dica>
  )

  const periodo = formatPeriodo(consulta.de, consulta.ate)
  const subtitulo = [
    'Toda a rede',
    periodo,
    ultimoMes && ultimoMes < consulta.ate ? `dados até ${formatMes(ultimoMes)}` : null,
    itens.length > 0
      ? `${quantosItens(itens.length)} em ${categorias.length} ${categorias.length === 1 ? 'categoria' : 'categorias'}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <DataReport<LinhaConsolidado>
      fillHeight={!compacto}
      title="Plano Consolidado"
      subtitle={subtitulo}
      loading={carregando}
      data={linhas}
      columns={cols}
      getRowId={(l) => l.id}
      columnPinning={{ left: ['item'] }}
      sorting={sorting}
      onSortingChange={setSorting}
      linhaFixa={(l) => l.tipo === 'categoria' && l.aberta}
      secaoDaLinha={(l) => (l.tipo === 'item' ? l.item.categoria : l.categoria.num)}
      // Sem zebrado: a faixa alternada deixava a categoria igual a um item.
      zebra={false}
      // A categoria em cinza na linha toda — inclusive na célula fixada, que o DataReport
      // pinta com o fundo da tabela. A célula fixada (Item, a 1ª) sobe uma camada: na
      // `linhaFixa`, o DataReport da alpha.72 põe todas as células no mesmo `z-[15]`, e ao
      // rolar para o lado as outras passavam por cima do nome da categoria
      // (docs/questionamentos-sdk/Q-01).
      rowClassName={(l) =>
        l.tipo === 'categoria' ? '[&>td]:!bg-muted [&>td:first-child]:!z-[16]' : undefined
      }
      onRowClick={(l) => {
        if (l.tipo === 'categoria') alternar(l.categoria.num)
      }}
      countNoun="linhas"
      globalSearch
      searchPlaceholder="Buscar item ou categoria…"
      columnVisibilityToggle
      fullscreenToggle={!compacto}
      pageSize={500}
      actions={acoes}
      onRefresh={onAtualizar}
      refreshing={carregando}
      toolbarTourId={comTour ? 'plano-preco-acoes' : undefined}
      onExport={exportar}
      calculadora={{
        rotulo: 'Plano Consolidado',
        contexto: `${consulta.de}|${consulta.ate}`,
        // A categoria aberta não entra no intervalo do Shift: os itens dela já estão.
        linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberta,
      }}
      renderCard={(l, card) =>
        l.tipo === 'categoria' ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-semibold text-foreground">
                {nomeDaCategoria(l.categoria)}
              </div>
              <div className="text-xs text-muted-foreground">
                {quantosItens(l.categoria.itens.length)} ·{' '}
                <span className="tabular-nums">{formatMoeda(l.categoria.gasto)}</span>
              </div>
            </div>
            {/* Alvo de toque de 44 px (conventions §10). */}
            <Button
              variant="ghost"
              className="h-11 shrink-0 px-3"
              aria-expanded={l.aberta}
              onClick={(e) => {
                e.stopPropagation()
                alternar(l.categoria.num)
              }}
            >
              {l.aberta ? 'Fechar' : 'Abrir'}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium text-foreground">{nomeDoItem(l.item)}</span>
              {card.columnVisible('marca') && <SeloMarca marca={l.item.marca} />}
            </div>
            <dl className="grid grid-cols-1 gap-y-1 text-sm">
              {CAMPOS_CARTAO.filter((c) => card.columnVisible(c.id)).map((c) => (
                <div key={c.id} className="flex min-w-0 items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-muted-foreground">{c.rotulo}</dt>
                  <dd className="min-w-0 text-right text-foreground">
                    {valorDoCartao(l.item, c.id)}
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
          description={`Não há preços no DW de ${periodo}. Escolha outro período e pesquise de novo.`}
        />
      }
    />
  )
}

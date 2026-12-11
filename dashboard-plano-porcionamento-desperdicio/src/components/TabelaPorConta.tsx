import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Search } from 'lucide-react'
import { Button, DataReport, Input, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { quantosItens } from '../helpers'
import { comDica, formatar } from '../titulos'

// A tabela de uma visão em ÁRVORE: a conta (1 CARNES, 2 PEIXES…) com os itens embaixo, como a
// tabela dinâmica do Superset. Simplificação da `TabelaEmArvore` do dashboard-preco (conceito
// §8): dois níveis só, grupos que começam ABERTOS (o Superset mostra tudo), a linha da conta com
// o que se soma entre itens (`conta` da coluna), busca própria (a do `DataReport` separaria o item
// da conta) e sem ordenação por coluna (a ordem é a do plano: conta e item pelo número).
//
// O título de cada coluna leva a dica (padrão 25, pelo `Dica` do padrão 2) e o `meta.label`
// leva o nome por extenso (menu de colunas). As colunas com `grupo` ficam sob um cabeçalho de
// grupo (ex.: "Aprov. Real" sobre "Kg" e "%"). Tudo à esquerda, com `tabular-nums` (padrão 21).

export type Formato = 'kg' | 'pct' | 'moeda' | 'qtd' | 'texto'

export interface Coluna<T> {
  id: string
  /** O título na tabela (sob o grupo, quando há). */
  titulo: string
  /** O nome por extenso: menu de colunas e Excel. */
  nome: string
  /** A dica do título (padrão 25). */
  dica: string
  grupo?: { id: string; titulo: string; dica?: string }
  formato: Formato
  /** O valor no item. */
  item: (i: T) => number | string | null
  /** O valor na linha da conta; sem ele, a célula da conta fica vazia. */
  conta?: (itens: T[]) => number | string | null
}

type Linha<T> =
  | { tipo: 'conta'; id: string; conta: string; itens: T[]; aberto: boolean }
  | { tipo: 'item'; id: string; conta: string; item: T }

const CALCULADORA = {
  kg: 'numero',
  qtd: 'numero',
  pct: 'percentual',
  moeda: 'moeda',
  texto: false,
} as const

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')

interface Props<T> {
  itens: T[]
  contaDe: (i: T) => string
  nomeDe: (i: T) => string
  idDe: (i: T) => string
  colunas: Coluna<T>[]
  /** Cabeçalho da 1ª coluna. */
  tituloNome?: string
  titulo?: ReactNode
  subtitulo?: ReactNode
  acoes?: ReactNode
  carregando: boolean
  /** No lugar da tabela vazia (erro, sem dado). */
  vazio?: ReactNode
  onExportar: (itens: T[]) => void | Promise<void>
  /** Largura da 1ª coluna (px). */
  largura?: number
  /** Altura cheia (computador); no celular a lista cresce com a página. */
  preencher: boolean
  tourId?: string
}

export function TabelaPorConta<T>({
  itens,
  contaDe,
  nomeDe,
  idDe,
  colunas,
  tituloNome = 'Conta / item',
  titulo,
  subtitulo,
  acoes,
  carregando,
  vazio,
  onExportar,
  largura = 300,
  preencher,
  tourId,
}: Props<T>) {
  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(new Set())
  const [busca, setBusca] = useState('')
  const termo = semAcento(busca.trim())

  // Itens que casam com a busca (pelo nome do item ou da conta), agrupados por conta.
  const grupos = useMemo(() => {
    const mapa = new Map<string, T[]>()
    for (const i of itens) {
      const conta = contaDe(i)
      if (termo && !semAcento(`${conta} ${nomeDe(i)}`).includes(termo)) continue
      const lista = mapa.get(conta)
      if (lista) lista.push(i)
      else mapa.set(conta, [i])
    }
    return [...mapa.entries()]
  }, [itens, termo, contaDe, nomeDe])

  const linhas = useMemo<Linha<T>[]>(
    () =>
      grupos.flatMap(([conta, lista]) => {
        // Buscando, a conta com resultado abre sozinha.
        const aberto = termo !== '' || !fechadas.has(conta)
        return [
          { tipo: 'conta' as const, id: `c:${conta}`, conta, itens: lista, aberto },
          ...(aberto
            ? lista.map((item) => ({
                tipo: 'item' as const,
                id: `i:${conta}:${idDe(item)}`,
                conta,
                item,
              }))
            : []),
        ]
      }),
    [grupos, fechadas, termo, idDe]
  )

  const todasAbertas = fechadas.size === 0
  const alternar = (conta: string) =>
    setFechadas((f) => {
      const n = new Set(f)
      if (n.has(conta)) n.delete(conta)
      else n.add(conta)
      return n
    })

  const columns = useMemo<ColumnDef<Linha<T>, unknown>[]>(() => {
    const folha = (c: Coluna<T>): ColumnDef<Linha<T>, unknown> => ({
      id: c.id,
      header: comDica(c.titulo, c.dica),
      accessorFn: (l) => (l.tipo === 'item' ? c.item(l.item) : (c.conta?.(l.itens) ?? null)),
      meta: {
        label: c.grupo ? `${c.grupo.titulo} · ${c.titulo}` : c.nome,
        calculadora: CALCULADORA[c.formato],
      },
      cell: ({ row }) => {
        const l = row.original
        const v = l.tipo === 'item' ? c.item(l.item) : c.conta ? c.conta(l.itens) : null
        if (l.tipo === 'conta' && !c.conta) return null
        return (
          <span
            className={cn('whitespace-nowrap tabular-nums', l.tipo === 'conta' && 'font-semibold')}
          >
            {formatar(c.formato, v)}
          </span>
        )
      },
    })
    // Colunas seguidas do mesmo grupo vão sob um cabeçalho de grupo.
    const saida: ColumnDef<Linha<T>, unknown>[] = []
    let k = 0
    while (k < colunas.length) {
      const c = colunas[k]
      if (!c.grupo) {
        saida.push(folha(c))
        k++
        continue
      }
      const g = c.grupo
      const filhas: Coluna<T>[] = []
      while (k < colunas.length && colunas[k].grupo?.id === g.id) filhas.push(colunas[k++])
      saida.push({
        id: `g:${g.id}`,
        header: g.dica ? comDica(g.titulo, g.dica) : g.titulo,
        columns: filhas.map(folha),
      })
    }
    return [
      {
        id: 'nome',
        header: tituloNome,
        size: largura,
        accessorFn: (l) => (l.tipo === 'conta' ? l.conta : nomeDe(l.item)),
        meta: { label: tituloNome, calculadora: false, mobile: 'primary' },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'item')
            return <span className="ml-7 block truncate">{nomeDe(l.item)}</span>
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:h-11 [@media(hover:none)]:w-11"
                aria-expanded={l.aberto}
                aria-label={`${l.aberto ? 'Fechar' : 'Abrir'} ${l.conta}`}
                onClick={(e) => {
                  e.stopPropagation()
                  alternar(l.conta)
                }}
              >
                <ChevronRight
                  className={cn(
                    'h-4 w-4 transition-transform duration-fast ease-default',
                    l.aberto && 'rotate-90'
                  )}
                />
              </button>
              <span className="truncate font-semibold text-foreground">{l.conta}</span>
              <span className="shrink-0 whitespace-nowrap text-xs font-normal text-muted-foreground">
                {quantosItens(l.itens.length)}
              </span>
            </span>
          )
        },
      },
      ...saida,
    ]
  }, [colunas, tituloNome, largura, nomeDe])

  return (
    <DataReport<Linha<T>>
      columns={columns}
      data={linhas}
      loading={carregando}
      title={titulo}
      subtitle={subtitulo}
      toolbarTourId={tourId}
      getRowId={(l) => l.id}
      enableSorting={false}
      columnPinning={{ left: ['nome'] }}
      linhaFixa={(l) => l.tipo === 'conta' && l.aberto}
      secaoDaLinha={(l) => l.conta}
      zebra={false}
      rowClassName={(l) => (l.tipo === 'conta' ? '[&>td]:!bg-muted cursor-pointer' : undefined)}
      onRowClick={(l) => {
        if (l.tipo === 'conta') alternar(l.conta)
      }}
      dadosAoVivo
      countNoun="linhas"
      pageSize={1000}
      mobileLayout="table"
      calculadora
      fillHeight={preencher}
      fullscreenToggle={false}
      columnVisibilityToggle
      emptyState={vazio}
      filters={
        <div className="relative w-full min-w-0 sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar item ou conta…"
            aria-label="Buscar item ou conta"
            className="pl-9"
          />
        </div>
      }
      actions={
        <>
          {acoes}
          <Button
            variant="ghost"
            className="h-9 shrink-0 gap-1.5 px-3 [@media(hover:none)]:h-11"
            onClick={() => setFechadas(todasAbertas ? new Set(grupos.map(([c]) => c)) : new Set())}
            disabled={termo !== '' || grupos.length === 0}
          >
            {todasAbertas ? (
              <ChevronsDownUp className="h-4 w-4" aria-hidden />
            ) : (
              <ChevronsUpDown className="h-4 w-4" aria-hidden />
            )}
            {todasAbertas ? 'Fechar todas' : 'Abrir todas'}
          </Button>
        </>
      }
      // O Excel leva os itens da busca (das contas abertas e fechadas), uma linha por item.
      onExport={() => onExportar(grupos.flatMap(([, lista]) => lista))}
    />
  )
}

import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Search } from 'lucide-react'
import {
  Button,
  DataReport,
  Input,
  toast,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  achatarArvore,
  filtrarArvore,
  idsDosGrupos,
  itensComCaminho,
  paraBusca,
  quantosItens,
  type GrupoDaArvore,
  type LinhaDaArvore,
} from '../arvore'
import {
  cabecalhoDoCampo,
  calculadoraDoTipo,
  excelDosCampos,
  valorDoCampo,
  type Campo,
} from '../colunas-do-painel'
import { exportarTabelaDoCartao, type ColunaDoExcel } from '../exportar'
import type { Consulta } from '../types'

// A tabela de um cartão em ÁRVORE (pedido do usuário, 03/12/2026): grupos em acordeão — a
// categoria com os itens embaixo, ou a loja com as categorias e os itens. Os grupos começam
// fechados (uma linha por grupo); a linha do grupo traz só o que se soma entre itens (ex.: o
// pago, o gasto a mais — `noGrupo` do campo). A busca é desta tabela, não a do `DataReport`:
// a dele filtra linha a linha e separaria o item do seu grupo; esta mantém o caminho e abre os
// grupos que têm resultado. O "Filtrar por coluna" é o do `DataReport` (pedido do usuário,
// 03/12/2026: a barra igual à das outras tabelas), mas olha a ÁRVORE INTEIRA (pedido do usuário,
// 03/12/2026: "só traz das lojas que estavam com o acordeão aberto"): o grupo fica se o valor
// dele (a soma dos itens) casa OU se algum item debaixo dele casa, mesmo FECHADO; o item fica
// se o valor dele casa. Cada grupo continua como o usuário deixou — aberto mostra os itens que
// casam, fechado fica fechado até ele abrir — e Abrir todos / Fechar todos seguem livres
// (pedido do usuário, 03/12/2026). O nome do item leva o caminho dos grupos, então filtrar a
// loja pelo nome mantém os itens dela. Exportar leva o que a tabela mostra com a busca e os
// filtros, uma linha por item, com uma coluna para cada nível de grupo — do grupo FECHADO, os
// itens dele que passam nos filtros.
//
// O `DataReport` não expõe o estado dos filtros nem a função que compara (a sintaxe `>100`,
// `a..b`, `!texto`…). A comparação é a dele: o filtro da coluna pega a função padrão da tabela
// (`defaultColumn.filterFn`, pela própria linha) e a aplica aos valores dos itens. Para o
// Exportar saber quais filtros estão ligados, o `autoRemove` do filtro avisa a cada valor
// digitado, e o clique que fecha a linha de filtros (o `DataReport` limpa todos) zera o estado
// aqui; a comparação de cada coluna fica guardada da última filtragem.

/** O filtro em uso numa coluna, aplicado a um valor qualquer. */
type Casa = (valor: unknown) => boolean

function casadorDaColuna<L>(row: Row<L>, columnId: string, filtro: unknown): Casa {
  const padrao = row.getAllCells()[0]?.getContext().table.options.defaultColumn?.filterFn
  if (typeof padrao === 'function')
    return (valor) =>
      padrao({ getValue: () => valor } as unknown as Row<L>, columnId, filtro, () => {})
  // Sem a função da tabela: contém o texto, sem acento.
  const termo = paraBusca(String(filtro ?? '').trim())
  return (valor) => paraBusca(String(valor ?? '')).includes(termo)
}

const RECUO = ['', 'pl-6', 'pl-12', 'pl-[4.5rem]']

interface Props<T> {
  grupos: GrupoDaArvore<T>[]
  campos: Campo<T>[]
  /** Cabeçalho da 1ª coluna (ex.: "Categoria / item"). */
  tituloNome: string
  nomeDoItem: (item: T) => string
  /** Um sinal antes do nome do item (ex.: o ⚠ de preço fora do padrão). */
  antesDoNome?: (item: T) => ReactNode
  /** O nome de cada nível de grupo, para as colunas do Excel (ex.: `['Loja', 'Categoria']`). */
  niveis: string[]
  /** Grupos que começam abertos (ex.: a categoria escolhida no seletor). */
  abertosDeInicio?: string[]
  nome: string
  contexto: string
  busca: string
  preencher: boolean
  consulta: Consulta
  acoes?: ReactNode
  carregando?: boolean
  /** Largura da 1ª coluna, em px (padrão 340). */
  largura?: number
  /** Título da coluna do item no Excel (padrão "Item"). */
  colunaDoItem?: string
  /** O texto ao lado do nome do grupo (padrão: `12 itens`). */
  contagem?: (n: number) => string
}

export function TabelaEmArvore<T>({
  grupos,
  campos,
  tituloNome,
  nomeDoItem,
  antesDoNome,
  niveis,
  abertosDeInicio,
  nome,
  contexto,
  busca,
  preencher,
  consulta,
  acoes,
  carregando = false,
  largura = 340,
  contagem = quantosItens,
  colunaDoItem = 'Item',
}: Props<T>) {
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(() => new Set(abertosDeInicio))
  const [termo, setTermo] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  // Os filtros por coluna ligados no `DataReport` (id da coluna → texto).
  const [filtros, setFiltros] = useState<Readonly<Record<string, string>>>({})
  const raiz = useRef<HTMLDivElement>(null)

  const alternar = useCallback(
    (id: string) =>
      setAbertos((a) => {
        const n = new Set(a)
        if (n.has(id)) n.delete(id)
        else n.add(id)
        return n
      }),
    []
  )

  const textoDoItem = useCallback(
    (i: T) =>
      [
        nomeDoItem(i),
        ...campos.filter((c) => c.tipo === 'texto').map((c) => c.valor(i) ?? ''),
      ].join(' '),
    [nomeDoItem, campos]
  )
  const t = paraBusca(termo.trim())
  const filtrados = useMemo(() => filtrarArvore(grupos, t, textoDoItem), [grupos, t, textoDoItem])
  const todosOsIds = useMemo(() => idsDosGrupos(grupos), [grupos])
  // Buscando, os grupos com resultado abrem sozinhos; com filtro, cada um fica como está.
  const abertosAgora = useMemo(
    () => (t ? new Set(idsDosGrupos(filtrados)) : abertos),
    [t, filtrados, abertos]
  )
  const linhas = useMemo(
    () => achatarArvore(filtrados, abertosAgora, campos, nomeDoItem, sorting),
    [filtrados, abertosAgora, campos, nomeDoItem, sorting]
  )
  const tudoAberto = todosOsIds.length > 0 && todosOsIds.every((id) => abertos.has(id))

  // O valor do item em cada coluna (o mesmo do `accessorFn`).
  const valorDoItem = useCallback(
    (columnId: string, item: T, caminho: string[]): unknown => {
      if (columnId === 'nome') return [...caminho, nomeDoItem(item)].join(' · ')
      return campos.find((c) => c.id === columnId)?.valor(item) ?? null
    },
    [campos, nomeDoItem]
  )

  // O filtro das colunas e, junto, a comparação de cada coluna guardada da última filtragem
  // (para o Exportar aplicar aos itens dos grupos fechados).
  const { filtroDaArvore, casadores } = useMemo(() => {
    const casadores = new Map<string, { filtro: unknown; casa: Casa }>()
    const filtroDaArvore = Object.assign(
      (row: Row<LinhaDaArvore<T>>, columnId: string, valor: unknown) => {
        let guardado = casadores.get(columnId)
        if (!guardado || guardado.filtro !== valor) {
          guardado = { filtro: valor, casa: casadorDaColuna(row, columnId, valor) }
          casadores.set(columnId, guardado)
        }
        const casa = guardado.casa
        const l = row.original
        if (l.tipo === 'item') return casa(valorDoItem(columnId, l.item, l.caminho))
        if (casa(row.getValue(columnId))) return true
        return itensComCaminho([l.grupo], l.caminho).some((i) =>
          casa(valorDoItem(columnId, i.item, i.caminho))
        )
      },
      {
        // Chamado pelo `DataReport` a cada valor digitado no filtro (inclusive ao limpar).
        autoRemove: (valor: unknown, coluna?: { id: string }) => {
          const texto = valor == null ? '' : String(valor)
          if (coluna)
            queueMicrotask(() =>
              setFiltros((f) => (f[coluna.id] === texto ? f : { ...f, [coluna.id]: texto }))
            )
          return texto.trim() === ''
        },
      }
    )
    return { filtroDaArvore, casadores }
  }, [valorDoItem])

  const colunas = useMemo<ColumnDef<LinhaDaArvore<T>, unknown>[]>(
    () => [
      {
        id: 'nome',
        header: tituloNome,
        // O filtro da coluna lê este valor: o item leva os grupos acima dele.
        accessorFn: (l) =>
          l.tipo === 'grupo' ? l.grupo.nome : [...l.caminho, nomeDoItem(l.item)].join(' · '),
        // Largura para o nome inteiro (a coluna é fixa à esquerda: rola junto com o resto).
        size: largura,
        filterFn: filtroDaArvore,
        meta: { mobile: 'primary', calculadora: false },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'item')
            return (
              <span
                className={cn(
                  'flex items-center gap-1.5 whitespace-nowrap',
                  RECUO[l.nivel - 1],
                  'ml-7'
                )}
              >
                {antesDoNome?.(l.item)}
                {nomeDoItem(l.item)}
              </span>
            )
          return (
            <span className={cn('flex min-w-0 items-center gap-1.5', RECUO[l.nivel])}>
              <button
                type="button"
                className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={l.aberto}
                aria-label={`${l.aberto ? 'Fechar' : 'Abrir'} ${l.grupo.nome}`}
                onClick={(e) => {
                  e.stopPropagation()
                  alternar(l.grupo.id)
                }}
              >
                <ChevronRight
                  className={cn(
                    'h-4 w-4 transition-transform duration-fast ease-default',
                    l.aberto && 'rotate-90'
                  )}
                />
              </button>
              <span
                className={cn(
                  'whitespace-nowrap text-foreground',
                  l.nivel === 0 ? 'font-semibold' : 'font-medium'
                )}
              >
                {l.grupo.nome}
              </span>
              <span className="shrink-0 whitespace-nowrap text-xs font-normal text-muted-foreground">
                {contagem(l.todos.length)}
              </span>
            </span>
          )
        },
      },
      ...campos.map<ColumnDef<LinhaDaArvore<T>, unknown>>((c) => ({
        id: c.id,
        header: cabecalhoDoCampo<LinhaDaArvore<T>>(c),
        accessorFn: (l) => (l.tipo === 'item' ? c.valor(l.item) : (c.noGrupo?.(l.todos) ?? null)),
        filterFn: filtroDaArvore,
        meta: { mobile: c.mobile, calculadora: calculadoraDoTipo(c.tipo), label: c.titulo },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'grupo')
            return c.noGrupo ? valorDoCampo(c, c.noGrupo(l.todos), true) : null
          return c.celula ? c.celula(l.item) : valorDoCampo(c, c.valor(l.item))
        },
      })),
    ],
    [campos, tituloNome, nomeDoItem, antesDoNome, alternar, largura, contagem, filtroDaArvore]
  )

  const visibilidade = useMemo(
    () => Object.fromEntries(campos.filter((c) => c.oculta).map((c) => [c.id, false])),
    [campos]
  )

  const exportar = async (visiveis: LinhaDaArvore<T>[]) => {
    // Uma linha por item, com o caminho dos grupos: o que a tabela mostra (busca e filtros);
    // o grupo aberto entra pelos itens à vista, o fechado pelos itens dele que passam nos filtros.
    const ligados = Object.entries(filtros).flatMap(([id, texto]) => {
      const guardado = casadores.get(id)
      return texto.trim() && guardado && String(guardado.filtro) === texto
        ? [{ id, casa: guardado.casa }]
        : []
    })
    const passa = (i: { caminho: string[]; item: T }) =>
      ligados.every((f) => f.casa(valorDoItem(f.id, i.item, i.caminho)))
    const out = visiveis.flatMap((l) =>
      l.tipo === 'item'
        ? [{ caminho: l.caminho, item: l.item }]
        : l.aberto
          ? []
          : itensComCaminho([l.grupo], l.caminho).filter(passa)
    )
    const colunasExcel: ColunaDoExcel<{ caminho: string[]; item: T }>[] = [
      ...niveis.map((n, k) => ({
        titulo: n,
        largura: 28,
        valor: (r: { caminho: string[] }) => r.caminho[k] ?? null,
      })),
      { titulo: colunaDoItem, largura: 44, valor: (r) => nomeDoItem(r.item) },
      ...excelDosCampos(campos).map((c) => ({ ...c, valor: (r: { item: T }) => c.valor(r.item) })),
    ]
    try {
      await exportarTabelaDoCartao(nome, contexto, colunasExcel, out, consulta)
    } catch (e) {
      console.error('[dashboard-preco] exportar tabela em árvore:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  return (
    // Fechar a linha de filtros limpa todos eles no `DataReport`: aqui também.
    <div
      ref={raiz}
      className="contents"
      onClickCapture={(e) => {
        const botao = (e.target as HTMLElement).closest('button[aria-label="Filtrar por coluna"]')
        if (botao && raiz.current?.querySelector('thead input')) setFiltros({})
      }}
    >
      <DataReport<LinhaDaArvore<T>>
        columns={colunas}
        data={linhas}
        loading={carregando}
        getRowId={(l) => l.id}
        sorting={sorting}
        onSortingChange={setSorting}
        columnPinning={{ left: ['nome'] }}
        linhaFixa={(l) => l.tipo === 'grupo' && l.nivel === 0 && l.aberto}
        secaoDaLinha={(l) => l.secao}
        zebra={false}
        rowClassName={(l) =>
          l.tipo === 'grupo'
            ? cn(
                l.nivel === 0 ? '[&>td]:!bg-muted' : '[&>td]:!bg-muted/50',
                'cursor-pointer [&>td:first-child]:!z-[16]'
              )
            : undefined
        }
        onRowClick={(l) => {
          if (l.tipo === 'grupo') alternar(l.grupo.id)
        }}
        dadosAoVivo
        countNoun="linhas"
        pageSize={500}
        calculadora={{
          rotulo: nome,
          contexto: `${consulta.de}|${consulta.ate}|${nome}`,
          linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberto,
        }}
        fillHeight={preencher}
        fullscreenToggle={false}
        columnVisibilityToggle
        initialColumnVisibility={visibilidade}
        filters={
          <div className="relative w-full min-w-0 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder={busca}
              aria-label={busca.replace(/…$/, '')}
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
              onClick={() => setAbertos(tudoAberto ? new Set() : new Set(todosOsIds))}
              disabled={t !== ''}
            >
              {tudoAberto ? (
                <ChevronsDownUp className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronsUpDown className="h-4 w-4" aria-hidden />
              )}
              {tudoAberto ? 'Fechar todos' : 'Abrir todos'}
            </Button>
          </>
        }
        onExport={exportar}
      />
    </div>
  )
}

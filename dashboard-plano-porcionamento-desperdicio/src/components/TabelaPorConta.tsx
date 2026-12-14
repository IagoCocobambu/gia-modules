import { useMemo, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { DataReport, Input, type ColumnDef } from '@gia-cb/ui'
import { comDica, formatar } from '../titulos'

// A tabela de uma visão no formato do Superset (pedido do usuário em 14/12/2026, para comparar
// os dados): a CONTA e o ITEM em duas colunas fixas à esquerda, uma linha por item, sem linha de
// total da conta. Como a célula mesclada do Superset, o nome da conta aparece só na 1ª linha de
// cada conta: cada conta é um `<tbody>` (`secaoDaLinha`) e o CSS esconde a conta das outras
// linhas — vale também com o filtro da grade ligado. Busca própria (pelo item ou pela conta) e
// sem ordenação por coluna: a ordem é a do plano (conta e item pelo número).
//
// O título de cada coluna leva a dica (padrão 25, pelo `Dica` do padrão 2) e o `meta.label`
// leva o nome por extenso (menu de colunas). As colunas com `grupo` ficam sob um cabeçalho de
// grupo (ex.: “%” sobre os percentuais, o mês, a loja). Tudo à esquerda, com `tabular-nums`
// (padrão 21).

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
}

interface Linha<T> {
  id: string
  conta: string
  item: T
}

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
  titulo?: ReactNode
  subtitulo?: ReactNode
  acoes?: ReactNode
  carregando: boolean
  /** No lugar da tabela vazia (erro, sem dado). */
  vazio?: ReactNode
  onExportar: (itens: T[]) => void | Promise<void>
  /** Largura da coluna do item (px). */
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
  titulo,
  subtitulo,
  acoes,
  carregando,
  vazio,
  onExportar,
  largura = 240,
  preencher,
  tourId,
}: Props<T>) {
  const [busca, setBusca] = useState('')
  const termo = semAcento(busca.trim())

  // Os itens que casam com a busca (pelo nome do item ou da conta), na ordem do plano.
  const linhas = useMemo<Linha<T>[]>(
    () =>
      itens
        .filter((i) => !termo || semAcento(`${contaDe(i)} ${nomeDe(i)}`).includes(termo))
        .map((item) => ({ id: `${contaDe(item)}:${idDe(item)}`, conta: contaDe(item), item })),
    [itens, termo, contaDe, nomeDe, idDe]
  )

  const columns = useMemo<ColumnDef<Linha<T>, unknown>[]>(() => {
    const folha = (c: Coluna<T>): ColumnDef<Linha<T>, unknown> => ({
      id: c.id,
      header: comDica(c.titulo, c.dica),
      accessorFn: (l) => c.item(l.item),
      meta: {
        label: c.grupo ? `${c.grupo.titulo} · ${c.nome}` : c.nome,
        calculadora: CALCULADORA[c.formato],
      },
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatar(c.formato, c.item(row.original.item))}
        </span>
      ),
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
        // O SDK centra o título do grupo, sem prop para alinhar (Q-01, padrão 21): no Plano
        // Individual o mês fica no meio das 13 colunas dele. Alinhar quando o SDK permitir.
        header: g.dica ? comDica(g.titulo, g.dica) : g.titulo,
        columns: filhas.map(folha),
      })
    }
    return [
      {
        id: 'conta',
        header: comDica('Conta', 'O grupo do item no plano (1 CARNES, 2 PEIXES…).'),
        size: 150,
        accessorFn: (l) => l.conta,
        meta: { label: 'Conta', calculadora: false },
        cell: ({ row }) => (
          <span className="celula-conta block truncate font-semibold text-foreground">
            {row.original.conta}
          </span>
        ),
      },
      {
        id: 'item',
        header: comDica('Item', 'O item, com o número do plano.'),
        // No celular, o item mais estreito: com a conta, as duas tomavam a tela toda.
        size: preencher ? largura : 160,
        accessorFn: (l) => nomeDe(l.item),
        meta: { label: 'Item', calculadora: false, mobile: 'primary' },
        cell: ({ row }) => (
          <span className="block truncate font-medium text-foreground">
            {nomeDe(row.original.item)}
          </span>
        ),
      },
      ...saida,
    ]
  }, [colunas, largura, nomeDe, preencher])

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
      // No celular só o item fica parado; a conta rola com os números.
      columnPinning={{ left: preencher ? ['conta', 'item'] : ['item'] }}
      // Cada conta num <tbody>; o nome dela só na 1ª linha, como a célula mesclada do Superset.
      secaoDaLinha={(l) => l.conta}
      className="[&_tbody>tr:not(:first-child)_.celula-conta]:invisible"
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
      actions={acoes}
      // O Excel leva os itens da busca, uma linha por item.
      onExport={() => onExportar(linhas.map((l) => l.item))}
    />
  )
}

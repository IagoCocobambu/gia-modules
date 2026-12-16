import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Search } from 'lucide-react'
import { Button, DataReport, EmptyState, Input, SearchableSelect, type ColumnDef } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { paraBusca } from '../comparativos'
import { comDica, formatar } from '../titulos'
import { ALTURA_NO_CELULAR } from '../hooks/use-altura-minima'
import { CabecalhoDaConta } from './CabecalhoDaConta'
import { CartaoDaTabela, type BlocoDoCartao } from './CartaoDaTabela'
import { MolduraDaTabela } from './MolduraDaTabela'

// A tabela de uma visão: cada CONTA do plano (1 PROTEÍNAS, 2 …) é uma linha que abre e fecha, com
// os ITENS dela dentro (pedido do usuário em 15/12/2026; antes, a conta e o item iam em duas
// colunas, como no Superset). As contas começam fechadas; abrem na seta, num clique na linha ou
// no “Abrir todas”, e a busca abre sozinha as que têm o que se procura. A linha da conta traz a
// soma dos itens nas colunas em que ela faz sentido (`soNoItem` marca as outras, que ficam “—”).
// Aberta, ela fica presa no alto enquanto os itens dela rolam. Mesmo jeito da aba Comparativos.
// Sem ordenação por coluna: a ordem é a do plano (conta e item pelo número).
//
// O título de cada coluna leva a dica (padrão 25, pelo `Dica` do padrão 2) e o `meta.label`
// leva o nome por extenso (menu de colunas). As colunas com `grupo` ficam sob um cabeçalho de
// grupo (ex.: “%” sobre os percentuais, o mês, a loja). Tudo à esquerda, com `tabular-nums`
// (padrão 21).
//
// ── NO CELULAR, CARTÕES (conceito §28) ──────────────────────────────────────
//
// Um cartão por conta e, ao abrir a conta, um por item. Nas visões por mês ou por loja, cada linha
// tem até 13 valores POR mês ou loja (centenas de campos): em vez de empilhar tudo, um seletor no
// alto escolhe o mês ou a loja, e todos os cartões mostram os valores dele. O Excel leva todos.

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
  /** Não se soma na conta (a medida, a quantidade em medidas diferentes): lá fica “—”. */
  soNoItem?: boolean
}

interface Linha<T> {
  id: string
  tipo: 'conta' | 'item'
  conta: string
  /** O item ou, na linha da conta, os itens dela somados. */
  dado: T
  /** Só na conta: quantos itens ela tem e se está aberta. */
  itens: number
  aberta: boolean
}

interface Conta<T> {
  nome: string
  soma: T
  itens: T[]
}

const CALCULADORA = {
  kg: 'numero',
  qtd: 'numero',
  pct: 'percentual',
  moeda: 'moeda',
  texto: false,
} as const

interface Props<T> {
  itens: T[]
  contaDe: (i: T) => string
  nomeDe: (i: T) => string
  idDe: (i: T) => string
  /** Os itens de uma conta somados num só, para a linha da conta. */
  somarConta: (itens: T[]) => T
  colunas: Coluna<T>[]
  titulo?: ReactNode
  subtitulo?: ReactNode
  acoes?: ReactNode
  carregando: boolean
  /** No lugar da tabela vazia (erro, sem dado). */
  vazio?: ReactNode
  onExportar: (itens: T[]) => void | Promise<void>
  /** Largura da coluna Conta / item (px). */
  largura?: number
  /** Altura cheia (computador); no celular a lista cresce com a página. */
  preencher: boolean
  tourId?: string
  /** O que é cada grupo de colunas (Mês, Loja, Ano): o nome do seletor do celular. */
  nomeDoGrupo?: string
}

/** Até tantos valores em grupos, o cartão mostra todos; acima, o seletor escolhe o grupo. */
const VALORES_SEM_SELETOR = 8

export function TabelaPorConta<T>({
  itens,
  contaDe,
  nomeDe,
  idDe,
  somarConta,
  colunas,
  titulo,
  subtitulo,
  acoes,
  carregando,
  vazio,
  onExportar,
  largura = 280,
  preencher,
  tourId,
  nomeDoGrupo,
}: Props<T>) {
  const [busca, setBusca] = useState('')
  const termo = paraBusca(busca)
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(() => new Set())
  const alternar = (conta: string) =>
    setAbertas((a) => {
      const n = new Set(a)
      if (!n.delete(conta)) n.add(conta)
      return n
    })

  // As contas do plano, na ordem dele, com a soma dos itens.
  const contas = useMemo<Conta<T>[]>(() => {
    const mapa = new Map<string, T[]>()
    for (const i of itens) {
      const daConta = mapa.get(contaDe(i))
      if (daConta) daConta.push(i)
      else mapa.set(contaDe(i), [i])
    }
    return [...mapa].map(([nome, lista]) => ({ nome, soma: somarConta(lista), itens: lista }))
  }, [itens, contaDe, somarConta])

  // Com busca: as contas que casam (com todos os itens) ou que têm item que casa (só eles).
  const achadas = useMemo<Conta<T>[]>(() => {
    if (!termo) return contas
    return contas
      .map((c) =>
        paraBusca(c.nome).includes(termo)
          ? c
          : { ...c, itens: c.itens.filter((i) => paraBusca(nomeDe(i)).includes(termo)) }
      )
      .filter((c) => c.itens.length > 0)
  }, [contas, termo, nomeDe])

  const linhas = useMemo<Linha<T>[]>(
    () =>
      achadas.flatMap((c) => {
        const aberta = termo !== '' || abertas.has(c.nome)
        const daConta: Linha<T> = {
          id: `conta:${c.nome}`,
          tipo: 'conta',
          conta: c.nome,
          dado: c.soma,
          itens: c.itens.length,
          aberta,
        }
        if (!aberta) return [daConta]
        return [
          daConta,
          ...c.itens.map<Linha<T>>((i) => ({
            id: `${c.nome}:${idDe(i)}`,
            tipo: 'item',
            conta: c.nome,
            dado: i,
            itens: 0,
            aberta: false,
          })),
        ]
      }),
    [achadas, abertas, termo, idDe]
  )
  const buscando = termo !== ''
  const tudoAberto = contas.length > 0 && contas.every((c) => abertas.has(c.nome))

  // Os meses, anos ou lojas que o seletor do celular oferece; sem seletor, o cartão mostra todos.
  const grupos = useMemo(() => {
    if (preencher || !nomeDoGrupo) return []
    const agrupadas = colunas.filter((c) => c.grupo)
    if (agrupadas.length <= VALORES_SEM_SELETOR) return []
    const unicos = new Map(agrupadas.map((c) => [c.grupo!.id, c.grupo!.titulo]))
    return unicos.size > 1 ? [...unicos].map(([value, label]) => ({ value, label })) : []
  }, [colunas, nomeDoGrupo, preencher])
  const [grupoEscolhido, setGrupoEscolhido] = useState<string | null>(null)
  // Sem escolha (ou com a escolha fora da consulta nova): o último mês, a primeira loja.
  const grupo =
    grupos.find((g) => g.value === grupoEscolhido) ??
    (nomeDoGrupo === 'Loja' ? grupos[0] : grupos[grupos.length - 1])

  const cartao = (l: Linha<T>) => {
    const blocos: BlocoDoCartao[] = []
    for (const c of colunas) {
      if (c.grupo && grupo && c.grupo.id !== grupo.value) continue
      // Na conta, o que não se soma fica de fora (na tabela é “—”).
      if (l.tipo === 'conta' && (c.soNoItem || c.item(l.dado) === null)) continue
      const id = c.grupo?.id ?? 'geral'
      let b = blocos.find((x) => x.id === id)
      if (!b) blocos.push((b = { id, titulo: c.grupo?.titulo, campos: [] }))
      b.campos.push({ id: c.id, rotulo: c.titulo, valor: formatar(c.formato, c.item(l.dado)) })
    }
    // O mês ou a loja sem lançamento: uma frase, e não uma grade de traços.
    const semValor =
      !!grupo &&
      colunas.every((c) => c.grupo?.id !== grupo.value || (c.item(l.dado) ?? null) === null)
    const visiveis = semValor ? [] : blocos
    const vazio = grupo ? `Sem lançamento em ${grupo.label}.` : undefined
    if (l.tipo === 'conta')
      return (
        <div className={cn('-m-3 p-3', l.aberta && 'bg-muted')}>
          <CartaoDaTabela
            cabecalho={
              <CabecalhoDaConta
                nome={l.conta}
                itens={l.itens}
                aberta={l.aberta}
                travada={buscando}
                onAlternar={() => alternar(l.conta)}
              />
            }
            blocos={visiveis}
            vazio={vazio}
          />
        </div>
      )
    return (
      <div className="border-l-2 border-primary/40 pl-3">
        <CartaoDaTabela
          cabecalho={<p className="text-sm font-semibold text-foreground">{nomeDe(l.dado)}</p>}
          blocos={visiveis}
          vazio={semValor ? vazio : undefined}
        />
      </div>
    )
  }

  const columns = useMemo<ColumnDef<Linha<T>, unknown>[]>(() => {
    const valor = (c: Coluna<T>, l: Linha<T>) =>
      l.tipo === 'conta' && c.soNoItem ? null : c.item(l.dado)
    const folha = (c: Coluna<T>): ColumnDef<Linha<T>, unknown> => ({
      id: c.id,
      header: comDica(c.titulo, c.dica),
      accessorFn: (l) => valor(c, l),
      meta: {
        label: c.grupo ? `${c.grupo.titulo} · ${c.nome}` : c.nome,
        calculadora: CALCULADORA[c.formato],
      },
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatar(c.formato, valor(c, row.original))}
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
        id: 'nome',
        header: comDica(
          'Conta / item',
          'As contas do plano (1 PROTEÍNAS, 2 …) e, ao abrir a conta, os itens dela. A linha da conta traz a soma dos itens.'
        ),
        size: preencher ? largura : 200,
        accessorFn: (l) => (l.tipo === 'conta' ? l.conta : nomeDe(l.dado)),
        meta: { label: 'Conta / item', calculadora: false, mobile: 'primary' },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'item')
            return (
              <span className={cn('block truncate text-foreground', preencher ? 'pl-8' : 'pl-4')}>
                {nomeDe(l.dado)}
              </span>
            )
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none [@media(hover:none)]:h-9 [@media(hover:none)]:w-9"
                aria-expanded={l.aberta}
                aria-label={`${l.aberta ? 'Fechar' : 'Abrir'} ${l.conta}`}
                disabled={buscando}
                onClick={(e) => {
                  e.stopPropagation()
                  alternar(l.conta)
                }}
              >
                <ChevronRight
                  className={cn(
                    'h-4 w-4 transition-transform duration-fast ease-default',
                    l.aberta && 'rotate-90'
                  )}
                />
              </button>
              <span className="truncate font-semibold text-foreground">{l.conta}</span>
              {preencher && (
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                  {l.itens} {l.itens === 1 ? 'item' : 'itens'}
                </span>
              )}
            </span>
          )
        },
      },
      ...saida,
    ]
  }, [colunas, largura, nomeDe, preencher, buscando])

  return (
    <MolduraDaTabela preencher={preencher}>
      <DataReport<Linha<T>>
        // No celular só o nome: a tabela fica escondida e os valores estão nos cartões.
        columns={preencher ? columns : columns.slice(0, 1)}
        data={linhas}
        loading={carregando}
        title={titulo}
        subtitle={subtitulo}
        toolbarTourId={tourId}
        getRowId={(l) => l.id}
        enableSorting={false}
        columnPinning={{ left: ['nome'] }}
        // A conta aberta fica presa no alto até o fim dos itens dela (cada conta num <tbody>).
        linhaFixa={(l) => l.tipo === 'conta' && l.aberta}
        secaoDaLinha={(l) => l.conta}
        zebra={false}
        rowClassName={(l) =>
          l.tipo === 'conta' ? '[&>td]:!bg-muted cursor-pointer font-medium' : undefined
        }
        // No celular, o alto do cartão da conta é o botão; o resto do cartão não abre nada.
        onRowClick={
          preencher
            ? (l) => {
                if (l.tipo === 'conta' && !buscando) alternar(l.conta)
              }
            : undefined
        }
        dadosAoVivo
        countNoun="linhas"
        pageSize={1000}
        mobileLayout={preencher ? 'table' : 'cards'}
        renderCard={preencher ? undefined : cartao}
        calculadora={{
          // Shift + clique: a conta aberta não entra junto com os itens dela (sairia em dobro).
          linhaNoIntervalo: (l) => l.tipo === 'item' || !l.aberta,
        }}
        fillHeight={preencher}
        maxBodyHeight={ALTURA_NO_CELULAR}
        fullscreenToggle={false}
        columnVisibilityToggle={preencher}
        emptyState={
          buscando && contas.length > 0 ? (
            <EmptyState
              title="Nada encontrado"
              description="Nenhuma conta ou item com esse nome."
            />
          ) : (
            vazio
          )
        }
        filters={
          <>
            {grupo && (
              <div className="flex w-full min-w-0 items-center gap-2 sm:w-64">
                <span className="shrink-0 text-xs text-muted-foreground">{nomeDoGrupo}</span>
                <div className="min-w-0 flex-1">
                  <SearchableSelect<string>
                    options={grupos}
                    value={grupo.value}
                    onChange={setGrupoEscolhido}
                    searchPlaceholder={`Buscar ${nomeDoGrupo?.toLowerCase()}…`}
                    triggerProps={{ 'aria-label': `${nomeDoGrupo} dos cartões` }}
                  />
                </div>
              </div>
            )}
            <div className="relative w-full min-w-0 sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar conta ou item…"
                aria-label="Buscar conta ou item"
                className="pl-9"
              />
            </div>
          </>
        }
        actions={
          <>
            <Button
              variant="ghost"
              // No celular, só o ícone (padrão 27), do tamanho dos ícones do SDK; o `after` aumenta a área de toque.
              className={cn(
                'shrink-0',
                !preencher
                  ? "relative h-9 w-9 px-0 after:absolute after:-inset-1 after:content-['']"
                  : 'h-9 gap-1.5 px-3 [@media(hover:none)]:h-11'
              )}
              aria-label={tudoAberto ? 'Fechar todas as contas' : 'Abrir todas as contas'}
              onClick={() =>
                setAbertas(tudoAberto ? new Set() : new Set(contas.map((c) => c.nome)))
              }
              disabled={buscando || contas.length === 0}
            >
              {tudoAberto ? (
                <ChevronsDownUp className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronsUpDown className="h-4 w-4" aria-hidden />
              )}
              {preencher && (tudoAberto ? 'Fechar todas' : 'Abrir todas')}
            </Button>
            {acoes}
          </>
        }
        // O Excel leva os itens da busca, das contas abertas ou não, uma linha por item.
        onExport={() => onExportar(achadas.flatMap((c) => c.itens))}
      />
    </MolduraDaTabela>
  )
}

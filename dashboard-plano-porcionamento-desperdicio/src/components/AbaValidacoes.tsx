import { useCallback, useMemo, useState } from 'react'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, ClipboardCheck } from 'lucide-react'
import {
  Badge,
  Button,
  DataReport,
  EmptyState,
  MultiSelect,
  toast,
  type ColumnDef,
  type MultiSelectOption,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useValidacoes } from '../api/dashboard-plano-porcionamento-desperdicio'
import { exportarAba } from '../exportar'
import {
  formatMoeda,
  mesAtualSp,
  mesCurto,
  naOrdemDasLojas,
  NOME_PLANO,
  nomeDaLoja,
  textoDoPeriodo,
} from '../helpers'
import { ALTURA_NO_CELULAR, PREENCHE } from '../hooks/use-altura-minima'
import { comDica } from '../titulos'
import type { Consulta, LojaDoPlano, Plano } from '../types'
import {
  linhasDoCadastro,
  linhasDoMapa,
  recortarMapa,
  REGRAS,
  REGRAS_DO_CADASTRO,
  type Caso,
  type LinhaDoCadastro,
  type LinhaDoMapa,
  type Regra,
} from '../validacoes'
import { Escolha } from './Escolha'
import { MensagemErro } from './MensagemErro'
import { MolduraDaTabela } from './MolduraDaTabela'

// A aba VALIDAÇÕES (conceito §14, proposta E escolhida pelo usuário em 14/12/2026): o mapa da
// Validações do Dashboard de Manutenção para o que é DA LOJA (Lançamentos: uma linha por mês e
// loja, uma coluna por regra, o clique abre os casos) e uma vista à parte para o que é DO ITEM
// (Cadastro: uma linha por item, corrigido uma vez só no cadastro do plano). As regras ficam em
// `src/validacoes.ts`.

type Ver = 'lancamentos' | 'cadastro'
type Mostrar = 'comCasos' | 'todas'

type LinhaDaGrade =
  | { tipo: 'loja'; id: string; base: LinhaDoMapa; aberta: boolean }
  | { tipo: 'caso'; id: string; base: LinhaDoMapa; caso: Caso }

const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

/** O selo da contagem: ✓ verde quando não há caso, o número em vermelho quando há. */
function SeloDaRegra({ n, tom = 'destructive' }: { n: number; tom?: 'destructive' | 'warning' }) {
  return n === 0 ? (
    <Badge variant="success" className="whitespace-nowrap">
      ✓
    </Badge>
  ) : (
    <Badge variant={tom} className="whitespace-nowrap tabular-nums">
      {n.toLocaleString('pt-BR')}
    </Badge>
  )
}

function SeloConferir({ n, de }: { n: number; de: number }) {
  return n === 0 ? (
    <Badge variant="success" className="whitespace-nowrap">
      ✓ ok
    </Badge>
  ) : (
    <Badge variant="destructive" className="whitespace-nowrap tabular-nums">
      {n} de {de}
    </Badge>
  )
}

/** Os itens dos casos da linha, curtos (o resumo da linha fechada). */
function resumoDosCasos(casos: Caso[], regras: Regra[]): string {
  if (casos.length === 0) return ''
  const itens = [...new Set(casos.filter((c) => c.item).map((c) => c.item))]
  const semItem = casos
    .filter((c) => !c.item)
    .map((c) => regras.find((r) => r.id === c.regra)?.rotulo ?? c.regra)
  const partes = [...new Set(semItem), ...itens]
  return partes.length > 3
    ? `${partes.slice(0, 3).join(', ')} e mais ${partes.length - 3}`
    : partes.join(', ')
}

interface Props {
  consulta: Consulta
  plano: Plano
  mapaDeLojas: ReadonlyMap<number, LojaDoPlano>
  compacto: boolean
  comTour: boolean
}

export function AbaValidacoes({ consulta, plano, mapaDeLojas, compacto, comTour }: Props) {
  const q = useValidacoes(consulta, plano)
  const regras = REGRAS[plano]
  const regrasDoCadastro = REGRAS_DO_CADASTRO[plano]

  const [ver, setVer] = useState<Ver>('lancamentos')
  const [mostrar, setMostrar] = useState<Mostrar>('comCasos')
  const [marcadas, setMarcadas] = useState<string[]>(() => regras.map((r) => r.id))
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(() => new Set())

  const mesAtual = useMemo(() => Number(mesAtualSp().replace('-', '')), [])
  const todasAsLinhas = useMemo(
    () =>
      q.data
        ? naOrdemDasLojas(linhasDoMapa(q.data, consulta, mesAtual), mapaDeLojas, (l) => l.loja)
        : [],
    [q.data, consulta, mesAtual, mapaDeLojas]
  )
  const regrasMarcadas = useMemo(
    () => regras.filter((r) => marcadas.includes(r.id)),
    [regras, marcadas]
  )
  const mapa = useMemo(
    () => recortarMapa(todasAsLinhas, new Set(marcadas), mostrar === 'todas'),
    [todasAsLinhas, marcadas, mostrar]
  )
  const comCasos = useMemo(
    () => (mostrar === 'todas' ? mapa.filter((l) => l.conferir > 0).length : mapa.length),
    [mapa, mostrar]
  )
  const cadastro = useMemo(() => (q.data ? linhasDoCadastro(q.data) : []), [q.data])

  const alternar = useCallback(
    (id: string) =>
      setAbertas((a) => {
        const n = new Set(a)
        if (n.has(id)) n.delete(id)
        else n.add(id)
        return n
      }),
    []
  )
  const comCaso = mapa.filter((l) => l.casos.length > 0)
  const tudoAberto = comCaso.length > 0 && comCaso.every((l) => abertas.has(l.id))

  const grade = useMemo<LinhaDaGrade[]>(
    () =>
      mapa.flatMap<LinhaDaGrade>((l) => {
        const aberta = !compacto && abertas.has(l.id) && l.casos.length > 0
        const loja: LinhaDaGrade = { tipo: 'loja', id: l.id, base: l, aberta }
        if (!aberta) return [loja]
        return [
          loja,
          ...l.casos.map<LinhaDaGrade>((caso, k) => ({
            tipo: 'caso',
            id: `${l.id}|${k}`,
            base: l,
            caso,
          })),
        ]
      }),
    [mapa, abertas, compacto]
  )

  const nome = useCallback((n: number) => nomeDaLoja(mapaDeLojas, n), [mapaDeLojas])

  // ── Lançamentos: o mapa ────────────────────────────────────────────────

  const colunas = useMemo<ColumnDef<LinhaDaGrade, unknown>[]>(
    () => [
      {
        id: 'mes',
        header: comDica('Mês', 'O mês do plano.'),
        accessorFn: (l) => mesCurto(l.base.mes),
        size: 80,
        meta: { label: 'Mês', mobile: 'hidden', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'loja' ? (
            <span className="whitespace-nowrap tabular-nums">
              {mesCurto(row.original.base.mes)}
            </span>
          ) : null,
      },
      {
        id: 'loja',
        header: comDica('Loja', 'A loja; o clique na linha abre os casos, item a item.'),
        accessorFn: (l) => (l.tipo === 'loja' ? nome(l.base.loja) : l.caso.item),
        size: 240,
        meta: { label: 'Loja', mobile: 'primary', calculadora: false },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'caso')
            return (
              <span className="ml-7 block truncate text-xs font-medium text-muted-foreground">
                {l.caso.item || regras.find((r) => r.id === l.caso.regra)?.rotulo}
              </span>
            )
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              {l.base.casos.length > 0 ? (
                <button
                  type="button"
                  className="-my-1 -ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={l.aberta}
                  aria-label={`${l.aberta ? 'Fechar' : 'Abrir'} os casos de ${nome(l.base.loja)} em ${mesCurto(l.base.mes)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    alternar(l.id)
                  }}
                >
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 transition-transform duration-fast ease-default',
                      l.aberta && 'rotate-90'
                    )}
                  />
                </button>
              ) : (
                <span className="w-6 shrink-0" aria-hidden />
              )}
              <span className="truncate font-medium">{nome(l.base.loja)}</span>
            </span>
          )
        },
      },
      {
        id: 'conferir',
        header: comDica(
          'Conferir',
          'Quantas das regras marcadas têm caso na loja e no mês. ✓ ok = nada a conferir.'
        ),
        accessorFn: (l) => l.base.conferir,
        size: 96,
        meta: { label: 'Conferir', mobile: 'primary', calculadora: false },
        cell: ({ row }) =>
          row.original.tipo === 'loja' ? (
            <SeloConferir n={row.original.base.conferir} de={regrasMarcadas.length} />
          ) : null,
      },
      ...regrasMarcadas.map<ColumnDef<LinhaDaGrade, unknown>>((r) => ({
        id: `regra-${r.id}`,
        header: comDica(r.curto, `${r.rotulo}. ${r.dica} O número é a quantidade de casos.`),
        accessorFn: (l) => l.base.porRegra[r.id] ?? 0,
        size: 92,
        meta: { label: r.rotulo, mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'loja') return <SeloDaRegra n={l.base.porRegra[r.id] ?? 0} />
          return l.caso.regra === r.id ? (
            <span
              className="inline-block h-2 w-2 rounded-full bg-destructive"
              aria-label={r.rotulo}
            />
          ) : null
        },
      })),
      {
        id: 'oQue',
        header: comDica(
          'O que conferir',
          'Linha fechada: os itens com caso. Aberta: o que foi lançado e com o que foi comparado, caso a caso.'
        ),
        accessorFn: (l) =>
          l.tipo === 'loja' ? resumoDosCasos(l.base.casos, regras) : l.caso.texto,
        size: 380,
        meta: { label: 'O que conferir', mobile: 'detail', calculadora: false },
        cell: ({ row }) => {
          const l = row.original
          if (l.tipo === 'caso')
            return (
              <span className="block min-w-[16rem] whitespace-normal text-xs text-foreground">
                {l.caso.texto}
              </span>
            )
          return (
            <span className="block truncate text-xs text-muted-foreground">
              {resumoDosCasos(l.base.casos, regras)}
            </span>
          )
        },
      },
    ],
    [alternar, nome, regras, regrasMarcadas]
  )

  // ── Cadastro: um item por linha ────────────────────────────────────────

  const ehDesperdicio = plano === 'desperdicio'
  const colunasDoCadastro = useMemo<ColumnDef<LinhaDoCadastro, unknown>[]>(() => {
    const regraDe = (id: string) => regrasDoCadastro.find((r) => r.id === id)
    const base: ColumnDef<LinhaDoCadastro, unknown>[] = [
      {
        id: 'item',
        header: comDica('Item', 'O item do plano.'),
        accessorFn: (l) => l.item,
        size: 280,
        meta: { label: 'Item', mobile: 'primary', calculadora: false },
        cell: ({ row }) => <span className="block truncate font-medium">{row.original.item}</span>,
      },
      {
        id: 'regra',
        header: comDica(
          'Regra',
          'O que está errado no item. Passe o mouse no selo para a explicação.'
        ),
        accessorFn: (l) => regraDe(l.regra)?.rotulo ?? l.regra,
        meta: { label: 'Regra', mobile: 'primary', calculadora: false },
        cell: ({ row }) => (
          <Badge variant="warning" className="whitespace-nowrap">
            {regraDe(row.original.regra)?.rotulo ?? row.original.regra}
          </Badge>
        ),
      },
    ]
    if (ehDesperdicio)
      base.push({
        id: 'medida',
        header: comDica('Medida', 'A unidade em que a perda do item é lançada.'),
        accessorFn: (l) => l.medida,
        meta: { label: 'Medida', mobile: 'detail', calculadora: false },
      })
    base.push(
      {
        id: 'lancamentos',
        header: comDica(
          'Lançamentos',
          'Quantas vezes (loja e mês) o item entrou no plano com o problema.'
        ),
        accessorFn: (l) => l.lancamentos,
        meta: { label: 'Lançamentos', mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.lancamentos.toLocaleString('pt-BR')}</span>
        ),
      },
      {
        id: 'lojas',
        header: comDica('Lojas', 'Em quantas lojas o problema aparece.'),
        accessorFn: (l) => l.lojas,
        meta: { label: 'Lojas', mobile: 'detail', calculadora: 'numero' },
        cell: ({ row }) => <span className="tabular-nums">{row.original.lojas}</span>,
      }
    )
    if (ehDesperdicio)
      base.push(
        {
          id: 'cadastro',
          header: comDica(
            'Custo no cadastro',
            'O custo do item no cadastro do plano, por unidade.'
          ),
          accessorFn: (l) => l.referencia,
          meta: { label: 'Custo no cadastro', mobile: 'detail', calculadora: 'moeda' },
          cell: ({ row }) => (
            <span
              className={cn(
                'tabular-nums',
                row.original.referencia === 0 && 'font-semibold text-destructive'
              )}
            >
              {formatMoeda(row.original.referencia)}
            </span>
          ),
        },
        {
          id: 'plano',
          header: comDica(
            'Custo no plano',
            'O custo lançado no plano, por unidade: a mediana dos lançamentos que fogem do cadastro.'
          ),
          accessorFn: (l) => l.lancado,
          meta: { label: 'Custo no plano', mobile: 'detail', calculadora: 'moeda' },
          cell: ({ row }) => (
            <span className="tabular-nums">{formatMoeda(row.original.lancado)}</span>
          ),
        },
        {
          id: 'valorPeloPlano',
          header: comDica(
            'Perda pelo custo do plano',
            'Item sem custo: quanto a perda daria pelo custo lançado no plano. Conta: Quantidade × custo do plano. Não entra nos números da tela.'
          ),
          accessorFn: (l) => l.valorPeloPlano,
          meta: { label: 'Perda pelo custo do plano', mobile: 'detail', calculadora: 'moeda' },
          cell: ({ row }) => (
            <span className="tabular-nums">
              {row.original.valorPeloPlano ? formatMoeda(row.original.valorPeloPlano) : '—'}
            </span>
          ),
        }
      )
    else
      base.push(
        {
          id: 'mediana',
          header: comDica(
            'Mediana do item',
            'O preço de compra do meio do item, nas lojas e meses da consulta, por kg.'
          ),
          accessorFn: (l) => l.referencia,
          meta: { label: 'Mediana do item', mobile: 'detail', calculadora: 'moeda' },
          cell: ({ row }) => (
            <span className="tabular-nums">{formatMoeda(row.original.referencia)}</span>
          ),
        },
        {
          id: 'lancado',
          header: comDica(
            'Preços lançados',
            'Preço fora da curva: o menor e o maior preço de compra lançados fora da faixa (⅓ a 3× a mediana).'
          ),
          accessorFn: (l) => l.lancado,
          meta: { label: 'Preços lançados', mobile: 'detail', calculadora: false },
          cell: ({ row }) => {
            const l = row.original
            if (l.lancado === null) return <span className="text-muted-foreground">—</span>
            return (
              <span className="whitespace-nowrap tabular-nums">
                {l.lancado === l.lancadoAte
                  ? formatMoeda(l.lancado)
                  : `${formatMoeda(l.lancado)} a ${formatMoeda(l.lancadoAte)}`}
              </span>
            )
          },
        }
      )
    return base
  }, [ehDesperdicio, regrasDoCadastro])

  // ── Exportar ───────────────────────────────────────────────────────────

  const contexto = `${NOME_PLANO[plano]} · ${textoDoPeriodo(consulta.periodo)} · ${plural(consulta.lojas.length, 'loja', 'lojas')}`
  const exportarLancamentos = async (visiveis: LinhaDaGrade[]) => {
    const casos = visiveis
      .filter((l): l is Extract<LinhaDaGrade, { tipo: 'loja' }> => l.tipo === 'loja')
      .flatMap((l) => l.base.casos.map((c) => ({ l: l.base, c })))
    if (casos.length === 0) {
      toast.error('Nenhum caso para exportar.')
      return
    }
    try {
      await exportarAba({
        aba: 'Validações',
        contexto: `${contexto} · regras: ${regrasMarcadas.map((r) => r.rotulo).join(', ')}`,
        periodo: textoDoPeriodo(consulta.periodo),
        fixas: [
          { titulo: 'Mês', largura: 10, valor: (x) => mesCurto(x.l.mes) },
          { titulo: 'Loja', largura: 26, valor: (x) => nome(x.l.loja) },
          {
            titulo: 'Regra',
            largura: 30,
            valor: (x) => regras.find((r) => r.id === x.c.regra)?.rotulo ?? x.c.regra,
          },
          { titulo: 'Item', largura: 30, valor: (x) => x.c.item || null },
          { titulo: 'O que conferir', largura: 70, valor: (x) => x.c.texto },
          { titulo: 'Lançado', largura: 14, valor: (x) => x.c.lancado },
          { titulo: 'Referência', largura: 14, valor: (x) => x.c.referencia },
        ],
        colunas: [],
        linhas: casos,
      })
    } catch (e) {
      console.error('[dashboard-plano-porcionamento-desperdicio] exportar validações:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }
  const exportarCadastro = async (visiveis: LinhaDoCadastro[]) => {
    if (visiveis.length === 0) {
      toast.error('Nenhum item para exportar.')
      return
    }
    try {
      await exportarAba({
        aba: 'Validações - cadastro',
        contexto,
        periodo: textoDoPeriodo(consulta.periodo),
        fixas: [
          { titulo: 'Item', largura: 34, valor: (l) => l.item },
          {
            titulo: 'Regra',
            largura: 26,
            valor: (l) => regrasDoCadastro.find((r) => r.id === l.regra)?.rotulo ?? l.regra,
          },
          ...(ehDesperdicio
            ? [{ titulo: 'Medida', largura: 10, valor: (l: LinhaDoCadastro) => l.medida }]
            : []),
          { titulo: 'Lançamentos', largura: 12, valor: (l) => l.lancamentos },
          { titulo: 'Lojas', largura: 8, valor: (l) => l.lojas },
          ...(ehDesperdicio
            ? [
                {
                  titulo: 'Custo no cadastro (R$)',
                  largura: 16,
                  valor: (l: LinhaDoCadastro) => l.referencia,
                },
                {
                  titulo: 'Custo no plano (R$)',
                  largura: 16,
                  valor: (l: LinhaDoCadastro) => l.lancado,
                },
                {
                  titulo: 'Perda pelo custo do plano (R$)',
                  largura: 20,
                  valor: (l: LinhaDoCadastro) => l.valorPeloPlano,
                },
              ]
            : [
                {
                  titulo: 'Mediana do item (R$/kg)',
                  largura: 18,
                  valor: (l: LinhaDoCadastro) => l.referencia,
                },
                {
                  titulo: 'Menor preço lançado (R$/kg)',
                  largura: 18,
                  valor: (l: LinhaDoCadastro) => l.lancado,
                },
                {
                  titulo: 'Maior preço lançado (R$/kg)',
                  largura: 18,
                  valor: (l: LinhaDoCadastro) => l.lancadoAte,
                },
              ]),
        ],
        colunas: [],
        linhas: visiveis,
      })
    } catch (e) {
      console.error('[dashboard-plano-porcionamento-desperdicio] exportar cadastro:', e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    }
  }

  if (q.error && !q.isFetching)
    return (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
        <MensagemErro
          erro={q.error}
          origem={`Validações do ${NOME_PLANO[plano].toLowerCase()}`}
          onTentarDeNovo={() => void q.refetch()}
        />
      </div>
    )

  const carregando = q.isFetching && !q.data
  const opcoesDeRegras: MultiSelectOption[] = regras.map((r) => ({ value: r.id, label: r.rotulo }))

  const controles = (
    <div
      className="@container flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2"
      data-tour={
        comTour ? 'dashboard-plano-porcionamento-desperdicio-validacoes-controles' : undefined
      }
    >
      <div className="grid w-full grid-cols-2 gap-2 @3xl:flex @3xl:w-auto @3xl:items-center">
        <Escolha<Ver>
          value={ver}
          onChange={setVer}
          ariaLabel="O que ver"
          rotulo="Ver"
          rotuloVisivel
          options={[
            { value: 'lancamentos', label: 'Lançamentos' },
            { value: 'cadastro', label: 'Cadastro' },
          ]}
        />
        {ver === 'lancamentos' && (
          <>
            <div className="min-w-0 @3xl:w-52">
              <MultiSelect
                options={opcoesDeRegras}
                value={marcadas}
                onChange={(v) => {
                  const m = new Set(v)
                  setMarcadas(regras.filter((r) => m.has(r.id)).map((r) => r.id))
                }}
                label="Regras"
                placeholder="Escolher regras"
                searchable={false}
                selectAll
                aria-label="Regras conferidas"
                className="h-8 w-full text-xs"
                contentClassName="w-72"
                disabled={carregando}
                icon={<ClipboardCheck className="h-4 w-4" aria-hidden />}
              />
            </div>
            <Escolha<Mostrar>
              value={mostrar}
              onChange={setMostrar}
              ariaLabel="Linhas mostradas"
              rotulo="Mostrar"
              options={[
                { value: 'comCasos', label: 'Só com casos' },
                { value: 'todas', label: 'Todas' },
              ]}
            />
          </>
        )}
      </div>
    </div>
  )

  const vazio = (
    <div className="custom-scrollbar flex justify-center overflow-y-auto py-12">
      <EmptyState
        icon={ClipboardCheck}
        title={
          ver === 'cadastro'
            ? 'Nada a conferir no cadastro'
            : marcadas.length === 0
              ? 'Nenhuma regra marcada'
              : 'Nada a conferir'
        }
        description={
          ver === 'cadastro'
            ? `Nenhum item do ${NOME_PLANO[plano].toLowerCase()} com problema no cadastro em ${textoDoPeriodo(consulta.periodo)}.`
            : marcadas.length === 0
              ? 'Marque ao menos uma regra em Regras.'
              : `As lojas escolhidas não têm caso nas regras marcadas em ${textoDoPeriodo(consulta.periodo)}.`
        }
      />
    </div>
  )

  const cartao = (l: LinhaDaGrade) => {
    const aberta = abertas.has(l.id)
    const b = l.base
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">{nome(b.loja)}</div>
            <div className="text-xs text-muted-foreground">{mesCurto(b.mes)}</div>
          </div>
          <SeloConferir n={b.conferir} de={regrasMarcadas.length} />
        </div>
        {b.casos.length > 0 && (
          <dl className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-sm">
            {regrasMarcadas
              .filter((r) => (b.porRegra[r.id] ?? 0) > 0)
              .map((r) => (
                <div key={r.id} className="contents">
                  <dt className="truncate text-muted-foreground">{r.rotulo}</dt>
                  <dd>
                    <SeloDaRegra n={b.porRegra[r.id] ?? 0} />
                  </dd>
                </div>
              ))}
          </dl>
        )}
        {aberta && (
          <ul className="flex flex-col gap-1.5 text-xs">
            {b.casos.map((c, k) => (
              <li key={k} className="rounded-md bg-muted px-2 py-1">
                {c.item && <span className="font-medium text-foreground">{c.item} · </span>}
                <span className="text-muted-foreground">{c.texto}</span>
              </li>
            ))}
          </ul>
        )}
        {b.casos.length > 0 && (
          <Button
            variant="ghost"
            className="h-11 justify-start gap-1.5 px-2"
            aria-expanded={aberta}
            onClick={(e) => {
              e.stopPropagation()
              alternar(l.id)
            }}
          >
            {aberta ? (
              <ChevronsDownUp className="h-4 w-4" aria-hidden />
            ) : (
              <ChevronsUpDown className="h-4 w-4" aria-hidden />
            )}
            {aberta
              ? 'Ocultar os casos'
              : b.casos.length === 1
                ? 'Ver o caso'
                : `Ver os ${b.casos.length.toLocaleString('pt-BR')} casos`}
          </Button>
        )}
      </div>
    )
  }

  const cartaoDoCadastro = (l: LinhaDoCadastro) => {
    const r = regrasDoCadastro.find((x) => x.id === l.regra)
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 truncate font-semibold text-foreground">{l.item}</span>
          <Badge variant="warning" className="whitespace-nowrap">
            {r?.curto ?? l.regra}
          </Badge>
        </div>
        <div className="text-xs text-muted-foreground">
          {plural(l.lancamentos, 'lançamento', 'lançamentos')} em {plural(l.lojas, 'loja', 'lojas')}
          {ehDesperdicio && l.medida ? ` · ${l.medida}` : ''}
        </div>
        <div className="text-xs tabular-nums text-foreground">
          {ehDesperdicio
            ? l.regra === 'semCusto'
              ? `Custo no cadastro R$ 0,00${l.valorPeloPlano ? ` · pelo custo do plano, ${formatMoeda(l.valorPeloPlano)}` : ''}`
              : `Cadastro ${formatMoeda(l.referencia)} · plano ${formatMoeda(l.lancado)}`
            : `Mediana ${formatMoeda(l.referencia)}/kg${l.lancado !== null ? ` · lançado ${formatMoeda(l.lancado)}${l.lancadoAte !== l.lancado ? ` a ${formatMoeda(l.lancadoAte)}` : ''}` : ''}`}
        </div>
      </div>
    )
  }

  const totalLancamentos = new Set(todasAsLinhas.map((l) => l.id)).size

  return (
    <div
      className={cn('flex flex-col gap-2', compacto ? 'shrink-0' : PREENCHE)}
      data-tour={comTour ? 'dashboard-plano-porcionamento-desperdicio-validacoes' : undefined}
    >
      {controles}
      <MolduraDaTabela preencher={!compacto}>
        {ver === 'lancamentos' ? (
          <DataReport<LinhaDaGrade>
            key="lancamentos"
            fillHeight={!compacto}
            maxBodyHeight={ALTURA_NO_CELULAR}
            title="Validações por mês e loja"
            subtitle={
              q.data
                ? `${plural(comCasos, 'loja e mês', 'lojas e meses')} com algo a conferir, de ${totalLancamentos.toLocaleString('pt-BR')}`
                : undefined
            }
            loading={carregando}
            data={carregando ? [] : grade}
            columns={colunas}
            getRowId={(l) => l.id}
            columnPinning={{ left: ['mes', 'loja'] }}
            enableSorting={false}
            zebra={false}
            rowClassName={(l) =>
              l.tipo === 'loja'
                ? l.base.casos.length > 0
                  ? 'cursor-pointer'
                  : undefined
                : '[&>td]:!bg-muted/40 [&>td]:!py-1'
            }
            onRowClick={(l) => {
              if (l.tipo === 'loja' && l.base.casos.length > 0) alternar(l.id)
            }}
            countNoun="linhas"
            globalSearch
            searchPlaceholder="Buscar loja, mês ou item…"
            columnVisibilityToggle
            fullscreenToggle={!compacto}
            pageSize={compacto ? 10 : 2000}
            onRefresh={() => void q.refetch()}
            refreshing={q.isFetching}
            onExport={exportarLancamentos}
            renderCard={compacto ? cartao : undefined}
            actions={
              compacto ? undefined : (
                <Button
                  variant="ghost"
                  className="h-9 shrink-0 gap-1.5 px-3"
                  onClick={() =>
                    setAbertas(tudoAberto ? new Set() : new Set(comCaso.map((l) => l.id)))
                  }
                  disabled={comCaso.length === 0}
                >
                  {tudoAberto ? (
                    <ChevronsDownUp className="h-4 w-4" aria-hidden />
                  ) : (
                    <ChevronsUpDown className="h-4 w-4" aria-hidden />
                  )}
                  {tudoAberto ? 'Fechar todas' : 'Abrir todas'}
                </Button>
              )
            }
            calculadora={{
              rotulo: 'Validações',
              contexto: `val|${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}|${marcadas.join(',')}`,
            }}
            emptyState={vazio}
          />
        ) : (
          <DataReport<LinhaDoCadastro>
            key="cadastro"
            fillHeight={!compacto}
            maxBodyHeight={ALTURA_NO_CELULAR}
            title="Cadastro dos itens"
            subtitle={regrasDoCadastro
              .map((r) => `${r.curto}: ${cadastro.filter((l) => l.regra === r.id).length}`)
              .join(' · ')}
            loading={carregando}
            data={carregando ? [] : cadastro}
            columns={colunasDoCadastro}
            getRowId={(l) => l.id}
            columnPinning={{ left: ['item'] }}
            countNoun="itens"
            globalSearch
            searchPlaceholder="Buscar item…"
            columnVisibilityToggle
            fullscreenToggle={!compacto}
            pageSize={compacto ? 10 : 2000}
            onRefresh={() => void q.refetch()}
            refreshing={q.isFetching}
            onExport={exportarCadastro}
            renderCard={compacto ? cartaoDoCadastro : undefined}
            calculadora={{
              rotulo: 'Cadastro dos itens',
              contexto: `cad|${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}`,
            }}
            emptyState={vazio}
          />
        )}
      </MolduraDaTabela>
      {ver === 'cadastro' && ehDesperdicio && cadastro.some((l) => l.regra === 'semCusto') && (
        <p className="shrink-0 px-1 text-xs text-muted-foreground">
          Os itens sem custo no cadastro entram com R$ 0 em toda a tela. A coluna “Perda pelo custo
          do plano” só mostra quanto dariam pelo custo lançado no plano (não entra nos números). A
          correção é no cadastro do plano.
        </p>
      )}
    </div>
  )
}

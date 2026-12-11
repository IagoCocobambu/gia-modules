import { useMemo, useState, type ReactNode } from 'react'
import { ChefHat, Lock, Ruler } from 'lucide-react'
import {
  DataReport,
  EmptyState,
  GridTabsBar,
  Select,
  Spinner,
  TourReplayButton,
  WidthFrame,
  type ColumnDef,
  type PeriodoDeMeses,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccessState } from '@gia-cb/sdk/permissions'
import {
  useDesperdicio,
  useLojas,
  usePorcionamento,
} from '../api/dashboard-plano-porcionamento-desperdicio'
import {
  colunasDesperdicioAnos,
  colunasDesperdicioConsolidado,
  colunasDesperdicioIndividual,
  colunasDesperdicioLojas,
  colunasPorcionamentoComparativo,
  colunasPorcionamentoConsolidado,
  colunasPorcionamentoIndividual,
  itensDoDesperdicio,
  itensDoPorcionamento,
  MEDIDAS_INDIVIDUAL,
  ordemDoPlano,
  valorDa,
  type ItemDesperdicio,
  type ItemPorcionamento,
  type MedidaIndividual,
} from '../colunas'
import { TabelaPorConta, type Coluna } from '../components/TabelaPorConta'
import { comDica } from '../titulos'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { exportarAba, type ColunaFixa } from '../exportar'
import {
  ABAS,
  ehDeTeste,
  formatKg,
  formatPct,
  mesCurto,
  mesesDoPeriodo,
  MESES_CURTOS,
  periodoInicial,
  textoDoPeriodo,
  moedaCurta,
  NOME_PLANO,
  nomeDaLoja,
  percentual,
  quantasLojas,
  somar,
  TEXTO_PCT,
  TEXTO_PORCIONAMENTO,
} from '../helpers'
import { useLargura } from '../hooks/use-largura'
import type {
  Consulta,
  LinhaPorcionamento,
  LojaDoPlano,
  Plano,
  VisaoDesperdicio,
  VisaoPorcionamento,
} from '../types'

/** Abaixo desta largura da área (px), o layout de celular (padrão 19). */
const LARGURA_COMPACTA = 768

const ORIGEM: Record<string, string> = {
  lojas: 'Lojas do plano',
  porcionamento: 'Plano de porcionamento',
  desperdicio: 'Plano de desperdícios',
}

/** Uma linha do BD Porcionamento (lista plana, sem árvore). */
interface LinhaBase extends LinhaPorcionamento {
  id: string
  nomeLoja: string
}

export function DashboardPlanoPorcionamentoDesperdicioView() {
  // O Exportar usa a mesma permissão da leitura (padrão 20). `useCanAccessState`, e não
  // `useCanAccess`: este devolve `false` enquanto as permissões carregam (api-reference §1.2).
  const { allowed: podeLer, loading: carregandoPermissao } = useCanAccessState(
    'dashboard-plano-porcionamento-desperdicio.ler'
  )
  const replayTour = useTourReplayTrigger('dashboard-plano-porcionamento-desperdicio')

  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const largura = useLargura(area)
  const compacto = largura < LARGURA_COMPACTA

  const [plano, setPlano] = useState<Plano>('porcionamento')
  const [abaPorc, setAbaPorc] = useState<VisaoPorcionamento>('consolidado')
  const [abaDesp, setAbaDesp] = useState<VisaoDesperdicio>('consolidado')
  const [medida, setMedida] = useState<MedidaIndividual>('real')

  // O RASCUNHO da barra (período e lojas) e a CONSULTA (a foto do clique em Consultar).
  // O período abre de janeiro até o mês corrente, como os outros dashboards de plano.
  const [periodo, setPeriodo] = useState<PeriodoDeMeses>(periodoInicial)
  const [marcadas, setMarcadas] = useState<number[] | null>(null)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [invalidos, setInvalidos] = useState<{ lojas?: boolean }>({})

  const lojasQuery = useLojas()
  const todasAsLojas = useMemo(() => lojasQuery.data?.lojas ?? [], [lojasQuery.data])
  const lojasDoPlano = useMemo(() => todasAsLojas.filter((l) => l[plano]), [todasAsLojas, plano])
  const mesesComDado = lojasQuery.data?.meses[plano] ?? null
  const mapaDeLojas = useMemo(
    () => new Map<number, LojaDoPlano>(todasAsLojas.map((l) => [l.numero, l])),
    [todasAsLojas]
  )

  // A tela abre com as lojas do acesso marcadas (sem a de teste): quem tem a rede inteira
  // começa pela rede, quem tem uma loja, pela sua (conceito §4).
  const lojasMarcadas =
    marcadas ?? todasAsLojas.filter((l) => !ehDeTeste(l) && l.doAcesso).map((l) => l.numero)

  const porc = usePorcionamento(consulta, abaPorc, plano === 'porcionamento')
  const desp = useDesperdicio(consulta, abaDesp, plano === 'desperdicio')
  const query = plano === 'porcionamento' ? porc : desp
  const carregando = query.isFetching

  const semAlteracao =
    consulta !== null &&
    consulta.periodo.de === periodo.de &&
    consulta.periodo.ate === periodo.ate &&
    consulta.lojas.join(',') === [...lojasMarcadas].sort((a, b) => a - b).join(',')

  function consultar(): boolean {
    const faltaLoja = lojasMarcadas.length === 0
    setInvalidos({ lojas: faltaLoja })
    if (faltaLoja) return false
    if (semAlteracao) return false
    setConsulta({ periodo, lojas: [...lojasMarcadas].sort((a, b) => a - b) })
    return true
  }

  const nomeLoja = (n: number) => nomeDaLoja(mapaDeLojas, n)
  const lojasDaConsulta = consulta?.lojas ?? []
  const rotuloLojas =
    lojasDaConsulta.length === 1
      ? nomeLoja(lojasDaConsulta[0])
      : quantasLojas(lojasDaConsulta.length)

  // ── Os dados da aba aberta ──────────────────────────────────────────────

  const linhasPorc = porc.data?.linhas
  const linhasDesp = desp.data?.linhas

  const porcItens = useMemo<ItemPorcionamento[]>(() => {
    if (!linhasPorc || abaPorc === 'base') return []
    if (abaPorc === 'individual') return itensDoPorcionamento(linhasPorc, (l) => l.mes ?? 0)
    if (abaPorc === 'comparativo') return itensDoPorcionamento(linhasPorc, (l) => l.loja ?? 0)
    return itensDoPorcionamento(linhasPorc)
  }, [linhasPorc, abaPorc])

  const despItens = useMemo<ItemDesperdicio[]>(() => {
    if (!linhasDesp) return []
    if (abaDesp === 'individual') return itensDoDesperdicio(linhasDesp, (l) => l.mes ?? 0)
    if (abaDesp === 'anos') return itensDoDesperdicio(linhasDesp, (l) => l.ano ?? 0)
    if (abaDesp === 'lojas') return itensDoDesperdicio(linhasDesp, (l) => l.loja ?? 0)
    return itensDoDesperdicio(linhasDesp)
  }, [linhasDesp, abaDesp])

  /** Os meses, anos ou lojas que têm dado (as colunas das visões por grupo). */
  const chaves = (
    linhas: { mes?: number; ano?: number; loja?: number }[] | undefined,
    c: 'mes' | 'ano' | 'loja'
  ) => [...new Set((linhas ?? []).map((l) => l[c] ?? 0))].sort((a, b) => a - b)

  const lojasComDado = (c: number[]) => c.map((n) => ({ numero: n, nome: nomeLoja(n) }))

  const colunasPorc = useMemo<Coluna<ItemPorcionamento>[]>(() => {
    if (abaPorc === 'individual')
      return colunasPorcionamentoIndividual(medida, chaves(linhasPorc, 'mes'))
    if (abaPorc === 'comparativo')
      return colunasPorcionamentoComparativo(lojasComDado(chaves(linhasPorc, 'loja')))
    return colunasPorcionamentoConsolidado()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abaPorc, medida, linhasPorc, mapaDeLojas])

  const colunasDesp = useMemo<Coluna<ItemDesperdicio>[]>(() => {
    if (abaDesp === 'individual') return colunasDesperdicioIndividual(chaves(linhasDesp, 'mes'))
    if (abaDesp === 'anos') return colunasDesperdicioAnos(chaves(linhasDesp, 'ano'))
    if (abaDesp === 'lojas')
      return colunasDesperdicioLojas(lojasComDado(chaves(linhasDesp, 'loja')))
    return colunasDesperdicioConsolidado(nomeLoja)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abaDesp, linhasDesp, mapaDeLojas])

  const linhasBase = useMemo<LinhaBase[]>(() => {
    if (!linhasPorc || abaPorc !== 'base') return []
    return linhasPorc
      .map((l) => ({
        ...l,
        id: `${l.loja}|${l.mes}|${l.conta}|${l.item}`,
        nomeLoja: nomeDaLoja(mapaDeLojas, l.loja ?? 0),
      }))
      .sort(
        (a, b) => (a.loja ?? 0) - (b.loja ?? 0) || (a.mes ?? 0) - (b.mes ?? 0) || ordemDoPlano(a, b)
      )
  }, [linhasPorc, abaPorc, mapaDeLojas])

  // O período no subtítulo, no Excel e no estado vazio. No Comparativo Anos valem os mesmos
  // meses do período em todos os anos (pedido do usuário em 11/12/2026).
  const mesesDoAno = consulta
    ? [...new Set(mesesDoPeriodo(consulta.periodo).map((k) => k % 100))]
    : []
  const textoDosMesesDoAno =
    mesesDoAno.length >= 12
      ? 'o ano inteiro'
      : mesesDoAno.length === 1
        ? `só ${MESES_CURTOS[mesesDoAno[0] - 1]}`
        : `${MESES_CURTOS[mesesDoAno[0] - 1]} a ${MESES_CURTOS[mesesDoAno[mesesDoAno.length - 1] - 1]}`
  const ehAnos = plano === 'desperdicio' && abaDesp === 'anos'
  const textoDaConsulta = !consulta
    ? ''
    : ehAnos
      ? `Todos os anos, ${textoDosMesesDoAno}`
      : textoDoPeriodo(consulta.periodo)
  const periodoDoArquivo = !consulta
    ? undefined
    : ehAnos
      ? undefined
      : consulta.periodo.de === consulta.periodo.ate
        ? consulta.periodo.de
        : `${consulta.periodo.de} a ${consulta.periodo.ate}`

  const abaAtual = plano === 'porcionamento' ? abaPorc : abaDesp
  const nomeAba = ABAS[plano].find((a) => a.id === abaAtual)?.nome ?? ''
  const totalDaAba =
    plano === 'porcionamento'
      ? abaPorc === 'base'
        ? linhasBase.length
        : porcItens.length
      : despItens.length

  // ── Exportar (padrão 20) ────────────────────────────────────────────────

  const contexto = () => {
    return `${NOME_PLANO[plano]} · ${textoDaConsulta} · ${rotuloLojas}${plano === 'porcionamento' && abaPorc === 'individual' ? ` · ${MEDIDAS_INDIVIDUAL.find((m) => m.id === medida)?.nome}` : ''}`
  }
  const fixasDoItem = <T extends { conta: string; item: string }>(): ColunaFixa<T>[] => [
    { titulo: 'Conta', largura: 22, valor: (i) => i.conta },
    { titulo: 'Item', largura: 40, valor: (i) => i.item },
  ]
  async function exportar<T extends { conta: string; item: string }>(
    itens: T[],
    colunas: Coluna<T>[]
  ) {
    await exportarAba({
      aba: `${NOME_PLANO[plano]} - ${nomeAba}`,
      contexto: contexto(),
      periodo: periodoDoArquivo,
      fixas: fixasDoItem<T>(),
      colunas,
      linhas: itens,
    })
  }

  // ── Telas ───────────────────────────────────────────────────────────────

  if (carregandoPermissao) {
    return (
      <WidthFrame className="flex h-64 items-center justify-center">
        <Spinner />
      </WidthFrame>
    )
  }
  if (!podeLer) {
    return (
      <WidthFrame>
        <EmptyState
          icon={Lock}
          title="Sem permissão"
          description="Peça ao seu gestor a permissão para ver os Dashboards de Porcionamento e Desperdícios."
        />
      </WidthFrame>
    )
  }

  const erro = lojasQuery.error ?? query.error
  const tentarDeNovo = () => {
    if (lojasQuery.isError) void lojasQuery.refetch()
    if (query.isError) void query.refetch()
  }

  // No lugar da tabela: erro, antes da 1ª consulta (padrão 11: no alto, centrado, py-12).
  let aviso: ReactNode = null
  if (erro && !carregando) {
    const handler = (erro as { requisicao?: { handler?: string } }).requisicao?.handler
    aviso = (
      <div className="custom-scrollbar flex min-h-0 flex-1 justify-center overflow-y-auto px-4 py-12">
        <MensagemErro
          erro={erro}
          origem={handler ? ORIGEM[handler] : undefined}
          onTentarDeNovo={tentarDeNovo}
        />
      </div>
    )
  } else if (!consulta) {
    const semLojas = lojasQuery.isSuccess && todasAsLojas.length === 0
    aviso = (
      <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-border bg-surface">
        <EmptyState
          icon={ChefHat}
          title={
            semLojas
              ? 'Nenhuma loja disponível'
              : lojasMarcadas.length > 0
                ? 'Clique em Consultar'
                : 'Selecione as lojas'
          }
          description={
            semLojas
              ? 'Seu acesso não inclui nenhuma loja com plano de porcionamento ou de desperdícios. Peça ao seu gestor para liberar as lojas que você acompanha.'
              : lojasMarcadas.length > 0
                ? `${lojasMarcadas.length === 1 ? 'A loja marcada está pronta' : `As ${lojasMarcadas.length} lojas marcadas estão prontas`}, em ${textoDoPeriodo(periodo)}. Clique em Consultar, ou troque o plano, as lojas e o período antes.`
                : 'Marque uma ou mais lojas no botão Selecionar lojas e escolha o período (um mês, ou de um mês até outro). Depois, clique em Consultar.'
          }
        />
      </div>
    )
  }

  // Sem dado para a consulta: dentro da tabela, com o motivo.
  const semDado = (
    <div className="flex justify-center px-4 py-12">
      <EmptyState
        icon={ChefHat}
        title="Nada para mostrar"
        description={`${rotuloLojas === quantasLojas(lojasDaConsulta.length) ? `As ${rotuloLojas} escolhidas não têm` : `A loja ${rotuloLojas} não tem`} plano de ${NOME_PLANO[plano].toLowerCase()} ${plano === 'desperdicio' && abaDesp === 'anos' ? `em nenhum ano (${textoDosMesesDoAno})` : `em ${consulta ? textoDoPeriodo(consulta.periodo) : ''}`}.${mesesComDado ? ` O plano tem dado de ${textoDoPeriodo(mesesComDado)}.` : ''} Troque o período ou as lojas e consulte de novo.`}
      />
    </div>
  )

  const subtitulo = consulta ? (
    <span className="tabular-nums">
      {textoDaConsulta} · {rotuloLojas}
      {plano === 'desperdicio' && despItens.length > 0 && (
        <> · {moedaCurta(valorDa(despItens))} jogados fora</>
      )}
      {plano === 'porcionamento' && abaPorc === 'consolidado' && porcItens.length > 0 && (
        <>
          {' '}
          · Aproveitamento Real{' '}
          {formatPct(percentual(somar(porcItens.map((i) => i.somas)), 'real'))}
        </>
      )}
    </span>
  ) : null

  const seletorMedida = (
    <div
      className="w-full min-w-0 sm:w-72"
      data-tour="dashboard-plano-porcionamento-desperdicio-medida"
    >
      <Select value={medida} onValueChange={(v) => setMedida(v as MedidaIndividual)}>
        <Select.Trigger className="h-9 w-full [@media(hover:none)]:h-11" aria-label="Medida">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <Ruler className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Medida:</span>
            <span className="truncate">
              {MEDIDAS_INDIVIDUAL.find((m) => m.id === medida)?.nome}
            </span>
          </span>
        </Select.Trigger>
        <Select.Content>
          {MEDIDAS_INDIVIDUAL.map((m) => (
            <Select.Item key={m.id} value={m.id}>
              {m.nome}
            </Select.Item>
          ))}
        </Select.Content>
      </Select>
    </div>
  )

  let tabela: ReactNode
  if (plano === 'porcionamento' && abaPorc === 'base') {
    tabela = (
      <DataReport<LinhaBase>
        columns={COLUNAS_BASE}
        data={linhasBase}
        loading={carregando}
        title="BD Porcionamento"
        subtitle={subtitulo}
        toolbarTourId="dashboard-plano-porcionamento-desperdicio-tabela"
        getRowId={(l) => l.id}
        globalSearch
        searchPlaceholder="Buscar loja, conta ou item…"
        countNoun="linhas"
        pageSize={100}
        mobileLayout="table"
        calculadora
        fillHeight={!compacto}
        fullscreenToggle={false}
        columnVisibilityToggle
        conditionalFilters
        emptyState={semDado}
        onExport={(visiveis) =>
          exportarAba<LinhaBase>({
            aba: `${NOME_PLANO.porcionamento} - BD Porcionamento`,
            contexto: contexto(),
            periodo: periodoDoArquivo,
            fixas: [
              { titulo: 'Loja', largura: 30, valor: (l) => l.nomeLoja },
              {
                titulo: 'Mês',
                largura: 10,
                valor: (l) => mesCurto(l.mes ?? 0),
              },
              { titulo: 'Conta', largura: 22, valor: (l) => l.conta },
              { titulo: 'Item', largura: 40, valor: (l) => l.item },
            ],
            colunas: COLUNAS_BASE_EXCEL,
            linhas: visiveis,
          })
        }
      />
    )
  } else if (plano === 'porcionamento') {
    tabela = (
      <TabelaPorConta<ItemPorcionamento>
        key={`porc-${abaPorc}`}
        itens={porcItens}
        contaDe={(i) => i.conta}
        nomeDe={(i) => i.item}
        idDe={(i) => i.item}
        colunas={colunasPorc}
        titulo={nomeAba}
        subtitulo={subtitulo}
        acoes={abaPorc === 'individual' ? seletorMedida : undefined}
        carregando={carregando}
        vazio={semDado}
        onExportar={(itens) => exportar(itens, colunasPorc)}
        preencher={!compacto}
        tourId="dashboard-plano-porcionamento-desperdicio-tabela"
      />
    )
  } else {
    tabela = (
      <TabelaPorConta<ItemDesperdicio>
        key={`desp-${abaDesp}`}
        itens={despItens}
        contaDe={(i) => i.conta}
        nomeDe={(i) => i.item}
        idDe={(i) => i.item}
        colunas={colunasDesp}
        titulo={nomeAba}
        subtitulo={subtitulo}
        carregando={carregando}
        vazio={semDado}
        onExportar={(itens) => exportar(itens, colunasDesp)}
        preencher={!compacto}
        largura={340}
        tourId="dashboard-plano-porcionamento-desperdicio-tabela"
      />
    )
  }

  return (
    <WidthFrame
      // O canto entre as duas barras: a `custom-scrollbar` do SDK não o pinta e, no tema escuro,
      // fica um quadrado branco no canto do `DataReport` (dashboard-preco Q-03).
      // Apagar a classe quando o SDK pintar o canto.
      className="h-[calc(100vh-6.5rem)] md:h-[calc(100vh-7.5rem)] [&_*::-webkit-scrollbar-corner]:bg-transparent"
      data-tour="dashboard-plano-porcionamento-desperdicio-frame"
    >
      {/* No celular a página tem UMA rolagem só (esta div) e a lista cresce com o conteúdo.
          No computador só o corpo da tabela rola por dentro (fillHeight). */}
      <div
        ref={setArea}
        className={cn(
          'flex h-full flex-col gap-3',
          compacto ? 'custom-scrollbar overflow-y-auto' : 'overflow-hidden'
        )}
      >
        <FiltrosBar
          className="shrink-0"
          plano={plano}
          onPlano={setPlano}
          periodo={periodo}
          onPeriodo={(p) => {
            setPeriodo(p)
            setInvalidos({})
          }}
          lojas={lojasDoPlano}
          lojasCarregando={lojasQuery.isLoading}
          marcadas={lojasMarcadas}
          onLojas={(m) => {
            setMarcadas(m)
            setInvalidos({})
          }}
          onConsultar={consultar}
          consultando={carregando}
          semAlteracao={semAlteracao && !query.isError}
          invalidos={invalidos}
          enxuto={consulta !== null && !erro}
          compacto={compacto}
          largura={largura}
          tituloExtra={<TourReplayButton onClick={replayTour} />}
        />

        {aviso ?? (
          <div
            className={cn(
              'flex flex-col animate-in fade-in duration-fast',
              compacto ? 'shrink-0' : 'min-h-0 flex-1'
            )}
            data-tour="dashboard-plano-porcionamento-desperdicio-tabela-area"
          >
            {tabela}
          </div>
        )}

        {/* As visões do plano embaixo da tabela (padrão 7), como o SDK entrega. */}
        <div className="shrink-0" data-tour="dashboard-plano-porcionamento-desperdicio-abas">
          <GridTabsBar
            tabs={ABAS[plano].map((a) => ({ id: a.id, label: a.nome }))}
            activeId={abaAtual}
            onChange={(id) =>
              plano === 'porcionamento'
                ? setAbaPorc(id as VisaoPorcionamento)
                : setAbaDesp(id as VisaoDesperdicio)
            }
            totalRegistros={consulta ? totalDaAba : 0}
            itensAlterados={0}
          />
        </div>
      </div>
    </WidthFrame>
  )
}

// ── BD Porcionamento: a lista plana ───────────────────────────────────────

const tp = TEXTO_PORCIONAMENTO

const COLUNAS_BASE_EXCEL: Coluna<LinhaBase>[] = [
  {
    id: 'liberado',
    titulo: 'Liberado (Kg)',
    nome: `${tp.liberado.nome} (Kg)`,
    dica: tp.liberado.dica,
    formato: 'kg',
    item: (l) => l.liberado,
  },
  {
    id: 'real',
    titulo: 'Aprov. Real (Kg)',
    nome: `${tp.real.nome} (Kg)`,
    dica: tp.real.dica,
    formato: 'kg',
    item: (l) => l.real,
  },
  {
    id: 'pct',
    titulo: 'Aprov. Real (%)',
    nome: `${tp.real.nome} (%)`,
    dica: `${tp.real.nome} em %. ${TEXTO_PCT}`,
    formato: 'pct',
    item: (l) => percentual(l, 'real'),
  },
]

const COLUNAS_BASE: ColumnDef<LinhaBase, unknown>[] = [
  {
    id: 'loja',
    accessorKey: 'nomeLoja',
    header: comDica('Loja', 'A loja do lançamento.'),
    meta: { label: 'Loja', calculadora: false, mobile: 'primary' },
    cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() as string}</span>,
  },
  {
    id: 'mes',
    accessorKey: 'mes',
    header: comDica('Mês', 'O mês do lançamento.'),
    meta: { label: 'Mês', calculadora: false },
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">{mesCurto(row.original.mes ?? 0)}</span>
    ),
  },
  {
    id: 'conta',
    accessorKey: 'conta',
    header: comDica('Conta', 'O grupo do item no plano (1 CARNES, 2 PEIXES…).'),
    meta: { label: 'Conta', calculadora: false },
    cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() as string}</span>,
  },
  {
    id: 'item',
    accessorKey: 'item',
    header: comDica('Item', 'O item porcionado, com o número do plano.'),
    meta: { label: 'Item', calculadora: false },
    cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() as string}</span>,
  },
  {
    id: 'liberado',
    accessorKey: 'liberado',
    header: comDica('Liberado (Kg)', tp.liberado.dica),
    meta: { label: `${tp.liberado.nome} (Kg)`, calculadora: 'numero' },
    cell: ({ row }) => <span className="tabular-nums">{formatKg(row.original.liberado)}</span>,
  },
  {
    id: 'real',
    accessorKey: 'real',
    header: comDica('Aprov. Real (Kg)', tp.real.dica),
    meta: { label: `${tp.real.nome} (Kg)`, calculadora: 'numero' },
    cell: ({ row }) => <span className="tabular-nums">{formatKg(row.original.real)}</span>,
  },
  {
    id: 'pct',
    accessorFn: (l) => percentual(l, 'real'),
    header: comDica(
      'Aprov. Real (%)',
      `${tp.real.nome} em %. Conta: Aprov. Real (Kg) ÷ Liberado (Kg).`
    ),
    meta: { label: `${tp.real.nome} (%)`, calculadora: 'percentual' },
    cell: ({ row }) => (
      <span className="tabular-nums">{formatPct(percentual(row.original, 'real'))}</span>
    ),
  },
]

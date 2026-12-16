import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BarChart3,
  ChefHat,
  ClipboardCheck,
  Columns3,
  ListOrdered,
  Lock,
  type LucideIcon,
} from 'lucide-react'
import {
  EmptyState,
  Select,
  Spinner,
  Tabs,
  TourReplayButton,
  WidthFrame,
  type PeriodoDeMeses,
} from '@gia-cb/ui'
import { useTourReplayTrigger } from '@gia-cb/sdk/modules'
import { useCanAccessState } from '@gia-cb/sdk/permissions'
import { useLojas, useVisaoGeral } from '../api/dashboard-plano-porcionamento-desperdicio'
import { AbaComparativos } from '../components/AbaComparativos'
import { AbaPorIndice } from '../components/AbaPorIndice'
import { AbaValidacoes } from '../components/AbaValidacoes'
import { AbaVisaoGeral } from '../components/AbaVisaoGeral'
import { FiltrosBar } from '../components/FiltrosBar'
import { MensagemErro } from '../components/MensagemErro'
import { ehDeTeste, periodoInicial, textoDoPeriodo } from '../helpers'
import { useLargura } from '../hooks/use-largura'
import type { Consulta, LojaDoPlano, ModoDeComparacao, Plano } from '../types'

// Tela (conceito §11, proposta A de 14/12/2026, no modelo dos Dashboards de Contas, Preço e
// Manutenção): barra de filtros (plano, período, lojas) → a Visão geral do plano, com os números
// do topo e os cartões de gráfico. Cada cartão abre em tela cheia com a tabela completa embaixo —
// as tabelas que até a 0.1.0 de 14/12 eram as abas da barra de baixo. Em cima, as abas Visão
// geral, Comparativos (conceito §12), Por índice (§13) e Validações (§14).

/** Abaixo desta largura da área (px), o layout de celular (padrão 19). */
const LARGURA_COMPACTA = 768

/** Abaixo desta largura da área (px), as abas viram um seletor: em pílulas, a faixa rolava para o lado. */
const LARGURA_DAS_ABAS = 640

type Aba = 'visao' | 'comparativos' | 'porIndice' | 'validacoes'

const ABAS_DA_TELA: { id: Aba; nome: string; Icone: LucideIcon }[] = [
  { id: 'visao', nome: 'Visão geral', Icone: BarChart3 },
  { id: 'comparativos', nome: 'Comparativos', Icone: Columns3 },
  { id: 'porIndice', nome: 'Por índice', Icone: ListOrdered },
  { id: 'validacoes', nome: 'Validações', Icone: ClipboardCheck },
]

const ORIGEM: Record<string, string> = {
  lojas: 'Lojas do plano',
  'visao-geral': 'Visão geral do plano',
}

export function DashboardPlanoPorcionamentoDesperdicioView() {
  // O Exportar usa a mesma permissão da leitura (padrão 20). `useCanAccessState`, e não
  // `useCanAccess`: este devolve `false` enquanto as permissões carregam (api-reference §1.2).
  const { allowed: podeLer, loading: carregandoPermissao } = useCanAccessState(
    'dashboard-plano-porcionamento-desperdicio.ler'
  )
  const replayTour = useTourReplayTrigger('dashboard-plano-porcionamento-desperdicio')

  const [area, setArea] = useState<HTMLDivElement | null>(null)
  const areaRef = useRef<HTMLDivElement | null>(null)
  const guardarArea = useCallback((el: HTMLDivElement | null) => {
    areaRef.current = el
    setArea(el)
  }, [])
  const largura = useLargura(area)
  const compacto = largura < LARGURA_COMPACTA

  const [plano, setPlano] = useState<Plano>('porcionamento')
  const [modo, setModo] = useState<ModoDeComparacao>('ano')
  const [aba, setAba] = useState<Aba>('visao')
  const abaAberta = ABAS_DA_TELA.find((a) => a.id === aba) ?? ABAS_DA_TELA[0]

  // O RASCUNHO da barra (período e lojas) e a CONSULTA (a foto do clique em Consultar).
  // O período abre de janeiro até o mês corrente, como os outros dashboards de plano.
  const [periodo, setPeriodo] = useState<PeriodoDeMeses>(periodoInicial)
  const [marcadas, setMarcadas] = useState<number[] | null>(null)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [invalidos, setInvalidos] = useState<{ lojas?: boolean }>({})

  const lojasQuery = useLojas()
  const todasAsLojas = useMemo(() => lojasQuery.data?.lojas ?? [], [lojasQuery.data])
  const lojasDoPlano = useMemo(() => todasAsLojas.filter((l) => l[plano]), [todasAsLojas, plano])
  const mapaDeLojas = useMemo(
    () => new Map<number, LojaDoPlano>(todasAsLojas.map((l) => [l.numero, l])),
    [todasAsLojas]
  )

  // A tela abre com as lojas do acesso marcadas (sem a de teste): quem tem a rede inteira
  // começa pela rede, quem tem uma loja, pela sua (conceito §4).
  const lojasMarcadas =
    marcadas ?? todasAsLojas.filter((l) => !ehDeTeste(l) && l.doAcesso).map((l) => l.numero)

  const query = useVisaoGeral(consulta, plano, modo)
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

  // O erro da Visão geral fica na aba dela; as outras abas mostram o seu.
  const erro = lojasQuery.error ?? (aba === 'visao' ? query.error : null)
  const tentarDeNovo = () => {
    if (lojasQuery.isError) void lojasQuery.refetch()
    if (query.isError) void query.refetch()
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

  // No lugar da Visão geral: erro, antes da 1ª consulta (padrão 11: no alto, centrado, py-12).
  let aviso: ReactNode = null
  if (erro && !carregando) {
    const handler = (erro as { requisicao?: { handler?: string } }).requisicao?.handler
    aviso = (
      <div className="flex shrink-0 grow justify-center px-4 py-12">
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
      <div className="flex shrink-0 grow items-start justify-center rounded-lg border border-border bg-surface">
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

  return (
    <WidthFrame
      // O canto entre as duas barras: a `custom-scrollbar` do SDK não o pinta e, no tema escuro,
      // fica um quadrado branco no canto do `DataReport` (dashboard-preco Q-03).
      // Apagar a classe quando o SDK pintar o canto.
      className="h-[calc(100vh-6.5rem)] md:h-[calc(100vh-7.5rem)] [&_*::-webkit-scrollbar-corner]:bg-transparent"
      data-tour="dashboard-plano-porcionamento-desperdicio-frame"
    >
      {/* No celular a página tem UMA rolagem só (esta div) e a lista cresce com o conteúdo.
          No computador rola a Visão geral ou o corpo da tabela, por dentro; em tela baixa, a tabela
          para em 4 linhas e o que passar rola aqui (padrão 26, `MolduraDaTabela`). */}
      <div
        ref={guardarArea}
        className="custom-scrollbar flex h-full flex-col gap-3 overflow-y-auto"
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

        {aviso ??
          (consulta && (
            <>
              <div className="shrink-0" data-tour="dashboard-plano-porcionamento-desperdicio-abas">
                {largura < LARGURA_DAS_ABAS ? (
                  <Select value={aba} onValueChange={(v) => setAba(v as Aba)}>
                    <Select.Trigger className="h-11 w-full" aria-label={`Aba: ${abaAberta.nome}`}>
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <abaAberta.Icone className="h-4 w-4 shrink-0" aria-hidden />
                        <span className="truncate">{abaAberta.nome}</span>
                      </span>
                    </Select.Trigger>
                    <Select.Content>
                      {ABAS_DA_TELA.map((a) => (
                        <Select.Item key={a.id} value={a.id} className="min-h-11">
                          {a.nome}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                ) : (
                  <Tabs value={aba} onValueChange={(v) => setAba(v as Aba)}>
                    <Tabs.List className="w-max">
                      {ABAS_DA_TELA.map(({ id, nome, Icone }) => (
                        <Tabs.Trigger key={id} value={id}>
                          <Icone className="h-4 w-4" aria-hidden />
                          {nome}
                        </Tabs.Trigger>
                      ))}
                    </Tabs.List>
                  </Tabs>
                )}
              </div>
              {aba === 'visao' ? (
                <AbaVisaoGeral
                  key={plano}
                  consulta={consulta}
                  plano={plano}
                  q={query}
                  modo={modo}
                  onModo={setModo}
                  mapaDeLojas={mapaDeLojas}
                  areaRef={areaRef}
                  compacto={compacto}
                  comTour
                />
              ) : aba === 'validacoes' ? (
                <AbaValidacoes
                  // Outra pesquisa ou outro plano: a aba recomeça (Lançamentos, todas as regras).
                  key={`${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}`}
                  consulta={consulta}
                  plano={plano}
                  mapaDeLojas={mapaDeLojas}
                  compacto={compacto}
                  comTour
                />
              ) : aba === 'porIndice' ? (
                <AbaPorIndice
                  // Outra pesquisa ou outro plano: a aba recomeça (todos os índices, os piores
                  // primeiro, por loja). Os dados são os mesmos dos Comparativos (o mesmo cache).
                  key={`${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}`}
                  consulta={consulta}
                  plano={plano}
                  mapaDeLojas={mapaDeLojas}
                  compacto={compacto}
                  comTour
                />
              ) : (
                <AbaComparativos
                  // Outra pesquisa ou outro plano: a aba recomeça (Média, Tudo, por loja, contas
                  // fechadas).
                  key={`${plano}|${consulta.periodo.de}|${consulta.periodo.ate}|${consulta.lojas.join(',')}`}
                  consulta={consulta}
                  plano={plano}
                  mapaDeLojas={mapaDeLojas}
                  compacto={compacto}
                  comTour
                />
              )}
            </>
          ))}
      </div>
    </WidthFrame>
  )
}

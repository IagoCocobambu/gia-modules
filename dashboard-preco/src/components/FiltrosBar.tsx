import { useRef, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { Button, ListHeader, SeletorDeCompetencia, type PeriodoDeMeses } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { NOME_MODULO } from '../helpers'
import { Dica } from './Dica'
import { EscolhaDeOperacoes, type OperacaoDaEscolha } from './EscolhaDeOperacoes'

// Barra de filtros, nesta ordem: as operações (`EscolhaDeOperacoes`, o escopo do usuário),
// o período (mês inicial e final, `SeletorDeCompetencia` do SDK) e o Pesquisar (usuário,
// 30/11/2026: “Operações é antes do período”).
// - Antes da pesquisa, o `ListHeader` do SDK com subtítulo e rótulo (padrão 8).
// - Depois da pesquisa, fora do celular, uma linha só: título, período e Pesquisar
//   (padrão 8), sem subtítulo nem rótulo — o período leva `aria-label`.
// - No celular, sempre o `ListHeader`, que recolhe ao pesquisar (padrão 1).

const SUBTITULO =
  'Quanto as lojas pagaram acima do melhor preço da rede, por item, loja e mês, nas operações e no período escolhidos.'

interface FiltrosBarProps {
  periodo: PeriodoDeMeses
  onPeriodoChange: (periodo: PeriodoDeMeses) => void
  /** As operações do escopo do usuário (vazio enquanto carrega). */
  operacoes: OperacaoDaEscolha[]
  carregandoOperacoes: boolean
  /** O rascunho das operações marcadas (vale no próximo Pesquisar). */
  marcadas: ReadonlySet<string>
  onMarcadasChange: (marcadas: Set<string>) => void
  pesquisando: boolean
  /** Dispara a pesquisa; `false` = recusada, os filtros ficam abertos. */
  onPesquisar: () => boolean
  /** O período e as operações são os da pesquisa na tela: Pesquisar fica desativado. */
  semAlteracao: boolean
  /** Há resultado na tela e a linha cabe: a barra vira uma linha só (padrão 8). */
  enxuto: boolean
  /** Área de celular: o `ListHeader` recolhe ao pesquisar, controles de 44 px. */
  compacto: boolean
  /** Área estreita: o subtítulo da barra completa sai (padrão 19). */
  semSubtitulo: boolean
  /** O título e o período não cabem numa linha: o período desce (padrão 19). */
  empilhar: boolean
  /** Ao lado do título do módulo (o botão de rever o tour). */
  tituloExtra?: ReactNode
}

export function FiltrosBar({
  periodo,
  onPeriodoChange,
  operacoes,
  carregandoOperacoes,
  marcadas,
  onMarcadasChange,
  pesquisando,
  onPesquisar,
  semAlteracao,
  enxuto,
  compacto,
  semSubtitulo,
  empilhar,
  tituloExtra,
}: FiltrosBarProps) {
  // No celular, a pesquisa que começou recolhe os filtros (padrão 1). O ListHeader não
  // expõe o estado, então aciona o próprio botão de recolher — só se estiver visível.
  const raiz = useRef<HTMLDivElement>(null)
  const pesquisarERecolher = () => {
    if (!onPesquisar()) return
    const recolher = raiz.current?.querySelector<HTMLButtonElement>(
      'button[aria-expanded="true"][aria-label="Recolher filtros"]'
    )
    if (recolher && recolher.offsetParent !== null) recolher.click()
  }

  const seletor = (comRotulo: boolean) => (
    <div
      role="group"
      aria-label="Período"
      className="sm:shrink-0"
      data-tour="dashboard-preco-periodo"
    >
      <SeletorDeCompetencia
        valor={periodo}
        onChange={onPeriodoChange}
        rotulo={comRotulo ? 'Período' : undefined}
      />
    </div>
  )

  // Com rótulo (barra completa), o mesmo `text-xs` do rótulo do período, para alinhar.
  // Largura: fixa (w-60, cabe “Todas as operações”) com o título ao lado; na barra enxuta
  // cede até 8rem (o rótulo fica curto: “Todas”); com os campos embaixo do título, ocupa a
  // sobra; no celular, a linha toda.
  const escolha = (comRotulo: boolean) => (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1',
        enxuto && !compacto
          ? 'w-60 min-w-[8rem] shrink'
          : compacto
            ? 'w-full'
            : empilhar
              ? 'sm:w-0 sm:flex-1'
              : 'w-60 shrink-0'
      )}
      data-tour="dashboard-preco-operacoes"
    >
      {comRotulo && <span className="text-xs text-muted-foreground">Operações</span>}
      <EscolhaDeOperacoes
        operacoes={operacoes}
        marcadas={marcadas}
        onChange={onMarcadasChange}
        compacto={compacto}
        carregando={carregandoOperacoes}
      />
    </div>
  )

  const botao = (
    <Button
      className={cn(compacto ? 'h-11 w-full sm:w-auto' : 'h-10')}
      onClick={pesquisarERecolher}
      loading={pesquisando}
      disabled={semAlteracao && !pesquisando}
      data-tour="dashboard-preco-pesquisar"
    >
      <Search className="h-4 w-4" /> Pesquisar
    </Button>
  )
  // Botão desativado não recebe o mouse: a dica fica num invólucro focável.
  const pesquisar =
    semAlteracao && !pesquisando ? (
      <Dica content="O período e as operações não mudaram desde a última pesquisa. Para buscar de novo, use o botão de atualizar da tabela.">
        <span
          tabIndex={0}
          className={cn(
            'inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            compacto && 'w-full sm:w-auto'
          )}
        >
          {botao}
        </span>
      </Dica>
    ) : (
      botao
    )

  // Depois da pesquisa, fora do celular: uma linha só (padrão 8).
  if (enxuto && !compacto) {
    return (
      <div
        className="flex shrink-0 items-center gap-x-3 rounded-lg border border-border bg-surface px-3 py-2"
        data-tour="dashboard-preco-filtros"
      >
        <div className="flex shrink-0 items-center gap-1">
          <h1 className="truncate text-sm font-semibold text-foreground">{NOME_MODULO}</h1>
          {tituloExtra}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {escolha(false)}
          {seletor(false)}
          <div className="shrink-0">{pesquisar}</div>
        </div>
      </div>
    )
  }

  return (
    <div ref={raiz} className="contents">
      <ListHeader
        title={<span className="whitespace-nowrap">{NOME_MODULO}</span>}
        titleExtra={tituloExtra}
        subtitle={semSubtitulo ? undefined : SUBTITULO}
        controlsTourId="dashboard-preco-filtros"
        // Sem espaço para o título e o período lado a lado, o período desce para baixo do
        // título, na largura toda (sem isso, o ListHeader empurra o Pesquisar para fora).
        className={cn(
          'shrink-0 rounded-lg border border-border bg-surface',
          empilhar && 'sm:flex-col sm:items-stretch'
        )}
      >
        {/* Abaixo de 640 px, um embaixo do outro na largura toda. Fora do celular, numa
            linha, alinhados pela base (padrão 19): o período não encolhe (espremido, o SDK
            esconde o mês inicial) e, com o título ao lado, a linha não encolhe
            (`min-w-max`) — quem cede é o subtítulo, que quebra. No celular, as operações
            numa linha e o período com o Pesquisar na de baixo. */}
        <div
          className={cn(
            'flex w-full flex-col gap-3',
            !compacto && 'sm:flex-row sm:items-end',
            !compacto && !empilhar && 'sm:w-auto sm:min-w-max'
          )}
        >
          {escolha(true)}
          <div
            className={cn(
              'flex flex-col gap-3',
              compacto ? 'sm:flex-row sm:items-end' : 'contents'
            )}
          >
            {seletor(true)}
            <div className="sm:shrink-0">{pesquisar}</div>
          </div>
        </div>
      </ListHeader>
    </div>
  )
}

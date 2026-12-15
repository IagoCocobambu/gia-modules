import { useRef, useState, type ReactNode } from 'react'
import { Beef, Search, Trash2 } from 'lucide-react'
import {
  Button,
  ListHeader,
  SegmentedControl,
  SeletorDeCompetencia,
  type PeriodoDeMeses,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { NOME_MODULO, NOME_PLANO } from '../helpers'
import type { LojaDoPlano, Plano } from '../types'
import { Dica } from './Dica'
import { EscolhaDeLojasDoPlano } from './EscolhaDeLojasDoPlano'

// A barra de filtros: o PLANO (Porcionamento | Desperdícios — estrutura A, conceito §8), as
// LOJAS, o PERÍODO (um mês ou de um mês até outro) e o Consultar.
//   - Antes da 1ª consulta, a barra completa (`ListHeader` com subtítulo e rótulos) — padrão 8.
//   - Depois, fora do celular, uma linha só, sem subtítulo nem rótulos (padrão 8).
//   - No celular, o `ListHeader` recolhe ao consultar (padrão 1).
// Trocar o plano não pede nova consulta: o período e as lojas valem para os dois.

const ALTURA = 'h-9 [@media(hover:none)]:h-11'

interface Props {
  plano: Plano
  onPlano: (p: Plano) => void
  periodo: PeriodoDeMeses
  onPeriodo: (periodo: PeriodoDeMeses) => void
  lojas: LojaDoPlano[]
  lojasCarregando: boolean
  marcadas: number[]
  onLojas: (marcadas: number[]) => void
  /** Dispara a consulta; `false` = recusada (os filtros ficam abertos). */
  onConsultar: () => boolean
  consultando: boolean
  /** Período e lojas iguais aos da consulta na tela. */
  semAlteracao: boolean
  invalidos?: { lojas?: boolean }
  /** Há resultado na tela: a barra enxuta (fora do celular). */
  enxuto: boolean
  compacto: boolean
  /** A largura da área do módulo (px), medida pelo ResizeObserver (padrão 19). */
  largura: number
  tituloExtra?: ReactNode
  className?: string
}

export function FiltrosBar({
  plano,
  onPlano,
  periodo,
  onPeriodo,
  lojas,
  lojasCarregando,
  marcadas,
  onLojas,
  onConsultar,
  consultando,
  semAlteracao,
  invalidos,
  enxuto,
  compacto,
  largura,
  tituloExtra,
  className,
}: Props) {
  const altura = compacto ? 'h-11' : ALTURA
  // Os cortes da barra, medidos com o período de/até aberto (~430 px), em px da área.
  const ladoALado = largura >= 1340 // antes da consulta: título ao lado dos campos
  const camposNumaLinha = largura >= 1080 // os quatro campos numa linha
  const enxutoNumaLinha = largura >= 1240 // depois da consulta: tudo numa linha
  // As dicas dos botões do plano só com mouse (padrão 2) e fora do layout compacto: o
  // `SegmentedControl` envolve cada botão no `Tooltip`, e o invólucro desmancha a grade das
  // duas metades.
  const [comHover] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches
  )
  const dicasDoPlano = comHover && !compacto

  // No celular, a consulta que começou recolhe os filtros (padrão 1). O ListHeader não
  // expõe o estado, então aciona o próprio botão de recolher — só se estiver visível.
  const raiz = useRef<HTMLDivElement>(null)
  const consultarERecolher = () => {
    if (!onConsultar()) return
    const recolher = raiz.current?.querySelector<HTMLButtonElement>(
      'button[aria-expanded="true"][aria-label="Recolher filtros"]'
    )
    if (recolher && recolher.offsetParent !== null) recolher.click()
  }

  const seletorPlano = (
    <div data-tour="dashboard-plano-porcionamento-desperdicio-plano" className="min-w-0">
      <SegmentedControl<Plano>
        value={plano}
        onChange={onPlano}
        ariaLabel="Plano"
        className={cn(compacto && 'grid w-full grid-cols-2 *:justify-center')}
        options={[
          {
            value: 'porcionamento',
            label: NOME_PLANO.porcionamento,
            icon: Beef,
            tooltip: dicasDoPlano
              ? 'Aproveitamento e rendimento das proteínas porcionadas'
              : undefined,
          },
          {
            value: 'desperdicio',
            label: NOME_PLANO.desperdicio,
            icon: Trash2,
            tooltip: dicasDoPlano ? 'O que foi jogado fora, em quantidade e em R$' : undefined,
          },
        ]}
      />
    </div>
  )

  const seletorLojas = (
    <div data-tour="dashboard-plano-porcionamento-desperdicio-lojas" className="min-w-0">
      <EscolhaDeLojasDoPlano
        lojas={lojas}
        marcadas={new Set(marcadas)}
        onChange={(m) => onLojas([...m].sort((a, b) => a - b))}
        carregando={lojasCarregando}
        invalid={invalidos?.lojas}
        compacto={compacto}
      />
    </div>
  )

  // O período: um mês, ou de um mês até outro (pedido do usuário em 11/12/2026, no lugar do
  // ano) — o `SeletorDeCompetencia` do SDK, como no Dashboard de Preço. O rótulo é o dele.
  const seletorPeriodo = (comRotulo: boolean) => (
    <div
      role="group"
      aria-label="Período"
      className="min-w-0 sm:shrink-0"
      data-tour="dashboard-plano-porcionamento-desperdicio-periodo"
    >
      <SeletorDeCompetencia
        valor={periodo}
        onChange={onPeriodo}
        rotulo={comRotulo ? 'Período' : undefined}
      />
    </div>
  )

  const botao = (
    <Button
      className={cn(altura, compacto && 'w-full')}
      onClick={consultarERecolher}
      loading={consultando}
      disabled={semAlteracao && !consultando}
      data-tour="dashboard-plano-porcionamento-desperdicio-consultar"
    >
      <Search className="h-4 w-4" /> Consultar
    </Button>
  )
  // Botão desativado não recebe o mouse: a dica fica num invólucro focável.
  const consultar =
    semAlteracao && !consultando ? (
      <Dica content="O período e as lojas não mudaram desde a última consulta. Para buscar de novo, use o botão de atualizar, ao lado de Comparar com.">
        <span
          tabIndex={0}
          className={cn(
            'inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            compacto && 'w-full'
          )}
        >
          {botao}
        </span>
      </Dica>
    ) : (
      botao
    )

  const rotulado = (rotulo: string, campo: ReactNode, classe: string) => (
    <div className={cn('flex min-w-0 flex-col gap-1', classe)}>
      <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>
      {campo}
    </div>
  )

  // Os campos em linha (Plano, Lojas, Período, Consultar) ou, sem espaço, em duas linhas
  // (Plano e Lojas / Período e Consultar). O período de/até ocupa ~430 px (padrão 19).
  const campos = (comRotulo: boolean) =>
    camposNumaLinha ? (
      <div className="flex w-full items-end gap-3">
        {comRotulo ? rotulado('Plano', seletorPlano, 'shrink-0') : seletorPlano}
        {comRotulo ? (
          rotulado('Lojas', seletorLojas, 'w-0 min-w-40 flex-1')
        ) : (
          <div className="w-0 min-w-40 flex-1">{seletorLojas}</div>
        )}
        {seletorPeriodo(comRotulo)}
        <div className="shrink-0">{consultar}</div>
      </div>
    ) : (
      <div className="flex w-full flex-col gap-3">
        <div className="flex w-full items-end gap-3">
          {comRotulo ? rotulado('Plano', seletorPlano, 'shrink-0') : seletorPlano}
          {comRotulo ? (
            rotulado('Lojas', seletorLojas, 'w-0 min-w-40 flex-1')
          ) : (
            <div className="w-0 min-w-40 flex-1">{seletorLojas}</div>
          )}
        </div>
        <div className="flex w-full items-end gap-3">
          {seletorPeriodo(comRotulo)}
          <div className="shrink-0">{consultar}</div>
        </div>
      </div>
    )

  // Celular: o ListHeader recolhe ao consultar (padrão 1); os controles um embaixo do outro.
  if (compacto) {
    return (
      <div ref={raiz} className="contents">
        <ListHeader
          // No celular o título quebra em duas linhas: cortado, ficava sem "…" (padrão 19).
          title={<span className="block whitespace-normal">{NOME_MODULO}</span>}
          titleExtra={tituloExtra}
          controlsTourId="dashboard-plano-porcionamento-desperdicio-filtros"
          className={cn(
            'rounded-lg border border-border bg-surface sm:flex-col sm:items-stretch',
            className
          )}
        >
          {/* No tablet em pé, duas linhas cheias (padrão 19): Plano e Lojas / Período e Consultar.
              O período de/até (~435 px) não cabe ao lado das lojas e do botão. O Consultar ocupa
              o resto da linha e, se a área for estreita demais (menu do portal aberto), desce
              com a largura toda. */}
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 sm:shrink-0">{seletorPlano}</div>
              <div className="min-w-0 sm:w-0 sm:min-w-40 sm:flex-1">{seletorLojas}</div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {seletorPeriodo(false)}
              <div className="sm:min-w-32 sm:flex-1">{consultar}</div>
            </div>
          </div>
        </ListHeader>
      </div>
    )
  }

  // Depois da consulta: uma linha só (padrão 8) quando cabe; sem espaço, o título e o plano em
  // cima e os outros campos embaixo — a barra não passa da borda (padrão 19).
  if (enxuto) {
    const titulo = (
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <h1 className="truncate text-sm font-semibold text-foreground">{NOME_MODULO}</h1>
        {tituloExtra}
      </div>
    )
    return (
      <div
        className={cn(
          'flex shrink-0 rounded-lg border border-border bg-surface px-3 py-2',
          enxutoNumaLinha ? 'items-center gap-x-3' : 'flex-col gap-2',
          className
        )}
        data-tour="dashboard-plano-porcionamento-desperdicio-filtros"
      >
        {enxutoNumaLinha ? (
          <>
            {titulo}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <div className="shrink-0">{seletorPlano}</div>
              <div className="w-56">{seletorLojas}</div>
              {seletorPeriodo(false)}
              <div className="shrink-0">{consultar}</div>
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-3">
              {titulo}
              <div className="shrink-0">{seletorPlano}</div>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <div className="w-0 min-w-40 flex-1">{seletorLojas}</div>
              {seletorPeriodo(false)}
              <div className="shrink-0">{consultar}</div>
            </div>
          </>
        )}
      </div>
    )
  }

  // Antes da consulta: a barra completa, com subtítulo e rótulos (padrão 8). Sem espaço para o
  // título ao lado, ele vai em cima e o subtítulo sai (padrão 19).
  return (
    <div className="contents">
      <ListHeader
        title={<span className="block truncate">{NOME_MODULO}</span>}
        titleExtra={tituloExtra}
        subtitle={
          ladoALado
            ? 'O porcionamento das proteínas e o desperdício das lojas, mês a mês e loja a loja.'
            : undefined
        }
        controlsTourId="dashboard-plano-porcionamento-desperdicio-filtros"
        className={cn(
          'rounded-lg border border-border bg-surface',
          !ladoALado && 'sm:flex-col sm:items-stretch',
          className
        )}
      >
        {ladoALado ? (
          <div className="flex items-end gap-3">
            {rotulado('Plano', seletorPlano, 'shrink-0')}
            {rotulado('Lojas', seletorLojas, 'w-56 shrink')}
            {seletorPeriodo(true)}
            <div className="shrink-0">{consultar}</div>
          </div>
        ) : (
          campos(true)
        )}
      </ListHeader>
    </div>
  )
}

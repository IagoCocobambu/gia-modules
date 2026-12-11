import { useRef, useState, type ReactNode } from 'react'
import { Beef, Search, Trash2 } from 'lucide-react'
import { Button, ListHeader, SegmentedControl, Select } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { NOME_MODULO, NOME_PLANO } from '../helpers'
import type { LojaDoPlano, Plano } from '../types'
import { Dica } from './Dica'
import { EscolhaDeLojasDoPlano } from './EscolhaDeLojasDoPlano'

// A barra de filtros: o PLANO (Porcionamento | Desperdícios — estrutura A, conceito §8), o ANO
// e as LOJAS, e o Consultar.
//   - Antes da 1ª consulta, a barra completa (`ListHeader` com subtítulo e rótulos) — padrão 8.
//   - Depois, fora do celular, uma linha só, sem subtítulo nem rótulos (padrão 8).
//   - No celular, o `ListHeader` recolhe ao consultar (padrão 1).
// Trocar o plano não pede nova consulta: o ano e as lojas valem para os dois.

const ALTURA = 'h-9 [@media(hover:none)]:h-11'

interface Props {
  plano: Plano
  onPlano: (p: Plano) => void
  ano: number | null
  anos: number[]
  onAno: (ano: number) => void
  lojas: LojaDoPlano[]
  lojasCarregando: boolean
  marcadas: number[]
  onLojas: (marcadas: number[]) => void
  /** Dispara a consulta; `false` = recusada (os filtros ficam abertos). */
  onConsultar: () => boolean
  consultando: boolean
  /** Ano e lojas iguais aos da consulta na tela. */
  semAlteracao: boolean
  invalidos?: { lojas?: boolean; ano?: boolean }
  /** Há resultado na tela: a barra enxuta (fora do celular). */
  enxuto: boolean
  compacto: boolean
  /** Área estreita (abaixo de ~1120 px): antes da consulta, o título em cima e os campos
   *  numa linha embaixo (padrão 19). */
  estreito: boolean
  tituloExtra?: ReactNode
  className?: string
}

export function FiltrosBar({
  plano,
  onPlano,
  ano,
  anos,
  onAno,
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
  estreito,
  tituloExtra,
  className,
}: Props) {
  const altura = compacto ? 'h-11' : ALTURA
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

  const seletorAno = (
    <div data-tour="dashboard-plano-porcionamento-desperdicio-ano" className="min-w-0">
      <Select
        value={ano === null ? undefined : String(ano)}
        onValueChange={(v) => onAno(Number(v))}
        disabled={anos.length === 0}
      >
        <Select.Trigger
          className={cn(altura, 'w-full')}
          aria-label="Ano"
          invalid={invalidos?.ano}
          placeholder={lojasCarregando ? 'Carregando…' : 'Ano'}
        >
          <span className="min-w-0 truncate">
            {!enxuto || compacto ? null : <span className="text-muted-foreground">Ano: </span>}
            {ano ?? '—'}
          </span>
        </Select.Trigger>
        <Select.Content>
          {anos.map((a) => (
            <Select.Item key={a} value={String(a)}>
              {a}
            </Select.Item>
          ))}
        </Select.Content>
      </Select>
    </div>
  )

  const botao = (
    <Button
      className={cn(altura, compacto && 'w-full sm:w-auto')}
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
      <Dica content="O ano e as lojas não mudaram desde a última consulta. Para buscar de novo, use o botão de atualizar da tabela.">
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

  const rotulado = (rotulo: string, campo: ReactNode, classe: string) => (
    <div className={cn('flex min-w-0 flex-col gap-1', classe)}>
      <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>
      {campo}
    </div>
  )

  // Celular: o ListHeader recolhe ao consultar (padrão 1); os controles um embaixo do outro.
  // Área estreita, antes da consulta: o título em cima e os campos numa linha (padrão 19).
  if (compacto || (estreito && !enxuto)) {
    return (
      <div ref={raiz} className="contents">
        <ListHeader
          title={<span className="block truncate">{NOME_MODULO}</span>}
          titleExtra={tituloExtra}
          controlsTourId="dashboard-plano-porcionamento-desperdicio-filtros"
          className={cn(
            'rounded-lg border border-border bg-surface sm:flex-col sm:items-stretch',
            className
          )}
        >
          {compacto ? (
            <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="w-full">{seletorPlano}</div>
              <div className="min-w-0 sm:w-0 sm:min-w-40 sm:flex-1">{seletorLojas}</div>
              <div className="sm:w-28 sm:shrink-0">{seletorAno}</div>
              <div className="sm:shrink-0">{consultar}</div>
            </div>
          ) : (
            <div className="flex w-full items-end gap-3">
              {rotulado('Plano', seletorPlano, 'shrink-0')}
              {rotulado('Lojas', seletorLojas, 'w-0 min-w-40 flex-1')}
              {rotulado('Ano', seletorAno, 'w-28 shrink-0')}
              <div className="shrink-0">{consultar}</div>
            </div>
          )}
        </ListHeader>
      </div>
    )
  }

  // Depois da consulta: uma linha só (padrão 8).
  if (enxuto) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center gap-x-3 rounded-lg border border-border bg-surface px-3 py-2',
          className
        )}
        data-tour="dashboard-plano-porcionamento-desperdicio-filtros"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <h1 className="truncate text-sm font-semibold text-foreground">{NOME_MODULO}</h1>
          {tituloExtra}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="shrink-0">{seletorPlano}</div>
          <div className={estreito ? 'w-40' : 'w-56'}>{seletorLojas}</div>
          <div className="w-32 shrink-0">{seletorAno}</div>
          <div className="shrink-0">{consultar}</div>
        </div>
      </div>
    )
  }

  // Antes da consulta: a barra completa, com subtítulo e rótulos (padrão 8).
  return (
    <div className="contents">
      <ListHeader
        title={NOME_MODULO}
        titleExtra={tituloExtra}
        subtitle="O porcionamento das proteínas e o desperdício das lojas, mês a mês e loja a loja."
        controlsTourId="dashboard-plano-porcionamento-desperdicio-filtros"
        className={cn('rounded-lg border border-border bg-surface', className)}
      >
        <div className="flex items-end gap-3">
          {rotulado('Plano', seletorPlano, 'shrink-0')}
          {rotulado('Lojas', seletorLojas, 'w-56 shrink')}
          {rotulado('Ano', seletorAno, 'w-28 shrink-0')}
          <div className="shrink-0">{consultar}</div>
        </div>
      </ListHeader>
    </div>
  )
}

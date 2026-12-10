import { useRef, type ReactNode } from 'react'
import { RefreshCw, Search, Settings } from 'lucide-react'
import {
  Button,
  Field,
  ListHeader,
  SearchableSelect,
  SegmentedControl,
  SeletorDeCompetencia,
  type PeriodoDeMeses,
} from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { NOME_MODULO } from '../helpers'
import type { Escala, LojaOpcao, Medida } from '../types'
import { ROTULO_ESCALA, ROTULO_MEDIDA } from './painel-comum'
import { Dica } from './Dica'

export interface FiltrosValor {
  empresaId: number | null
  periodo: PeriodoDeMeses
}

interface FiltrosBarProps {
  value: FiltrosValor
  /** Troca de loja ou período. Não pesquisa: espera o clique. */
  onValueChange: (value: FiltrosValor) => void
  lojas: LojaOpcao[]
  lojasLoading: boolean
  consultando: boolean
  /** Dispara a pesquisa; `false` = recusada (falta a loja ou período inválido). */
  onPesquisar: () => boolean
  /** Loja e período iguais aos da tela: o botão vira **Atualizar**. */
  mesmaPesquisa: boolean
  /** Configurações da loja (só com `.configurar` e com a loja escolhida). */
  onConfiguracoes?: () => void
  /**
   * Por R$ 1.000 ou Consumo: vale para o módulo inteiro na hora, sem pesquisar de novo
   * (pedido da diretoria, 10/12/2026).
   */
  medida: Medida
  onMedida: (m: Medida) => void
  /** Mensal ou Diário (média por dia): também vale na hora, para o módulo inteiro. */
  escala: Escala
  onEscala: (e: Escala) => void
  /** Layout de celular: campos empilhados, a barra recolhe ao pesquisar (padrão 1). */
  compacto: boolean
  /** Área estreita: sem subtítulo, para os campos caberem numa linha (padrão 19). */
  estreito: boolean
  /**
   * Área sem largura para título e campos lado a lado (o período em intervalo do SDK ocupa
   * ~435 px): o título fica em cima e os campos numa linha embaixo, a Loja cedendo o espaço.
   */
  empilhado: boolean
  /** Com resultado na tela, fora do celular: uma linha só (padrão 8). */
  enxuto: boolean
  tituloExtra?: ReactNode
}

export function FiltrosBar({
  value,
  onValueChange,
  lojas,
  lojasLoading,
  consultando,
  onPesquisar,
  mesmaPesquisa,
  onConfiguracoes,
  medida,
  onMedida,
  escala,
  onEscala,
  compacto,
  estreito,
  empilhado,
  enxuto,
  tituloExtra,
}: FiltrosBarProps) {
  // No celular, a pesquisa que começou recolhe os filtros (padrão 1). O ListHeader não
  // expõe o estado: aciona o próprio botão de recolher, só se ele estiver visível.
  const raiz = useRef<HTMLDivElement>(null)
  const pesquisarERecolher = () => {
    if (!onPesquisar()) return
    const recolher = raiz.current?.querySelector<HTMLButtonElement>(
      'button[aria-expanded="true"][aria-label="Recolher filtros"]'
    )
    if (recolher && recolher.offsetParent !== null) recolher.click()
  }

  const seletorLoja = (controle: Record<string, unknown>) => (
    <SearchableSelect<number>
      triggerProps={controle}
      className={compacto ? 'min-h-11' : undefined}
      options={lojas.flatMap((l) =>
        l.empresaId === null ? [] : [{ value: l.empresaId, label: l.nome }]
      )}
      value={value.empresaId}
      onChange={(empresaId) => onValueChange({ ...value, empresaId })}
      placeholder={lojasLoading ? 'Carregando lojas…' : 'Selecione a loja'}
      searchPlaceholder="Buscar loja…"
      emptyLabel="Nenhuma loja no seu acesso"
      disabled={lojasLoading}
    />
  )
  const seletorPeriodo = (rotulo?: string) => (
    <SeletorDeCompetencia
      valor={value.periodo}
      onChange={(periodo) => onValueChange({ ...value, periodo })}
      rotulo={rotulo}
      className={compacto ? 'min-h-11 w-full' : 'w-full'}
    />
  )

  const pesquisar = (
    <Button
      className={compacto ? 'h-11 w-full' : undefined}
      onClick={pesquisarERecolher}
      loading={consultando}
      disabled={value.empresaId === null}
      data-tour="acompanhamento-consumo-pesquisar"
    >
      {mesmaPesquisa ? (
        <>
          <RefreshCw className="h-4 w-4" /> Atualizar
        </>
      ) : (
        <>
          <Search className="h-4 w-4" /> Pesquisar
        </>
      )}
    </Button>
  )

  const configuracoes = onConfiguracoes ? (
    <Dica content="Configurações da loja">
      <Button
        variant="ghost"
        aria-label="Configurações"
        className={compacto ? 'h-11 w-full' : 'shrink-0'}
        onClick={onConfiguracoes}
        disabled={value.empresaId === null}
        data-tour="acompanhamento-consumo-configuracoes"
      >
        <Settings className="h-4 w-4" />
        <span className={cn(!compacto && 'hidden [@media(hover:none)]:inline')}>Configurações</span>
      </Button>
    </Dica>
  ) : null

  // Na linha enxuta, rótulo curto ("R$ 1.000"): o título e os campos precisam do espaço.
  const chaveMedida = () => (
    <Dica content="Consumo: quanto a loja consumiu (kWh, m³). Faturamento: consumo por R$ 1.000 de faturamento (a razão, comparada com a meta). Vale para o módulo inteiro, sem pesquisar de novo.">
      <div className={cn(compacto ? 'w-full sm:w-auto' : 'shrink-0')}>
        <SegmentedControl
          value={medida}
          onChange={onMedida}
          ariaLabel="Mostrar por consumo ou por faturamento"
          className={cn(compacto && 'w-full', '[@media(hover:none)]:h-11')}
          options={(['consumo', 'razao'] as const).map((x) => ({
            value: x,
            label: ROTULO_MEDIDA[x],
          }))}
        />
      </div>
    </Dica>
  )
  const chaveEscala = (curto: boolean) => (
    <Dica content="Mensal: o mês inteiro. Diário: média por dia (consumo do mês ÷ dias lançados no Diário). Vale para o módulo inteiro, sem pesquisar de novo.">
      <div className={cn(compacto ? 'w-full sm:w-auto' : 'shrink-0')}>
        <SegmentedControl
          value={escala}
          onChange={onEscala}
          ariaLabel="Mostrar por mês ou por dia"
          className={cn(compacto && 'w-full', '[@media(hover:none)]:h-11')}
          options={(['mensal', 'diario'] as const).map((x) => ({
            value: x,
            label: ROTULO_ESCALA[x][curto ? 1 : 0],
          }))}
        />
      </div>
    </Dica>
  )

  if (enxuto && !compacto) {
    return (
      <div
        className="flex shrink-0 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
        data-tour="acompanhamento-consumo-filtros"
      >
        {/* O título fica com a sobra: os campos têm a largura que precisam. */}
        <div className="flex min-w-28 flex-1 basis-0 items-center gap-1">
          <h1 className="truncate text-sm font-semibold text-foreground">{NOME_MODULO}</h1>
          <span className="shrink-0">{tituloExtra}</span>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {/* As chaves antes da loja e do período (pedido do usuário, 10/12/2026). */}
          {chaveMedida()}
          {chaveEscala(true)}
          <div className="w-40 min-w-28 shrink">{seletorLoja({ 'aria-label': 'Loja' })}</div>
          {/* Sem rótulo visível na linha enxuta, o período ganha nome pelo grupo: o
              `SeletorDeCompetencia` do SDK não aceita `aria-label` (padrão 8). */}
          <div className="shrink-0" role="group" aria-label="Período">
            {seletorPeriodo()}
          </div>
          <div className="shrink-0">{pesquisar}</div>
          {configuracoes}
        </div>
      </div>
    )
  }

  return (
    <div ref={raiz} className="contents">
      <ListHeader
        title={NOME_MODULO}
        titleExtra={tituloExtra}
        subtitle={
          estreito
            ? undefined
            : 'Leituras de energia, água e gás da loja: consumo do dia e do mês, consumo por faturamento, metas e contas pagas.'
        }
        controlsTourId="acompanhamento-consumo-filtros"
        className={cn(
          'shrink-0 rounded-lg border border-border bg-surface',
          (compacto || empilhado) && 'sm:flex-col sm:items-stretch'
        )}
      >
        <div
          className={
            compacto
              ? 'flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end'
              : empilhado
                ? // Sem espaço para tudo numa linha: os botões descem, nada transborda.
                  'flex w-full flex-wrap items-end gap-3'
                : 'flex items-end gap-3'
          }
        >
          {/* As chaves antes da loja e do período (pedido do usuário, 10/12/2026). */}
          <Field label="Mostrar" className={compacto ? 'w-full shrink-0 sm:w-auto' : 'shrink-0'}>
            {() => (
              <div
                className={cn(
                  'flex gap-2',
                  compacto ? 'w-full flex-col sm:w-auto sm:flex-row' : 'items-center'
                )}
              >
                {chaveMedida()}
                {chaveEscala(false)}
              </div>
            )}
          </Field>
          <Field
            label="Loja"
            className={
              compacto
                ? 'w-full min-w-0 sm:w-auto sm:min-w-36 sm:flex-1 sm:basis-36'
                : empilhado
                  ? 'min-w-36 flex-1 basis-36'
                  : 'w-64 shrink-0'
            }
          >
            {(controle) => seletorLoja(controle)}
          </Field>
          <div className={compacto ? 'w-full shrink-0 sm:w-auto' : 'shrink-0'}>
            {seletorPeriodo('Período')}
          </div>
          <div className={compacto ? 'w-full shrink-0 sm:w-auto' : 'shrink-0'}>{pesquisar}</div>
          {configuracoes && (
            <div className={compacto ? 'w-full shrink-0 sm:w-auto' : 'shrink-0'}>
              {configuracoes}
            </div>
          )}
        </div>
      </ListHeader>
    </div>
  )
}

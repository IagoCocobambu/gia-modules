import { useRef, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { Button, DatePicker, Field, ListHeader, SearchableSelect } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { hojeLocal, NOME_MODULO } from '../helpers'
import type { FechamentoLoja } from '../types'
import { Dica } from './Dica'

export interface FiltrosValor {
  empresaId: number | null
  de: string
  ate: string
}

/** A dica do título (no lugar do antigo subtítulo); no toque, quem explica é a FAQ. */
const O_QUE_FAZ =
  'Fechamento diário do delivery do Maestro por loja e período: soma o que foi pago em cada grupo e confere cada pedido.'

interface FiltrosBarProps {
  value: FiltrosValor
  onValueChange: (value: FiltrosValor) => void
  lojas: FechamentoLoja[]
  lojasLoading: boolean
  pesquisando: boolean
  /** Dispara a pesquisa; `false` = recusada (filtro inválido), os filtros ficam abertos. */
  onPesquisar: () => boolean
  /** Os campos são iguais aos da pesquisa na tela: Pesquisar fica desativado. */
  semAlteracao: boolean
  /** Layout de celular: campos empilhados, ocupando a largura toda. */
  compacto: boolean
  /** Ao lado do título do módulo (o botão de rever o tour). */
  tituloExtra?: ReactNode
  /**
   * Seletor de canal, à esquerda do Pesquisar. Diferente da loja e do período, ele
   * recorta o resultado na hora, sem nova pesquisa (quem filtra é a tela).
   */
  seletorCanal?: ReactNode
  className?: string
}

export function FiltrosBar({
  value,
  onValueChange,
  lojas,
  lojasLoading,
  pesquisando,
  onPesquisar,
  semAlteracao,
  compacto,
  tituloExtra,
  seletorCanal,
  className,
}: FiltrosBarProps) {
  const hoje = hojeLocal()
  const set = (parcial: Partial<FiltrosValor>) => onValueChange({ ...value, ...parcial })

  // No celular, a pesquisa que começou recolhe os filtros (padrão dos módulos —
  // AGENTS.md da raiz): a tela fica para o resultado; a seta do cabeçalho reabre.
  // O ListHeader não expõe o estado, então aciona o próprio botão de recolher —
  // só se ele estiver visível (no `sm+` os filtros não recolhem).
  const raiz = useRef<HTMLDivElement>(null)
  const pesquisarERecolher = () => {
    if (!onPesquisar()) return
    const recolher = raiz.current?.querySelector<HTMLButtonElement>(
      'button[aria-expanded="true"][aria-label="Recolher filtros"]'
    )
    if (recolher && recolher.offsetParent !== null) recolher.click()
  }

  const botao = (
    <Button
      className={compacto ? 'h-11 w-full' : undefined}
      onClick={pesquisarERecolher}
      loading={pesquisando}
      disabled={value.empresaId === null || (semAlteracao && !pesquisando)}
      data-tour="fechamento-maestro-pesquisar"
    >
      <Search className="h-4 w-4" /> Pesquisar
    </Button>
  )

  const seletorLoja = (controle: Record<string, unknown>) => (
    <SearchableSelect<number>
      triggerProps={controle}
      options={lojas.map((l) => ({
        value: l.empresaId,
        label: l.nome,
        description: l.ativo ? undefined : 'Inativa',
      }))}
      value={value.empresaId}
      onChange={(empresaId) => set({ empresaId })}
      // Fora do celular o campo é estreito: o texto comprido quebrava em duas linhas.
      placeholder={
        lojasLoading
          ? compacto
            ? 'Carregando lojas…'
            : 'Carregando…'
          : compacto
            ? 'Selecione a loja'
            : 'Loja'
      }
      searchPlaceholder="Buscar loja…"
      emptyLabel="Nenhuma loja disponível"
      disabled={lojasLoading}
    />
  )
  const seletorDe = (controle: Record<string, unknown>) => (
    <DatePicker {...controle} value={value.de} max={hoje} onChange={(de) => set({ de })} />
  )
  const seletorAte = (controle: Record<string, unknown>) => (
    <DatePicker {...controle} value={value.ate} max={hoje} onChange={(ate) => set({ ate })} />
  )
  // Botão desativado não recebe o mouse: a dica fica num invólucro focável. Fora
  // do celular o invólucro não leva `w-full` (empurraria o botão para baixo).
  const pesquisar =
    semAlteracao && !pesquisando ? (
      <Dica content="Nenhum filtro mudou desde a última pesquisa — o resultado na tela já é este.">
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

  // Fora do celular, a mesma barra antes e depois de pesquisar (padrão 8): uma linha,
  // sem subtítulo nem rótulos. Quem decide a quebra é o espaço que os campos ocupam de
  // verdade, e não um limite em px (padrão 28): o título corta com "…", a Loja encolhe
  // e, se ainda não couber, o período desce junto com o Canal e o Pesquisar.
  if (!compacto) {
    return (
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2',
          className
        )}
        data-tour="fechamento-maestro-filtros"
      >
        <div className="flex min-w-28 grow-[4] basis-0 items-center gap-1">
          <Dica content={O_QUE_FAZ}>
            <h1 className="truncate text-sm font-semibold text-foreground [@media(hover:hover)]:cursor-help">
              {NOME_MODULO}
            </h1>
          </Dica>
          <span className="shrink-0">{tituloExtra}</span>
        </div>
        {/* Até 160 px; antes de quebrar a linha, encolhe até 112 px (o nome corta com "…"). */}
        <div className="flex min-w-0 grow items-center justify-end">
          <div className="w-28 min-w-0 max-w-40 grow">{seletorLoja({ 'aria-label': 'Loja' })}</div>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center gap-2" role="group" aria-label="Período">
            <div className="w-40">{seletorDe({ 'aria-label': 'Data inicial' })}</div>
            <div className="w-40">{seletorAte({ 'aria-label': 'Data final' })}</div>
          </div>
          {seletorCanal && (
            <div className="w-40 shrink-0" data-tour="fechamento-maestro-canal">
              {seletorCanal}
            </div>
          )}
          <div className="shrink-0">{pesquisar}</div>
        </div>
      </div>
    )
  }

  // Celular: campos empilhados na largura toda, embaixo do título; a barra recolhe
  // pelo chevron do ListHeader, liberando a tela para os pedidos (padrão 1). De 640 a
  // 768 px (área estreita, sem chevron) os campos dividem a linha.
  return (
    <div ref={raiz} className="contents">
      <ListHeader
        title={NOME_MODULO}
        titleExtra={tituloExtra}
        controlsTourId="fechamento-maestro-filtros"
        className={cn(
          'rounded-lg border border-border bg-surface sm:flex-col sm:items-stretch',
          className
        )}
      >
        <div className="flex w-full flex-col gap-3">
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Loja" className="w-full min-w-0 sm:w-0 sm:flex-1">
              {(controle) => seletorLoja(controle)}
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:w-80 sm:shrink-0">
              <Field label="Data inicial" className="min-w-0">
                {(controle) => seletorDe(controle)}
              </Field>
              <Field label="Data final" className="min-w-0">
                {(controle) => seletorAte(controle)}
              </Field>
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
            {seletorCanal && (
              <Field label="Canal" className="w-full min-w-0 sm:w-0 sm:flex-1">
                {() => <div data-tour="fechamento-maestro-canal">{seletorCanal}</div>}
              </Field>
            )}
            <div className="w-full sm:w-80 sm:shrink-0">{pesquisar}</div>
          </div>
        </div>
      </ListHeader>
    </div>
  )
}

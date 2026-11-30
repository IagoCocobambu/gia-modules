import { DatePicker, SegmentedControl, type PeriodoDeMeses } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { ATALHOS, atalhoDoPeriodo, periodoDoAtalho, type Atalho } from '../helpers'

// O período da barra de filtros — proposta C de docs/artefatos/periodo-propostas.html,
// escolhida pelo usuário em 30/11/2026. Só peças do SDK, como entregues:
// - `SegmentedControl` com os atalhos Este ano, Últimos 3 meses e Último mês: o atalho
//   preenche os meses;
// - dois `DatePicker` de mês (`controls={false}`: sem as setas; `size="md"`: a altura da
//   barra), De e Até. O Até não vai antes do De (`min`) e o De não passa do Até (`max`).
//   Mexer num mês tira a marca do atalho (vira um período personalizado).
// Com o mesmo mês nos dois, o período é um mês só.

interface Props {
  periodo: PeriodoDeMeses
  onChange: (periodo: PeriodoDeMeses) => void
  /** Rótulos acima dos campos (barra completa); sem eles, só `aria-label` (padrão 8). */
  comRotulos: boolean
  /** Celular: atalhos numa linha e os dois meses lado a lado, na largura toda. */
  compacto: boolean
}

export function PeriodoComAtalhos({ periodo, onChange, comRotulos, compacto }: Props) {
  const atalho = atalhoDoPeriodo(periodo)
  const rotulo = (texto: string) =>
    comRotulos ? <span className="text-xs text-muted-foreground">{texto}</span> : null

  const atalhos = (
    <div className={cn('flex min-w-0 flex-col gap-1', compacto && 'w-full')}>
      {rotulo('Período')}
      <div className={cn(compacto && 'overflow-x-auto')}>
        <SegmentedControl<Atalho | ''>
          // Sem atalho marcado quando o período foi escolhido à mão.
          value={atalho ?? ''}
          onChange={(v) => {
            if (v) onChange(periodoDoAtalho(v))
          }}
          ariaLabel="Atalhos do período"
          options={ATALHOS.map((a) => ({ value: a.value, label: a.label }))}
          // A altura dos meses e do Pesquisar (40 px; 44 no celular): o container do SDK é
          // `inline-flex` e os botões esticam.
          className={cn('whitespace-nowrap', compacto ? 'h-11' : 'h-10')}
        />
      </div>
    </div>
  )

  const mes = (qual: 'de' | 'ate') => (
    <div className={cn('flex min-w-0 flex-col gap-1', compacto ? 'flex-1' : 'w-32 shrink-0')}>
      {rotulo(qual === 'de' ? 'De' : 'Até')}
      <DatePicker
        mode="month"
        size="md"
        controls={false}
        value={periodo[qual]}
        min={qual === 'ate' ? periodo.de : undefined}
        max={qual === 'de' ? periodo.ate : undefined}
        aria-label={qual === 'de' ? 'Mês inicial' : 'Mês final'}
        onChange={(v) => {
          if (!v) return
          onChange(qual === 'de' ? { de: v, ate: periodo.ate } : { de: periodo.de, ate: v })
        }}
        className={cn('w-full', compacto && '[&_button]:h-11')}
      />
    </div>
  )

  return (
    <div
      role="group"
      aria-label="Período"
      data-tour="plano-preco-periodo"
      className={cn('flex gap-2', compacto ? 'w-full flex-col gap-3' : 'shrink-0 items-end')}
    >
      {atalhos}
      <div className={cn('flex items-end gap-2', compacto && 'w-full')}>
        {mes('de')}
        {mes('ate')}
      </div>
    </div>
  )
}

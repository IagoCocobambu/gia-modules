import { useEffect, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { DatePicker, type DatePickerProps } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'

type PropsMes = Omit<Extract<DatePickerProps, { mode: 'month' }>, 'mode'>

/**
 * Mês de um campo que pode estar **vazio** (mês da fatura, mês de referência).
 *
 * O `DatePicker` do SDK, no modo mês, mostra o mês atual quando não há valor e não aceita texto
 * de exemplo: o campo parecia preenchido ("Dez/26") com o aviso "Preencha." embaixo. Vazio, aqui
 * aparece o botão **Escolher o mês**; o clique troca pelo `DatePicker` do SDK já aberto. Fechado
 * sem escolher, volta o botão. Com valor, é o `DatePicker` como o SDK entrega.
 * Provisório até o SDK responder
 * `docs/questionamentos-sdk/Q-05-datepicker-mes-vazio.md`: apagar quando o `DatePicker` aceitar
 * começar vazio no modo mês.
 *
 * Setas `« ‹ › »` só de `md:` para cima (`controls="md"` do SDK): no celular, as quatro setas
 * passavam da borda do campo em duas colunas; o toque no mês abre a grade.
 */
export function SeletorMes(props: PropsMes) {
  const { value, disabled, invalid, size = 'md', id, className } = props
  const [abrindo, setAbrindo] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const vazio = !value

  // Aberto pelo botão e fechado sem escolher: volta o botão (senão o mês atual reaparece como
  // se fosse o valor). O SDK não avisa quando a grade fecha; o gatilho dela marca `data-state`.
  useEffect(() => {
    if (!vazio || !abrindo || !caixa.current) return
    const raiz = caixa.current
    const obs = new MutationObserver(() => {
      const gatilho = raiz.querySelector('[aria-haspopup="dialog"][data-state]')
      if (gatilho?.getAttribute('data-state') === 'closed') {
        setAbrindo(false)
        requestAnimationFrame(() => botao.current?.focus())
      }
    })
    obs.observe(raiz, { attributes: true, attributeFilter: ['data-state'], subtree: true })
    return () => obs.disconnect()
  }, [vazio, abrindo])

  if (vazio && !abrindo) {
    return (
      <button
        ref={botao}
        type="button"
        id={id}
        disabled={disabled}
        aria-describedby={props['aria-describedby']}
        aria-invalid={invalid || props['aria-invalid'] || undefined}
        aria-required={props['aria-required']}
        aria-label={props['aria-label']}
        onClick={() => setAbrindo(true)}
        className={cn(
          'inline-flex w-full items-center gap-2 rounded-lg border bg-surface px-3 text-sm text-muted-foreground',
          'transition-colors duration-fast ease-default hover:bg-muted hover:text-foreground',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          size === 'md' ? 'h-10' : 'h-[34px]',
          invalid ? 'border-destructive' : 'border-border',
          className
        )}
      >
        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
        Escolher o mês
      </button>
    )
  }
  return (
    <div ref={caixa} className="contents">
      <DatePicker
        {...props}
        mode="month"
        size={size}
        controls={props.controls ?? 'md'}
        defaultOpen={vazio}
      />
    </div>
  )
}

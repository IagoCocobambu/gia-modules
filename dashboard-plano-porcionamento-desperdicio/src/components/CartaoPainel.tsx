// Cópia de dashboard-preco/src/components/CartaoPainel.tsx (0.1.4; padrão 16 do AGENTS.md da raiz — o SDK não tem o cartão) — cópia, não altere; ajuste por props.
import { useState, type ReactNode } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { Button, TelaCheia } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { Dica } from './Dica'

// Cartão do painel (docs/conceito.md §22.1 — proposta B de
// docs/artefatos/painel-cartoes-propostas.html, escolhida pelo usuário em 03/12/2026): na página,
// o título, a explicação e o gráfico; o botão do canto abre o cartão em TELA CHEIA com o mesmo
// gráfico no alto e, embaixo, a TABELA COMPLETA (`DataReport` do SDK — busca, filtros, colunas,
// calculadora e Exportar).
//
// - A tela cheia é a `TelaCheia` do SDK, a mesma do `DataReport`: inativa, é `display:
//   contents` (não muda o layout da página); ativa, cobre o portal e o Esc sai.
// - A tabela só é montada em tela cheia (`tabela` é função): na página ela não existe, e o
//   cartão fica leve.
// - No computador a tabela preenche o que sobra da tela (`preencher` → `fillHeight` do
//   `DataReport`) e rola por dentro; no celular a tela cheia rola inteira e a tabela vira os
//   cartões do `DataReport`. Em tela baixa, se a tabela tiver altura mínima (padrão 26), a tela
//   cheia também rola.
// - O botão de expandir aparece ao passar o mouse no cartão; em tela de toque, sempre (sem
//   tooltip — padrão 2). Ao lado dele, o de baixar os dados em Excel (`botoes`).
//
// Não é a `MolduraGrafico` dos outros módulos: aquelas mostram na tela cheia uma tabela simples
// e uma delas traz a permissão e o nome do módulo de origem no código.

interface Props {
  titulo: string
  descricao: ReactNode
  /** À direita do título (legenda, seletor). */
  acao?: ReactNode
  /** Ao lado do botão de expandir (ex.: o `BaixarGrafico`). */
  botoes?: ReactNode
  /** O gráfico — `cheia` diz se está em tela cheia (para ajustar a altura). */
  grafico: (cheia: boolean) => ReactNode
  /**
   * A tabela da tela cheia. `preencher` = a tabela deve ocupar a altura que sobra
   * (`fillHeight` do `DataReport`); no celular é `false` e a tela cheia rola inteira.
   */
  tabela?: (opcoes: { preencher: boolean }) => ReactNode
  /** Área de celular. */
  compacto: boolean
  tourId?: string
  className?: string
  /** Tela cheia controlada por fora (ex.: o aviso dos preços fora do padrão abre o cartão). */
  cheia?: boolean
  onCheiaChange?: (cheia: boolean) => void
}

export function CartaoPainel({
  titulo,
  descricao,
  acao,
  botoes,
  grafico,
  tabela,
  compacto,
  tourId,
  className,
  cheia: cheiaDeFora,
  onCheiaChange,
}: Props) {
  const [cheiaPropria, setCheiaPropria] = useState(false)
  const cheia = cheiaDeFora ?? cheiaPropria
  const setCheia = (v: boolean) => {
    setCheiaPropria(v)
    onCheiaChange?.(v)
  }
  const rotulo = cheia ? 'Sair da tela cheia' : 'Expandir em tela cheia'

  return (
    <TelaCheia ativa={cheia} onSair={() => setCheia(false)} className="p-3 md:p-6">
      <section
        data-tour={tourId}
        className={cn(
          'group/cartao flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:p-4',
          cheia ? 'custom-scrollbar min-h-0 flex-1 gap-3 overflow-y-auto' : className
        )}
      >
        {/* No celular: título e botão na 1ª linha, a ação (o seletor) embaixo, na largura
            toda. Do `sm` para cima: título, ação e botão na mesma linha. */}
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-[11rem] flex-1">
            <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
            <p className="text-xs text-muted-foreground">{descricao}</p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:order-last">
            {botoes}
            <Dica content={cheia ? 'Sair da tela cheia (Esc)' : 'Expandir com a tabela completa'}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={rotulo}
                aria-pressed={cheia}
                onClick={() => setCheia(!cheia)}
                className={cn(
                  'h-8 w-8 shrink-0 transition-opacity duration-fast [@media(hover:none)]:h-10 [@media(hover:none)]:w-10',
                  !cheia &&
                    'opacity-0 group-focus-within/cartao:opacity-100 group-hover/cartao:opacity-100 [@media(hover:none)]:opacity-100'
                )}
              >
                {cheia ? (
                  <Minimize2 className="h-4 w-4" aria-hidden />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden />
                )}
              </Button>
            </Dica>
          </div>
          {acao && <div className="w-full min-w-0 sm:w-auto sm:max-w-full sm:shrink-0">{acao}</div>}
        </div>
        <div className={cn('min-w-0', cheia && 'shrink-0')}>{grafico(cheia)}</div>
        {cheia && tabela && (
          <div
            className={cn(
              'flex min-w-0 flex-col animate-in fade-in duration-fast',
              !compacto && 'min-h-0 flex-1'
            )}
          >
            {tabela({ preencher: !compacto })}
          </div>
        )}
      </section>
    </TelaCheia>
  )
}

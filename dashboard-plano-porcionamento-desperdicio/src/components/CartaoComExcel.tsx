import { useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button, Skeleton, toast } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { exportarFolhas, type Folha } from '../exportar'
import { MODULO_ID } from '../helpers'
import { entrada, revelarJa } from '../hooks/use-entrada'
import { useMontarAoRolar } from '../hooks/use-montar-ao-rolar'
import { graficoDoCartao } from '../imagem-do-grafico'
import { CartaoPainel } from './CartaoPainel'
import { Dica } from './Dica'

// O cartão da Visão geral com o "Baixar os dados em Excel" do Dashboard de Contas (pedido do
// usuário em 15/12/2026; conceito §25), ao lado do de expandir (`botoes` do `CartaoPainel`). O
// gráfico da aba Por índice usa o mesmo `BotaoDoExcel`. Baixa os números do gráfico e, quando o cartão tem
// desenho, a imagem dele. A tabela completa continua no Exportar da tela cheia. Vale a `.ler`
// (padrão 20).

export interface ExcelDoCartao {
  /** O nome no arquivo. */
  titulo: string
  contexto: string
  periodo: string
  /** Só é montado no clique; sem linhas, avisa que não há dado. */
  folhas: () => Folha[]
}

export function BotaoDoExcel({
  excel,
  compacto,
}: {
  excel: ExcelDoCartao
  /** Área de celular: só o ícone, como as opções da tabela (padrão 27). */
  compacto: boolean
}) {
  const botao = useRef<HTMLButtonElement>(null)
  const [baixando, setBaixando] = useState(false)

  async function baixar() {
    const folhas = excel.folhas().filter((f) => f.linhas.length > 0)
    if (folhas.length === 0) {
      toast.info('Não há dados neste cartão para baixar.')
      return
    }
    setBaixando(true)
    try {
      await exportarFolhas({
        ...excel,
        folhas,
        grafico: graficoDoCartao(botao.current?.closest('section') ?? null),
      })
    } catch (e) {
      console.error(`[${MODULO_ID}] baixar o cartão em Excel:`, e)
      toast.error('Não foi possível gerar o Excel. Tente de novo.')
    } finally {
      setBaixando(false)
    }
  }

  const Icone = baixando ? Loader2 : Download
  return (
    <Dica content="Baixar os dados em Excel">
      <Button
        ref={botao}
        variant="ghost"
        size="sm"
        aria-label="Baixar os dados em Excel"
        onClick={() => void baixar()}
        disabled={baixando}
        // Com mouse, aparece ao passar no cartão, como o de expandir. No toque, sempre à vista e
        // com o rótulo (padrão 2), menos no celular, onde fica só o ícone (padrão 27).
        className={cn(
          'h-8 w-8 shrink-0 gap-1.5 px-0 opacity-0 transition-opacity duration-fast group-focus-within/cartao:opacity-100 group-hover/cartao:opacity-100 [@media(hover:none)]:h-10 [@media(hover:none)]:opacity-100',
          compacto
            ? '[@media(hover:none)]:w-10'
            : '[@media(hover:none)]:w-auto [@media(hover:none)]:px-3'
        )}
      >
        <Icone className={baixando ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
        {!compacto && <span className="hidden [@media(hover:none)]:inline">Excel</span>}
      </Button>
    </Dica>
  )
}

interface PropsDoCartao extends ComponentProps<typeof CartaoPainel> {
  excel: ExcelDoCartao
  /** Posição na cascata de entrada, em ms (vale para o que já está à vista ao carregar). */
  atraso: number
  /**
   * A altura que o gráfico costuma ter, em px: `[cartão largo, cartão estreito]` (o do celular).
   * Guarda o lugar dele até a rolagem chegar perto, para a página quase não mudar de tamanho.
   */
  reserva: [number, number]
}

// O cartão surge quando a rolagem chega nele, como no Dashboard de Contas, e o gráfico só é montado
// quando está perto da tela (conceito §27). O título e os botões existem desde o começo: quem navega
// pelo teclado chega a todos os cartões.
export function CartaoComExcel({
  excel,
  atraso,
  reserva,
  grafico,
  className,
  onCheiaChange,
  ...cartao
}: PropsDoCartao) {
  const bloco = useRef<HTMLDivElement>(null)
  const montado = useMontarAoRolar(bloco)
  return (
    <div ref={bloco} className="grid min-w-0 grid-cols-1" {...entrada(atraso)}>
      <CartaoPainel
        {...cartao}
        className={cn('h-full', className)}
        botoes={<BotaoDoExcel excel={excel} compacto={cartao.compacto} />}
        onCheiaChange={(cheia) => {
          // Aberto em tela cheia antes de surgir, o cartão ficaria invisível (ver `revelarJa`).
          if (cheia) revelarJa(bloco.current)
          onCheiaChange?.(cheia)
        }}
        grafico={(cheia) =>
          montado || cheia ? (
            grafico(cheia)
          ) : (
            // `@container` aqui, e não no bloco: nele, prenderia a tela cheia (`fixed`) ao cartão.
            <div aria-hidden className="@container">
              <Skeleton
                className="h-[var(--reserva-estreita)] w-full rounded @sm:h-[var(--reserva)]"
                style={
                  {
                    '--reserva': `${reserva[0]}px`,
                    '--reserva-estreita': `${reserva[1]}px`,
                  } as CSSProperties
                }
              />
            </div>
          )
        }
      />
    </div>
  )
}

import { useRef, useState, type ComponentProps } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button, toast } from '@gia-cb/ui'
import { exportarFolhas, type Folha } from '../exportar'
import { MODULO_ID } from '../helpers'
import { graficoDoCartao } from '../imagem-do-grafico'
import { CartaoPainel } from './CartaoPainel'
import { Dica } from './Dica'

// O cartão da Visão geral com o "Baixar os dados em Excel" do Dashboard de Contas (pedido do
// usuário em 15/12/2026; conceito §25). O `CartaoPainel` é cópia (padrão 16): o botão entra por
// fora, pela `acao`, ao lado do de expandir. Baixa os números do gráfico e, quando o cartão tem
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

function BotaoDoExcel({ excel }: { excel: ExcelDoCartao }) {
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
        // com o rótulo (padrão 2).
        className="ml-auto h-8 w-8 shrink-0 gap-1.5 px-0 opacity-0 transition-opacity duration-fast group-focus-within/cartao:opacity-100 group-hover/cartao:opacity-100 [@media(hover:none)]:h-10 [@media(hover:none)]:w-auto [@media(hover:none)]:px-3 [@media(hover:none)]:opacity-100"
      >
        <Icone className={baixando ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
        <span className="hidden [@media(hover:none)]:inline">Excel</span>
      </Button>
    </Dica>
  )
}

export function CartaoComExcel({
  excel,
  acao,
  ...cartao
}: ComponentProps<typeof CartaoPainel> & { excel: ExcelDoCartao }) {
  return (
    <CartaoPainel
      {...cartao}
      acao={
        <div className="flex items-center gap-2">
          {acao && <div className="min-w-0 flex-1">{acao}</div>}
          <BotaoDoExcel excel={excel} />
        </div>
      }
    />
  )
}

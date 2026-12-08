import { useEffect, useRef, useState } from 'react'
import { ExternalLink, FileText, Image as ImageIcon, Maximize2, Minimize2 } from 'lucide-react'
import { cn } from '@gia-cb/ui/cn'

interface Props {
  /** Endereço local do arquivo (`URL.createObjectURL`), criado e liberado pelo assistente. */
  url: string
  tipo: string
  nome: string
  className?: string
}

const LINK =
  'inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

/**
 * A fatura que a pessoa enviou, ao lado dos campos do assistente: o PDF no visualizador do
 * navegador, a foto inteira na área. **Tela cheia** amplia a prévia na tela toda (a fatura fica
 * legível; Esc ou o mesmo botão voltam). Navegador sem tela cheia (iPhone) não mostra o botão —
 * fica o "Abrir em outra aba", que também cobre o navegador que não mostra PDF dentro da página.
 */
export function PreviaFatura({ url, tipo, nome, className }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const [cheia, setCheia] = useState(false)
  const [podeTelaCheia] = useState(
    () => typeof document !== 'undefined' && document.fullscreenEnabled === true
  )
  const pdf = tipo === 'application/pdf'
  // Navegador sem visualizador de PDF (o Chrome do Android, por exemplo): a moldura ficaria em
  // branco. Mostra o botão para abrir a fatura no app de PDF do aparelho.
  const semVisualizador =
    pdf && typeof navigator !== 'undefined' && navigator.pdfViewerEnabled === false
  const Icone = pdf ? FileText : ImageIcon

  useEffect(() => {
    const mudou = () => setCheia(document.fullscreenElement === caixa.current)
    document.addEventListener('fullscreenchange', mudou)
    return () => document.removeEventListener('fullscreenchange', mudou)
  }, [])

  // Saiu do passo (ou o assistente fechou) com a tela cheia ligada: desliga.
  useEffect(() => {
    const el = caixa.current
    return () => {
      if (el && document.fullscreenElement === el) void document.exitFullscreen().catch(() => {})
    }
  }, [url])

  const alternarTelaCheia = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void caixa.current?.requestFullscreen().catch(() => {})
  }

  return (
    <div
      ref={caixa}
      className={cn(
        'flex min-h-0 min-w-0 flex-col gap-2 rounded-lg border border-border bg-muted/40 p-2',
        cheia && 'rounded-none border-0 bg-surface p-3',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-2 px-1 text-xs text-muted-foreground">
        <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{nome}</span>
        {podeTelaCheia && !semVisualizador && (
          <button type="button" onClick={alternarTelaCheia} className={LINK}>
            {cheia ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
            )}
            {cheia ? 'Sair da tela cheia' : 'Tela cheia'}
          </button>
        )}
        <a href={url} target="_blank" rel="noreferrer" className={LINK}>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          Abrir em outra aba
        </a>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-md border border-border bg-surface">
        {semVisualizador ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
            <FileText className="h-8 w-8" aria-hidden />
            <p>Este aparelho não mostra o PDF dentro da tela.</p>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Abrir a fatura
            </a>
          </div>
        ) : pdf ? (
          <iframe
            // Ajustado à largura e sem a coluna de miniaturas: o texto da fatura fica maior.
            src={`${url}#navpanes=0&view=FitH`}
            aria-label={`Fatura ${nome}`}
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <img
            src={url}
            alt={`Fatura ${nome}`}
            className="absolute inset-0 h-full w-full object-contain"
          />
        )}
      </div>
    </div>
  )
}

import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react'
import { cn } from '@gia-cb/ui/cn'

interface Props {
  /** Endereço local do arquivo (`URL.createObjectURL`), criado e liberado pelo assistente. */
  url: string
  tipo: string
  nome: string
  className?: string
}

/**
 * A fatura que a pessoa enviou, ao lado dos campos do assistente: o PDF no visualizador do
 * navegador, a foto inteira na área. "Abrir em outra aba" cobre o navegador que não mostra PDF
 * dentro da página (alguns celulares mostram só a 1ª página).
 */
export function PreviaFatura({ url, tipo, nome, className }: Props) {
  const pdf = tipo === 'application/pdf'
  // Navegador sem visualizador de PDF (o Chrome do Android, por exemplo): a moldura ficaria em
  // branco. Mostra o botão para abrir a fatura no app de PDF do aparelho.
  const semVisualizador =
    pdf && typeof navigator !== 'undefined' && navigator.pdfViewerEnabled === false
  const Icone = pdf ? FileText : ImageIcon
  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 flex-col gap-2 rounded-lg border border-border bg-muted/40 p-2',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-2 px-1 text-xs text-muted-foreground">
        <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{nome}</span>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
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
            src={url}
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

import { useRef, useState } from 'react'
import { CheckCircle2, FileText, Loader2, RotateCcw, Upload, XCircle } from 'lucide-react'
import { Button } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { MAX_MB_FATURA, TIPOS_FATURA } from '../form-conta'
import { MensagemErro } from './MensagemErro'

export type SituacaoArquivo = 'aguardando' | 'lendo' | 'lido' | 'erro' | 'recusado'

export interface ArquivoNaFila {
  id: number
  arquivo: File
  situacao: SituacaoArquivo
  /** Lido: o que a IA leu, em poucas palavras. Recusado: o motivo. */
  texto?: string
  /** Erro da leitura (inteiro, para a `MensagemErro`). */
  erro?: unknown
}

interface Props {
  fila: ArquivoNaFila[]
  onEscolher: (arquivos: File[]) => void
  onTentarDeNovo: (id: number) => void
  disabled?: boolean
}

const ACCEPT = [...new Set(Object.values(TIPOS_FATURA))].join(',')

const ROTULO: Record<SituacaoArquivo, string> = {
  aguardando: 'Na fila',
  lendo: 'Lendo…',
  lido: 'Lida',
  erro: 'Não foi lida',
  recusado: 'Recusada',
}

/**
 * Área de envio das faturas para a leitura por IA (R20): escolher ou arrastar um ou mais
 * arquivos e acompanhar cada um. A leitura em si (uma chamada por arquivo, em sequência) é do
 * `ContaDialog`.
 */
export function EnviarFaturas({ fila, onEscolher, onTentarDeNovo, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)

  const escolher = (lista: FileList | null) => {
    const arquivos = lista ? Array.from(lista) : []
    if (arquivos.length > 0) onEscolher(arquivos)
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-4 transition-colors duration-fast sm:flex-row sm:items-center',
          arrastando && 'border-primary bg-primary/5'
        )}
        onDragOver={(e) => {
          if (disabled) return
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastando(false)
          if (!disabled) escolher(e.dataTransfer.files)
        }}
      >
        <Button
          type="button"
          variant="secondary"
          className="h-11 w-full shrink-0 sm:h-10 sm:w-auto"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <Upload className="h-4 w-4" aria-hidden />
          Enviar faturas
        </Button>
        <p className="text-xs text-muted-foreground">
          Escolha ou arraste uma ou mais faturas pagas (PDF, JPG, PNG ou WEBP, até {MAX_MB_FATURA}{' '}
          MB cada). A IA lê cada uma e preenche os campos abaixo; nada é gravado até você aprovar.
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          aria-label="Faturas para a leitura por IA"
          onChange={(e) => {
            escolher(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {fila.length > 0 && (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {fila.map((a) => (
            <li key={a.id} className="rounded-lg border border-border bg-surface px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <IconeSituacao situacao={a.situacao} />
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                  {a.arquivo.name}
                </span>
                <span
                  className={cn(
                    'shrink-0 text-xs',
                    a.situacao === 'lido' && 'text-success',
                    (a.situacao === 'erro' || a.situacao === 'recusado') && 'text-destructive',
                    (a.situacao === 'aguardando' || a.situacao === 'lendo') &&
                      'text-muted-foreground'
                  )}
                >
                  {ROTULO[a.situacao]}
                </span>
                {a.situacao === 'erro' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 shrink-0"
                    disabled={disabled}
                    onClick={() => onTentarDeNovo(a.id)}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    Ler de novo
                  </Button>
                )}
              </div>
              {a.texto && (
                <p
                  className={cn(
                    'mt-1 pl-12 text-xs',
                    a.situacao === 'recusado' ? 'text-destructive' : 'text-muted-foreground'
                  )}
                >
                  {a.texto}
                </p>
              )}
              {a.situacao === 'erro' && a.erro !== undefined && (
                <div className="mt-2 flex justify-center">
                  <MensagemErro
                    erro={a.erro}
                    origem={`Leitura da fatura ${a.arquivo.name}`}
                    onTentarDeNovo={disabled ? undefined : () => onTentarDeNovo(a.id)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function IconeSituacao({ situacao }: { situacao: SituacaoArquivo }) {
  if (situacao === 'lendo')
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden />
  if (situacao === 'lido')
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
  if (situacao === 'erro' || situacao === 'recusado')
    return <XCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
  return <span className="h-4 w-4 shrink-0 rounded-full border border-border" aria-hidden />
}

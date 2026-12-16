import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'

// Uma linha de tabela como CARTÃO, no celular (conceito §28, pedido do usuário em 16/12/2026:
// nenhuma tabela do módulo aparece como tabela no celular). É o conteúdo do `renderCard` do
// `DataReport` do SDK: o cartão automático dele mostra só o nome e esconde todos os números atrás
// de “ver mais”, e aqui os números são o que se veio ver.
//
// Cada valor leva o nome da coluna em cima, em duas colunas, tudo à esquerda (padrão 21).

export interface CampoDoCartao {
  id: string
  rotulo: string
  valor: string
}

export interface BlocoDoCartao {
  id: string
  /** O grupo das colunas (o ano, a loja); só aparece quando os rótulos se repetem entre blocos. */
  titulo?: string
  campos: CampoDoCartao[]
}

/** Até aqui, tudo à vista; acima, os primeiros e o resto no “Ver mais”. */
const CABEM = 10
const NA_FACE = 6

function Campos({ campos }: { campos: CampoDoCartao[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
      {campos.map((c) => (
        <div key={c.id} className="min-w-0">
          <dt className="text-[11px] leading-tight text-muted-foreground">{c.rotulo}</dt>
          <dd className="break-words text-sm font-medium tabular-nums text-foreground">
            {c.valor}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function CartaoDaTabela({
  cabecalho,
  blocos,
  vazio,
}: {
  cabecalho: ReactNode
  blocos: BlocoDoCartao[]
  /** No lugar dos valores, quando não há nenhum. */
  vazio?: string
}) {
  const [aberto, setAberto] = useState(false)
  const comCampos = blocos.filter((b) => b.campos.length > 0)
  const campos = comCampos.flatMap((b) => b.campos)
  const comTitulos = new Set(campos.map((c) => c.rotulo)).size < campos.length
  const dobrar = campos.length > CABEM
  const face = dobrar && !aberto ? campos.slice(0, NA_FACE) : campos
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {cabecalho}
      {campos.length === 0 && vazio && <p className="text-xs text-muted-foreground">{vazio}</p>}
      {campos.length > 0 &&
        (comTitulos && !dobrar ? (
          comCampos.map((b) => (
            <div key={b.id} className="flex min-w-0 flex-col gap-0.5">
              {b.titulo && (
                <p className="truncate text-xs font-semibold text-foreground">{b.titulo}</p>
              )}
              <Campos campos={b.campos} />
            </div>
          ))
        ) : (
          <Campos campos={face} />
        ))}
      {dobrar && (
        <Button
          variant="ghost"
          className="-mx-2 h-11 w-fit gap-1.5 px-2 text-xs"
          aria-expanded={aberto}
          onClick={(e) => {
            e.stopPropagation()
            setAberto(!aberto)
          }}
        >
          <ChevronDown
            className={cn(
              'h-4 w-4 transition-transform duration-fast ease-default',
              aberto && 'rotate-180'
            )}
            aria-hidden
          />
          {aberto ? 'Ver menos' : `Ver mais ${campos.length - NA_FACE}`}
        </Button>
      )}
    </div>
  )
}

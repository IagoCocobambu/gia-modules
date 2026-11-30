import { Badge } from '@gia-cb/ui'
import type { Marca } from '../types'

/** Tom do selo da marca (R12) — os mesmos do selo da adega no Plano de Adega. */
const TOM_MARCA: Record<Marca, 'info' | 'exception' | 'secondary'> = {
  CB: 'info',
  Vasto: 'exception',
  'CB e Vasto': 'secondary',
}

/** De que lista de compras é o item: CB, Vasto ou as duas (o mesmo produto). */
export function SeloMarca({ marca }: { marca: Marca }) {
  // Todos da mesma largura (a do maior, “CB e Vasto”), com o texto no meio (pedido do
  // usuário em 30/11/2026).
  return (
    <Badge
      variant={TOM_MARCA[marca]}
      className="w-[5.5rem] shrink-0 justify-center whitespace-nowrap"
    >
      {marca}
    </Badge>
  )
}

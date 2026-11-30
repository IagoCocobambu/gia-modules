import { Tabs } from '@gia-cb/ui'
import { ABAS } from '../helpers'
import type { Aba } from '../types'

// As abas da tela, na ordem do painel do Superset — o trilho de `Tabs` do SDK logo abaixo
// da barra de filtros, como no Plano de Adega (decisão do usuário em 30/11/2026; exceção ao
// padrão 7). Na 0.1.0 só o Plano Consolidado tem conteúdo; as outras abas entram uma a uma
// (docs/conceito.md §3). Quando não cabem, o trilho rola para o lado.

interface Props {
  ativa: Aba
  onChange: (id: Aba) => void
}

export function AbasDoPlano({ ativa, onChange }: Props) {
  return (
    <div className="shrink-0" data-tour="plano-preco-abas">
      <Tabs value={ativa} onValueChange={(id) => onChange(id as Aba)}>
        <Tabs.List className="max-w-full justify-start overflow-x-auto">
          {ABAS.map(({ id, label }) => (
            <Tabs.Trigger key={id} value={id} className="shrink-0 whitespace-nowrap px-3">
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>
    </div>
  )
}

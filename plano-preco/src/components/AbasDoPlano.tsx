import { ScrollTrack, Tabs } from '@gia-cb/ui'
import { ABAS } from '../helpers'
import type { Aba } from '../types'

// As abas da tela, na ordem do painel do Superset, logo abaixo da barra de filtros (decisão
// do usuário em 30/11/2026; exceção ao padrão 7). Na 0.1.0 o Plano Consolidado, o Plano
// Individual, o Gasto vs. Faturamento e o Plano Comparativo têm conteúdo; as outras abas entram uma a uma (docs/conceito.md §3).
//
// Proposta C de docs/artefatos/abas-propostas.html (usuário, 30/11/2026): o trilho de
// `Tabs` do SDK, como entregue, dentro da `ScrollTrack` do SDK. As 9 abas não cabem na
// tela: em vez da barra de rolagem do navegador, setas ‹ › nas pontas com degradê, e a
// trilha rola sozinha até a aba aberta (`seletorAtivo`). No celular as setas saem
// (`classNameSetas`) e o dedo rola a trilha.
//
// A `ScrollTrack` leva o mesmo fundo e o mesmo canto do trilho de `Tabs` (`bg-muted`,
// `rounded-lg`): as setas dela entram como botões nas pontas do trilho. O `Tabs.List` fica
// com a largura das abas (`w-max`), para a trilha rolar.

export function AbasDoPlano({ ativa, onChange }: { ativa: Aba; onChange: (id: Aba) => void }) {
  return (
    <div className="shrink-0" data-tour="plano-preco-abas">
      <Tabs value={ativa} onValueChange={(id) => onChange(id as Aba)}>
        <ScrollTrack
          seletorAtivo='[role="tab"][data-state="active"]'
          chaveDeMedida={ABAS.length}
          className="overflow-hidden rounded-lg bg-muted"
          classNameSetas="hidden md:flex"
        >
          <Tabs.List className="w-max">
            {ABAS.map(({ id, label }) => (
              <Tabs.Trigger key={id} value={id} className="px-3">
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </ScrollTrack>
      </Tabs>
    </div>
  )
}

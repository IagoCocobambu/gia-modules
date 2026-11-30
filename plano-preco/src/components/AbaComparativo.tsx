import { SubTabsBar } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import type {
  ComparativoLojasResposta,
  ComparativoResposta,
  Consulta,
  SubAbaComparativo,
} from '../types'
import { ComparativoAno } from './ComparativoAno'
import { ComparativoLojas } from './ComparativoLojas'

// Aba Plano Comparativo: as sub-abas Ano e Loja na `SubTabsBar` do SDK (sub-abas um nível
// abaixo das abas principais e acima do conteúdo), como no painel (docs/conceito.md §13).
// As operações das duas sub-abas são as da barra de filtros (na Loja, uma coluna por
// operação escolhida — L1). As sub-abas ficam coladas no alto da tabela (o `-mb-px` da
// SubTabsBar encosta a aba ativa na borda do DataReport) e mais discretas: menores e sem o
// fundo nas inativas (usuário, 30/11/2026: “mais discreto, para ocupar menos espaço”).

/** Sub-abas menores: menos altura e sem o fundo das inativas. */
const ABAS_DISCRETAS =
  '[&_button]:px-3 [&_button]:py-1 [&_button]:text-[11px] [&_button]:tracking-wider [&_button[aria-pressed=false]]:bg-transparent'

const SUB_ABAS: { id: SubAbaComparativo; label: string }[] = [
  { id: 'ano', label: 'Ano' },
  { id: 'loja', label: 'Loja' },
]

interface Props {
  consulta: Consulta
  subAba: SubAbaComparativo
  onSubAba: (id: SubAbaComparativo) => void
  ano: { dados: ComparativoResposta | undefined; onAtualizar: () => void }
  lojas: { dados: ComparativoLojasResposta | undefined; onAtualizar: () => void }
  carregando: boolean
  compacto: boolean
  /** Área estreita: o painel de melhor e pior sai do lado da tabela. */
  estreito: boolean
  comTour: boolean
}

export function AbaComparativo({
  consulta,
  subAba,
  onSubAba,
  ano,
  lojas,
  carregando,
  compacto,
  estreito,
  comTour,
}: Props) {
  const abas = (
    <div className="shrink-0" data-tour="plano-preco-comparativo-subabas">
      <SubTabsBar
        itens={SUB_ABAS}
        ativo={subAba}
        onChange={(id) => onSubAba(id as SubAbaComparativo)}
        className={ABAS_DISCRETAS}
      />
    </div>
  )
  return (
    <div className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      {subAba === 'ano' ? (
        <ComparativoAno
          consulta={consulta}
          dados={ano.dados}
          carregando={carregando}
          onAtualizar={ano.onAtualizar}
          compacto={compacto}
          estreito={estreito}
          abas={abas}
          comTour={comTour}
        />
      ) : (
        <ComparativoLojas
          consulta={consulta}
          dados={lojas.dados}
          carregando={carregando}
          onAtualizar={lojas.onAtualizar}
          compacto={compacto}
          abas={abas}
          comTour={comTour}
        />
      )}
    </div>
  )
}

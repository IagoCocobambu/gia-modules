import { useMemo, useState } from 'react'
import { MultiSelect, SubTabsBar } from '@gia-cb/ui'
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

/** Quantas lojas a sub-aba Loja abre escolhidas (L1). */
const LOJAS_INICIAIS = 3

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
  // As lojas da sub-aba Loja: o campo fica na barra das sub-abas (o espaço de ação da
  // SubTabsBar), para a barra da tabela caber numa linha. Abre com as 3 primeiras (L1).
  const todas = useMemo(() => lojas.dados?.lojas ?? [], [lojas.dados])
  const [escolhidas, setEscolhidas] = useState<string[] | null>(null)
  const lojasEscolhidas = useMemo(
    () => (escolhidas ?? todas.slice(0, LOJAS_INICIAIS)).filter((l) => todas.includes(l)),
    [escolhidas, todas]
  )
  const campoLojas = (
    <div data-tour={comTour ? 'plano-preco-comparativo-lojas-campo' : undefined}>
      <MultiSelect
        options={todas.map((l) => ({ value: l, label: l }))}
        value={lojasEscolhidas}
        onChange={setEscolhidas}
        label="Lojas"
        placeholder="Escolha as lojas"
        searchable
        searchPlaceholder="Buscar loja…"
        disabled={todas.length === 0}
        className="w-56"
        contentClassName="w-72"
      />
    </div>
  )

  return (
    <div className={cn('flex flex-col gap-3', !compacto && 'min-h-0 flex-1')}>
      <div className="shrink-0" data-tour="plano-preco-comparativo-subabas">
        <SubTabsBar
          itens={SUB_ABAS}
          ativo={subAba}
          onChange={(id) => onSubAba(id as SubAbaComparativo)}
          acao={subAba === 'loja' ? campoLojas : undefined}
        />
      </div>
      {subAba === 'ano' ? (
        <ComparativoAno
          consulta={consulta}
          dados={ano.dados}
          carregando={carregando}
          onAtualizar={ano.onAtualizar}
          compacto={compacto}
          estreito={estreito}
          comTour={comTour}
        />
      ) : (
        <ComparativoLojas
          consulta={consulta}
          dados={lojas.dados}
          carregando={carregando}
          onAtualizar={lojas.onAtualizar}
          lojas={lojasEscolhidas}
          compacto={compacto}
          comTour={comTour}
        />
      )}
    </div>
  )
}

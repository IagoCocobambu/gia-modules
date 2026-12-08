import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, CircleCheck, CircleMinus, CircleX } from 'lucide-react'
import { Badge, StatCard, type BadgeProps } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { fmtMes, fmtPct, fmtQtd, ROTULO_UTILIDADE, TRACO } from '../helpers'
import type { IndicadorUtilidade, SituacaoMeta } from '../regras'
import type { Configuracoes } from '../types'
import { Dica } from './Dica'
import {
  COR_UTILIDADE,
  DICA_PAINEL,
  fmtRazao,
  ICONE_UTILIDADE,
  unidadeDaRazao,
} from './painel-comum'

// Cartões do Painel — proposta B (docs/artefatos/cartoes-painel-propostas.html): o
// `StatCard` do SDK como ele vem (ícone + razão do mês) e, logo abaixo, os detalhes (total,
// média, trimestre, evolução, meta) e o selo de meta no `Badge` do SDK. Nada depende da
// dica: os seis números e o selo ficam à vista, também no toque.

const SELO: Record<
  SituacaoMeta,
  { variant: BadgeProps['variant']; icone: typeof CircleCheck; texto: string }
> = {
  batida: { variant: 'success', icone: CircleCheck, texto: 'Meta batida' },
  'nao-batida': { variant: 'destructive', icone: CircleX, texto: 'Meta não batida' },
  'sem-dado': { variant: 'secondary', icone: CircleMinus, texto: 'Sem dado' },
}

const LINHA =
  'grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-baseline gap-x-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function Detalhe({
  rotulo,
  valor,
  dica,
  aria,
}: {
  rotulo: string
  valor: ReactNode
  dica: string
  aria: string
}) {
  return (
    <Dica content={dica}>
      <div tabIndex={0} aria-label={aria} className={LINHA}>
        <dt className="truncate text-xs text-muted-foreground">{rotulo}</dt>
        <dd className="min-w-0 truncate text-sm tabular-nums text-foreground">{valor}</dd>
      </div>
    </Dica>
  )
}

function Evolucao({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">{TRACO}</span>
  // Cair é bom: o consumo por venda diminuiu.
  const Seta = v > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 font-medium',
        v < 0 && 'text-success',
        v > 0 && 'text-destructive',
        v === 0 && 'text-muted-foreground'
      )}
    >
      {v !== 0 && <Seta aria-hidden className="h-3.5 w-3.5" />}
      {fmtPct(v)}
    </span>
  )
}

function Cartao({ ind, config }: { ind: IndicadorUtilidade; config: Configuracoes }) {
  const u = ind.utilidade
  const selo = SELO[ind.situacao]
  const IconeSelo = selo.icone
  const semDado = ind.situacao === 'sem-dado' && ind.razaoMes === null
  const rotulo = `${ROTULO_UTILIDADE[u]} · ${unidadeDaRazao(u)}`
  return (
    // `1fr` no cartão de cima: na mesma fileira, os cartões ficam da mesma altura mesmo
    // quando um rótulo quebra em duas linhas.
    <div className="grid min-w-0 grid-rows-[1fr_auto] gap-2">
      <Dica content={DICA_PAINEL.razao}>
        <StatCard
          tabIndex={0}
          aria-label={`${rotulo}: ${fmtRazao(ind.razaoMes)}`}
          icon={ICONE_UTILIDADE[u]}
          iconColor={semDado ? 'slate' : COR_UTILIDADE[u]}
          value={<span className="tabular-nums">{fmtRazao(ind.razaoMes)}</span>}
          label={rotulo}
          className="h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </Dica>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 shadow-sm">
        <dl className="flex flex-col gap-1">
          <Detalhe
            rotulo={`total de ${ind.mes ? fmtMes(ind.mes) : 'mês'}`}
            valor={fmtQtd(ind.totalMes, u)}
            dica={DICA_PAINEL.total}
            aria={`Total do mês: ${fmtQtd(ind.totalMes, u)}`}
          />
          <Detalhe
            rotulo="média do período"
            valor={fmtRazao(ind.media)}
            dica={DICA_PAINEL.media}
            aria={`Média do período: ${fmtRazao(ind.media)}`}
          />
          <Detalhe
            rotulo="último trimestre"
            valor={fmtRazao(ind.trimestre)}
            dica={DICA_PAINEL.trimestre}
            aria={`Último trimestre: ${fmtRazao(ind.trimestre)}`}
          />
          <Detalhe
            rotulo="evolução"
            valor={<Evolucao v={ind.evolucao} />}
            dica={DICA_PAINEL.evolucao}
            aria={`Evolução: ${fmtPct(ind.evolucao)}`}
          />
          <Detalhe
            rotulo={`meta (${config.metas[u]}%)`}
            valor={fmtRazao(ind.meta)}
            dica={DICA_PAINEL.meta(config.metas[u])}
            aria={`Meta: ${fmtRazao(ind.meta)}`}
          />
        </dl>
        <Dica content={DICA_PAINEL.selo}>
          <span
            tabIndex={0}
            className="w-fit rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Badge variant={selo.variant} className="gap-1">
              <IconeSelo aria-hidden className="h-3.5 w-3.5" />
              {selo.texto}
            </Badge>
          </span>
        </Dica>
      </div>
    </div>
  )
}

interface Props {
  indicadores: IndicadorUtilidade[]
  config: Configuracoes
}

/** Os quatro cartões, um por utilidade: 4 lado a lado no monitor, 2 × 2 e 1 por linha no celular. */
export function CartoesPainel({ indicadores, config }: Props) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @4xl:grid-cols-4">
        {indicadores.map((ind) => (
          <Cartao key={ind.utilidade} ind={ind} config={config} />
        ))}
      </div>
    </div>
  )
}

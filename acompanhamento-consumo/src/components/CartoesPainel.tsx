import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, CircleCheck, CircleMinus, CircleX } from 'lucide-react'
import { Badge, StatCard, type BadgeProps } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { fmtNum, fmtPct, fmtQtd, ROTULO_UTILIDADE, TRACO, UNIDADE } from '../helpers'
import type { IndicadorUtilidade, SituacaoMeta } from '../regras'
import type { DiaConsumo } from '../types'
import { Dica } from './Dica'
import {
  COR_UTILIDADE,
  DICA_PAINEL,
  fmtDiaMes,
  fmtRazao,
  ICONE_UTILIDADE,
  type Escala,
  type Medida,
  unidadeDaRazao,
} from './painel-comum'

// Cartões do Painel — proposta B (docs/artefatos/cartoes-painel-propostas.html): o
// `StatCard` do SDK como ele vem (ícone + razão do mês) e, logo abaixo, os detalhes (total,
// média, trimestre, evolução, meta) e o selo de meta no `Badge` do SDK. Nada depende da
// dica: os números e o selo ficam à vista, também no toque. O consumo do mês e o do último dia
// lançado vêm primeiro, em negrito (pedido da diretoria, 10/12/2026).

const SELO: Record<
  SituacaoMeta,
  { variant: BadgeProps['variant']; icone: typeof CircleCheck; texto: string }
> = {
  batida: { variant: 'success', icone: CircleCheck, texto: 'Meta batida' },
  'nao-batida': { variant: 'destructive', icone: CircleX, texto: 'Meta não batida' },
  'sem-dado': { variant: 'secondary', icone: CircleMinus, texto: 'Sem dado' },
}

const LINHA =
  'grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-baseline gap-x-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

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

function Cartao({
  ind,
  dia,
  medida,
  escala,
}: {
  ind: IndicadorUtilidade
  dia: DiaConsumo | null
  medida: Medida
  escala: Escala
}) {
  const u = ind.utilidade
  const selo = SELO[ind.situacao]
  const IconeSelo = selo.icone
  const porConsumo = medida === 'consumo'
  const porDia = escala === 'diario'
  // Consumo do mês ou por dia (total ÷ dias lançados), conforme a chave Mensal | Diário.
  const consumoGrande = porDia ? ind.porDiaMes : ind.totalMes
  const semDado = porConsumo
    ? consumoGrande === null
    : ind.situacao === 'sem-dado' && ind.razaoMes === null
  const rotulo = porConsumo
    ? `${ROTULO_UTILIDADE[u]} · ${UNIDADE[u]} ${porDia ? 'por dia' : 'no mês'}`
    : `${ROTULO_UTILIDADE[u]} · ${unidadeDaRazao(u)}`
  const valorGrande = porConsumo ? fmtNum(consumoGrande) : fmtRazao(ind.razaoMes)
  // Média, trimestre e evolução: da razão, do consumo do mês ou do consumo por dia. A razão
  // por dia é a do mês (consumo ÷ dias sobre faturamento ÷ dias), então não muda.
  const est = porConsumo
    ? porDia
      ? ind.consumoDia
      : ind.consumo
    : { media: ind.media, trimestre: ind.trimestre, evolucao: ind.evolucao }
  const dicaEst = porConsumo
    ? porDia
      ? DICA_PAINEL.consumoPorDia
      : DICA_PAINEL.consumoMensal
    : DICA_PAINEL
  const fmtEst = (v: number | null) => (porConsumo ? fmtQtd(v, u) : fmtRazao(v))
  const linhaMes = (
    <Detalhe
      rotulo="consumo do mês"
      valor={<span className="font-semibold">{fmtQtd(ind.totalMes, u)}</span>}
      dica={DICA_PAINEL.total}
      aria={`Consumo do mês: ${fmtQtd(ind.totalMes, u)}`}
    />
  )
  const linhaPorDia = (
    <Detalhe
      rotulo="média por dia"
      valor={<span className="font-semibold">{fmtQtd(ind.porDiaMes, u)}</span>}
      dica={DICA_PAINEL.porDia}
      aria={`Média por dia no mês: ${fmtQtd(ind.porDiaMes, u)}`}
    />
  )
  const linhaDia = (
    <Detalhe
      rotulo={dia ? `consumo em ${fmtDiaMes(dia.data)}` : 'consumo do dia'}
      valor={<span className="font-semibold">{fmtQtd(dia?.consumo, u)}</span>}
      dica={DICA_PAINEL.dia}
      aria={`Consumo do último dia lançado${dia ? `, ${fmtDiaMes(dia.data)}` : ''}: ${fmtQtd(dia?.consumo, u)}`}
    />
  )
  return (
    // `1fr` no cartão de cima: na mesma fileira, os cartões ficam da mesma altura mesmo
    // quando um rótulo quebra em duas linhas.
    <div className="grid min-w-0 grid-rows-[1fr_auto] gap-2">
      <Dica
        content={porConsumo ? (porDia ? DICA_PAINEL.porDia : DICA_PAINEL.total) : DICA_PAINEL.razao}
      >
        <StatCard
          tabIndex={0}
          aria-label={`${rotulo}: ${valorGrande}`}
          icon={ICONE_UTILIDADE[u]}
          iconColor={semDado ? 'slate' : COR_UTILIDADE[u]}
          value={<span className="tabular-nums">{valorGrande}</span>}
          label={rotulo}
          className="h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </Dica>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 shadow-sm">
        <dl className="flex flex-col gap-1">
          {/* Em negrito, o consumo que o número grande não mostra: do mês, por dia e do
              último dia lançado. */}
          {/* A média por dia sempre à vista: é ela que o selo compara com a meta por dia. */}
          {porConsumo && porDia ? linhaMes : null}
          {!porConsumo && linhaMes}
          {!(porConsumo && porDia) && linhaPorDia}
          {linhaDia}
          <Detalhe
            rotulo="média do período"
            valor={fmtEst(est.media)}
            dica={dicaEst.media}
            aria={`Média do período: ${fmtEst(est.media)}`}
          />
          <Detalhe
            rotulo="último trimestre"
            valor={fmtEst(est.trimestre)}
            dica={dicaEst.trimestre}
            aria={`Último trimestre: ${fmtEst(est.trimestre)}`}
          />
          <Detalhe
            rotulo="evolução"
            valor={<Evolucao v={est.evolucao} />}
            dica={dicaEst.evolucao}
            aria={`Evolução: ${fmtPct(est.evolucao)}`}
          />
          {porConsumo && (
            // A razão do mês, como informação (a meta é por dia, em consumo).
            <Detalhe
              rotulo="por R$ 1.000"
              valor={fmtRazao(ind.razaoMes)}
              dica={DICA_PAINEL.razao}
              aria={`Razão do mês por R$ 1.000 vendidos: ${fmtRazao(ind.razaoMes)}`}
            />
          )}
          <Detalhe
            rotulo="meta por dia"
            valor={ind.meta === null ? TRACO : `${fmtQtd(ind.meta, u)}/dia`}
            dica={DICA_PAINEL.meta}
            aria={`Meta por dia: ${ind.meta === null ? 'sem meta' : `${fmtQtd(ind.meta, u)} por dia`}`}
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
  /** Último dia lançado de cada utilidade no último mês do período. */
  ultimoDia: Record<IndicadorUtilidade['utilidade'], DiaConsumo | null>
  medida: Medida
  escala: Escala
}

/** Os quatro cartões, um por utilidade: 4 lado a lado no monitor, 2 × 2 e 1 por linha no celular. */
export function CartoesPainel({ indicadores, ultimoDia, medida, escala }: Props) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @4xl:grid-cols-4">
        {indicadores.map((ind) => (
          <Cartao
            key={ind.utilidade}
            ind={ind}
            dia={ultimoDia[ind.utilidade]}
            medida={medida}
            escala={escala}
          />
        ))}
      </div>
    </div>
  )
}

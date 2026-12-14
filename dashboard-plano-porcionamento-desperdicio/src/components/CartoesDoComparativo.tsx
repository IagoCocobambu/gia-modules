import type { ReactNode } from 'react'
import { Badge } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  moedaCompacta,
  NOME_DA_REFERENCIA,
  type Referencia,
  type ResumoDaColuna,
} from '../comparativos'
import { fmtPontos, TRACO } from '../formato'
import { formatPct, kgCurto } from '../helpers'
import type { Plano } from '../types'
import { Dica } from './Dica'

// O "Resumo das N colunas" da aba Comparativos (proposta A, conceito §12): um cartão por coluna
// da grade, numa FAIXA que rola de lado, do maior Ganho R$ para o menor — o desenho do resumo da
// Comparativos do Dashboard de Manutenção (`CartoesDasColunas`), medido no TOTAL DO PLANO:
//   • Ganho R$ — o número grande (o que a coluna deixa na mesa contra a referência);
//   • a POSIÇÃO pelo Ganho ("1ª de 82");
//   • o ITEM que mais pesa no Ganho (ou onde mais economiza);
//   • porcionamento: aproveitamento real, Kg liberado e aproveitado; desperdícios: R$ por mês,
//     R$ no período e meses com perda.
// O componente da Manutenção lê o faturamento e não serve aqui: este é outro, com outro nome
// (padrão 16). O SDK não tem cartão de resumo.

/** O Ganho em vermelho (deixa na mesa), em verde (já economiza). */
const tom = (v: number | null) =>
  v === null || Math.abs(v) < 1e-9
    ? 'text-muted-foreground'
    : v > 0
      ? 'text-destructive'
      : 'text-success'

/** "+R$ 2,7 mi" / "−R$ 124 mil". */
function fmtGanho(v: number | null, comRs = true): string {
  if (v === null) return TRACO
  const t = comRs ? moedaCompacta(Math.abs(v)) : moedaCompacta(Math.abs(v)).replace(/^R\$\s*/, '')
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t
}

const REF_CURTA: Record<Referencia, string> = { media: 'média', melhor: 'melhor', pior: 'pior' }

function Indicador({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="whitespace-nowrap text-[10px] uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </dt>
      <dd className="whitespace-nowrap text-sm font-medium tabular-nums text-foreground">
        {children}
      </dd>
    </div>
  )
}

export function CartoesDoComparativo({
  plano,
  resumos,
  referencia,
  femininas,
}: {
  plano: Plano
  resumos: ResumoDaColuna[]
  referencia: Referencia
  /** Lojas e regiões: "1ª"; estados: "1º". */
  femininas: boolean
}) {
  const comPosicao = resumos.filter((r) => r.posicao !== null).length
  const porcionamento = plano === 'porcionamento'

  return (
    <div
      className="custom-scrollbar flex shrink-0 snap-x gap-2 overflow-x-auto pb-1"
      aria-label="Resumo das colunas da comparação, do maior Ganho R$ para o menor"
      data-tour="dashboard-plano-porcionamento-desperdicio-resumo-colunas"
    >
      {resumos.map((r) => {
        const lojas = r.coluna.lojas.length
        const ganho = r.total?.ganho ?? null
        const d = r.total?.d ?? null
        return (
          <article
            key={r.coluna.id}
            aria-label={`${r.coluna.nome}: diferença para ${NOME_DA_REFERENCIA[referencia]}`}
            className="flex w-[18rem] shrink-0 snap-start flex-col gap-1 rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <header className="flex min-w-0 items-center gap-1.5">
              <p className="min-w-0 truncate text-xs font-semibold text-foreground">
                {r.coluna.nome}
              </p>
              {lojas > 1 && (
                <span className="shrink-0 text-[11px] text-muted-foreground">· {lojas} lojas</span>
              )}
              {r.posicao !== null && comPosicao > 1 && (
                <Badge
                  variant="secondary"
                  className="ml-auto shrink-0 px-1.5 py-0 text-[10px] tabular-nums"
                  aria-label={`${r.posicao}${femininas ? 'ª' : 'º'} maior Ganho R$ de ${comPosicao}`}
                >
                  {r.posicao}
                  {femininas ? 'ª' : 'º'} de {comPosicao}
                </Badge>
              )}
            </header>
            <p className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
              <Dica
                content={
                  porcionamento
                    ? 'Ganho R$: quanto a coluna deixaria de comprar no aproveitamento da referência (+), ou quanto já economiza (−).'
                    : 'Ganho R$: quanto a coluna desperdiçaria a menos no R$ por mês da referência (+), ou quanto já desperdiça a menos (−).'
                }
              >
                <span
                  className={cn(
                    'text-lg font-semibold leading-tight tabular-nums [@media(hover:hover)]:cursor-help',
                    tom(ganho)
                  )}
                >
                  {fmtGanho(ganho)}
                </span>
              </Dica>
              <span
                className={cn(
                  'truncate text-[11px] tabular-nums',
                  // No porcionamento, Δ positivo é bom; no desperdício, ruim.
                  tom(d === null ? null : porcionamento ? -d : d)
                )}
              >
                {d === null ? TRACO : porcionamento ? fmtPontos(d) : fmtGanho(d)}
                {porcionamento ? '' : '/mês'} vs {REF_CURTA[referencia]}
              </span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {r.destaque ? (
                <>
                  {r.destaque.ganho > 0 ? 'Mais pesa' : 'Mais economiza em'}{' '}
                  <span className="font-medium text-foreground">{r.destaque.nome}</span>{' '}
                  <span className={cn('tabular-nums', tom(r.destaque.ganho))}>
                    {fmtGanho(r.destaque.ganho, false)}
                  </span>
                </>
              ) : (
                'Sem item com Ganho R$'
              )}
            </p>
            <dl className="mt-0.5 grid grid-cols-3 gap-2">
              {porcionamento ? (
                <>
                  <Indicador rotulo="% real">{formatPct(r.total?.valor ?? null)}</Indicador>
                  <Indicador rotulo="Kg lib.">{kgCurto(r.total?.base ?? 0)}</Indicador>
                  <Indicador rotulo="Kg aprov.">{kgCurto(r.total?.extra ?? 0)}</Indicador>
                </>
              ) : (
                <>
                  <Indicador rotulo="R$/mês">{moedaCompacta(r.total?.valor ?? 0)}</Indicador>
                  <Indicador rotulo="R$">{moedaCompacta(r.total?.base ?? 0)}</Indicador>
                  <Indicador rotulo="Meses">
                    {(r.total?.extra ?? 0).toLocaleString('pt-BR')}
                  </Indicador>
                </>
              )}
            </dl>
          </article>
        )
      })}
    </div>
  )
}

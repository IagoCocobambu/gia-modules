import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Badge } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import {
  NOME_DA_REFERENCIA,
  type ColunasPor,
  type Referencia,
  type ResumoDaColuna,
} from '../comparativos'
import { fmtVariacao, TRACO } from '../formato'
import { formatMoedaCurta } from '../helpers'
import { Dica } from './Dica'

// O "Resumo das N colunas" da aba Comparativos (pedido do usuário, 04/12/2026, apontando o
// `ResumoDasColunas` do Dashboard de Contas): um cartão por coluna da grade, numa FAIXA que rola
// de lado (com 94 lojas, uma grade de cartões empurraria a tabela para fora da tela). O desenho é
// o do modelo — nome, selo do maior e do menor, o número grande e três indicadores com a
// diferença para a referência —, mas o componente de lá lê o plano de contas e não serve aqui:
// este é outro, com outro nome (padrão 16).
//
// O conteúdo do cartão é a proposta B de docs/artefatos/resumo-colunas-propostas.html (escolha do
// usuário em 04/12/2026: "os cartões repetem as medidas da grade"). Só o que a grade não mostra:
//   • Ganho R$ — o número grande: quanto a coluna economizaria pagando a referência em tudo
//     (o total da coluna; a grade só tem categoria e item), com o Δ ponderado ao lado;
//   • a POSIÇÃO pelo Ganho R$ ("1ª de 94") — a faixa vem nessa ordem, as mais caras primeiro;
//   • o ITEM que mais pesa: onde a coluna mais perde (Ganho > 0) ou mais economiza (Ganho < 0);
//   • Ganho ÷ faturamento — quanto da receita das lojas da coluna vai no que se paga acima
//     (o faturamento vem da Visão geral, já em cache);
//   • Pago no período e os preços fora do padrão das lojas (⚠: o Δ pode estar inflado por preço
//     lançado em outra unidade).

const tom = (v: number | null) =>
  v === null || Math.abs(v) < 1e-9
    ? 'text-muted-foreground'
    : v > 0
      ? 'text-destructive'
      : 'text-success'

/** O Ganho sem o "R$" (o rótulo já diz): "−R$ 763,9 mil" não cabe na coluna do cartão. */
function fmtGanho(v: number | null): string {
  if (v === null) return TRACO
  const t = formatMoedaCurta(Math.abs(v)).replace(/^R\$\s*/, '')
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t
}

/** A referência em uma palavra, para o rótulo do Δ. */
const REF_CURTA: Record<Referencia, string> = { media: 'média', melhor: 'melhor', pior: 'pior' }

/** "+R$ 2,7 mi" / "−R$ 124 mil". */
function fmtGanhoCheio(v: number | null): string {
  if (v === null) return TRACO
  const t = formatMoedaCurta(Math.abs(v))
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : t
}

/** Ganho ÷ faturamento com 2 casas: os valores ficam perto de zero ("+0,04%", não "+0%"). */
function fmtSobreFaturamento(v: number | null): string {
  if (v === null) return TRACO
  const t = `${(Math.abs(v) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
  return v > 0.00005 ? `+${t}` : v < -0.00005 ? `−${t}` : t
}

function Indicador({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="whitespace-nowrap text-[10px] uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </dt>
      <dd className="whitespace-nowrap text-sm font-medium tabular-nums">{children}</dd>
    </div>
  )
}

export function CartoesDoResumo({
  resumos,
  referencia,
  colunasPor,
}: {
  resumos: ResumoDaColuna[]
  referencia: Referencia
  colunasPor: ColunasPor
}) {
  const comPosicao = resumos.filter((r) => r.posicao !== null).length
  const generoFeminino = colunasPor !== 'estado'

  return (
    <div
      className="custom-scrollbar flex shrink-0 snap-x gap-2 overflow-x-auto pb-1"
      aria-label="Resumo das colunas da comparação, do maior Ganho R$ para o menor"
      data-tour="dashboard-preco-resumo-colunas"
    >
      {resumos.map((r) => {
        const lojas = r.coluna.lojas.length
        const sobreFat = r.ganho !== null && r.faturamento !== null ? r.ganho / r.faturamento : null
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
                <Dica
                  content={
                    <span className="block max-w-[16rem] text-left">
                      {r.coluna.lojas.join(', ')}
                    </span>
                  }
                >
                  <span className="shrink-0 text-[11px] text-muted-foreground [@media(hover:hover)]:cursor-help">
                    ·{' '}
                    <span className="[@media(hover:hover)]:underline [@media(hover:hover)]:decoration-dotted">
                      {lojas} lojas
                    </span>
                  </span>
                </Dica>
              )}
              {r.posicao !== null && comPosicao > 1 && (
                <Badge
                  variant="secondary"
                  className="ml-auto shrink-0 px-1.5 py-0 text-[10px] tabular-nums"
                  aria-label={`${r.posicao}${generoFeminino ? 'ª' : 'º'} maior Ganho R$ de ${comPosicao}`}
                >
                  {r.posicao}
                  {generoFeminino ? 'ª' : 'º'} de {comPosicao}
                </Badge>
              )}
            </header>
            <p className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
              <span
                className={cn('text-lg font-semibold leading-tight tabular-nums', tom(r.ganho))}
              >
                {fmtGanhoCheio(r.ganho)}
              </span>
              <span className={cn('truncate text-[11px] tabular-nums', tom(r.d))}>
                {r.d === null ? TRACO : fmtVariacao(Math.abs(r.d) < 0.0005 ? 0 : r.d)} vs{' '}
                {REF_CURTA[referencia]}
              </span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {r.destaque ? (
                <>
                  {r.destaque.ganho > 0 ? 'Mais perde em' : 'Mais economiza em'}{' '}
                  <span className="font-medium text-foreground">{r.destaque.nome}</span>{' '}
                  <span className={cn('tabular-nums', tom(r.destaque.ganho))}>
                    {fmtGanho(r.destaque.ganho)}
                  </span>
                </>
              ) : (
                'Sem item com Ganho R$'
              )}
            </p>
            <dl className="mt-0.5 grid grid-cols-3 gap-2">
              <Indicador rotulo="Ganho ÷ fat.">
                <span className={tom(sobreFat)}>{fmtSobreFaturamento(sobreFat)}</span>
              </Indicador>
              <Indicador rotulo="Pago">
                <span className="text-foreground">{formatMoedaCurta(r.pago)}</span>
              </Indicador>
              <Indicador rotulo="Fora padrão">
                {r.fora > 0 ? (
                  <span className="inline-flex items-center gap-1 text-warning">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    {r.fora}
                  </span>
                ) : (
                  <span className="text-muted-foreground">0</span>
                )}
              </Indicador>
            </dl>
          </article>
        )
      })}
    </div>
  )
}

import { Badge } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { NOME_DA_REFERENCIA, type Referencia, type ResumoDaColuna } from '../comparativos'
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
// No lugar do faturamento e dos % de matéria-prima, custos e lucro, o que resume uma loja no
// plano de preço:
//   • o PAGO no período (o número grande; selo Maior pago / Menor pago);
//   • Δ — o preço de todos os itens juntos contra a referência (o mesmo da linha de categoria,
//     somando as categorias);
//   • Ganho R$ — quanto a coluna economizaria pagando a referência em tudo;
//   • Itens acima — em quantos dos itens que ela comprou o preço ficou 2% ou mais acima da
//     referência (o degrau em que a grade começa a pintar de vermelho).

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

export function CartoesDoResumo({
  resumos,
  referencia,
}: {
  resumos: ResumoDaColuna[]
  referencia: Referencia
}) {
  const pagos = resumos.filter((r) => r.pago > 0).map((r) => r.pago)
  const maior = pagos.length > 1 ? Math.max(...pagos) : null
  const menor = pagos.length > 1 ? Math.min(...pagos) : null

  return (
    <div
      className="flex shrink-0 snap-x gap-2 overflow-x-auto pb-1"
      aria-label="Resumo das colunas da comparação"
      data-tour="plano-preco-resumo-colunas"
    >
      {resumos.map((r) => {
        const lojas = r.coluna.lojas.length
        const proporcao = r.comprados > 0 ? r.acima / r.comprados : null
        return (
          <article
            key={r.coluna.id}
            aria-label={`${r.coluna.nome}: diferença para ${NOME_DA_REFERENCIA[referencia]}`}
            className={cn(
              'flex shrink-0 snap-start flex-col gap-1.5 rounded-lg border border-border bg-surface px-3 py-2.5',
              'w-[17rem]'
            )}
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
              {maior !== null && r.pago === maior && (
                <Badge variant="secondary" className="ml-auto shrink-0 px-1.5 py-0 text-[10px]">
                  Maior pago
                </Badge>
              )}
              {menor !== null && r.pago === menor && (
                <Badge variant="secondary" className="ml-auto shrink-0 px-1.5 py-0 text-[10px]">
                  Menor pago
                </Badge>
              )}
            </header>
            <p className="text-lg font-semibold leading-tight tabular-nums text-foreground">
              {formatMoedaCurta(r.pago)}
              <span className="ml-1 text-[11px] font-normal text-muted-foreground">pago</span>
            </p>
            <dl className="flex justify-between gap-2">
              <div className="flex flex-col">
                <dt className="whitespace-nowrap text-[10px] uppercase tracking-wide text-muted-foreground">
                  Δ vs {REF_CURTA[referencia]}
                </dt>
                <dd className={cn('whitespace-nowrap text-sm font-medium tabular-nums', tom(r.d))}>
                  {r.d === null ? TRACO : fmtVariacao(Math.abs(r.d) < 0.0005 ? 0 : r.d)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="whitespace-nowrap text-[10px] uppercase tracking-wide text-muted-foreground">
                  Ganho R$
                </dt>
                <dd
                  className={cn('whitespace-nowrap text-sm font-medium tabular-nums', tom(r.ganho))}
                >
                  {fmtGanho(r.ganho)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="whitespace-nowrap text-[10px] uppercase tracking-wide text-muted-foreground">
                  Itens acima
                </dt>
                <dd className="whitespace-nowrap text-sm font-medium tabular-nums text-foreground">
                  {r.acima}
                  <span className="text-xs font-normal text-muted-foreground">
                    /{r.comprados}
                    {proporcao !== null && ` · ${Math.round(proporcao * 100)}%`}
                  </span>
                </dd>
              </div>
            </dl>
          </article>
        )
      })}
    </div>
  )
}

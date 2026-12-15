// Componente deste módulo (não é cópia): o SDK não tem gráfico
// (plano-adega/docs/questionamentos-sdk/Q-01-componentes-de-grafico.md) e as cópias da pasta
// medem cada barra pelo maior valor da lista. Aqui a faixa vai sempre até 100.
import { cn } from '@gia-cb/ui/cn'
import { useAnimarMarcas } from '../../hooks/use-entrada'
import { useTamanho } from '../../hooks/use-tamanho'
import { Dica } from '../Dica'

// De cada 100 kg — o cartão Rendimento por item (proposta A de
// docs/artefatos/rendimento-por-item-propostas.html, escolha do usuário em 15/12/2026): uma faixa
// por item, sempre do mesmo comprimento, dividida nas partes e no que sobrou (a perda, em cinza).
// Os números ficam escritos em colunas: nada depende do mouse.
//
// - Cartão largo: uma tabela, com a dica em cada título (padrão 25) e tudo à esquerda (padrão 21).
// - Cartão estreito (celular, tablet em pé): três linhas por item — nome e total, faixa, números.
// - Partes que somam mais de 100 (lançamento com mais aproveitado do que liberado): o resto fica
//   negativo no número e a faixa encolhe as partes para caber nos 100.

export interface SerieDaFaixa {
  id: string
  titulo: string
  /** O nome na linha de números do cartão estreito. */
  curto: string
  dica: string
  cor: string
}

export interface ItemDaFaixa {
  chave: string
  rotulo: string
  /** O total pronto (ex.: "325,5 t"). */
  total: string
  /** As partes na ordem das séries, em fração do total; `null` sem total no período. */
  partes: number[] | null
}

interface Props {
  itens: ItemDaFaixa[]
  /** As partes e, por último, a série do resto (o que falta para 100). */
  series: SerieDaFaixa[]
  tituloItem: { titulo: string; dica: string }
  tituloTotal: { titulo: string; dica: string }
  tituloFaixa: { titulo: string; dica: string }
  /**
   * Na tela cheia do computador: a lista rola por dentro, com o título parado, para a tabela
   * completa de baixo continuar à vista.
   */
  rolar?: boolean
}

/** Abaixo disto as colunas espremeriam a faixa: cada item ocupa três linhas. */
const LARGURA_TABELA = 760

const f1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Com o resto no fim: as quatro somam 1. */
function comResto(partes: number[]): number[] {
  const resto = 1 - partes.reduce((s, p) => s + p, 0)
  // Sobra de ponto flutuante não é perda.
  return [...partes, Math.abs(resto) < 1e-9 ? 0 : resto]
}

/** De cada 100: `61,2`; `—` quando não há nada. */
function deCem(v: number | undefined): string {
  if (v === undefined || v === 0) return '—'
  const texto = f1.format(v * 100)
  return (texto === '-0,0' ? '0,0' : texto).replace('-', '−')
}

function Faixa({ partes, series }: { partes: number[] | null; series: SerieDaFaixa[] }) {
  const positivas = (partes ?? []).map((p) => Math.max(p, 0))
  const soma = positivas.reduce((s, p) => s + p, 0)
  return (
    <div
      aria-hidden
      data-marca="barra"
      data-origem="left"
      className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-sm bg-muted"
    >
      {soma > 0 &&
        positivas.map((p, k) =>
          // Menos de 0,15 de 100 não chega a um pixel: só o número conta.
          p / soma < 0.0015 ? null : (
            <span
              key={series[k].id}
              className="h-full min-w-px"
              style={{ flex: `${p / soma} 1 0%`, background: series[k].cor }}
            />
          )
        )}
    </div>
  )
}

function Titulo({ titulo, dica }: { titulo: string; dica: string }) {
  return (
    <Dica content={dica}>
      <span className="[@media(hover:hover)]:cursor-help">{titulo}</span>
    </Dica>
  )
}

export function FaixaDeCem({
  itens,
  series,
  tituloItem,
  tituloTotal,
  tituloFaixa,
  rolar = false,
}: Props) {
  const { ref, largura } = useTamanho<HTMLDivElement>()
  const emTabela = largura >= LARGURA_TABELA
  // Só a troca dos dados repete a animação, não cada desenho da tela.
  const chaves = itens.map((i) => `${i.chave}:${i.partes?.join()}`).join('|')
  useAnimarMarcas(ref, largura > 0, chaves)
  const ultima = series.length - 1
  const forte = (k: number) => k === 0 || k === ultima

  return (
    <div
      ref={ref}
      className={cn('min-w-0', rolar && 'custom-scrollbar max-h-[40dvh] overflow-y-auto')}
    >
      {largura > 0 && emTabela && (
        <table className="w-full table-fixed border-collapse text-left text-[13px] tabular-nums">
          <colgroup>
            <col className="w-[27%]" />
            <col className="w-20" />
            <col />
            {series.map((s) => (
              <col key={s.id} className="w-[5.25rem]" />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-[1] bg-surface">
            <tr className="text-xs text-muted-foreground [&>th]:pb-1 [&>th]:pr-3 [&>th]:font-medium">
              <th scope="col">
                <Titulo {...tituloItem} />
              </th>
              <th scope="col">
                <Titulo {...tituloTotal} />
              </th>
              <th scope="col">
                <Titulo {...tituloFaixa} />
              </th>
              {series.map((s) => (
                <th key={s.id} scope="col">
                  <Titulo titulo={s.titulo} dica={s.dica} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {itens.map((item) => {
              const partes = item.partes && comResto(item.partes)
              return (
                <tr
                  key={item.chave}
                  className="border-t border-border [&>td]:py-1.5 [&>td]:pr-3 [@media(hover:hover)]:hover:bg-muted/50"
                >
                  <th scope="row" className="py-1.5 pr-3 font-semibold text-foreground">
                    {item.rotulo}
                  </th>
                  <td className="text-xs text-muted-foreground">{item.total}</td>
                  <td>
                    <Faixa partes={partes} series={series} />
                  </td>
                  {series.map((s, k) => (
                    <td
                      key={s.id}
                      className={forte(k) ? 'font-semibold text-foreground' : 'text-foreground'}
                    >
                      {deCem(partes?.[k])}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {largura > 0 && !emTabela && (
        <ul className="flex flex-col">
          {itens.map((item) => {
            const partes = item.partes && comResto(item.partes)
            return (
              <li key={item.chave} className="border-t border-border py-2 first:border-t-0">
                <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                  <span className="font-semibold text-foreground">{item.rotulo}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{item.total}</span>
                </div>
                <div className="pb-1 pt-1.5">
                  <Faixa partes={partes} series={series} />
                </div>
                <p className="flex flex-wrap gap-x-3 text-xs tabular-nums text-muted-foreground">
                  {series.map((s, k) => (
                    <span key={s.id} className="whitespace-nowrap">
                      {s.curto}{' '}
                      <span className="font-semibold text-foreground">{deCem(partes?.[k])}</span>
                    </span>
                  ))}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

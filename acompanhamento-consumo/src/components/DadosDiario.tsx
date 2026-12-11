// Seção Dados da aba Diário: a mesma seção do sistema anterior, a pedido do usuário em
// 11/12/2026 ("igual ao que está lá, sem inventar"). Três quadros, cada um com tabela e gráfico:
//
// - Água – mensal: um mês do período por linha — consumo de água, dias com consumo lançado,
//   m³/dia e faturamento. Gráfico: o faturamento em colunas ao fundo e o m³/dia em linha.
// - Água – diário e Gás coz. – diário: um dia do mês aberto no Diário por linha — leitura
//   anterior, leitura atual e consumo. Gráfico: o consumo de cada dia em colunas.
//
// Diferenças do sistema anterior (no PRD):
// - mapa de calor contra a **meta por dia** da utilidade (R10, a mesma da grade do Painel): as
//   referências próprias desta seção (água mensal, água diário, gás diário) saíram das
//   Configurações em 10/12/2026;
// - m³/dia = consumo ÷ dias com consumo lançado (R10), não ÷ dias do mês: com os dias do mês, o
//   mês em andamento ficava sempre verde;
// - sem faturamento por dia: ele dependia de outra consulta ao DW, e a fonte direta ainda não
//   foi definida (P5). O faturamento do mês é o mesmo do Painel.
import { useMemo, useState, type ReactNode } from 'react'
import { SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { usePainel } from '../api/acompanhamento-consumo'
import { COR_UTILIDADE_GRAFICO } from '../cores-graficos'
import { fmtData, fmtEixo, fmtMes, fmtMesCurto, fmtMoeda, fmtNum, TRACO, UNIDADE } from '../helpers'
import { corDoCalor, porDiaLancado } from '../regras'
import type { Consulta, LancamentoDia, RespostaDiario } from '../types'
import { CartaoGrafico, GraficoMensal } from './graficos/GraficoMensal'
import { MensagemErro } from './MensagemErro'

type Quadro = 'aguaMensal' | 'aguaDiario' | 'gasDiario'

/** Faturamento ao fundo do gráfico mensal (o verde do faturamento do sistema anterior). */
const COR_FATURAMENTO = '#10b981'

interface Props {
  consulta: Consulta
  /** Mês aberto no Diário (`AAAA-MM`). */
  mes: string
  /** Resposta do diário do mês (dias, último lançamento antes do mês, configuração). */
  dados: RespostaDiario | undefined
  /** Só busca o faturamento mensal com a seção aberta. */
  aberta: boolean
}

/** Valor com o fundo do mapa de calor (R10): vermelho acima da meta, verde abaixo. */
function ValorComCalor({ v, meta, limite }: { v: number | null; meta: number; limite: number }) {
  if (v === null) return <span className="text-muted-foreground">{TRACO}</span>
  const cor = corDoCalor(v, meta, limite)
  const pintado = cor && cor.sentido !== 'neutro'
  return (
    <span
      className={cn(
        'relative isolate inline-flex rounded-md px-2 py-0.5 font-semibold tabular-nums',
        pintado && cor.sentido === 'acima' && 'text-destructive-soft-foreground',
        pintado && cor.sentido === 'abaixo' && 'text-success-soft-foreground'
      )}
    >
      {pintado && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 -z-10 rounded-md',
            cor.sentido === 'acima' ? 'bg-destructive' : 'bg-success'
          )}
          style={{ opacity: cor.forca }}
        />
      )}
      {fmtNum(v)}
    </span>
  )
}

/** Tabela simples da seção: cabeçalho fixo, tudo à esquerda (padrão 21). */
function Tabela({
  titulo,
  colunas,
  vazio,
  children,
}: {
  titulo: string
  colunas: string[]
  vazio: string | null
  children: ReactNode
}) {
  return (
    <div className="custom-scrollbar max-h-[22rem] min-w-0 overflow-auto rounded-xl border border-border bg-surface shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
          <tr>
            <th colSpan={colunas.length} className="px-3 pb-1 pt-2 font-semibold text-foreground">
              {titulo}
            </th>
          </tr>
          <tr>
            {colunas.map((c) => (
              <th key={c} className="whitespace-nowrap px-3 py-1.5 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {vazio ? (
            <tr>
              <td colSpan={colunas.length} className="px-3 py-8 text-muted-foreground">
                {vazio}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  )
}

interface LinhaDia {
  data: string
  anterior: number | null
  atual: number | null
  consumo: number | null
}

/** Leitura anterior, leitura atual e consumo de cada dia lançado (o 1º dia usa o último antes do mês). */
function linhasDoDia(
  dias: LancamentoDia[],
  anterior: LancamentoDia | null,
  u: 'agua' | 'gasCozinha'
): LinhaDia[] {
  const ordenados = [...dias].sort((a, b) => a.data.localeCompare(b.data))
  return ordenados.map((d, i) => ({
    data: d.data,
    anterior: (i === 0 ? anterior : ordenados[i - 1])?.leitura[u] ?? null,
    atual: d.leitura[u],
    consumo: d.consumo[u],
  }))
}

export function DadosDiario({ consulta, mes, dados, aberta }: Props) {
  const [quadro, setQuadro] = useState<Quadro>('aguaMensal')
  // Faturamento e consumo de cada mês: o mesmo do Painel (mesma chave de cache).
  const painel = usePainel(
    consulta.empresaId,
    consulta.de,
    consulta.ate,
    aberta && quadro === 'aguaMensal'
  )
  const config = dados?.config ?? painel.data?.config

  const mensal = useMemo(
    () =>
      (painel.data?.meses ?? []).map((m) => ({
        mes: m.mes,
        consumo: m.consumo.agua,
        dias: m.dias.agua,
        porDia: porDiaLancado(m.consumo.agua, m.dias.agua),
        faturamento: m.faturamento,
      })),
    [painel.data]
  )
  const diasAgua = useMemo(
    () => (dados ? linhasDoDia(dados.dias, dados.anterior, 'agua') : []),
    [dados]
  )
  const diasGas = useMemo(
    () => (dados ? linhasDoDia(dados.dias, dados.anterior, 'gasCozinha') : []),
    [dados]
  )

  const seletor = (
    <SegmentedControl
      value={quadro}
      onChange={setQuadro}
      ariaLabel="Dados"
      options={[
        { value: 'aguaMensal', label: 'Água – mensal' },
        { value: 'aguaDiario', label: 'Água – diário' },
        { value: 'gasDiario', label: 'Gás coz. – diário' },
      ]}
    />
  )

  let conteudo: ReactNode
  if (quadro === 'aguaMensal') {
    const meta = config?.referencias.agua ?? 0
    const limite = config?.limites.agua ?? 5
    conteudo = painel.error ? (
      <div className="flex justify-center py-6">
        <MensagemErro
          erro={painel.error}
          origem="Consumo e faturamento por mês"
          onTentarDeNovo={() => void painel.refetch()}
        />
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
        <Tabela
          titulo="Água"
          colunas={['Mês', 'Consumo (m³)', 'Dias', 'm³/dia', 'Faturamento']}
          vazio={
            painel.isLoading ? 'Carregando…' : mensal.length === 0 ? 'Sem meses no período.' : null
          }
        >
          {mensal.map((l) => (
            <tr key={l.mes} className="tabular-nums">
              <td className="whitespace-nowrap px-3 py-1.5 font-medium text-foreground">
                {fmtMesCurto(l.mes)}
              </td>
              <td className="px-3 py-1.5 font-semibold">
                {l.consumo === null ? TRACO : fmtNum(l.consumo)}
              </td>
              <td className="px-3 py-1.5">{l.dias || TRACO}</td>
              <td className="px-1 py-1">
                <ValorComCalor v={l.porDia} meta={meta} limite={limite} />
              </td>
              <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">
                {fmtMoeda(l.faturamento)}
              </td>
            </tr>
          ))}
        </Tabela>
        <CartaoGrafico
          titulo="Consumo de água (m³/dia)"
          resumo="Média por dia lançado e faturamento de cada mês"
        >
          <GraficoMensal
            meses={mensal.map((l) => fmtMesCurto(l.mes))}
            mesesPorExtenso={mensal.map((l) => fmtMes(l.mes))}
            tipo="linhas"
            series={[
              {
                id: 'porDia',
                nome: 'Média m³/dia',
                cor: COR_UTILIDADE_GRAFICO.agua,
                valores: mensal.map((l) => l.porDia),
              },
            ]}
            fundo={{
              nome: 'Faturamento',
              cor: COR_FATURAMENTO,
              valores: mensal.map((l) => l.faturamento),
              formatarEixo: (v) => `R$ ${fmtEixo(v)}`,
              formatarValor: fmtMoeda,
            }}
            formatarEixo={(v) => `${fmtEixo(v)} m³`}
            formatarValor={(v) => (v === null ? TRACO : `${fmtNum(v)} m³/dia`)}
            descricao="Média de água por dia lançado em cada mês, em linha, com o faturamento do mês em colunas ao fundo."
            altura={260}
          />
        </CartaoGrafico>
      </div>
    )
  } else {
    const u = quadro === 'aguaDiario' ? 'agua' : 'gasCozinha'
    const linhas = u === 'agua' ? diasAgua : diasGas
    const titulo = u === 'agua' ? 'Água' : 'Gás de cozinha'
    const meta = config?.referencias[u] ?? 0
    const limite = config?.limites[u] ?? 5
    const un = UNIDADE[u]
    conteudo = (
      <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
        <Tabela
          titulo={`${titulo} · ${fmtMes(mes)}`}
          colunas={['Data', 'Leit. anterior', 'Leit. atual', `Consumo (${un})`]}
          vazio={!dados ? 'Carregando…' : linhas.length === 0 ? 'Sem lançamentos neste mês.' : null}
        >
          {linhas.map((l) => (
            <tr key={l.data} className="tabular-nums">
              <td className="whitespace-nowrap px-3 py-1.5 font-medium text-foreground">
                {fmtData(l.data)}
              </td>
              <td className="px-3 py-1.5">{l.anterior === null ? TRACO : fmtNum(l.anterior)}</td>
              <td className="px-3 py-1.5">{l.atual === null ? TRACO : fmtNum(l.atual)}</td>
              <td className="px-1 py-1">
                <ValorComCalor v={l.consumo} meta={meta} limite={limite} />
              </td>
            </tr>
          ))}
        </Tabela>
        <CartaoGrafico
          titulo={`${titulo} – diário`}
          resumo={`Consumo de cada dia lançado em ${fmtMes(mes)}`}
        >
          <GraficoMensal
            meses={linhas.map((l) => `${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`)}
            mesesPorExtenso={linhas.map((l) => fmtData(l.data))}
            tipo="pilha"
            series={[
              {
                id: 'consumo',
                nome: 'Consumo',
                cor: COR_UTILIDADE_GRAFICO[u],
                valores: linhas.map((l) => l.consumo),
              },
            ]}
            formatarEixo={(v) => `${fmtEixo(v)} ${un}`}
            formatarValor={(v) => (v === null ? TRACO : `${fmtNum(v)} ${un}`)}
            descricao={`Consumo de ${titulo.toLowerCase()} em cada dia lançado de ${fmtMes(mes)}, em colunas.`}
            altura={260}
          />
        </CartaoGrafico>
      </div>
    )
  }

  return (
    <section
      className="@container flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm"
      data-tour="acompanhamento-consumo-dados"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-sm font-semibold text-foreground">Dados</h2>
        {seletor}
      </div>
      {conteudo}
    </section>
  )
}

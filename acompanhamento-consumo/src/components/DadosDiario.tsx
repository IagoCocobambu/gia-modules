// Seção Dados da aba Diário: a mesma seção do sistema anterior (`DadosSection.tsx` do código
// legado), a pedido do usuário em 11/12/2026 — "precisa bater exatamente com o legado", nas
// contas e nos gráficos. Três quadros, cada um com tabela e gráfico:
//
// - Água – Mensal: um mês do período por linha. Consumo = soma do consumo de água dos dias do
//   mês; Dias = dias do mês no calendário; m³/dia = consumo ÷ dias do mês; faturamento do mês.
//   Mês sem lançamento fica com 0 (como no legado). Cor: m³/dia contra a referência "água
//   mensal" da loja (`agua_mensal`, padrão 25), com a tolerância de cor da água.
//   Gráfico: faturamento em colunas verdes ao fundo (eixo à direita, `R$ 600k`) e média m³/dia
//   em linha laranja suave.
// - Água – Diário e Gás Coz – Diário: um dia lançado do mês aberto no Diário por linha. Leitura
//   anterior = a do dia lançado antes; no 1º dia, a do último dia lançado no mês anterior (sem
//   ele, 0). Consumo vazio = 0. Cor: consumo contra a referência "água diário" (`agua_diario`,
//   25) ou "gás cozinha diário" (`gas_cozinha_diario`, 115). Gráfico: consumo (laranja) e
//   faturamento (verde, eixo à direita, `R$ 13.5k`) lado a lado em cada dia.
//
// O que ainda não bate (no PRD): o faturamento por dia. O legado o busca na API `total-daily`
// do DW; o módulo ainda não tem essa fonte (P5), então a coluna mostra "—" e o gráfico só o
// consumo. O faturamento do mês é o mesmo do Painel (`consumo_resumo_mensal`, até a P5).
// Diferenças do legado, decididas pelo usuário em 11/12/2026:
// - Consumo do mês = soma dos dias, sempre. A tela do legado lê o total do resumo como se
//   fosse média por dia e, sem os dias carregados, mostra total × dias (ex.: 232,85 m³ virava
//   7.218,35 m³). Aqui fica o número certo.
// - Números com 2 casas (o legado mostra até 3, e `7,511` parecia sete mil).
// - Tudo alinhado à esquerda (padrão 21 do workspace).
import { useMemo, useState, type ReactNode } from 'react'
import { SegmentedControl } from '@gia-cb/ui'
import { cn } from '@gia-cb/ui/cn'
import { usePainel } from '../api/acompanhamento-consumo'
import { diasNoMes, fmtData, fmtMesCurto, fmtMoeda, somarMeses, TRACO } from '../helpers'
import type { Consulta, LancamentoDia, RespostaDiario } from '../types'
import { CartaoGrafico, GraficoMensal } from './graficos/GraficoMensal'
import { MensagemErro } from './MensagemErro'

type Quadro = 'aguaMensal' | 'aguaDiario' | 'gasDiario'

/** Cores do gráfico do sistema anterior: faturamento (verde) e consumo (laranja). */
const COR_FATURAMENTO = '#10b981'
const COR_CONSUMO = '#f59e0b'

/** Número com 2 casas (`7,51`): com 3, `7,511` parecia sete mil (decisão do usuário, 11/12/2026). */
const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (v: number) => NUM.format(v)
/** Moeda como no legado: sem faturamento, `R$ 0,00`. */
const moeda = (v: number | null) => fmtMoeda(v ?? 0)
/** Eixo de número do gráfico (o recharts do legado mostra o número cru). */
const eixoNum = (v: number) => v.toLocaleString('pt-BR')

interface Props {
  consulta: Consulta
  /** Mês aberto no Diário (`AAAA-MM`). */
  mes: string
  /** Resposta do diário do mês (dias, último lançamento antes do mês, configuração). */
  dados: RespostaDiario | undefined
  /** Só busca o consumo e o faturamento por mês com a seção aberta. */
  aberta: boolean
}

/**
 * Cor do mapa de calor como no legado (`getHeatmapColor`): sem referência, sem cor; diferença
 * MENOR que a tolerância, sem cor (no limite exato já pinta); acima, vermelho; abaixo, verde,
 * mais forte até 20 pontos além da tolerância.
 */
function calorLegado(v: number, referencia: number, limitePct: number) {
  if (!referencia) return null
  const diferenca = (v - referencia) / referencia
  const limite = limitePct / 100
  if (Math.abs(diferenca) < limite) return { sentido: 'neutro' as const, forca: 0 }
  const intensidade = Math.min((Math.abs(diferenca) - limite) / 0.2, 1)
  return {
    sentido: diferenca > 0 ? ('acima' as const) : ('abaixo' as const),
    forca: 0.15 + intensidade * 0.45,
  }
}

/** Valor com o fundo do mapa de calor: vermelho acima da referência, verde abaixo. */
function ValorComCalor({
  v,
  referencia,
  limite,
}: {
  v: number
  referencia: number
  limite: number
}) {
  const cor = calorLegado(v, referencia, limite)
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
      {num(v)}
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
    <div className="custom-scrollbar max-h-[31rem] min-w-0 overflow-auto rounded-xl border border-border bg-surface shadow-sm">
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
  anterior: number
  atual: number
  consumo: number
  /** Faturamento do dia: ainda sem fonte (P5). */
  faturamento: number | null
}

/**
 * Como o legado: leitura anterior = a do dia lançado antes; no 1º dia, a do último dia lançado no
 * mês ANTERIOR (o último lançamento antes do mês, se ele for desse mês); sem ela, 0.
 */
function linhasDoDia(
  dias: LancamentoDia[],
  anterior: LancamentoDia | null,
  mes: string,
  u: 'agua' | 'gasCozinha'
): LinhaDia[] {
  const ordenados = [...dias].sort((a, b) => a.data.localeCompare(b.data))
  const doMesAnterior = anterior?.data.startsWith(somarMeses(mes, -1)) ? anterior : null
  return ordenados.map((d, i) => ({
    data: d.data,
    anterior: (i === 0 ? doMesAnterior?.leitura[u] : ordenados[i - 1].leitura[u]) ?? 0,
    atual: d.leitura[u] ?? 0,
    consumo: d.consumo[u] ?? 0,
    faturamento: null,
  }))
}

export function DadosDiario({ consulta, mes, dados, aberta }: Props) {
  const [quadro, setQuadro] = useState<Quadro>('aguaMensal')
  // Consumo e faturamento de cada mês: o mesmo do Painel (mesma chave de cache).
  const painel = usePainel(
    consulta.empresaId,
    consulta.de,
    consulta.ate,
    aberta && quadro === 'aguaMensal'
  )
  const config = dados?.config ?? painel.data?.config

  const mensal = useMemo(
    () =>
      (painel.data?.meses ?? []).map((m) => {
        const dias = diasNoMes(m.mes)
        const consumo = m.consumo.agua ?? 0
        return {
          mes: m.mes,
          consumo,
          dias,
          porDia: consumo / dias,
          faturamento: m.faturamento,
        }
      }),
    [painel.data]
  )
  const diasAgua = useMemo(
    () => (dados ? linhasDoDia(dados.dias, dados.anterior, mes, 'agua') : []),
    [dados, mes]
  )
  const diasGas = useMemo(
    () => (dados ? linhasDoDia(dados.dias, dados.anterior, mes, 'gasCozinha') : []),
    [dados, mes]
  )

  const seletor = (
    <SegmentedControl
      value={quadro}
      onChange={setQuadro}
      ariaLabel="Dados"
      options={[
        { value: 'aguaMensal', label: 'Água - Mensal' },
        { value: 'aguaDiario', label: 'Água - Diário' },
        { value: 'gasDiario', label: 'Gás Coz - Diário' },
      ]}
    />
  )

  let conteudo: ReactNode
  if (quadro === 'aguaMensal') {
    const ref = config?.aguaMensal ?? 25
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
          colunas={['Mês', 'Consumo (m³)', 'Dias', 'm³/Dia', 'Faturamento']}
          vazio={
            painel.isLoading ? 'Carregando…' : mensal.length === 0 ? 'Sem meses no período.' : null
          }
        >
          {mensal.map((l) => (
            <tr key={l.mes} className="tabular-nums">
              <td className="whitespace-nowrap px-3 py-1.5 font-medium text-foreground">
                {fmtMesCurto(l.mes)}
              </td>
              <td className="px-3 py-1.5 font-semibold">{num(l.consumo)}</td>
              <td className="px-3 py-1.5">{l.dias}</td>
              <td className="px-1 py-1">
                <ValorComCalor v={l.porDia} referencia={ref} limite={limite} />
              </td>
              <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">
                {moeda(l.faturamento)}
              </td>
            </tr>
          ))}
        </Tabela>
        <CartaoGrafico titulo="Consumo de Água (m³/dia)" resumo={null}>
          <GraficoMensal
            legado
            meses={mensal.map((l) => fmtMesCurto(l.mes))}
            tipo="linhas"
            series={[
              {
                id: 'porDia',
                nome: 'Média m³/dia',
                cor: COR_CONSUMO,
                espessura: 3,
                valores: mensal.map((l) => l.porDia),
              },
            ]}
            fundo={{
              nome: 'Faturamento',
              cor: COR_FATURAMENTO,
              opacidade: 0.2,
              valores: mensal.map((l) => l.faturamento ?? 0),
              formatarEixo: (v) => `R$ ${(v / 1000).toFixed(0)}k`,
              formatarValor: moeda,
            }}
            formatarEixo={eixoNum}
            formatarValor={(v) => (v === null ? TRACO : num(v))}
            descricao="Média de água por dia em cada mês, em linha, com o faturamento do mês em colunas ao fundo."
            altura={400}
          />
        </CartaoGrafico>
      </div>
    )
  } else {
    const u = quadro === 'aguaDiario' ? 'agua' : 'gasCozinha'
    const linhas = u === 'agua' ? diasAgua : diasGas
    const titulo = u === 'agua' ? 'Água' : 'Gás de Cozinha'
    const ref =
      (u === 'agua' ? config?.aguaDiario : config?.gasCozinhaDiario) ?? (u === 'agua' ? 25 : 115)
    const limite = config?.limites[u] ?? 5
    conteudo = (
      <div className="grid grid-cols-1 gap-3 @4xl:grid-cols-2">
        <Tabela
          titulo={titulo}
          colunas={['Data', 'Leit. Anterior', 'Leit. Atual', 'Consumo', 'Faturamento']}
          vazio={
            !dados ? 'Carregando…' : linhas.length === 0 ? 'Sem dados diários neste mês' : null
          }
        >
          {linhas.map((l) => (
            <tr key={l.data} className="tabular-nums">
              <td className="whitespace-nowrap px-3 py-1.5 font-medium text-foreground">
                {fmtData(l.data)}
              </td>
              <td className="px-3 py-1.5">{num(l.anterior)}</td>
              <td className="px-3 py-1.5">{num(l.atual)}</td>
              <td className="px-1 py-1">
                <ValorComCalor v={l.consumo} referencia={ref} limite={limite} />
              </td>
              <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">
                {fmtMoeda(l.faturamento)}
              </td>
            </tr>
          ))}
        </Tabela>
        <CartaoGrafico titulo={`${titulo} - Diário`} resumo={null}>
          <GraficoMensal
            legado
            meses={linhas.map((l) => fmtData(l.data))}
            tipo="pilha"
            series={[
              {
                id: 'consumo',
                nome: 'Consumo',
                cor: COR_CONSUMO,
                opacidade: 0.6,
                valores: linhas.map((l) => l.consumo),
              },
            ]}
            fundo={{
              nome: 'Faturamento',
              cor: COR_FATURAMENTO,
              opacidade: 0.35,
              aoLado: true,
              valores: linhas.map((l) => l.faturamento),
              formatarEixo: (v) => `R$ ${(v / 1000).toFixed(1)}k`,
              formatarValor: fmtMoeda,
            }}
            formatarEixo={eixoNum}
            formatarValor={(v) => (v === null ? TRACO : num(v))}
            descricao={`Consumo de ${titulo.toLowerCase()} em cada dia lançado, em colunas.`}
            altura={400}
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

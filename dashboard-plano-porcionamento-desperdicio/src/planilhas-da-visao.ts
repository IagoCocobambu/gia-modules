import type { AnoAAno, Mudanca } from './ano-a-ano'
import type { Folha } from './exportar'
import { mesCurto, percentual, TEXTO_RENDIMENTO, type MedidaKg } from './helpers'
import {
  diferenca,
  variacao,
  type AproveitamentoPorLoja,
  type DesperdicioPorLoja,
  type LojaNoAproveitamento,
  type ResumoDesperdicio,
  type ResumoPorcionamento,
} from './visao-geral'

// O Excel de cada cartão da Visão geral (conceito §25): os números que o gráfico mostra, dos mesmos
// resumos que o desenham — nenhuma conta é refeita, e o arquivo não tem como discordar da tela.
// Número vai como número, com o formato na célula. A lista vai inteira, também o que a página do
// cartão não mostra. Puro, sem React.
//
// O Preço real do Kg por loja e o Itens que mais pesam usam as colunas da tabela da tela cheia.

type NomeDaLoja = (loja: number) => string
type Coluna = Folha['colunas'][number]

const texto = (titulo: string, largura?: number): Coluna => ({ titulo, formato: 'texto', largura })
const MES = texto('Mês', 12)
const LOJA = texto('Loja', 30)
const SITUACAO = texto('Situação', 16)

const situacao = (terminado: boolean) => (terminado ? 'Terminado' : 'Em andamento')
/** O mês como título de coluna; o que ainda não terminou avisa. */
const tituloDoMes = (mes: number, terminado: boolean) =>
  terminado ? mesCurto(mes) : `${mesCurto(mes)} (em andamento)`

// ── Porcionamento ─────────────────────────────────────────────────────────

export function folhaDoAproveitamento(
  r: ResumoPorcionamento,
  medida: MedidaKg,
  nomeMedida: string
): Folha[] {
  const nome = `Aproveitamento ${nomeMedida}`
  return [
    {
      nome: 'Dados',
      fixas: 1,
      colunas: [
        MES,
        { titulo: `${nome} (%)`, formato: 'pct' },
        { titulo: `${nome} (Kg)`, formato: 'kg' },
        { titulo: 'Kg Liberado', formato: 'kg' },
        { titulo: 'Lojas com plano', formato: 'inteiro' },
        texto('Mês da comparação', 16),
        { titulo: `${nome} na comparação (%)`, formato: 'pct' },
        { titulo: 'Diferença (p.p.)', formato: 'pp' },
        SITUACAO,
      ],
      linhas: r.meses.map((mes, k) => {
        const atual = percentual(r.porMes[k], medida)
        const anterior = percentual(r.porMesComparacao[k], medida)
        return [
          mesCurto(mes),
          atual,
          r.porMes[k][medida],
          r.porMes[k].liberado,
          r.lojasPorMes[k],
          mesCurto(r.mesesComparacao[k]),
          anterior,
          diferenca(atual, anterior),
          situacao(r.terminados[k]),
        ]
      }),
      notas: [
        'A diferença de cada mês é entre os dois pontos do gráfico, com as lojas que tinham plano em cada um. A diferença do período, no cartão, conta só as mesmas lojas nos meses já terminados, e por isso pode ser outra.',
      ],
    },
  ]
}

export function folhaDoLiberado(r: ResumoPorcionamento): Folha[] {
  return [
    {
      nome: 'Dados',
      fixas: 1,
      colunas: [
        MES,
        { titulo: 'Kg liberado', formato: 'kg' },
        { titulo: 'Mesmas lojas (Kg)', formato: 'kg' },
        { titulo: 'Outras lojas (Kg)', formato: 'kg' },
        texto('Mês da comparação', 16),
        { titulo: 'Mesmas lojas na comparação (Kg)', formato: 'kg' },
        { titulo: 'Variação das mesmas lojas', formato: 'pct' },
        { titulo: 'Lojas com plano', formato: 'inteiro' },
        { titulo: 'Mesmas lojas (quantas)', formato: 'inteiro' },
        SITUACAO,
      ],
      linhas: r.meses.map((mes, k) => {
        const { atual, anterior, lojas } = r.mesmasPorMes[k]
        return [
          mesCurto(mes),
          r.porMes[k].liberado,
          atual,
          r.porMes[k].liberado - atual,
          mesCurto(r.mesesComparacao[k]),
          lojas > 0 ? anterior : null,
          // Como no gráfico: o mês em andamento não tem variação.
          r.terminados[k] ? variacao(atual, anterior) : null,
          r.lojasPorMes[k],
          lojas,
          situacao(r.terminados[k]),
        ]
      }),
      notas: ['Mesmas lojas: as que têm plano no mês e também no mês da comparação.'],
    },
  ]
}

const PARTES = ['nobre', 'secundario', 'subproduto'] as const

export function folhaDoRendimento(r: ResumoPorcionamento): Folha[] {
  return [
    {
      nome: 'Dados',
      fixas: 2,
      colunas: [
        texto('Conta', 22),
        texto('Item', 40),
        { titulo: 'Kg Liberado', formato: 'kg' },
        ...PARTES.map((p): Coluna => ({
          titulo: `${TEXTO_RENDIMENTO[p].titulo} (Kg)`,
          formato: 'kg',
        })),
        { titulo: 'Perda (Kg)', formato: 'kg' },
        ...PARTES.map((p): Coluna => ({
          titulo: `${TEXTO_RENDIMENTO[p].titulo} (% do liberado)`,
          formato: 'pct',
        })),
        { titulo: 'Perda (% do liberado)', formato: 'pct' },
      ],
      linhas: r.itens.map(({ conta, item, somas }) => {
        const perda = somas.liberado - PARTES.reduce((s, p) => s + somas[p], 0)
        const tem = somas.liberado > 0
        return [
          conta,
          item,
          somas.liberado,
          ...PARTES.map((p) => somas[p]),
          tem ? perda : null,
          ...PARTES.map((p) => percentual(somas, p)),
          tem ? perda / somas.liberado : null,
        ]
      }),
      notas: ['Perda = Kg liberado − nobre − secundário − subproduto.'],
    },
  ]
}

export function folhaDoAproveitamentoPorLoja(
  r: ResumoPorcionamento,
  a: AproveitamentoPorLoja,
  referencia: number,
  nome: NomeDaLoja
): Folha[] {
  const linha = (situacaoDaLoja: string, compara: boolean) => (l: LojaNoAproveitamento) => [
    nome(l.loja),
    l.valor,
    compara ? l.valor - referencia : null,
    l.somas.real,
    l.somas.liberado,
    situacaoDaLoja,
    ...l.porMes,
    l.mesesAConferir.map(mesCurto).join(', ') || null,
  ]
  return [
    {
      nome: 'Dados',
      fixas: 1,
      colunas: [
        LOJA,
        { titulo: 'Aproveitamento Real (%)', formato: 'pct' },
        { titulo: 'Diferença para as lojas juntas (p.p.)', formato: 'pp' },
        { titulo: 'Aproveitamento Real (Kg)', formato: 'kg' },
        { titulo: 'Kg Liberado', formato: 'kg' },
        texto('Na comparação', 24),
        ...r.meses.map((m, k): Coluna => ({
          titulo: tituloDoMes(m, r.terminados[k]),
          formato: 'pct',
        })),
        texto('Meses a conferir', 24),
      ],
      linhas: [
        ...a.lojas.map(linha('Sim', true)),
        ...a.poucoVolume.map(linha('Não: pouco volume', false)),
        ...a.aConferir.map(linha('Não: a conferir', false)),
      ],
      notas: [
        `Lojas escolhidas juntas: ${(referencia * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%.`,
        'Mês a conferir: aproveitamento de 0% ou acima de 100%. O mês fica vazio na linha dos meses.',
      ],
    },
  ]
}

// ── Desperdícios ──────────────────────────────────────────────────────────

export function folhaDoDesperdicioPorMes(r: ResumoDesperdicio, nome: NomeDaLoja): Folha[] {
  return [
    {
      nome: 'Dados',
      fixas: 1,
      colunas: [
        MES,
        { titulo: 'Desperdício (R$)', formato: 'moeda' },
        { titulo: 'Lojas em mês normal (R$)', formato: 'moeda' },
        { titulo: 'Lojas com o mês fora da curva (R$)', formato: 'moeda' },
        { titulo: 'Lojas com desperdício', formato: 'inteiro' },
        { titulo: 'Lojas fora da curva', formato: 'inteiro' },
        texto('Mês da comparação', 16),
        { titulo: 'Mesmas lojas (R$)', formato: 'moeda' },
        { titulo: 'Mesmas lojas na comparação (R$)', formato: 'moeda' },
        { titulo: 'Variação das mesmas lojas', formato: 'pct' },
        { titulo: 'Mesmas lojas (quantas)', formato: 'inteiro' },
        SITUACAO,
        texto('Quais lojas estão fora da curva', 60),
      ],
      linhas: r.meses.map((mes, k) => {
        const c = r.curvaPorMes[k]
        return [
          mesCurto(mes),
          r.porMes[k],
          c.normal,
          r.porMes[k] - c.normal,
          r.lojasPorMes[k],
          c.fora.length,
          mesCurto(r.mesesComparacao[k]),
          c.mesmasAtual,
          c.mesmasAnterior,
          r.terminados[k] ? variacao(c.mesmasAtual, c.mesmasAnterior) : null,
          c.mesmas,
          situacao(r.terminados[k]),
          c.fora.map((l) => nome(l.loja)).join(', ') || null,
        ]
      }),
      notas: [
        'Mesmas lojas: as que têm os dois meses (o do período e o da comparação) dentro da curva.',
      ],
    },
  ]
}

/** Duas planilhas, as duas vistas do cartão: Contas e Lojas. */
export function folhasDoAnoAAno(
  a: AnoAAno,
  rotulos: { anterior: string; atual: string },
  nomeDaConta: (conta: string) => string,
  nome: NomeDaLoja
): Folha[] {
  const valores = (m: Mudanca) => [
    m.anterior,
    m.atual,
    m.atual - m.anterior,
    variacao(m.atual, m.anterior),
  ]
  const colunas: Coluna[] = [
    { titulo: `${rotulos.anterior} (R$)`, formato: 'moeda' },
    { titulo: `${rotulos.atual} (R$)`, formato: 'moeda' },
    { titulo: 'Mudança (R$)', formato: 'moeda' },
    { titulo: 'Mudança (%)', formato: 'pct' },
  ]
  const notas = [
    'Só as mesmas lojas, nos meses já terminados que existem nos dois anos e estão dentro da curva nos dois.',
  ]
  return [
    {
      nome: 'Contas',
      fixas: 1,
      colunas: [texto('Conta', 30), ...colunas],
      linhas: a.contas.map((c) => [nomeDaConta(c.chave), ...valores(c)]),
      notas,
    },
    {
      nome: 'Lojas',
      fixas: 1,
      colunas: [LOJA, ...colunas, { titulo: 'Meses comparados', formato: 'inteiro' }],
      linhas: a.lojas.map((l) => [nome(Number(l.chave)), ...valores(l), l.meses]),
      notas:
        a.lojasComPoucosMeses > 0
          ? [
              ...notas,
              `${a.lojasComPoucosMeses} ${a.lojasComPoucosMeses === 1 ? 'loja fica' : 'lojas ficam'} fora desta lista, com menos de ${a.minimoDeMeses} meses para comparar; em Contas, elas entram.`,
            ]
          : notas,
    },
  ]
}

export function folhaDasContas(r: ResumoDesperdicio): Folha[] {
  return [
    {
      nome: 'Dados',
      fixas: 1,
      colunas: [
        texto('Conta', 36),
        { titulo: 'Desperdício (R$)', formato: 'moeda' },
        { titulo: '% do total', formato: 'pct' },
        { titulo: 'Fora da curva (R$)', formato: 'moeda' },
        { titulo: 'Variação', formato: 'pct' },
        { titulo: 'Na variação, agora (R$)', formato: 'moeda' },
        { titulo: 'Na variação, antes (R$)', formato: 'moeda' },
        ...r.meses.map((m, k): Coluna => ({
          titulo: tituloDoMes(m, r.terminados[k]),
          formato: 'moeda',
        })),
      ],
      linhas: r.contas.map((c) => [
        c.conta,
        c.valor,
        c.valor / r.valor,
        c.foraDaCurva,
        variacao(c.mesmasAtual, c.mesmasAnterior),
        c.mesmasAtual,
        c.mesmasAnterior,
        ...c.porMes,
      ]),
      notas: [
        'A variação compara as mesmas lojas nos meses já terminados, sem os meses fora da curva.',
      ],
    },
  ]
}

/** Duas planilhas, as duas listas do cartão. */
export function folhasDoDesperdicioPorLoja(p: DesperdicioPorLoja, nome: NomeDaLoja): Folha[] {
  return [
    {
      nome: 'Mês normal',
      fixas: 1,
      colunas: [
        LOJA,
        { titulo: 'Por mês normal (R$)', formato: 'moeda' },
        { titulo: 'Vezes a média', formato: 'vezes' },
        { titulo: 'Meses na conta', formato: 'inteiro' },
        { titulo: 'Total lançado (R$)', formato: 'moeda' },
        { titulo: 'Variação', formato: 'pct' },
        { titulo: 'Na variação, agora (R$ por mês)', formato: 'moeda' },
        { titulo: 'Na variação, antes (R$ por mês)', formato: 'moeda' },
        { titulo: 'Meses em comum', formato: 'inteiro' },
        ...p.mesesDaLinha.map((m): Coluna => ({ titulo: mesCurto(m), formato: 'moeda' })),
      ],
      linhas: p.lojas.map((l) => [
        nome(l.loja),
        l.normal,
        p.media > 0 ? l.normal / p.media : null,
        l.meses,
        l.total,
        l.atual !== null && l.anterior !== null ? variacao(l.atual, l.anterior) : null,
        l.atual,
        l.anterior,
        l.mesesComparados,
        ...l.porMes,
      ]),
      notas: [
        `Média: R$ ${p.media.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} por mês normal. Mês vazio: sem plano, ou fora da curva (na planilha Meses a conferir).`,
        `A variação precisa de ${p.minimoDeMeses} ${p.minimoDeMeses === 1 ? 'mês' : 'meses'} em comum.`,
      ],
    },
    {
      nome: 'Meses a conferir',
      fixas: 1,
      colunas: [
        LOJA,
        MES,
        { titulo: 'Lançado (R$)', formato: 'moeda' },
        { titulo: 'Mês normal da loja (R$)', formato: 'moeda' },
        { titulo: 'Vezes o normal', formato: 'vezes' },
      ],
      linhas: p.aConferir.map((m) => [
        nome(m.loja),
        mesCurto(m.mes),
        m.valor,
        m.normal,
        m.normal > 0 ? m.valor / m.normal : null,
      ]),
    },
  ]
}

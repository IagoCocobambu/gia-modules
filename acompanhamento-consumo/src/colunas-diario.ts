// Colunas e linhas da aba Diário: o mesmo modelo serve à tabela, ao Excel e ao PDF, para os
// três mostrarem as mesmas colunas, com os mesmos rótulos e o mesmo "—" no vazio.
//
// O que vem pronto do servidor: leitura, consumo em 24 h e evolução de cada utilidade e de
// cada relógio (R1–R4). O que a tela calcula: o consumo do medidor interno de energia em modo
// leitura (leitura − leitura do MESMO medidor no dia anterior, só entre dias seguidos —
// contrato-dw §10.3), porque o banco guarda só a leitura.

import {
  fmtData,
  fmtDataHora,
  fmtNum,
  fmtPct,
  ROTULO_UTILIDADE,
  TRACO,
  UNIDADE,
  UTILIDADES,
  type Utilidade,
} from './helpers'
import type { LancamentoDia, MedidorEnergia, RespostaDiario } from './types'

export type FormatoCelula = 'data' | 'texto' | 'numero' | 'pct' | 'datahora'

export interface LinhaDiario extends LancamentoDia {
  /** Leitura de cada medidor interno no dia (id → leitura). */
  leituraMedidor: Record<number, number | null>
  /** Consumo de cada medidor interno no dia (id → consumo; calculado no modo leitura). */
  consumoMedidor: Record<number, number | null>
}

export interface ColunaDiario {
  id: string
  /** Cabeçalho do grupo (utilidade, relógio, medidor); vazio nas colunas de identificação. */
  grupo: string
  /** Rótulo dentro do grupo. */
  rotulo: string
  /** Rótulo completo: menu de colunas, Excel, card do celular. */
  completo: string
  formato: FormatoCelula
  valor: (l: LinhaDiario) => number | string | null
  /** Nasce escondida na tabela (o menu de colunas mostra). */
  escondida?: boolean
  /** Utilidade da coluna, quando é de uma (para o card do celular e o PDF). */
  utilidade?: Utilidade
  /** Parte da coluna no grupo. */
  parte?: 'leitura' | 'consumo' | 'evolucao'
  /** Coluna de relógio ou de medidor interno (não é o total da utilidade). */
  extra?: 'relogio-agua' | 'relogio-gas' | 'medidor'
}

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** `2026-11-02` → `seg`. */
export function diaDaSemana(data: string): string {
  const [a, m, d] = data.split('-').map(Number)
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay()
  return Number.isNaN(dia) ? '' : DIAS_SEMANA[dia]
}

/** Soma `n` dias a uma data `AAAA-MM-DD`. */
export function somarDias(data: string, n: number): string {
  const [a, m, d] = data.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10)
}

const arred = (v: number) => Math.round(v * 100) / 100

/**
 * Medidores internos que a tabela mostra: os ativos (com a configuração ligada) e qualquer
 * um, mesmo desativado, que tenha leitura no mês — senão o dado gravado sumiria da tela.
 */
export function medidoresDoMes(resp: RespostaDiario): MedidorEnergia[] {
  const comValor = new Set<number>()
  for (const d of resp.dias)
    for (const m of d.medidores)
      if (m.leitura !== null || m.consumo !== null) comValor.add(m.medidorId)
  return resp.medidores
    .filter((m) => (resp.config.multiEnergia && m.ativo) || comValor.has(m.id))
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id)
}

/** As linhas do mês, da data mais antiga para a mais nova, com os medidores já calculados. */
export function montarLinhas(resp: RespostaDiario): LinhaDiario[] {
  const porConsumo = new Map(resp.medidores.map((m) => [m.id, m.lancarConsumo]))
  const ordenados = [...resp.dias].sort((a, b) => a.data.localeCompare(b.data))
  const porData = new Map<string, LancamentoDia>()
  if (resp.anterior) porData.set(resp.anterior.data, resp.anterior)
  for (const d of ordenados) porData.set(d.data, d)

  return ordenados.map((d) => {
    const anterior = porData.get(somarDias(d.data, -1)) ?? null
    const leituraMedidor: Record<number, number | null> = {}
    const consumoMedidor: Record<number, number | null> = {}
    for (const m of d.medidores) {
      leituraMedidor[m.medidorId] = m.leitura
      if (porConsumo.get(m.medidorId) === true) {
        consumoMedidor[m.medidorId] = m.consumo
      } else {
        const ant = anterior?.medidores.find((x) => x.medidorId === m.medidorId)?.leitura ?? null
        consumoMedidor[m.medidorId] =
          m.leitura !== null && ant !== null ? arred(m.leitura - ant) : null
      }
    }
    return { ...d, leituraMedidor, consumoMedidor }
  })
}

/** Algum dia do mês tem valor neste relógio? */
function temRelogio(resp: RespostaDiario, qual: 'agua' | 'gas', i: number): boolean {
  return resp.dias.some((d) => {
    const r = qual === 'agua' ? d.relogiosAgua : d.relogiosGasCozinha
    return r.leitura[i] !== null || r.consumo[i] !== null
  })
}

/** As colunas do mês, conforme a configuração da loja (relógios e medidores). */
export function colunasDoDiario(resp: RespostaDiario): ColunaDiario[] {
  const { config } = resp
  const cols: ColunaDiario[] = [
    {
      id: 'data',
      grupo: '',
      rotulo: 'Data',
      completo: 'Data',
      formato: 'data',
      valor: (l) => l.data,
    },
    {
      id: 'hora',
      grupo: '',
      rotulo: 'Hora',
      completo: 'Hora da leitura',
      formato: 'texto',
      valor: (l) => l.hora,
    },
    {
      id: 'responsavel',
      grupo: '',
      rotulo: 'Responsável',
      completo: 'Responsável pela leitura',
      formato: 'texto',
      valor: (l) => l.responsavel || null,
    },
  ]

  for (const u of UTILIDADES) {
    const un = UNIDADE[u]
    const multi =
      (u === 'agua' && config.multiAgua) || (u === 'gasCozinha' && config.multiGasCozinha)
    const grupo = multi ? `${ROTULO_UTILIDADE[u]} (total)` : ROTULO_UTILIDADE[u]
    const calculada = config.lancarConsumo[u]
    cols.push(
      {
        id: `${u}-leitura`,
        grupo,
        rotulo: calculada ? `Leitura calculada (${un})` : `Leitura (${un})`,
        completo: `${grupo} · ${calculada ? 'leitura calculada' : 'leitura'} (${un})`,
        formato: 'numero',
        valor: (l) => l.leitura[u],
        utilidade: u,
        parte: 'leitura',
      },
      {
        id: `${u}-consumo`,
        grupo,
        rotulo: `Consumo 24 h (${un})`,
        completo: `${grupo} · consumo em 24 h (${un})`,
        formato: 'numero',
        valor: (l) => l.consumo[u],
        utilidade: u,
        parte: 'consumo',
      },
      {
        id: `${u}-evolucao`,
        grupo,
        rotulo: 'Evolução',
        completo: `${grupo} · evolução`,
        formato: 'pct',
        valor: (l) => l.evolucao[u],
        utilidade: u,
        parte: 'evolucao',
      }
    )

    // Relógios logo depois do total da utilidade (R4).
    const relogios =
      u === 'agua'
        ? { nomes: config.nomesAgua, n: 5, ligado: config.multiAgua, qual: 'agua' as const }
        : u === 'gasCozinha'
          ? {
              nomes: config.nomesGasCozinha,
              n: 2,
              ligado: config.multiGasCozinha,
              qual: 'gas' as const,
            }
          : null
    if (!relogios) continue
    for (let i = 0; i < relogios.n; i++) {
      if (!relogios.ligado && !temRelogio(resp, relogios.qual, i)) continue
      const nome = relogios.nomes[i]?.trim() || `${ROTULO_UTILIDADE[u]} ${i + 1}`
      const serie = (l: LinhaDiario) =>
        relogios.qual === 'agua' ? l.relogiosAgua : l.relogiosGasCozinha
      const extra = relogios.qual === 'agua' ? 'relogio-agua' : 'relogio-gas'
      cols.push(
        {
          id: `${extra}-${i}-leitura`,
          grupo: nome,
          rotulo: calculada ? `Leitura calculada (${un})` : `Leitura (${un})`,
          completo: `${nome} · ${calculada ? 'leitura calculada' : 'leitura'} (${un})`,
          formato: 'numero',
          valor: (l) => serie(l).leitura[i] ?? null,
          utilidade: u,
          parte: 'leitura',
          extra,
        },
        {
          id: `${extra}-${i}-consumo`,
          grupo: nome,
          rotulo: `Consumo 24 h (${un})`,
          completo: `${nome} · consumo em 24 h (${un})`,
          formato: 'numero',
          valor: (l) => serie(l).consumo[i] ?? null,
          utilidade: u,
          parte: 'consumo',
          extra,
        },
        {
          id: `${extra}-${i}-evolucao`,
          grupo: nome,
          rotulo: 'Evolução',
          completo: `${nome} · evolução`,
          formato: 'pct',
          valor: (l) => serie(l).evolucao[i] ?? null,
          escondida: true,
          utilidade: u,
          parte: 'evolucao',
          extra,
        }
      )
    }
  }

  // Medidores internos de energia: nunca entram no total (R4).
  for (const m of medidoresDoMes(resp)) {
    const grupo = `Medidor ${m.nome}${m.ativo ? '' : ' (desativado)'}`
    cols.push(
      {
        id: `medidor-${m.id}-leitura`,
        grupo,
        rotulo: m.lancarConsumo ? 'Leitura calculada (kWh)' : 'Leitura (kWh)',
        completo: `${grupo} · ${m.lancarConsumo ? 'leitura calculada' : 'leitura'} (kWh)`,
        formato: 'numero',
        valor: (l) => l.leituraMedidor[m.id] ?? null,
        utilidade: 'energia',
        parte: 'leitura',
        extra: 'medidor',
      },
      {
        id: `medidor-${m.id}-consumo`,
        grupo,
        rotulo: 'Consumo 24 h (kWh)',
        completo: `${grupo} · consumo em 24 h (kWh)`,
        formato: 'numero',
        valor: (l) => l.consumoMedidor[m.id] ?? null,
        utilidade: 'energia',
        parte: 'consumo',
        extra: 'medidor',
      }
    )
  }

  cols.push(
    {
      id: 'usuario',
      grupo: '',
      rotulo: 'Usuário',
      completo: 'Usuário que gravou',
      formato: 'texto',
      valor: (l) => l.usuario || null,
    },
    {
      id: 'alteradoEm',
      grupo: '',
      rotulo: 'Alterado em',
      completo: 'Alterado em',
      formato: 'datahora',
      valor: (l) => l.alteradoEm,
    }
  )
  return cols
}

/** O texto da célula: `—` no vazio (sem dado não é zero). */
export function textoDaCelula(col: ColunaDiario, l: LinhaDiario): string {
  const v = col.valor(l)
  if (v === null || v === undefined || v === '') return TRACO
  switch (col.formato) {
    case 'data':
      return typeof v === 'string' ? fmtData(v) : TRACO
    case 'datahora':
      return typeof v === 'string' ? fmtDataHora(v) : TRACO
    case 'numero':
      return typeof v === 'number' ? fmtNum(v) : TRACO
    case 'pct':
      return typeof v === 'number' ? fmtPct(v) : TRACO
    default:
      return String(v)
  }
}

/** Total do mês por utilidade (soma dos consumos, R5); `null` sem nenhum consumo. */
export function totaisDoMes(linhas: LinhaDiario[]): Record<Utilidade, number | null> {
  const out = {} as Record<Utilidade, number | null>
  for (const u of UTILIDADES) {
    const valores = linhas.map((l) => l.consumo[u]).filter((v): v is number => v !== null)
    out[u] = valores.length === 0 ? null : arred(valores.reduce((s, v) => s + v, 0))
  }
  return out
}

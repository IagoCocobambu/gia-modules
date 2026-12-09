import type { Utilidade } from '../helpers'
import type { TextoDaFatura } from './texto'

/** Campos que um modelo lê (os mesmos que a IA devolve). */
export type CampoDoModelo =
  'utilidade' | 'mesPagamento' | 'mesReferencia' | 'inicio' | 'fim' | 'consumo' | 'valor'

/** O que um modelo achou na fatura. Campo não achado: `null` (ou ausente). */
export interface LidoPeloModelo {
  utilidade?: Utilidade | null
  /** Só energia: fatura de comercializadora do mercado livre. */
  mercadoLivre?: boolean
  /** `AAAA-MM`: o mês do vencimento (a fatura da concessionária não traz o pagamento). */
  mesPagamento?: string | null
  /** `AAAA-MM`. */
  mesReferencia?: string | null
  /** `AAAA-MM-DD`: leitura anterior. */
  inicio?: string | null
  /** `AAAA-MM-DD`: leitura atual. */
  fim?: string | null
  /** Na unidade da fatura (kWh, m³; GLP pode vir em kg). */
  consumo?: number | null
  /** Total da fatura, em reais. */
  valor?: number | null
  /** Uma frase para a pessoa conferir (ex.: consumo em kg). Sem dado de cliente. */
  observacao?: string | null
}

/**
 * Um modelo de fatura: o layout de uma concessionária (ou de um tipo de documento, como a
 * NF-e de GLP). Para criar um, ver `docs/leitura-de-faturas.md`.
 */
export interface ModeloDeFatura {
  /** Identificador curto, sem espaço (`comgas`). Vai no log e no teste. */
  id: string
  /** Como aparece na tela: "Lida pelo modelo <nome>". */
  nome: string
  /** `true` quando o texto é deste layout. Deve ser estrito: dois modelos não reconhecem o mesmo PDF. */
  reconhece: (t: TextoDaFatura) => boolean
  /** Acha os campos. Não precisa validar formato: a leitura geral confere datas, mês e números. */
  ler: (t: TextoDaFatura) => LidoPeloModelo
  /**
   * Contas que a própria fatura permite conferir (consumo × tarifa = valor, leitura atual −
   * anterior = consumo…). Devolve o motivo quando algo não bate (a fatura vai para a IA) ou
   * `null`. É o que pega um número lido do lugar errado.
   */
  conferir?: (t: TextoDaFatura, lido: LidoPeloModelo) => string | null
  /**
   * Campos que este layout às vezes não traz (ex.: a NF-e de GLP sem período de leitura).
   * Faltando um deles, a leitura vale e a pessoa preenche. Faltando qualquer outro campo, a
   * fatura vai para a IA.
   */
  podeFaltar?: CampoDoModelo[]
}

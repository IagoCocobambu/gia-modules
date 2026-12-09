import type { ModeloDeFatura } from '../modelo'
import { bahiagas } from './bahiagas'
import { comgas } from './comgas'
import { nfeGlp } from './nfe-glp'
import { ultragaz } from './ultragaz'

/**
 * Os modelos de fatura conhecidos. A leitura tenta cada um; o primeiro que reconhece o PDF
 * lê. Modelo novo: um arquivo nesta pasta e uma linha aqui (`docs/leitura-de-faturas.md`).
 */
export const MODELOS: ModeloDeFatura[] = [comgas, bahiagas, ultragaz, nfeGlp]

import { createPersistedStore } from '@gia-cb/sdk/state'
import { MODULE_ID } from '../helpers'
import { COMPRA_PADRAO, type CompraDeEnergia } from '../form-conta'

/**
 * Última escolha de **Compra de energia** (concessionária e/ou mercado livre) neste navegador,
 * para a próxima conta nova abrir com ela. É preferência de tela — só duas marcas, nenhum dado
 * de negócio — e vale só para a energia; as outras utilidades não têm essa escolha.
 *
 * Provisório: `createPersistedStore` do SDK, como o Couvert, até a resposta do
 * `couvert/docs/questionamentos-sdk/Q-02-lembrar-ultima-loja.md` (o `gia validate` reprova
 * `localStorage` direto no módulo).
 */
interface CompraDeEnergiaState {
  compra: CompraDeEnergia
  gravar: (c: CompraDeEnergia) => void
}

export const useCompraDeEnergia = createPersistedStore<CompraDeEnergiaState>(
  { name: `${MODULE_ID}:compra-de-energia`, version: 1 },
  (set) => ({
    compra: COMPRA_PADRAO,
    gravar: (compra) => set({ compra }),
  })
)

// Número digitado nos formulários (conta do mês, configurações): aceita `1.234,56`, `1234,56`
// e `1234.56`. Vazio = sem dado (`null`), nunca zero.

/** `undefined` = texto que não é número (o campo mostra o erro). */
export function lerNumero(texto: string): number | null | undefined {
  const t = texto.trim().replace(/\s/g, '')
  if (t === '') return null
  // Com vírgula, o ponto é separador de milhar; sem vírgula, o ponto é o decimal.
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return undefined
  const n = Number(normal)
  return Number.isFinite(n) ? n : undefined
}

/** Número para o campo de texto (`1234,5`), sem separador de milhar. */
export function numeroParaTexto(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ''
  return String(Math.round(n * 10000) / 10000).replace('.', ',')
}

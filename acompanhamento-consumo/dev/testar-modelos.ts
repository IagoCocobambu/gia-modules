// Teste dos modelos de fatura com as faturas de exemplo (`docs/faturas-modelo/`, fora do git:
// é dado de loja). Uso:
//   npm run modelos                      → lê todas e compara com docs/faturas-modelo/esperado.json
//   npm run modelos -- --texto <arquivo> → mostra o texto do PDF como os modelos o veem
// Ver docs/leitura-de-faturas.md.
import fs from 'node:fs'
import path from 'node:path'
import { lerComOsModelos, textoDoPdf } from '../src/leitura-pdf'

const PASTA = 'docs/faturas-modelo'
const args = process.argv.slice(2)

if (args[0] === '--texto') {
  const arq = args[1] && fs.existsSync(args[1]) ? args[1] : path.join(PASTA, args[1] ?? '')
  const t = await textoDoPdf(fs.readFileSync(arq))
  console.log(`# ${path.basename(arq)} · ${t.paginas} página(s) · gerado por: ${t.produtor || '—'}`)
  t.linhas.forEach((l, i) => console.log(`${String(i).padStart(3)}  ${l}`))
  process.exit(0)
}

type Esperado = Record<string, { modelo: string | null; leitura?: Record<string, unknown> }>
const arqEsperado = path.join(PASTA, 'esperado.json')
const esperado: Esperado = fs.existsSync(arqEsperado)
  ? JSON.parse(fs.readFileSync(arqEsperado, 'utf8'))
  : {}

let falhas = 0
for (const nome of fs
  .readdirSync(PASTA)
  .filter((f) => f.toLowerCase().endsWith('.pdf'))
  .sort()) {
  const t0 = performance.now()
  const t = await textoDoPdf(fs.readFileSync(path.join(PASTA, nome))).catch(
    (e) => (console.error(e), null)
  )
  const r = t ? lerComOsModelos(t) : ({ ok: false, motivo: 'erro-no-pdf' } as const)
  const ms = Math.round(performance.now() - t0)
  const e = esperado[nome]
  const quem = r.ok
    ? `modelo ${r.modelo.id}`
    : `IA (${r.motivo}${r.modelo ? `, ${r.modelo.id}` : ''}${'detalhe' in r && r.detalhe ? `: ${r.detalhe}` : ''})`
  const erros: string[] = []
  if (e) {
    const id = r.ok ? r.modelo.id : null
    if (id !== e.modelo) erros.push(`esperava ${e.modelo ? `o modelo ${e.modelo}` : 'a IA'}`)
    if (r.ok && e.leitura)
      for (const [k, v] of Object.entries(e.leitura)) {
        const lido = (r.leitura as Record<string, unknown>)[k]
        if (lido !== v)
          erros.push(`${k}: leu ${JSON.stringify(lido)}, esperava ${JSON.stringify(v)}`)
      }
  }
  falhas += erros.length ? 1 : 0
  const selo = !e ? '·  ' : erros.length ? '✗  ' : '✓  '
  console.log(`${selo}${nome} → ${quem} (${ms} ms)`)
  if (r.ok && !e) console.log('   ', JSON.stringify(r.leitura))
  for (const x of erros) console.log(`     ${x}`)
}
console.log(falhas ? `\n${falhas} fatura(s) com diferença.` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)

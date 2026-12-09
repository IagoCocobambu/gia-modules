// Mostra o texto de um PDF no terminal, com o unpdf. Ferramenta de estudo e para montar
// modelos de fatura (ver docs/leitura-de-faturas.md). Roda direto no Node 24, que executa
// TypeScript sem compilar:
//
//   node dev/ver-texto-pdf.ts <caminho.pdf>              → linhas, como os modelos leem
//   node dev/ver-texto-pdf.ts <caminho.pdf> --bruto      → texto corrido (extractText)
//   node dev/ver-texto-pdf.ts <caminho.pdf> --posicoes   → cada pedaço com x, y e largura
//   node dev/ver-texto-pdf.ts <caminho.pdf> --pagina 2   → só uma página (com qualquer modo)
//
// Não grava nada: só lê o arquivo e escreve no terminal.

import fs from 'node:fs'
import path from 'node:path'
import { extractText, extractTextItems, getDocumentProxy, getMeta } from 'unpdf'

const args = process.argv.slice(2)
const iPagina = args.indexOf('--pagina')
const pagina = iPagina >= 0 ? Number(args[iPagina + 1]) : null
// O caminho é o argumento que não é opção nem o número depois de --pagina.
const caminho = args.find((a, i) => !a.startsWith('--') && (iPagina < 0 || i !== iPagina + 1))
const modo = args.includes('--bruto')
  ? 'bruto'
  : args.includes('--posicoes')
    ? 'posicoes'
    : 'linhas'

if (!caminho) {
  console.error('Uso: node dev/ver-texto-pdf.ts <caminho.pdf> [--bruto | --posicoes] [--pagina N]')
  process.exit(1)
}
if (!fs.existsSync(caminho)) {
  console.error(`Arquivo não encontrado: ${caminho}`)
  process.exit(1)
}

// 1. Os bytes do arquivo. O unpdf recebe um Uint8Array (no navegador: File.arrayBuffer()).
const bytes = new Uint8Array(fs.readFileSync(caminho))

// 2. Abre o PDF uma vez e reaproveita o documento nas chamadas seguintes.
let pdf: Awaited<ReturnType<typeof getDocumentProxy>>
try {
  pdf = await getDocumentProxy(bytes)
} catch (e) {
  console.error(`Não consegui abrir o PDF (corrompido ou com senha?): ${(e as Error).message}`)
  process.exit(1)
}

// 3. Metadados: quem gerou o PDF ajuda a reconhecer arquivo escaneado.
const meta = await getMeta(pdf).catch(() => null)
const { totalPages, items } = await extractTextItems(pdf)
if (pagina !== null && (!Number.isInteger(pagina) || pagina < 1 || pagina > totalPages)) {
  console.error(`Página inválida: o PDF tem ${totalPages} página(s).`)
  process.exit(1)
}
const paginas = items
  .map((itens, i) => ({ numero: i + 1, itens }))
  .filter((p) => pagina === null || p.numero === pagina)

console.log(`# ${path.basename(caminho)}`)
console.log(
  `# ${totalPages} página(s) · gerado por: ${[meta?.info?.Producer, meta?.info?.Creator].filter(Boolean).join(' · ') || '—'}`
)

if (modo === 'bruto') {
  // 4a. Texto corrido, uma string por página, na ordem em que está no arquivo.
  const { text } = await extractText(pdf)
  for (const p of paginas) console.log(`\n----- página ${p.numero}\n${text[p.numero - 1]}`)
} else if (modo === 'posicoes') {
  // 4b. Cada pedaço com a posição. O y cresce para CIMA (origem embaixo, à esquerda).
  for (const p of paginas) {
    console.log(`\n----- página ${p.numero} (${p.itens.length} pedaços)`)
    console.log('     x      y  largura  texto')
    const ordenados = [...p.itens]
      .filter((i) => i.str.trim())
      .sort((a, b) => b.y - a.y || a.x - b.x)
    for (const i of ordenados)
      console.log(
        `${i.x.toFixed(1).padStart(6)} ${i.y.toFixed(1).padStart(6)} ${i.width.toFixed(1).padStart(8)}  ${i.str}`
      )
  }
} else {
  // 4c. Linhas: pedaços na mesma altura (±2,5 pt) viram uma linha; entre pedaços com um
  // espaço largo (> 6 pt) entra " | ", que separa as colunas. É o que os modelos leem.
  for (const p of paginas) {
    console.log(`\n----- página ${p.numero}`)
    const ordenados = [...p.itens]
      .filter((i) => i.str.trim())
      .sort((a, b) => b.y - a.y || a.x - b.x)
    const grupos: { y: number; itens: typeof ordenados }[] = []
    for (const it of ordenados) {
      const g = grupos.find((g) => Math.abs(g.y - it.y) <= 2.5)
      if (g) g.itens.push(it)
      else grupos.push({ y: it.y, itens: [it] })
    }
    grupos.forEach((g, n) => {
      g.itens.sort((a, b) => a.x - b.x)
      let linha = ''
      let fim: number | null = null
      for (const it of g.itens) {
        if (fim !== null) linha += it.x - fim > 6 ? ' | ' : ' '
        linha += it.str.trim()
        fim = it.x + it.width
      }
      console.log(`${String(n + 1).padStart(3)}  ${linha}`)
    })
  }
}

const caracteres = items.flat().reduce((s, i) => s + i.str.replace(/\s/g, '').length, 0)
if (caracteres < 200)
  console.log(`\n(só ${caracteres} caracteres de texto: o PDF é provavelmente uma imagem)`)

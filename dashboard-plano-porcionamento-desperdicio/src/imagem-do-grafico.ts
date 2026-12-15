// A imagem do gráfico de um cartão, para a aba Gráfico do Excel. Trecho de
// dashboard-contas/src/baixar-planilha.ts (o `exceljs` não escreve gráfico nativo do Excel).
//
// O gráfico pinta por classe e por variável de tema, e um SVG virado imagem não enxerga o CSS da
// página: o estilo computado de cada elemento vai escrito no próprio elemento. O fundo é o do
// cartão, para o texto manter o contraste da tela (claro ou escuro).

export interface ImagemDoGrafico {
  base64: string
  largura: number
  altura: number
}

/**
 * O desenho do cartão: o MAIOR SVG dele. Ícones e os risquinhos das listas também são SVG; só o
 * gráfico passa do piso. Cartão que é lista não tem nenhum, e o Excel sai sem a aba Gráfico.
 */
export function graficoDoCartao(cartao: Element | null): SVGSVGElement | null {
  let maior: SVGSVGElement | null = null
  let area = 150 * 80
  cartao?.querySelectorAll('svg').forEach((svg) => {
    const r = svg.getBoundingClientRect()
    if (r.width * r.height >= area) {
      area = r.width * r.height
      maior = svg
    }
  })
  return maior
}

/** O que a classe e o tema decidem, e a imagem precisa ver. */
const ESTILOS_DO_DESENHO = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'paint-order',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'font-variant-numeric',
  'visibility',
]

export async function svgParaPng(svg: SVGSVGElement): Promise<ImagemDoGrafico | null> {
  const caixa = svg.getBoundingClientRect()
  const largura = Math.round(caixa.width)
  const altura = Math.round(caixa.height)
  const copia = svg.cloneNode(true) as SVGSVGElement
  const destino = [copia, ...Array.from(copia.querySelectorAll('*'))]
  ;[svg, ...Array.from(svg.querySelectorAll('*'))].forEach((el, i) => {
    const alvo = destino[i] as SVGElement | undefined
    if (!alvo?.style) return
    const estilo = getComputedStyle(el)
    for (const p of ESTILOS_DO_DESENHO) alvo.style.setProperty(p, estilo.getPropertyValue(p))
  })
  copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copia.setAttribute('width', String(largura))
  copia.setAttribute('height', String(altura))

  const imagem = new Image()
  await new Promise<void>((ok, falha) => {
    imagem.onload = () => ok()
    imagem.onerror = () => falha(new Error('imagem do gráfico'))
    imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`
  })

  // O dobro da resolução: no Excel a imagem é ampliada, e em 1× o texto borra.
  const escala = 2
  const canvas = document.createElement('canvas')
  canvas.width = largura * escala
  canvas.height = altura * escala
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(escala, escala)
  const fundo = getComputedStyle(svg.closest('section') ?? document.body).backgroundColor
  ctx.fillStyle = !fundo || fundo === 'rgba(0, 0, 0, 0)' ? '#ffffff' : fundo
  ctx.fillRect(0, 0, largura, altura)
  ctx.drawImage(imagem, 0, 0, largura, altura)
  return { base64: canvas.toDataURL('image/png'), largura, altura }
}

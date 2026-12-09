import type { jsPDF } from 'jspdf'

// Generador de formatos en PDF (REC-01, REC-08, SAL-03). Reproduce la rejilla de 8 columnas del formato impreso del taller:
// cada celda indica desde y hasta qué columna ocupa, y cada fila toma el alto que necesite su texto más largo.
const MARGEN = 12
const ANCHO = 210 - MARGEN * 2
const COLUMNA = ANCHO / 8
const RELLENO = 1.6
const AZUL = '#065682'
const GRIS = '#E6EAEE'
const BORDE = '#9AA5B1'
const TEXTO = '#1B2733'
const MM_POR_PUNTO = 0.3528
const INTERLINEA = 1.25

export interface Celda {
  desde: number
  hasta: number
  valor: string | number
  negrita?: boolean
  fondo?: boolean
  color?: string
  tamano?: number
  centro?: boolean
}

export interface Taller {
  nombre: string
  direccion: string
  telefono: string
}

interface ImagenPng {
  url: string
  ancho: number
  alto: number
}

async function imagenPng(origen: string, anchoMaximo = 900): Promise<ImagenPng | null> {
  return new Promise((resolver) => {
    const imagen = new Image()
    imagen.onload = () => {
      const escala = Math.min(anchoMaximo / imagen.naturalWidth, 1) || 1
      const lienzo = document.createElement('canvas')
      lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala))
      lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala))
      const contexto = lienzo.getContext('2d')
      if (!contexto) return resolver(null)
      contexto.fillStyle = '#ffffff'
      contexto.fillRect(0, 0, lienzo.width, lienzo.height)
      contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
      resolver({ url: lienzo.toDataURL('image/png'), ancho: lienzo.width, alto: lienzo.height })
    }
    imagen.onerror = () => resolver(null)
    imagen.src = origen
  })
}

export interface FirmaPdf {
  titulo: string
  imagen: string
  texto: string
}

export class Pdf {
  y = MARGEN

  private constructor(
    private readonly doc: jsPDF,
    private readonly taller: Taller,
  ) {}

  static async crear(titulo: string, taller: Taller) {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
    doc.setProperties({ title: titulo, author: taller.nombre })
    doc.setLineHeightFactor(INTERLINEA)
    doc.setLineWidth(0.2)
    return new Pdf(doc, taller)
  }

  private asegurar(alto: number) {
    if (this.y + alto <= 297 - MARGEN - 6) return
    this.doc.addPage()
    this.y = MARGEN
  }

  private estilo(celda: Celda) {
    this.doc.setFont('helvetica', celda.negrita ? 'bold' : 'normal')
    this.doc.setFontSize(celda.tamano ?? 9)
  }

  private lineas(celda: Celda) {
    this.estilo(celda)
    const ancho = (celda.hasta - celda.desde + 1) * COLUMNA - RELLENO * 2
    return this.doc.splitTextToSize(String(celda.valor), ancho) as string[]
  }

  private alto(celda: Celda, lineas: string[]) {
    return lineas.length * (celda.tamano ?? 9) * MM_POR_PUNTO * INTERLINEA + RELLENO * 2
  }

  private dibujar(celda: Celda, lineas: string[], x: number, y: number, ancho: number, alto: number) {
    this.doc.setDrawColor(BORDE)
    if (celda.fondo) {
      this.doc.setFillColor(GRIS)
      this.doc.rect(x, y, ancho, alto, 'FD')
    } else {
      this.doc.rect(x, y, ancho, alto, 'S')
    }
    if (lineas.length === 0 || lineas.join('') === '') return
    this.estilo(celda)
    this.doc.setTextColor(celda.color ?? TEXTO)
    const bloque = lineas.length * (celda.tamano ?? 9) * MM_POR_PUNTO * INTERLINEA
    const arriba = y + (alto - bloque) / 2
    if (celda.centro) this.doc.text(lineas, x + ancho / 2, arriba, { align: 'center', baseline: 'top' })
    else this.doc.text(lineas, x + RELLENO, arriba, { baseline: 'top' })
  }

  // Una fila de celdas: todas toman el alto de la que más lo necesita (o el mínimo indicado).
  fila(celdas: Celda[], altoMinimo = 6.5) {
    const medidas = celdas.map((c) => this.lineas(c))
    const alto = Math.max(altoMinimo, ...celdas.map((c, i) => this.alto(c, medidas[i])))
    this.asegurar(alto)
    celdas.forEach((c, i) => this.dibujar(c, medidas[i], MARGEN + (c.desde - 1) * COLUMNA, this.y, (c.hasta - c.desde + 1) * COLUMNA, alto))
    this.y += alto
  }

  async encabezado(titulo: string, numero: string, filas: [string, string][]) {
    const alto = 8
    const x = MARGEN
    const y = this.y
    this.doc.setDrawColor(BORDE)
    this.doc.rect(x, y, COLUMNA * 3, alto * 3, 'S')
    const logo = await imagenPng('/marca/logo.png')
    if (logo) {
      const maxAncho = COLUMNA * 3 - 6
      const maxAlto = alto * 3 - 6
      const escala = Math.min(maxAncho / logo.ancho, maxAlto / logo.alto)
      const [ancho, altoLogo] = [logo.ancho * escala, logo.alto * escala]
      this.doc.addImage(logo.url, 'PNG', x + (COLUMNA * 3 - ancho) / 2, y + (alto * 3 - altoLogo) / 2, ancho, altoLogo)
    }
    const fila = (celdas: Celda[], desplazamiento: number) => {
      celdas.forEach((c) => this.dibujar(c, this.lineas(c), MARGEN + (c.desde - 1) * COLUMNA, y + desplazamiento, (c.hasta - c.desde + 1) * COLUMNA, alto))
    }
    fila([{ desde: 4, hasta: 7, valor: titulo.toUpperCase(), negrita: true, tamano: 12, color: AZUL, centro: true }, { desde: 8, hasta: 8, valor: numero, negrita: true, tamano: 12, centro: true }], 0)
    fila([{ desde: 4, hasta: 5, valor: `DIRECCIÓN: ${this.taller.direccion}`, tamano: 8 }, { desde: 6, hasta: 8, valor: `TELÉFONO: ${this.taller.telefono}`, tamano: 8 }], alto)
    fila([{ desde: 4, hasta: 8, valor: this.taller.nombre, negrita: true }], alto * 2)
    this.y = y + alto * 3
    this.pares(filas)
  }

  titulo(texto: string) {
    this.fila([{ desde: 1, hasta: 8, valor: texto.toUpperCase(), negrita: true, fondo: true, centro: true }], 7)
  }

  pares(pares: [string, string][]) {
    for (let i = 0; i < pares.length; i += 2) {
      const [a, b] = [pares[i], pares[i + 1]]
      const celdas: Celda[] = [{ desde: 1, hasta: 2, valor: a[0].toUpperCase(), negrita: true, fondo: true, tamano: 8 }, { desde: 3, hasta: b ? 4 : 8, valor: a[1] }]
      if (b) celdas.push({ desde: 5, hasta: 6, valor: b[0].toUpperCase(), negrita: true, fondo: true, tamano: 8 }, { desde: 7, hasta: 8, valor: b[1] })
      this.fila(celdas, 7)
    }
  }

  texto(valor: string, lineasMinimas = 3) {
    this.fila([{ desde: 1, hasta: 8, valor }], lineasMinimas * 9 * MM_POR_PUNTO * INTERLINEA + RELLENO * 2)
  }

  async firmas(izquierda: FirmaPdf, derecha: FirmaPdf) {
    const altoFirma = 26
    this.asegurar(7 + altoFirma + 14)
    this.fila([{ desde: 1, hasta: 4, valor: izquierda.titulo.toUpperCase(), negrita: true, fondo: true, centro: true, tamano: 8 }, { desde: 5, hasta: 8, valor: derecha.titulo.toUpperCase(), negrita: true, fondo: true, centro: true, tamano: 8 }], 7)
    const y = this.y
    this.doc.setDrawColor(BORDE)
    this.doc.rect(MARGEN, y, COLUMNA * 4, altoFirma, 'S')
    this.doc.rect(MARGEN + COLUMNA * 4, y, COLUMNA * 4, altoFirma, 'S')
    for (const [firma, desde] of [[izquierda, 0], [derecha, 4]] as const) {
      const imagen = await imagenPng(firma.imagen, 600)
      if (!imagen) continue
      const [maxAncho, maxAlto] = [COLUMNA * 4 - 8, altoFirma - 4]
      const escala = Math.min(maxAncho / imagen.ancho, maxAlto / imagen.alto)
      const [ancho, alto] = [imagen.ancho * escala, imagen.alto * escala]
      this.doc.addImage(imagen.url, 'PNG', MARGEN + desde * COLUMNA + (COLUMNA * 4 - ancho) / 2, y + (altoFirma - alto) / 2, ancho, alto)
    }
    this.y += altoFirma
    this.fila([{ desde: 1, hasta: 4, valor: izquierda.texto, centro: true }, { desde: 5, hasta: 8, valor: derecha.texto, centro: true }], 7)
  }

  nota(valor: string) {
    this.fila([{ desde: 1, hasta: 8, valor, negrita: true, centro: true, tamano: 8 }], 10)
  }

  // Numera las páginas y descarga el archivo.
  guardar(nombre: string) {
    const paginas = this.doc.getNumberOfPages()
    for (let p = 1; p <= paginas; p++) {
      this.doc.setPage(p)
      this.doc.setFont('helvetica', 'normal')
      this.doc.setFontSize(8)
      this.doc.setTextColor('#5B6773')
      this.doc.text(`Página ${p} de ${paginas}`, 210 - MARGEN, 297 - 7, { align: 'right' })
    }
    this.doc.save(nombre)
  }
}

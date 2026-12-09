import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Revisión automática de la lista final de las reglas de contenido sobre todo el código de la interfaz.
const RAIZ = join(__dirname, '..', 'src')

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre)
    if (statSync(ruta).isDirectory()) return archivos(ruta)
    return /\.(ts|tsx|css)$/.test(nombre) ? [ruta] : []
  })
}

const PROHIBIDOS: { regla: string; patron: RegExp }[] = [
  { regla: 'Regla 2: flecha escrita como texto', patron: /->|[→←↑↓⇒»«]/u },
  { regla: 'Regla 3: punto medio o viñeta escrita', patron: /[·•]/u },
  { regla: 'Regla 4: referencia a historias de usuario', patron: /\bHU[_\s-]?\d|historia de usuario/iu },
  { regla: 'Regla 5: emoji o símbolo de croquis', patron: /[\p{Extended_Pictographic}✓✕✗☐☑●○☰▾]/u },
  { regla: 'Regla 1: lenguaje de IA', patron: /\b(inteligente|mágico|asistente virtual|con IA|smart|copiloto)\b/iu },
  { regla: 'Regla 6: texto de relleno', patron: /lorem ipsum|texto de ejemplo|próximamente|en construcción|funcionalidad no disponible/iu },
  { regla: 'Regla 6: marca de pendiente en el código', patron: /\b(TODO|FIXME)\b/u },
  { regla: 'Regla 7: nota técnica', patron: /['">]\s*(Prototipo|Demo|Simulado|Mock|Datos falsos)\s*['"<]/u },
  { regla: 'Regla 11: vocabulario de la interfaz', patron: /recepcionado|nueva recepción|hoja de vida|subcontratista/iu },
]

// Preferencia de redacción (23/11/2026): los textos de pantalla no llevan punto y coma, se parten en frases con punto.
const TEXTO_ENTRE_COMILLAS = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/gu

describe('textos sin punto y coma', () => {
  for (const ruta of archivos(RAIZ)) {
    if (!ruta.endsWith('.ts') && !ruta.endsWith('.tsx')) continue
    it(relative(RAIZ, ruta), () => {
      // Los comentarios pueden citar el texto de la especificación, así que no se revisan.
      const contenido = readFileSync(ruta, 'utf8')
        .split('\n')
        .filter((linea) => !linea.trim().startsWith('//'))
        .join('\n')
      const textos = (contenido.match(TEXTO_ENTRE_COMILLAS) ?? []).filter((t) => /[a-záéíóúñ]{3}[^;'"`]*;\s+\S/iu.test(t) && !/&[a-z#0-9]+;/u.test(t))
      expect(textos).toEqual([])
    })
  }
})

describe('reglas de contenido', () => {
  for (const ruta of archivos(RAIZ)) {
    it(relative(RAIZ, ruta), () => {
      const contenido = readFileSync(ruta, 'utf8')
      const encontrados = PROHIBIDOS.filter(({ patron }) => patron.test(contenido)).map(({ regla }) => regla)
      expect(encontrados).toEqual([])
    })
  }
})

// Guía, sección 2 (NAV-04): el regreso de una página interna es la flecha de la barra superior (componente Atras),
// nunca un enlace con flecha y nombre del origen en el cuerpo de la página.
describe('regreso de las páginas internas', () => {
  const EXCEPCIONES = ['InicioSesion.tsx', 'RecuperarContrasena.tsx', 'ContrasenaNueva.tsx', 'Atras.tsx', 'Marco.tsx']
  for (const ruta of archivos(join(RAIZ, 'paginas'))) {
    if (EXCEPCIONES.some((nombre) => ruta.endsWith(nombre))) continue
    it(relative(RAIZ, ruta), () => {
      const contenido = readFileSync(ruta, 'utf8')
      const enlaceConFlecha = /<Link\b[^>]*>\s*<ChevronLeft/u.test(contenido)
      expect(enlaceConFlecha, 'Use <Atras to texto /> en lugar de un enlace con ChevronLeft').toBe(false)
    })
  }
})

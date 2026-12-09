import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Estándar visual del 30/11/2026. Falla si una pantalla vuelve a elegir por su cuenta un tamaño, un peso, un color, una esquina,
// una sombra, un foco o una altura. La hoja del estándar está en la dirección visual del documento de metodología.
const RAIZ = join(__dirname, '..', 'src')

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre)
    if (statSync(ruta).isDirectory()) return archivos(ruta)
    return /\.(ts|tsx)$/.test(nombre) ? [ruta] : []
  })
}

// El inicio de sesión reproduce la imagen aprobada por el cliente: título grande, rótulo en mayúsculas y panel institucional.
const ACCESO = ['InicioSesion.tsx', 'RecuperarContrasena.tsx', 'ContrasenaNueva.tsx', 'PanelInstitucional.tsx']

interface Regla {
  nombre: string
  patron: RegExp
  excepto?: string[]
}

// Antes y después de una clase hay comilla, espacio o dos puntos.
const INICIO = '(?<=[\\s"\'`:])'
const FIN = '(?=[\\s"\'`!]|\\$\\{)'
const clase = (cuerpo: string) => new RegExp(`${INICIO}(?:${cuerpo})${FIN}`, 'u')

const REGLAS: Regla[] = [
  { nombre: 'Letra: solo los roles text-sm, text-base, text-lg, text-xl y titulo-pagina', patron: clase(String.raw`text-xs|text-3xl|text-4xl|text-\[\d[\d.]*(?:px|rem|em)\]`), excepto: ACCESO },
  { nombre: 'Peso: solo 400, font-medium y font-semibold', patron: clase('font-(?:thin|light|bold|extrabold|black)') },
  { nombre: 'Mayúsculas sostenidas: solo el título de grupo del menú (grupo-menu)', patron: clase('uppercase'), excepto: [...ACCESO, 'HistorialVehiculos.tsx'] },
  { nombre: 'Líneas: una sola (border-linea)', patron: /linea-suave/u },
  { nombre: 'Esquinas: rounded-lg, rounded-xl, rounded-full y rounded-sm dentro de un control', patron: clase('rounded|rounded-(?:xs|md|2xl|3xl)') },
  { nombre: 'Sombra: solo shadow-flota en lo que flota', patron: clase('shadow-(?:xs|sm|md|lg|xl|2xl)') },
  { nombre: 'Color: sin tonos escritos a mano', patron: /#[0-9a-fA-F]{6}\b/u, excepto: ['AreaFirma.tsx', 'PanelInstitucional.tsx', 'formatos.ts', 'prefactura.ts', 'pdf.ts', 'plantillas.ts', 'demo.ts', 'demo-compras.ts', 'archivos.ts'] },
  { nombre: 'Color: sin la paleta genérica', patron: clase(String.raw`(?:bg|text|border)-(?:gray|slate|zinc|neutral|stone|red|green|blue|amber|yellow|orange|sky|emerald)-\d+`) },
  { nombre: 'Foco: queda el anillo único de estilos.css', patron: /focus:outline-none|focus-visible:ring-|data-\[focus-visible\]:ring-/u },
  { nombre: 'Altura: 32 px y, solo en celular, 36 con "max-sm:". La zona táctil de 44 px la da estilos.css sin agrandar el control', patron: clase(String.raw`sm:(?:min-h|h|size)-8|(?:min-h|h|size)-9 sm:|tactil:[\w-]+`) },
  { nombre: 'Estados en texto plano, sin etiquetas de color', patron: /rounded-full[^"'`]*bg-exito-fondo|bg-exito-fondo[^"'`]*rounded-full/u },
]

describe('estándar visual', () => {
  for (const ruta of archivos(RAIZ)) {
    it(relative(RAIZ, ruta), () => {
      // Los comentarios pueden nombrar lo que ya no se usa.
      const contenido = readFileSync(ruta, 'utf8')
        .split('\n')
        .filter((linea) => !linea.trim().startsWith('//') && !linea.trim().startsWith('{/*'))
        .join('\n')
      const incumple = REGLAS.filter(({ patron, excepto = [] }) => !excepto.some((nombre) => ruta.endsWith(nombre)) && patron.test(contenido)).map(
        ({ nombre, patron }) => `${nombre}. Encontrado: ${contenido.match(patron)?.[0]}`,
      )
      expect(incumple).toEqual([])
    })
  }
})

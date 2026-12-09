// Formatos de la regla 9 de contenido (propuesta por confirmar con el cliente).

const MINUTO = 60_000
const HORA = 60 * MINUTO
const DIA = 24 * HORA

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, '0')
}

export function fecha(iso: string): string {
  const d = new Date(iso)
  return `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`
}

export function hora(iso: string): string {
  const d = new Date(iso)
  const horas = d.getHours()
  const sufijo = horas < 12 ? 'a. m.' : 'p. m.'
  const horas12 = horas % 12 === 0 ? 12 : horas % 12
  return `${horas12}:${dosDigitos(d.getMinutes())} ${sufijo}`
}

export function fechaHora(iso: string): string {
  return `${fecha(iso)} ${hora(iso)}`
}

const enteros = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

export function numero(valor: number): string {
  return enteros.format(valor)
}

export function moneda(valor: number): string {
  const texto = `$ ${enteros.format(Math.abs(valor))}`
  return valor < 0 ? `-${texto}` : texto
}

const unDecimal = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function monedaAbreviada(valor: number): string {
  const texto = `$ ${unDecimal.format(Math.abs(valor) / 1_000_000)} M`
  return valor < 0 ? `-${texto}` : texto
}

export function kilometraje(valor: number): string {
  return `${enteros.format(valor)} km`
}

export function duracion(milisegundos: number): string {
  const total = Math.max(0, milisegundos)
  if (total < HORA) return `${Math.max(1, Math.floor(total / MINUTO))} min`
  if (total < DIA) {
    const horas = Math.floor(total / HORA)
    const minutos = Math.floor((total % HORA) / MINUTO)
    return minutos > 0 ? `${horas} h ${minutos} min` : `${horas} h`
  }
  const dias = Math.floor(total / DIA)
  const horas = Math.floor((total % DIA) / HORA)
  return horas > 0 ? `${dias} d ${horas} h` : `${dias} d`
}

export function duracionDesdeHoras(horas: number): string {
  return duracion(horas * HORA)
}

// BAN-06: "P-" seguido de 6 dígitos.
export function nombreCompleto(persona: { nombres: string; apellidos: string }): string {
  return `${persona.nombres} ${persona.apellidos}`
}

export function iniciales(persona: { nombres: string; apellidos: string }): string {
  return `${persona.nombres.charAt(0)}${persona.apellidos.charAt(0)}`.toUpperCase()
}

// Fecha del día en formato de campo de fecha (aaaa-mm-dd), en la hora local.
export function hoyLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Horas de uso de los vehículos con horómetro (REC-04): "4.812 horas".
export function horasDeUso(valor: number): string {
  return `${numero(valor)} ${valor === 1 ? 'hora' : 'horas'}`
}

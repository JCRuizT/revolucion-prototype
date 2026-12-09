import { describe, expect, it } from 'vitest'
import { duracion, fecha, hora, kilometraje, moneda, monedaAbreviada } from '../src/utiles/formato'

const HORA = 3_600_000

describe('formatos de la regla 9', () => {
  it('fecha día/mes/año', () => {
    expect(fecha(new Date(2026, 10, 4, 9, 5).toISOString())).toBe('04/11/2026')
  })

  it('hora de 12 horas con a. m. y p. m.', () => {
    expect(hora(new Date(2026, 10, 14, 14, 35).toISOString())).toBe('2:35 p. m.')
    expect(hora(new Date(2026, 10, 14, 0, 5).toISOString())).toBe('12:05 a. m.')
    expect(hora(new Date(2026, 10, 14, 12, 0).toISOString())).toBe('12:00 p. m.')
  })

  it('moneda con signo, espacio y punto de miles', () => {
    expect(moneda(1_250_000)).toBe('$ 1.250.000')
    expect(moneda(-3_400_000)).toBe('-$ 3.400.000')
  })

  it('moneda abreviada en millones con coma decimal', () => {
    expect(monedaAbreviada(51_100_000)).toBe('$ 51,1 M')
  })

  it('kilometraje con punto de miles', () => {
    expect(kilometraje(84_210)).toBe('84.210 km')
  })

  it('duración en minutos, horas y días', () => {
    expect(duracion(25 * 60_000)).toBe('25 min')
    expect(duracion(70 * 60_000)).toBe('1 h 10 min')
    expect(duracion(6 * HORA)).toBe('6 h')
    expect(duracion(99 * HORA)).toBe('4 d 3 h')
    expect(duracion(48 * HORA)).toBe('2 d')
  })

})

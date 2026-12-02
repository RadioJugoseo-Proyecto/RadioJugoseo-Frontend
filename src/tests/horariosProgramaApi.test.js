import { describe, expect, it } from 'vitest'
import { obtenerHorarios, validarHorarios, ordenarHorarios, resumirHorarios, generarSlug } from '../utils/horariosProgramaApi.js'
const lunes = { diaSemana: 'MONDAY', horaInicio: '22:00', horaFin: '01:00' }
const martes = { ...lunes, diaSemana: 'TUESDAY' }

describe('Horarios administrativos de programas', () => {
  it('conserva los horarios múltiples existentes', () => {
    expect(obtenerHorarios({ horarios: [lunes, martes] })).toEqual([lunes, martes])
  })
  it('acepta el horario que cruza medianoche', () => expect(validarHorarios([lunes])).toBe(''))
  it('rechaza horas iguales', () => expect(validarHorarios([{ ...lunes, horaFin: lunes.horaInicio }])).not.toBe(''))
  it('rechaza horarios duplicados', () => expect(validarHorarios([lunes, lunes])).not.toBe(''))
  it('rechaza una lista vacía', () => expect(validarHorarios([])).not.toBe(''))
  it('ordena por día y muestra todos los horarios', () => {
    expect(ordenarHorarios([martes, lunes])).toEqual([lunes, martes])
    expect(resumirHorarios([martes, lunes])).toContain('Lunes y Martes')
  })
  it('genera un slug válido a partir del nombre', () => expect(generarSlug('Música en vivo!')).toBe('musica-en-vivo'))
})

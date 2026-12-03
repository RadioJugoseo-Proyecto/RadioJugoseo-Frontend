export const diasSemana = [
  { valor: 'MONDAY', nombre: 'Lunes' },
  { valor: 'TUESDAY', nombre: 'Martes' },
  { valor: 'WEDNESDAY', nombre: 'Miércoles' },
  { valor: 'THURSDAY', nombre: 'Jueves' },
  { valor: 'FRIDAY', nombre: 'Viernes' },
  { valor: 'SATURDAY', nombre: 'Sábado' },
  { valor: 'SUNDAY', nombre: 'Domingo' },
]

export function mostrarHora(hora) {
  return hora?.slice(0, 5) || ''
}

export function obtenerHorarios(programa) {
  const horarios = programa?.horarios?.length
    ? programa.horarios
    : programa?.diaSemana
      ? [programa]
      : []
  return horarios.map(h => ({ diaSemana: h.diaSemana,
    horaInicio: mostrarHora(h.horaInicio), horaFin: mostrarHora(h.horaFin) }))
}

export function validarHorarios(horarios) {
  if (!horarios.length || horarios.length > 50) return 'Ingresa entre 1 y 50 horarios.'
  const claves = new Set()
  for (const h of horarios) {
    if (!diasSemana.some(d => d.valor === h.diaSemana) ||
        !h.horaInicio || !h.horaFin || h.horaInicio === h.horaFin) {
      return 'Completa cada horario con horas de inicio y término diferentes.'
    }
    const clave = `${h.diaSemana}|${h.horaInicio}`
    if (claves.has(clave)) return 'No puedes repetir un día con la misma hora de inicio.'
    claves.add(clave)
  }
  return ''
}

export function ordenarHorarios(horarios) {
  return [...horarios].sort((a,b) => diasSemana.findIndex(d => d.valor === a.diaSemana) -
    diasSemana.findIndex(d => d.valor === b.diaSemana) || a.horaInicio.localeCompare(b.horaInicio))
}

export function resumirHorarios(horarios) {
  const grupos = new Map()
  for (const h of ordenarHorarios(horarios)) {
    const clave = `${h.horaInicio} a ${h.horaFin}`
    if (!grupos.has(clave)) grupos.set(clave, [])
    grupos.get(clave).push(h.diaSemana)
  }
  return Array.from(grupos, ([horas, dias]) => {
    const indices = dias.map(d => diasSemana.findIndex(x => x.valor === d))
    const nombres = dias.map(d => diasSemana.find(x => x.valor === d).nombre)
    const consecutivos = indices.every((n,i) => i === 0 || n === indices[i-1]+1)
    const texto = dias.length === 7 ? 'Todos los días' : consecutivos && dias.length > 2
      ? `${nombres[0]} a ${nombres.at(-1).toLowerCase()}` : nombres.join(' y ')
    return `${texto} · ${horas} hrs`
  }).join('; ')
}

export function generarSlug(nombre) {
  return nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

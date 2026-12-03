import { solicitarApi } from './api.js'

// La API es la fuente única de información para las fichas públicas.
export async function obtenerProgramasPublicos() {
  const respuesta = await solicitarApi('/api/v1/programas')

  if (!Array.isArray(respuesta)) {
    throw new Error('La respuesta del catálogo de programas no es válida.')
  }

  return respuesta.filter((programa) => programa.activo !== false)
}

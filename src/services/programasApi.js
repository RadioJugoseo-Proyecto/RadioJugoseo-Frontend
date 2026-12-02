import { solicitarApi } from './api.js'

const RUTA_PROGRAMAS = '/api/v1/programas'
const RUTA_TRANSMISIONES = '/api/v1/transmisiones'

// Obtener todos los programas registrados en MySQL.
export async function listarProgramasApi() {
  return solicitarApi(RUTA_PROGRAMAS)
}

// Obtener un programa por su ID.
export async function obtenerProgramaApi(id) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`)
}

// Crear un programa (solo Administrador).
export async function crearProgramaApi(datos) {
  return solicitarApi(RUTA_PROGRAMAS, {
    metodo: 'POST',
    datos,
  })
}

// Actualizar un programa (solo Administrador).
export async function actualizarProgramaApi(id, datos) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`, {
    metodo: 'PUT',
    datos,
  })
}

// Eliminar un programa (solo Administrador).
export async function eliminarProgramaApi(id) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`, {
    metodo: 'DELETE',
  })
}

// Consultar las transmisiones simuladas.
export async function listarTransmisionesApi(estado = null) {
  const ruta = estado
    ? `${RUTA_TRANSMISIONES}?estado=${encodeURIComponent(estado)}`
    : RUTA_TRANSMISIONES

  return solicitarApi(ruta)
}

// Iniciar una transmisión simulada.
export async function iniciarTransmisionApi(programaId) {
  return solicitarApi(
    `${RUTA_PROGRAMAS}/${programaId}/transmisiones`,
    { metodo: 'POST' },
  )
}

// Finalizar una transmisión simulada.
export async function finalizarTransmisionApi(transmisionId) {
  return solicitarApi(
    `${RUTA_TRANSMISIONES}/${transmisionId}/finalizar`,
    { metodo: 'POST' },
  )
}

import { solicitarApi } from './api.js'

const RUTA_PROGRAMAS = '/api/v1/programas'
const RUTA_TRANSMISIONES = '/api/v1/transmisiones'

export async function listarProgramasApi() {
  return solicitarApi(RUTA_PROGRAMAS)
}

export async function obtenerProgramaApi(id) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`)
}

export async function crearProgramaApi(datos) {
  return solicitarApi(RUTA_PROGRAMAS, { metodo: 'POST', datos })
}

export async function actualizarProgramaApi(id, datos) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`, { metodo: 'PUT', datos })
}

export async function actualizarContenidoApi(id, datos) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}/contenido`, {
    metodo: 'PUT',
    datos,
  })
}

export async function eliminarProgramaApi(id) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${id}`, { metodo: 'DELETE' })
}

export async function listarTransmisionesApi(estado = null) {
  const ruta = estado
    ? `${RUTA_TRANSMISIONES}?estado=${encodeURIComponent(estado)}`
    : RUTA_TRANSMISIONES
  return solicitarApi(ruta)
}

export async function iniciarTransmisionApi(programaId) {
  return solicitarApi(`${RUTA_PROGRAMAS}/${programaId}/transmisiones`, {
    metodo: 'POST',
  })
}

export async function finalizarTransmisionApi(transmisionId) {
  return solicitarApi(`${RUTA_TRANSMISIONES}/${transmisionId}/finalizar`, {
    metodo: 'POST',
  })
}

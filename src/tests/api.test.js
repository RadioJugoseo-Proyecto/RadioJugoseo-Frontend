import { beforeEach, describe, expect, it, vi } from 'vitest'
import { solicitarApi } from '../services/api.js'

const CLAVE = 'jugoseoUsuario'
const ruta = '/api/v1/carrito'
const base = import.meta.env.VITE_API_URL || 'http://localhost:8080'
const sesion = {
  origen: 'api', cuentaId: 7, correo: 'cliente@example.com', rol: 'Cliente',
  token: 'acceso-prueba', tokenRenovacion: 'renovacion-prueba',
}
const renovada = {
  id: 7, correo: 'CLIENTE@example.com', rol: 'Cliente',
  token: 'nuevo-acceso', tokenRenovacion: 'nueva-renovacion',
}
function respuesta(status, contenido) {
  return { status, ok: status >= 200 && status < 300,
    json: async () => contenido }
}
function guardar(s = sesion) { sessionStorage.setItem(CLAVE, JSON.stringify(s)) }
let fetchMock
beforeEach(() => {
  sessionStorage.clear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

describe('solicitarApi: HTTP y sesion', () => {
  it('consulta sin token cuando no existe sesion', async () => {
    fetchMock.mockResolvedValue(respuesta(200, [1]))
    expect(await solicitarApi(ruta)).toEqual([1])
    expect(fetchMock).toHaveBeenCalledWith(base + ruta, { method: 'GET', headers: {} })
  })
  it('envia JSON y el JWT de la sesion', async () => {
    guardar()
    const datos = { productoId: 2, cantidad: 1 }
    fetchMock.mockResolvedValue(respuesta(201, datos))
    expect(await solicitarApi(ruta + '/items', { metodo: 'POST', datos })).toEqual(datos)
    expect(fetchMock).toHaveBeenCalledWith(base + ruta + '/items', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer acceso-prueba' }, body: JSON.stringify(datos),
    })
  })
  it('usa el token explicito sin renovar una sesion distinta', async () => {
    guardar()
    fetchMock.mockResolvedValue(respuesta(401, { mensaje: 'Token invalido' }))
    await expect(solicitarApi(ruta, { token: 'otro' })).rejects.toThrow('Token invalido')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer otro')
  })
  it('no adjunta la sesion anterior ni renueva al iniciar sesion', async () => {
    guardar()
    fetchMock.mockResolvedValue(respuesta(401, { mensaje: 'Credenciales incorrectas' }))
    await expect(solicitarApi('/api/v1/auth/login', { metodo: 'POST', datos: {} })).rejects.toThrow('Credenciales incorrectas')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ 'Content-Type': 'application/json' })
  })
  it.each(['{malformado', JSON.stringify({ origen: 'local', token: 'x' }), JSON.stringify({ ...sesion, token: 3 }), JSON.stringify({ ...sesion, tokenRenovacion: null })])('ignora almacenamiento invalido: %s', async (valor) => {
    sessionStorage.setItem(CLAVE, valor)
    fetchMock.mockResolvedValue(respuesta(200, []))
    expect(await solicitarApi(ruta)).toEqual([])
    expect(fetchMock.mock.calls[0][1].headers).toEqual({})
  })
  it('informa un fallo de red', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'))
    await expect(solicitarApi(ruta)).rejects.toThrow('No se pudo conectar con el servidor.')
  })
  it('informa el mensaje de error del servidor', async () => {
    fetchMock.mockResolvedValue(respuesta(409, { mensaje: 'Stock insuficiente' }))
    await expect(solicitarApi(ruta)).rejects.toThrow('Stock insuficiente')
  })
  it('informa el estado HTTP si el cuerpo no contiene JSON', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => { throw new SyntaxError() } })
    await expect(solicitarApi(ruta)).rejects.toThrow('Error del servidor (500).')
  })
  it('acepta una respuesta 204 sin cuerpo', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: async () => { throw new SyntaxError() } })
    expect(await solicitarApi(ruta, { metodo: 'DELETE' })).toBeNull()
  })
  it('no intenta renovar un 401 sin sesion', async () => {
    fetchMock.mockResolvedValue(respuesta(401, null))
    await expect(solicitarApi(ruta)).rejects.toThrow('Error del servidor (401).')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('renueva el JWT, conserva la identidad y reintenta una sola vez', async () => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null))
      .mockResolvedValueOnce(respuesta(200, renovada))
      .mockResolvedValueOnce(respuesta(200, { items: [] }))
    expect(await solicitarApi(ruta)).toEqual({ items: [] })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock).toHaveBeenNthCalledWith(2, base + '/api/v1/auth/renovar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tokenRenovacion: sesion.tokenRenovacion }),
    })
    expect(fetchMock).toHaveBeenNthCalledWith(3, base + ruta, { method: 'GET', headers: { Authorization: 'Bearer nuevo-acceso' } })
    expect(JSON.parse(sessionStorage.getItem(CLAVE))).toEqual({ ...sesion, token: 'nuevo-acceso', tokenRenovacion: 'nueva-renovacion' })
  })
  it('conserva el token de renovacion si el servidor no emite otro', async () => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null))
      .mockResolvedValueOnce(respuesta(200, { ...renovada, tokenRenovacion: undefined }))
      .mockResolvedValueOnce(respuesta(200, []))
    await solicitarApi(ruta)
    expect(JSON.parse(sessionStorage.getItem(CLAVE)).tokenRenovacion).toBe(sesion.tokenRenovacion)
  })
  it.each([401, 403])('elimina la sesion si la renovacion responde %i', async (status) => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null)).mockResolvedValueOnce(respuesta(status, null))
    await expect(solicitarApi(ruta)).rejects.toThrow('Tu sesión expiró')
    expect(sessionStorage.getItem(CLAVE)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it.each([[{ mensaje: 'Servicio temporalmente caido' }, 'Servicio temporalmente caido'], [null, 'No se pudo renovar la sesión (500).']])('informa el fallo de renovacion sin borrar la sesion', async (cuerpo, mensaje) => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null)).mockResolvedValueOnce(respuesta(500, cuerpo))
    await expect(solicitarApi(ruta)).rejects.toThrow(mensaje)
    expect(JSON.parse(sessionStorage.getItem(CLAVE))).toEqual(sesion)
  })
  it.each([null, { ...renovada, token: 123 }, { ...renovada, token: ' ' }, { ...renovada, id: 8 }, { ...renovada, correo: 'otro@example.com' }, { ...renovada, rol: 'Administrador' }])('rechaza una renovacion invalida o de otra identidad: %j', async (cuerpo) => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null)).mockResolvedValueOnce(respuesta(200, cuerpo))
    await expect(solicitarApi(ruta)).rejects.toThrow('No se pudo validar la renovación de la sesión.')
    expect(sessionStorage.getItem(CLAVE)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('no restaura una sesion cerrada durante la renovacion', async () => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null)).mockImplementationOnce(async () => {
      sessionStorage.removeItem(CLAVE)
      return respuesta(200, renovada)
    })
    await expect(solicitarApi(ruta)).rejects.toThrow('La sesión cambió')
    expect(sessionStorage.getItem(CLAVE)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('no sobreescribe una sesion que cambio durante la renovacion', async () => {
    guardar()
    const otra = { ...sesion, token: 'otro-acceso' }
    fetchMock.mockResolvedValueOnce(respuesta(401, null)).mockImplementationOnce(async () => {
      guardar(otra)
      return respuesta(200, renovada)
    })
    await expect(solicitarApi(ruta)).rejects.toThrow('La sesión cambió')
    expect(JSON.parse(sessionStorage.getItem(CLAVE))).toEqual(otra)
  })
  it('no entra en un ciclo de renovaciones si el reintento falla', async () => {
    guardar()
    fetchMock.mockResolvedValueOnce(respuesta(401, null))
      .mockResolvedValueOnce(respuesta(200, renovada)).mockResolvedValueOnce(respuesta(401, null))
    await expect(solicitarApi(ruta)).rejects.toThrow('Error del servidor (401).')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

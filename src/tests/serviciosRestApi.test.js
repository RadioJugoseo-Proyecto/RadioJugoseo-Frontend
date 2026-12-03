import { beforeEach, describe, expect, it, vi } from 'vitest'
import { solicitarApi } from '../services/api.js'
import * as programas from '../services/programasApi.js'
import * as usuarios from '../services/usuariosApi.js'
import { obtenerProgramasPublicos } from '../services/catalogoPublicoApi.js'

vi.mock('../services/api.js', () => ({ solicitarApi: vi.fn() }))
beforeEach(() => vi.mocked(solicitarApi).mockReset())

describe('servicios de programas y transmisiones', () => {
  const datos = { nombre: 'Programa de prueba' }
  it.each([
    ['listar programas', () => programas.listarProgramasApi(), ['/api/v1/programas']],
    ['obtener programa', () => programas.obtenerProgramaApi(2), ['/api/v1/programas/2']],
    ['crear programa', () => programas.crearProgramaApi(datos), ['/api/v1/programas', { metodo: 'POST', datos }]],
    ['actualizar programa', () => programas.actualizarProgramaApi(2, datos), ['/api/v1/programas/2', { metodo: 'PUT', datos }]],
    ['actualizar contenido', () => programas.actualizarContenidoApi(2, datos), ['/api/v1/programas/2/contenido', { metodo: 'PUT', datos }]],
    ['eliminar programa', () => programas.eliminarProgramaApi(2), ['/api/v1/programas/2', { metodo: 'DELETE' }]],
    ['listar transmisiones', () => programas.listarTransmisionesApi(), ['/api/v1/transmisiones']],
    ['filtrar transmisiones', () => programas.listarTransmisionesApi('EN_VIVO'), ['/api/v1/transmisiones?estado=EN_VIVO']],
    ['codificar filtro', () => programas.listarTransmisionesApi('A & B'), ['/api/v1/transmisiones?estado=A%20%26%20B']],
    ['iniciar transmision', () => programas.iniciarTransmisionApi(2), ['/api/v1/programas/2/transmisiones', { metodo: 'POST' }]],
    ['finalizar transmision', () => programas.finalizarTransmisionApi(4), ['/api/v1/transmisiones/4/finalizar', { metodo: 'POST' }]],
  ])('%s', async (_, ejecutar, argumentos) => {
    const resultado = { id: 2 }
    solicitarApi.mockResolvedValue(resultado)
    expect(await ejecutar()).toEqual(resultado)
    expect(solicitarApi).toHaveBeenCalledWith(...argumentos)
  })
  it('propaga el error de la API', async () => {
    solicitarApi.mockImplementationOnce(() => { throw new Error('No autorizado') })
    await expect(programas.eliminarProgramaApi(2)).rejects.toThrow('No autorizado')
  })
})

describe('catalogo publico de programas', () => {
  it('devuelve solo programas que no estan desactivados', async () => {
    const activos = [{ id: 1, activo: true }, { id: 3 }]
    solicitarApi.mockResolvedValue([activos[0], { id: 2, activo: false }, activos[1]])
    expect(await obtenerProgramasPublicos()).toEqual(activos)
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/programas')
  })
  it('acepta un catalogo vacio', async () => {
    solicitarApi.mockResolvedValue([])
    expect(await obtenerProgramasPublicos()).toEqual([])
  })
  it.each([null, { id: 1 }])('rechaza un catalogo que no es un arreglo', async (valor) => {
    solicitarApi.mockResolvedValue(valor)
    await expect(obtenerProgramasPublicos()).rejects.toThrow('La respuesta del catálogo de programas no es válida.')
  })
  it('propaga fallas de conexion sin recuperar datos locales', async () => {
    solicitarApi.mockImplementationOnce(() => { throw new Error('Sin conexion') })
    await expect(obtenerProgramasPublicos()).rejects.toThrow('Sin conexion')
  })
})

describe('servicio de usuarios', () => {
  it('lista usuarios', async () => {
    solicitarApi.mockResolvedValue([{ id: 1 }])
    expect(await usuarios.listarUsuariosApi()).toEqual([{ id: 1 }])
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/usuarios')
  })
  it('normaliza los campos al crear una cuenta interna', async () => {
    solicitarApi.mockResolvedValue({ id: 2 })
    expect(await usuarios.crearUsuarioInternoApi({ nombre: ' Ana ', apellido: ' Perez ', correo: ' ANA@example.com ', password: 'prueba', rol: 'Locutor', extra: true })).toEqual({ id: 2 })
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/usuarios', { metodo: 'POST', datos: { nombre: 'Ana', apellido: 'Perez', correo: 'ana@example.com', password: 'prueba', rol: 'Locutor' } })
  })
  it.each([['Cliente', 'Oyente', 'Oyente', ''], ['Locutor', 'Oyente', null, 'nueva']])('actualiza los campos correspondientes al rol %s', async (rol, tipo, tipoEsperado, password) => {
    solicitarApi.mockResolvedValue({ id: 2 })
    await usuarios.actualizarUsuarioApi(2, { nombre: ' Ana ', apellido: ' Perez ', rol, tipo, password })
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/usuarios/2', { metodo: 'PUT', datos: { nombre: 'Ana', apellido: 'Perez', rol, tipo: tipoEsperado, password } })
  })
  it('elimina usuarios', async () => {
    solicitarApi.mockResolvedValue(null)
    expect(await usuarios.eliminarUsuarioApi(2)).toBeNull()
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/usuarios/2', { metodo: 'DELETE' })
  })
  it('propaga errores de permisos', async () => {
    solicitarApi.mockImplementationOnce(() => { throw new Error('Prohibido') })
    await expect(usuarios.listarUsuariosApi()).rejects.toThrow('Prohibido')
  })
})

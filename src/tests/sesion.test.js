import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eliminarSesion, leerSesion } from '../data/sesion.js'

const CLAVE = 'jugoseoUsuario'
const base = {
  origen: 'api', usuario: 'Ana Pérez', correo: 'ana@gmail.com',
  rol: 'Cliente', cuentaId: 12, token: 'access-prueba',
  tokenRenovacion: 'refresh-prueba', tipo: null,
}
function guardar(cambios = {}) {
  sessionStorage.setItem(CLAVE, JSON.stringify({ ...base, ...cambios }))
}
function comprobarRechazo() {
  expect(leerSesion()).toBeNull()
  expect(sessionStorage.getItem(CLAVE)).toBeNull()
}

describe('sesión exclusivamente REST', () => {
  beforeEach(() => sessionStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('devuelve null cuando no hay sesión', () => expect(leerSesion()).toBeNull())
  it('normaliza nombre y correo de una sesión API y conserva el tipo', () => {
    guardar({ usuario: ' Ana Pérez ', correo: ' ANA@GMAIL.COM ', tipo: 'Radioescucha Oficial' })
    expect(leerSesion()).toEqual({ ...base, tipo: 'Radioescucha Oficial' })
    expect(leerSesion()).toEqual({ ...base, tipo: 'Radioescucha Oficial' })
  })
  it.each([
    ['Cliente', 'ana@gmail.com'],
    ['Locutor', 'locutor@jugoseo.com'],
    ['Administrador', 'admin@jugoseo.com'],
  ])('conserva una sesión API de %s', (rol, correo) => {
    guardar({ rol, correo, tipo: undefined })
    expect(leerSesion()).toEqual({ ...base, rol, correo })
  })
  it('rechaza la antigua sesión de administrador de demostración', () => {
    sessionStorage.setItem(CLAVE, JSON.stringify({ correo: 'admin@jugoseo.com', rol: 'Administrador' }))
    comprobarRechazo()
  })
  it('rechaza incluso una sesión completa cuyo origen no sea API', () => {
    guardar({ origen: 'local' })
    comprobarRechazo()
  })
  it.each([
    ['rol desconocido', { rol: 'Vendedor' }],
    ['correo incompatible', { correo: 'ana@jugoseo.com' }],
    ['correo ausente', { correo: undefined }],
    ['usuario no textual', { usuario: 5 }],
    ['usuario vacío', { usuario: ' ' }],
    ['identificador textual', { cuentaId: '12' }],
    ['identificador cero', { cuentaId: 0 }],
    ['identificador decimal', { cuentaId: 1.5 }],
    ['token ausente', { token: undefined }],
    ['token vacío', { token: ' ' }],
    ['renovación ausente', { tokenRenovacion: undefined }],
    ['renovación vacía', { tokenRenovacion: ' ' }],
  ])('rechaza %s', (_, cambios) => {
    guardar(cambios)
    comprobarRechazo()
  })
  it('rechaza JSON null', () => {
    sessionStorage.setItem(CLAVE, 'null')
    comprobarRechazo()
  })
  it('rechaza JSON inválido', () => {
    sessionStorage.setItem(CLAVE, '{invalido')
    comprobarRechazo()
  })
  it('elimina exclusivamente la clave de sesión', () => {
    guardar()
    sessionStorage.setItem('otraClave', 'conservar')
    expect(eliminarSesion()).toBe(true)
    expect(sessionStorage.getItem(CLAVE)).toBeNull()
    expect(sessionStorage.getItem('otraClave')).toBe('conservar')
  })
  it('devuelve false si el almacenamiento impide cerrar sesión', () => {
    guardar()
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(eliminarSesion()).toBe(false)
    expect(sessionStorage.getItem(CLAVE)).not.toBeNull()
  })
  it('rechaza la sesión si falla la lectura de almacenamiento', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(leerSesion()).toBeNull()
  })
})

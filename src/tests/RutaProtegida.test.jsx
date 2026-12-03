import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useOutletContext } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RutaProtegida from '../components/RutaProtegida.jsx'
import { solicitarApi } from '../services/api.js'

const CLAVE = 'jugoseoUsuario'
const sesion = {
  origen: 'api', usuario: 'Ana Pérez', correo: 'ana@gmail.com',
  rol: 'Cliente', cuentaId: 12, token: 'access-prueba', tokenRenovacion: 'refresh-prueba',
}
function guardar() { sessionStorage.setItem(CLAVE, JSON.stringify(sesion)) }
function Contenido() {
  const { sesion } = useOutletContext()
  return <h1>Contenido protegido: {sesion.usuario}</h1>
}
function montar() {
  return render(<MemoryRouter initialEntries={['/privado']}>
    <Routes>
      <Route path="/" element={<h1>Portada de prueba</h1>} />
      <Route element={<RutaProtegida />}>
        <Route path="/privado" element={<Contenido />} />
      </Route>
    </Routes>
  </MemoryRouter>)
}
const protegido = 'Contenido protegido: Ana Pérez'
async function portada() {
  expect(await screen.findByRole('heading', { name: 'Portada de prueba' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: protegido })).not.toBeInTheDocument()
}

describe('RutaProtegida con sesión API real en almacenamiento', () => {
  beforeEach(() => sessionStorage.clear())
  it('redirige cuando falta la sesión', async () => { montar(); await portada() })
  it('rechaza las sesiones de demostración', async () => {
    sessionStorage.setItem(CLAVE, JSON.stringify({ rol: 'Administrador', correo: 'admin@jugoseo.com' }))
    montar(); await portada()
  })
  it('entrega la sesión y la conserva al volver a montar la ruta', () => {
    guardar()
    const vista = montar()
    expect(screen.getByRole('heading', { name: protegido })).toBeInTheDocument()
    vista.unmount()
    montar()
    expect(screen.getByRole('heading', { name: protegido })).toBeInTheDocument()
  })
  it('revisa la sesión al recuperar el foco', async () => {
    guardar(); montar(); sessionStorage.removeItem(CLAVE)
    fireEvent(window, new Event('focus'))
    await portada()
  })
  it('ignora claves ajenas y reacciona a la eliminación de la sesión', async () => {
    guardar(); montar(); sessionStorage.removeItem(CLAVE)
    fireEvent(window, new StorageEvent('storage', { key: 'otraClave' }))
    expect(screen.getByRole('heading', { name: protegido })).toBeInTheDocument()
    fireEvent(window, new StorageEvent('storage', { key: CLAVE }))
    await portada()
  })
  it('reacciona cuando se limpia el almacenamiento', async () => {
    guardar(); montar(); sessionStorage.clear()
    fireEvent(window, new StorageEvent('storage', { key: null }))
    await portada()
  })
  it('redirige inmediatamente si el servidor rechaza la renovación', async () => {
    guardar(); montar()
    const respuesta401 = () => ({ status: 401, ok: false, json: async () => ({}) })
    const fetchMock = vi.fn().mockResolvedValueOnce(respuesta401()).mockResolvedValueOnce(respuesta401())
    vi.stubGlobal('fetch', fetchMock)
    await act(async () => {
      await expect(solicitarApi('/api/v1/carrito')).rejects.toThrow('Tu sesión expiró')
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(sessionStorage.getItem(CLAVE)).toBeNull()
    await portada()
  })
})

import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import PanelLocutorApi from '../components/PanelLocutorApi.jsx'
import {
  listarProgramasApi,
  listarTransmisionesApi,
  actualizarContenidoApi,
  iniciarTransmisionApi,
  finalizarTransmisionApi,
} from '../services/programasApi.js'

vi.mock('../services/programasApi.js', () => ({
  listarProgramasApi: vi.fn(),
  listarTransmisionesApi: vi.fn(),
  actualizarContenidoApi: vi.fn(),
  iniciarTransmisionApi: vi.fn(),
  finalizarTransmisionApi: vi.fn(),
}))

const programas = [
  {
    id: 11, slug: 'dando-jugo', nombre: 'Dando Jugo',
    locutorId: 2, descripcion: 'Descripción original', imagen: 'DandoJugo.png',
    horarioDetalle: 'Lunes a viernes · 20:00 a 22:00 hrs',
    parrafos: ['Primer párrafo', 'Segundo párrafo'],
    caracteristicas: ['Saludo al aire'], activo: true,
  },
  {
    id: 12, slug: 'krrete-radial', nombre: 'Krrete Radial',
    locutorId: 3, descripcion: 'Otro programa', imagen: 'carreteRadial.png',
    horarioDetalle: 'Lunes a viernes · 17:00 a 19:00 hrs',
    parrafos: [], caracteristicas: [], activo: true,
  },
]

function montar(rol = 'Locutor', cuentaId = 2) {
  render(
    <MemoryRouter initialEntries={['/app/locutor']}>
      <Routes>
        <Route element={<Outlet context={{ sesion: { rol, cuentaId } }} />}>
          <Route path="/app/locutor" element={<PanelLocutorApi />} />
        </Route>
        <Route path="/app/programas/:id" element={<p>Detalle público</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PanelLocutorApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarProgramasApi.mockResolvedValue(programas)
    listarTransmisionesApi.mockResolvedValue([])
    actualizarContenidoApi.mockImplementation(async (_id, datos) => ({ ...programas[0], ...datos }))
    iniciarTransmisionApi.mockResolvedValue({
      id: 55, programaId: 11, programaNombre: 'Dando Jugo',
      estado: 'EN_VIVO', oyentesActuales: 50, progresoPorcentaje: 0,
    })
    finalizarTransmisionApi.mockResolvedValue({ estado: 'FINALIZADA', id: 55 })
  })

  it('muestra exclusivamente los programas asignados al locutor', async () => {
    montar()
    expect(await screen.findByRole('heading', { name: 'Dando Jugo' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Krrete Radial' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', '/app/programas/dando-jugo')
  })

  it('muestra un mensaje cuando el locutor no tiene programas asignados', async () => {
    montar('Locutor', 99)
    expect(await screen.findByText(/No tienes programas asignados/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salir al aire' })).not.toBeInTheDocument()
  })

  it('permite iniciar y finalizar una emisión por la API', async () => {
    const usuario = userEvent.setup()
    montar()
    await usuario.click(await screen.findByRole('button', { name: 'Salir al aire' }))
    await waitFor(() => expect(iniciarTransmisionApi).toHaveBeenCalledWith(11))
    const finalizar = await screen.findByRole('button', { name: 'Finalizar emisión' })
    await usuario.click(finalizar)
    await waitFor(() => expect(finalizarTransmisionApi).toHaveBeenCalledWith(55))
    expect(await screen.findByRole('button', { name: 'Salir al aire' })).toBeInTheDocument()
  })

  it('solo envía los campos editoriales al actualizar el contenido', async () => {
    const usuario = userEvent.setup()
    montar()
    await usuario.click(await screen.findByRole('button', { name: 'Editar contenido' }))
    const modal = screen.getByRole('dialog')
    expect(within(modal).getByText(/El Administrador controla el nombre/)).toBeInTheDocument()
    await usuario.clear(within(modal).getByLabelText('Descripción del catálogo'))
    await usuario.type(within(modal).getByLabelText('Descripción del catálogo'), 'Nueva descripción')
    await usuario.click(within(modal).getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(actualizarContenidoApi).toHaveBeenCalledWith(11, {
      descripcion: 'Nueva descripción',
      imagen: 'DandoJugo.png',
      parrafos: ['Primer párrafo', 'Segundo párrafo'],
      caracteristicas: ['Saludo al aire'],
    }))
    expect(await screen.findByText('Contenido guardado correctamente.')).toBeInTheDocument()
  })

  it('el administrador puede ver todos los programas en este panel', async () => {
    montar('Administrador', 1)
    expect(await screen.findByRole('heading', { name: 'Dando Jugo' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Krrete Radial' })).toBeInTheDocument()
  })

  it('deshabilita los botones de emisión si falla la consulta inicial', async () => {
    listarTransmisionesApi.mockRejectedValue(new Error('Error de red'))
    montar()
    expect(await screen.findByRole('alert')).toHaveTextContent('Error de red')
    expect(screen.queryByRole('button', { name: 'Salir al aire' })).not.toBeInTheDocument()
  })
})

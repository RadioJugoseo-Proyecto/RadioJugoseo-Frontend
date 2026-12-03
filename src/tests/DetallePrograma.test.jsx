import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DetallePrograma from '../components/DetallePrograma.jsx'
import { obtenerProgramasPublicos } from '../services/catalogoPublicoApi.js'

vi.mock('../services/catalogoPublicoApi.js', () => ({
  obtenerProgramasPublicos: vi.fn(),
}))

const programasPrueba = [
  {
    id: 1, slug: 'programa-uno', nombre: 'Mañana de prueba',
    imagen: 'programa-uno.jpg', horarioDetalle: 'Lunes a viernes, 08:00 a 10:00',
    conductor: 'Ana Pérez', parrafos: ['Descripción del primer programa.'],
    caracteristicas: ['Conversación matinal'],
  },
  {
    id: 2, slug: 'programa-dos', nombre: 'Tarde de prueba',
    imagen: 'programa-dos.jpg', horarioDetalle: 'Lunes a viernes, 16:00 a 18:00',
    conductor: 'Pedro Soto',
    parrafos: ['Primer párrafo del segundo programa.', 'Segundo párrafo del segundo programa.'],
    caracteristicas: ['Selección musical', 'Participación de oyentes'],
  },
]

function montarDetalle(programaId = 'programa-dos') {
  return render(
    <MemoryRouter initialEntries={[`/app/programas/${programaId}`]}>
      <Routes>
        <Route path="/app/programas" element={<h1>Listado de programas de prueba</h1>} />
        <Route path="/app/programas/:programaId" element={<DetallePrograma />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('DetallePrograma conectado a API', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    obtenerProgramasPublicos.mockResolvedValue(programasPrueba)
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('muestra la ficha original completa identificada por slug', async () => {
    montarDetalle()
    const programa = programasPrueba[1]
    expect(await screen.findByRole('heading', { name: programa.nombre, level: 1 }))
      .toBeInTheDocument()
    expect(screen.getByRole('img', { name: programa.nombre }))
      .toHaveAttribute('src', `${import.meta.env.BASE_URL}img/${programa.imagen}`)
    expect(screen.getByText(programa.horarioDetalle)).toBeInTheDocument()
    expect(screen.getByText(`Con ${programa.conductor}`)).toBeInTheDocument()
    for (const parrafo of programa.parrafos) {
      expect(screen.getByText(parrafo)).toBeInTheDocument()
    }
    const lista = within(screen.getByRole('list'))
    expect(lista.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Selección musical')).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('también admite URL con ID numérico para enlaces antiguos', async () => {
    montarDetalle('2')
    expect(await screen.findByRole('heading', { name: 'Tarde de prueba' }))
      .toBeInTheDocument()
  })

  it('muestra ficha no encontrada para un slug inexistente', async () => {
    montarDetalle('no-existe')
    expect(await screen.findByRole('heading', { name: 'Programa no encontrado' }))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Volver a Programas/ }))
      .toHaveAttribute('href', '/app/programas')
  })

  it('muestra error del servidor cuando falla la API', async () => {
    obtenerProgramasPublicos.mockRejectedValue(new Error('API no disponible'))
    montarDetalle()
    expect(await screen.findByRole('alert')).toHaveTextContent('API no disponible')
    expect(screen.queryByRole('heading', { name: 'Programa no encontrado' }))
      .not.toBeInTheDocument()
  })

  it('permite regresar al listado', async () => {
    const usuario = userEvent.setup()
    montarDetalle()
    await screen.findByRole('heading', { name: 'Tarde de prueba' })
    await usuario.click(screen.getByRole('link', { name: /Volver a Programas/ }))
    expect(await screen.findByRole('heading', { name: 'Listado de programas de prueba' }))
      .toBeInTheDocument()
  })
})

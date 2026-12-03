import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Programas from '../components/Programas.jsx'
import { obtenerProgramasPublicos } from '../services/catalogoPublicoApi.js'

vi.mock('../services/catalogoPublicoApi.js', () => ({
  obtenerProgramasPublicos: vi.fn(),
}))

const programasPrueba = [
  {
    id: 1, slug: 'programa-uno', nombre: 'Mañana de prueba',
    descripcion: 'Música y conversación para comenzar el día.',
    imagen: 'programa-uno.jpg', activo: true,
    horarios: [{ diaSemana: 'MONDAY', horaInicio: '08:00:00', horaFin: '10:00:00' }],
  },
  {
    id: 2, slug: 'programa-dos', nombre: 'Tarde de prueba',
    descripcion: 'Una selección musical para la tarde.',
    imagen: 'programa-dos.jpg', activo: true,
    horarios: [{ diaSemana: 'SATURDAY', horaInicio: '16:00:00', horaFin: '18:00:00' }],
  },
]

function DetalleDePrueba() {
  const { programaId } = useParams()
  return <h1>Detalle del programa {programaId}</h1>
}

function montarProgramas() {
  return render(
    <MemoryRouter initialEntries={['/app/programas']}>
      <Routes>
        <Route path="/app/programas" element={<Programas />} />
        <Route path="/app/programas/:programaId" element={<DetalleDePrueba />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Programas conectado a API', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    obtenerProgramasPublicos.mockResolvedValue(programasPrueba)
  })

  it('carga las tarjetas y genera enlaces por slug', async () => {
    montarProgramas()
    expect(await screen.findByRole('img', { name: 'Mañana de prueba' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Tarde de prueba' })).toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(2)

    for (const programa of programasPrueba) {
      const imagen = screen.getByRole('img', { name: programa.nombre })
      const tarjeta = within(imagen.closest('.jugoseo-card'))
      expect(imagen).toHaveAttribute('src', `${import.meta.env.BASE_URL}img/${programa.imagen}`)
      expect(imagen).toHaveAttribute('loading', 'lazy')
      expect(tarjeta.getByText(programa.descripcion)).toBeInTheDocument()
      expect(tarjeta.getByRole('link', { name: 'Ir al Programa' }))
        .toHaveAttribute('href', `/app/programas/${programa.slug}`)
    }
  })

  it('genera la programación semanal con los horarios recibidos de la API', async () => {
    montarProgramas()
    await screen.findByRole('img', { name: 'Mañana de prueba' })
    const tabla = within(screen.getByRole('table'))
    expect(tabla.getByRole('columnheader', { name: 'Lunes' })).toBeInTheDocument()
    expect(tabla.getByRole('columnheader', { name: 'Sábado' })).toBeInTheDocument()
    expect(tabla.getByText('08:00 - 10:00')).toBeInTheDocument()
    expect(tabla.getByText('16:00 - 18:00')).toBeInTheDocument()
    expect(tabla.getByRole('row', { name: /08:00 - 10:00/ }))
      .toHaveTextContent('Mañana de prueba')
    expect(tabla.getByRole('row', { name: /16:00 - 18:00/ }))
      .toHaveTextContent('Tarde de prueba')
  })

  it('muestra mensaje cuando no hay programas', async () => {
    obtenerProgramasPublicos.mockResolvedValue([])
    montarProgramas()
    expect(await screen.findByText('No hay programas disponibles por el momento.'))
      .toBeInTheDocument()
    expect(screen.getByText('No hay horarios programados.')).toBeInTheDocument()
  })

  it('muestra el error si la API falla', async () => {
    obtenerProgramasPublicos.mockRejectedValue(new Error('Fallo de prueba'))
    montarProgramas()
    expect(await screen.findByRole('alert')).toHaveTextContent('Fallo de prueba')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('navega al slug del programa seleccionado', async () => {
    const usuario = userEvent.setup()
    montarProgramas()
    const imagen = await screen.findByRole('img', { name: 'Tarde de prueba' })
    const tarjeta = within(imagen.closest('.jugoseo-card'))
    await usuario.click(tarjeta.getByRole('link', { name: 'Ir al Programa' }))
    expect(await screen.findByRole('heading', {
      name: 'Detalle del programa programa-dos',
    })).toBeInTheDocument()
  })

  it('oculta una imagen con error sin eliminar la tarjeta', async () => {
    montarProgramas()
    const imagen = await screen.findByRole('img', { name: 'Mañana de prueba' })
    const tarjeta = within(imagen.closest('.jugoseo-card'))
    fireEvent.error(imagen)
    expect(imagen).toHaveStyle({ display: 'none' })
    expect(tarjeta.getByText('Mañana de prueba')).toBeInTheDocument()
  })
})

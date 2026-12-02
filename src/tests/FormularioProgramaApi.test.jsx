import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FormularioProgramaApi from '../components/FormularioProgramaApi.jsx'
const programa = {
  id: 4, nombre: 'Prendiendo La Noche', descripcion: 'Contenido original',
  slug: 'prendiendo-la-noche', conductor: 'DJ Ivan', imagen: 'PrendiendoLaNoche.png',
  horarioDetalle: 'Todos los días · 22:00 a 01:00 hrs', locutorId: 6, activo: true,
  parrafos: ['Texto original'], caracteristicas: ['Mezclas'],
  horarios: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY']
    .map(diaSemana => ({ diaSemana, horaInicio: '22:00:00', horaFin: '01:00:00' })),
}
afterEach(cleanup)
describe('FormularioProgramaApi', () => {
  it('conserva los siete horarios nocturnos y el contenido al editar', async () => {
    const guardar = vi.fn().mockResolvedValue({})
    render(<FormularioProgramaApi programa={programa} guardar={guardar} cerrar={vi.fn()} />)
    expect(screen.getByLabelText('Término 7')).toHaveValue('01:00')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1))
    expect(guardar.mock.calls[0][0]).toMatchObject({ slug: programa.slug, parrafos: programa.parrafos,
      horarioDetalle: programa.horarioDetalle, horarios: programa.horarios.map(h => ({...h, horaInicio:'22:00', horaFin:'01:00'})) })
  })
  it('permite quitar un horario sin borrar los demás', async () => {
    const guardar = vi.fn().mockResolvedValue({})
    render(<FormularioProgramaApi programa={programa} guardar={guardar} cerrar={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Quitar horario 7' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1))
    expect(guardar.mock.calls[0][0].horarios).toHaveLength(6)
    expect(guardar.mock.calls[0][0].horarioDetalle).not.toBe(programa.horarioDetalle)
  })
})

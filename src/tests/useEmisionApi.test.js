import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  act,
  cleanup,
  renderHook,
} from '@testing-library/react'

import useEmisionApi from '../hooks/useEmisionApi.js'
import { solicitarApi } from '../services/api.js'

vi.mock('../services/api.js', () => ({
  solicitarApi: vi.fn(),
}))

const transmision = {
  id: 3,
  programaId: 3,
  programaNombre: 'Krrete Radial',
  estado: 'EN_VIVO',
  oyentesActuales: 56,
  progresoPorcentaje: 7,
}

describe('useEmisionApi', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    solicitarApi.mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('consulta la API publica y muestra el programa activo', async () => {
    solicitarApi.mockResolvedValue([transmision])

    const { result } = renderHook(() => useEmisionApi())

    await act(async () => {})

    expect(solicitarApi).toHaveBeenCalledWith(
      '/api/v1/transmisiones?estado=EN_VIVO',
      { token: '' },
    )

    expect(result.current.programa.nombre).toBe('Krrete Radial')
    expect(result.current.emision).toEqual(transmision)
  })

  it('muestra un estado sin programa cuando no hay emisiones', async () => {
    solicitarApi.mockResolvedValue([])

    const { result } = renderHook(() => useEmisionApi())

    await act(async () => {})

    expect(result.current.emision).toBeNull()
    expect(result.current.programa).toBeNull()
    expect(result.current.error).toBe('')
  })

  it('actualiza el estado al iniciar y finalizar una emision', async () => {
    solicitarApi
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([transmision])
      .mockResolvedValueOnce([])

    const { result } = renderHook(() => useEmisionApi())

    await act(async () => {})

    expect(result.current.emision).toBeNull()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })

    expect(result.current.programa.nombre).toBe('Krrete Radial')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })

    expect(result.current.emision).toBeNull()
    expect(result.current.programa).toBeNull()
  })

  it('informa errores y se recupera cuando vuelve la conexion', async () => {
    solicitarApi
      .mockRejectedValueOnce(new Error('Sin conexion'))
      .mockResolvedValueOnce([transmision])

    const { result } = renderHook(() => useEmisionApi())

    await act(async () => {})

    expect(result.current.error).not.toBe('')
    expect(result.current.emision).toBeNull()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })

    expect(result.current.error).toBe('')
    expect(result.current.programa.nombre).toBe('Krrete Radial')
  })

  it('detiene las consultas al desmontar el componente', async () => {
    solicitarApi.mockResolvedValue([])

    const { unmount } = renderHook(() => useEmisionApi())

    await act(async () => {})

    unmount()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000)
    })

    expect(solicitarApi).toHaveBeenCalledTimes(1)
  })
})

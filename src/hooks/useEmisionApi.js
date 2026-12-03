import { useEffect, useState } from 'react'
import { solicitarApi } from '../services/api.js'

const INTERVALO = 3000

const ESTADO_INICIAL = {
  emision: null,
  programa: null,
  error: '',
}

export default function useEmisionApi() {
  const [estado, setEstado] = useState(ESTADO_INICIAL)

  useEffect(() => {
    let activo = true
    let temporizador

    async function actualizar() {
      try {
        const transmisiones = await solicitarApi(
          '/api/v1/transmisiones?estado=EN_VIVO',
          { token: '' },
        )

        if (!Array.isArray(transmisiones)) {
          throw new Error('Respuesta de transmisiones invalida')
        }

        const emision = transmisiones.find(
          (item) => item.estado === 'EN_VIVO',
        )

        if (!activo) return

        setEstado({
          emision: emision || null,
          programa: emision
            ? {
                id: emision.programaId,
                nombre: emision.programaNombre,
              }
            : null,
          error: '',
        })
      } catch {
        if (!activo) return

        setEstado({
          emision: null,
          programa: null,
          error: 'No se pudo consultar el estado de emision.',
        })
      } finally {
        if (activo) {
          temporizador = setTimeout(actualizar, INTERVALO)
        }
      }
    }

    actualizar()

    return () => {
      activo = false
      clearTimeout(temporizador)
    }
  }, [])

  return estado
}

import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'

import FormularioContenidoProgramaApi from './FormularioContenidoProgramaApi.jsx'
import {
  listarProgramasApi,
  actualizarContenidoApi,
  listarTransmisionesApi,
  iniciarTransmisionApi,
  finalizarTransmisionApi,
} from '../services/programasApi.js'

function mostrarError(error, alternativo) {
  return error instanceof Error && error.message ? error.message : alternativo
}

export default function PanelLocutorApi() {
  const { sesion } = useOutletContext()
  const esAdministrador = sesion.rol === 'Administrador'
  const cuentaId = Number(sesion.cuentaId)

  const [programas, setProgramas] = useState([])
  const [transmisiones, setTransmisiones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [errorEmision, setErrorEmision] = useState('')
  const [aviso, setAviso] = useState(null)
  const [programaEditando, setProgramaEditando] = useState(null)
  const [operandoId, setOperandoId] = useState(null)

  useEffect(() => {
    let vigente = true

    async function cargarPanel() {
      try {
        const [datosProgramas, datosTransmisiones] = await Promise.all([
          listarProgramasApi(),
          listarTransmisionesApi('EN_VIVO'),
        ])

        if (!vigente) return
        if (!Array.isArray(datosProgramas) || !Array.isArray(datosTransmisiones)) {
          throw new Error('El servidor devolvió datos de programas no válidos.')
        }

        setProgramas(datosProgramas)
        setTransmisiones(datosTransmisiones)
        setError('')
        setErrorEmision('')
      } catch (fallo) {
        if (vigente) {
          setError(mostrarError(fallo, 'No se pudo cargar el panel de Locutor.'))
        }
      } finally {
        if (vigente) setCargando(false)
      }
    }

    async function actualizarEmisiones() {
      try {
        const datos = await listarTransmisionesApi('EN_VIVO')
        if (!Array.isArray(datos)) {
          throw new Error('Estado de transmisiones no válido.')
        }
        if (vigente) {
          setTransmisiones(datos)
          setErrorEmision('')
        }
      } catch (fallo) {
        if (vigente) {
          setErrorEmision(mostrarError(fallo, 'No se pudo consultar las transmisiones.'))
        }
      }
    }

    cargarPanel()
    const intervalo = window.setInterval(actualizarEmisiones, 10000)
    return () => {
      vigente = false
      window.clearInterval(intervalo)
    }
  }, [])

  const programasVisibles = esAdministrador
    ? programas
    : programas.filter((programa) => Number(programa.locutorId) === cuentaId)

  const enVivo = transmisiones.filter((t) => t.estado === 'EN_VIVO')

  async function guardarContenido(datos) {
    const actualizado = await actualizarContenidoApi(programaEditando.id, datos)
    setProgramas((actuales) => actuales.map((programa) =>
      programa.id === actualizado.id ? actualizado : programa,
    ))
    setProgramaEditando(null)
    setAviso({ tipo: 'success', texto: 'Contenido guardado correctamente.' })
  }

  async function iniciar(programa) {
    setOperandoId(programa.id)
    setAviso(null)
    try {
      const transmision = await iniciarTransmisionApi(programa.id)
      setTransmisiones((actuales) => [
        ...actuales.filter((t) => t.id !== transmision.id),
        transmision,
      ])
      setAviso({ tipo: 'success', texto: `Emisión simulada iniciada: ${programa.nombre}.` })
    } catch (fallo) {
      setAviso({ tipo: 'danger', texto: mostrarError(fallo, 'No se pudo iniciar la emisión.') })
    } finally {
      setOperandoId(null)
    }
  }

  async function finalizar(programa, transmision) {
    setOperandoId(programa.id)
    setAviso(null)
    try {
      await finalizarTransmisionApi(transmision.id)
      setTransmisiones((actuales) => actuales.filter((t) => t.id !== transmision.id))
      setAviso({ tipo: 'success', texto: `Emisión simulada finalizada: ${programa.nombre}.` })
    } catch (fallo) {
      setAviso({ tipo: 'danger', texto: mostrarError(fallo, 'No se pudo finalizar la emisión.') })
    } finally {
      setOperandoId(null)
    }
  }

  return (
    <section className="pagina-interna">
      <div className="container">
        <h1 className="pagina-titulo h3 mb-2">Mis programas</h1>
        <p className="jugoseo-card-texto mb-4">
          Edita el contenido de tus fichas y controla las emisiones simuladas de la radio.
        </p>

        {aviso && (
          <div className={`alert alert-${aviso.tipo}`} role="status">{aviso.texto}</div>
        )}

        {cargando ? (
          <p role="status">Cargando programas...</p>
        ) : error ? (
          <div className="alert alert-danger" role="alert">{error}</div>
        ) : (
          <>
            {errorEmision && (
              <div className="alert alert-danger" role="alert">
                {errorEmision} Los controles de emisión están deshabilitados hasta recuperar la conexión.
              </div>
            )}

            {enVivo.length > 0 && (
              <div className="alert alert-info" role="status">
                {enVivo.length === 1
                  ? `Emisión simulada en vivo: ${enVivo[0].programaNombre}.`
                  : `Hay ${enVivo.length} emisiones simuladas en vivo.`}
              </div>
            )}

            {programasVisibles.length === 0 ? (
              <div className="alert alert-info" role="status">
                No tienes programas asignados. Solicita al Administrador que asigne tu cuenta.
              </div>
            ) : (
              <div className="row g-4">
                {programasVisibles.map((programa) => {
                  const emision = enVivo.find((t) => Number(t.programaId) === Number(programa.id))
                  const otraEmision = enVivo.some((t) => Number(t.programaId) !== Number(programa.id))
                  const bloqueado = operandoId !== null || Boolean(errorEmision)
                  const rutaFicha = programa.slug || programa.id

                  return (
                    <div className="col-md-6" key={programa.id}>
                      <article className="jugoseo-card h-100">
                        <h2 className="jugoseo-card-titulo">{programa.nombre}</h2>
                        <p className="jugoseo-card-texto">
                          {programa.horarioDetalle || 'Horario por definir'}
                        </p>
                        <p className="jugoseo-card-texto">
                          {programa.descripcion || 'Sin descripción.'}
                        </p>
                        <p className="jugoseo-card-texto">
                          {emision ? 'Programa en vivo · simulación' : 'Programa sin emisión activa'}
                        </p>
                        {emision && (
                          <p className="jugoseo-card-texto">
                            Oyentes actuales: {emision.oyentesActuales} · Progreso: {emision.progresoPorcentaje}%
                          </p>
                        )}
                        <div className="d-flex flex-wrap gap-2 align-items-center">
                          <button
                            type="button"
                            className="btn btn-outline-light"
                            onClick={() => { setAviso(null); setProgramaEditando(programa) }}
                          >
                            Editar contenido
                          </button>
                          <Link to={`/app/programas/${rutaFicha}`} className="jugoseo-link">
                            Ver ficha
                          </Link>
                          {emision ? (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              disabled={bloqueado}
                              onClick={() => finalizar(programa, emision)}
                            >
                              {operandoId === programa.id ? 'Finalizando...' : 'Finalizar emisión'}                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn jugoseo-btn-login"
                              disabled={bloqueado || !programa.activo || otraEmision}
                              onClick={() => iniciar(programa)}
                            >
                              {operandoId === programa.id ? 'Iniciando...' : 'Salir al aire'}
                            </button>
                          )}
                        </div>
                        {!programa.activo && (
                          <p className="jugoseo-card-texto mt-2 mb-0">Programa inactivo.</p>
                        )}
                        {!emision && otraEmision && (
                          <p className="jugoseo-card-texto mt-2 mb-0">Ya hay otro programa al aire.</p>
                        )}
                      </article>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        <p className="jugoseo-card-texto mt-4">
          La emisión es una simulación; no inicia ni detiene audio real.
        </p>
        {programaEditando && (
          <FormularioContenidoProgramaApi
            key={programaEditando.id}
            programa={programaEditando}
            cerrar={() => setProgramaEditando(null)}
            guardar={guardarContenido}
          />
        )}
      </div>
    </section>
  )
}

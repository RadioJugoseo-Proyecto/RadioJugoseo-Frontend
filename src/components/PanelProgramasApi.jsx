import { useEffect, useState } from 'react'

import FormularioProgramaApi from './FormularioProgramaApi.jsx'

import {
  listarProgramasApi,
  crearProgramaApi,
  actualizarProgramaApi,
  eliminarProgramaApi,
} from '../services/programasApi.js'

import { listarUsuariosApi } from '../services/usuariosApi.js'
import { obtenerHorarios } from '../utils/horariosProgramaApi.js'

const nombresDias = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
}

function mostrarHora(hora) {
  return hora?.slice(0, 5) || '—'
}

export default function PanelProgramasApi() {
  const [programas, setProgramas] = useState([])
  const [locutores, setLocutores] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState(null)

  const [mostrarFormulario, setMostrarFormulario] =
    useState(false)

  const [programaEditando, setProgramaEditando] =
    useState(null)

  const [eliminandoId, setEliminandoId] = useState(null)

  // Consultar programas y locutores reales al abrir.
  useEffect(() => {
    let activo = true

    async function cargarDatos() {
      try {
        const [datosProgramas, datosUsuarios] =
          await Promise.all([
            listarProgramasApi(),
            listarUsuariosApi(),
          ])

        if (!activo) return

        setProgramas(datosProgramas)
        setLocutores(
          datosUsuarios.filter(
            (usuario) => usuario.rol === 'Locutor' && usuario.activo !== false,
          ),
        )
        setError('')
      } catch (errorSolicitud) {
        if (activo) {
          setError(
            errorSolicitud.message ||
              'No se pudieron cargar los programas.',
          )
        }
      } finally {
        if (activo) setCargando(false)
      }
    }

    cargarDatos()

    return () => {
      activo = false
    }
  }, [])

  function abrirCreacion() {
    setProgramaEditando(null)
    setMostrarFormulario(true)
    setAviso(null)
  }

  function abrirEdicion(programa) {
    setProgramaEditando(programa)
    setMostrarFormulario(true)
    setAviso(null)
  }

  // Guardar en MySQL usando el API Gateway.
  async function guardarPrograma(datos) {
    if (programaEditando) {
      const actualizado = await actualizarProgramaApi(
        programaEditando.id,
        datos,
      )

      setProgramas((actuales) =>
        actuales.map((programa) =>
          programa.id === actualizado.id
            ? actualizado
            : programa,
        ),
      )

      setAviso({
        tipo: 'success',
        texto: 'Programa actualizado correctamente.',
      })
    } else {
      const nuevo = await crearProgramaApi(datos)

      setProgramas((actuales) => [...actuales, nuevo])

      setAviso({
        tipo: 'success',
        texto: 'Programa creado correctamente.',
      })
    }
  }

  async function eliminarPrograma(programa) {
    const confirmado = window.confirm(
      `¿Eliminar el programa "${programa.nombre}"?`,
    )

    if (!confirmado) return

    setEliminandoId(programa.id)
    setAviso(null)

    try {
      await eliminarProgramaApi(programa.id)

      setProgramas((actuales) =>
        actuales.filter(
          (item) => item.id !== programa.id,
        ),
      )

      setAviso({
        tipo: 'success',
        texto: 'Programa eliminado correctamente.',
      })
    } catch (errorSolicitud) {
      setAviso({
        tipo: 'danger',
        texto:
          errorSolicitud.message ||
          'No se pudo eliminar el programa.',
      })
    } finally {
      setEliminandoId(null)
    }
  }

  function nombreLocutor(id) {
    if (id == null) return 'Sin asignar'

    const locutor = locutores.find(
      (usuario) => String(usuario.id) === String(id),
    )

    return locutor
      ? `${locutor.nombre} ${locutor.apellido}`
      : `Locutor ID ${id}`
  }

  return (
    <section className="pagina-interna">
      <div className="container">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <h2 className="pagina-titulo h3 mb-0">
            Gestión de programas
          </h2>

          <button
            type="button"
            className="btn jugoseo-btn-login"
            onClick={abrirCreacion}
            disabled={cargando || Boolean(error)}
          >
            Crear programa
          </button>
        </div>

        <p className="jugoseo-card-texto">
          Administra la programación, el contenido y los locutores de la radio.
        </p>

        {aviso && (
          <div
            className={`alert alert-${aviso.tipo}`}
            role="status"
          >
            {aviso.texto}
          </div>
        )}

        {cargando ? (
          <p role="status">Cargando programas...</p>
        ) : error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : programas.length === 0 ? (
          <div className="alert alert-info" role="status">
            Todavía no hay programas registrados.
            Puedes crear el primero.
          </div>
        ) : (
          <div className="row g-4">
            {programas.map((programa) => (
              <div className="col-md-6" key={programa.id}>
                <article className="jugoseo-card h-100">
                  <h3 className="jugoseo-card-titulo">
                    {programa.nombre}
                  </h3>

                  <p className="jugoseo-card-texto">
                    {programa.descripcion ||
                      'Sin descripción.'}
                  </p>

                  <p className="jugoseo-card-texto mb-1"><strong>Horarios:</strong></p>
                  <ul className="jugoseo-card-texto ps-3">
                    {obtenerHorarios(programa).map((h, i) => (
                      <li key={`${h.diaSemana}-${h.horaInicio}-${i}`}>
                        {nombresDias[h.diaSemana] || h.diaSemana}: {mostrarHora(h.horaInicio)} - {mostrarHora(h.horaFin)}
                        {h.horaFin < h.horaInicio ? ' (día siguiente)' : ''}
                      </li>
                    ))}
                  </ul>

                  <p className="jugoseo-card-texto">
                    <strong>Locutor:</strong>{' '}
                    {nombreLocutor(programa.locutorId)}
                  </p>

                  <p className="jugoseo-card-texto">
                    <strong>Estado:</strong>{' '}
                    {programa.activo
                      ? 'Activo'
                      : 'Inactivo'}
                  </p>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-light"
                      onClick={() => abrirEdicion(programa)}
                      disabled={eliminandoId !== null}
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      className="btn btn-outline-danger"
                      onClick={() => eliminarPrograma(programa)}
                      disabled={eliminandoId !== null}
                    >
                      {eliminandoId === programa.id
                        ? 'Eliminando...'
                        : 'Eliminar'}
                    </button>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}

        {mostrarFormulario && (
          <FormularioProgramaApi
            key={programaEditando?.id ?? 'nuevo'}
            programa={programaEditando}
            locutores={locutores}
            cerrar={() => setMostrarFormulario(false)}
            guardar={guardarPrograma}
          />
        )}
      </div>
    </section>
  )
}

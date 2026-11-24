
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import UsuarioInternoModal from './UsuarioInternoModal.jsx'
import EditarUsuarioModal from './EditarUsuarioModal.jsx'

import {
  listarUsuariosApi,
  crearUsuarioInternoApi,
  actualizarUsuarioApi,
  eliminarUsuarioApi,
} from '../services/usuariosApi.js'

import {
  normalizarCorreo,
  validarCorreoParaRol,
} from '../utils/validacionesCorreo.js'

function formatearFecha(valor) {
  if (!valor) return '—'

  const fecha = new Date(valor)

  return Number.isNaN(fecha.getTime())
    ? '—'
    : fecha.toLocaleDateString('es-CL')
}

function obtenerMensajeError(error) {
  return error instanceof Error
    ? error.message
    : 'No se pudo completar la operación.'
}

export default function PanelUsuarios() {
  const { sesion } = useOutletContext()

  const [estado, setEstado] = useState({
    usuarios: [],
    error: '',
    cargando: true,
  })

  const [mostrarCreacion, setMostrarCreacion] = useState(false)
  const [usuarioEditando, setUsuarioEditando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [eliminandoId, setEliminandoId] = useState(null)

  // Cargar usuarios reales desde MySQL al abrir el panel.
  useEffect(() => {
    let activo = true

    listarUsuariosApi()
      .then((usuarios) => {
        if (activo) {
          setEstado({
            usuarios,
            error: '',
            cargando: false,
          })
        }
      })
      .catch((error) => {
        if (activo) {
          setEstado({
            usuarios: [],
            error: obtenerMensajeError(error),
            cargando: false,
          })
        }
      })

    return () => {
      activo = false
    }
  }, [])

  // Actualizar el listado después de crear, editar o eliminar.
  async function recargarUsuarios() {
    try {
      const usuarios = await listarUsuariosApi()

      setEstado({
        usuarios,
        error: '',
        cargando: false,
      })
    } catch (error) {
      setEstado((actual) => ({
        ...actual,
        error:
          'La operación se completó, pero no se pudo ' +
          'actualizar el listado. Recarga la página.',
        cargando: false,
      }))
    }
  }

  // Crear una cuenta interna en MySQL.
  async function guardarCreacion(datos) {
    await crearUsuarioInternoApi(datos)

    setMostrarCreacion(false)
    setAviso({
      tipo: 'success',
      texto: 'Cuenta creada correctamente en MySQL.',
    })

    await recargarUsuarios()
    return true
  }

  // Actualizar un usuario por su ID.
  async function guardarEdicion(datos) {
    if (!usuarioEditando) {
      return {
        ok: false,
        mensaje: 'La cuenta no está disponible.',
      }
    }

    try {
      await actualizarUsuarioApi(usuarioEditando.id, datos)
    } catch (error) {
      return {
        ok: false,
        mensaje: obtenerMensajeError(error),
      }
    }

    setUsuarioEditando(null)
    setAviso({
      tipo: 'success',
      texto: 'Cuenta actualizada correctamente.',
    })

    await recargarUsuarios()
    return { ok: true }
  }

  // Eliminar un usuario de MySQL.
  async function solicitarEliminacion(usuario) {
    if (
      !window.confirm(
        `¿Eliminar la cuenta "${usuario.correo}"? ` +
          'Esta acción no se puede deshacer.',
      )
    ) {
      return
    }

    setEliminandoId(usuario.id)
    setAviso(null)

    try {
      await eliminarUsuarioApi(usuario.id)

      setAviso({
        tipo: 'success',
        texto: 'Cuenta eliminada correctamente.',
      })

      await recargarUsuarios()
    } catch (error) {
      setAviso({
        tipo: 'danger',
        texto: obtenerMensajeError(error),
      })
    } finally {
      setEliminandoId(null)
    }
  }

  return (
    <section className="pagina-interna">
      <div className="container">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <h2 className="pagina-titulo h3 mb-0">
            Gestión de usuarios
          </h2>

          <button
            type="button"
            className="btn jugoseo-btn-login"
            disabled={estado.cargando || Boolean(estado.error)}
            onClick={() => {
              setAviso(null)
              setMostrarCreacion(true)
            }}
          >
            Crear cuenta interna
          </button>
        </div>

        {aviso && (
          <div
            className={`alert alert-${aviso.tipo}`}
            role="status"
          >
            {aviso.texto}
          </div>
        )}

        {estado.cargando ? (
          <p role="status">Cargando usuarios...</p>
        ) : estado.error ? (
          <div className="alert alert-danger" role="alert">
            {estado.error}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table jugoseo-tabla-programas align-middle">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Correo</th>
                  <th scope="col">Rol</th>
                  <th scope="col">Tipo de oyente</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Creación</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {estado.usuarios.map((usuario) => {
                  const esPropia =
                    usuario.id === sesion.cuentaId ||
                    normalizarCorreo(usuario.correo) ===
                      normalizarCorreo(sesion.correo)

                  const requiereRevision = Boolean(
                    validarCorreoParaRol(
                      usuario.correo,
                      usuario.rol,
                    ),
                  )

                  return (
                    <tr key={usuario.id}>
                      <td>
                        {usuario.nombre} {usuario.apellido}
                      </td>

                      <td>
                        {usuario.correo}

                        {requiereRevision && (
                          <div className="text-warning small">
                            Revisar dominio o rol
                          </div>
                        )}
                      </td>

                      <td>{usuario.rol}</td>
                      <td>{usuario.tipo || '—'}</td>
                      <td>MySQL</td>

                      <td>
                        {formatearFecha(usuario.fechaCreacion)}
                      </td>

                      <td>
                        {esPropia ? (
                          <span className="jugoseo-card-texto">
                            Tu cuenta
                          </span>
                        ) : (
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-light"
                              disabled={eliminandoId !== null}
                              onClick={() => {
                                setAviso(null)
                                setUsuarioEditando(usuario)
                              }}
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={eliminandoId !== null}
                              onClick={() =>
                                solicitarEliminacion(usuario)
                              }
                            >
                              {eliminandoId === usuario.id
                                ? 'Eliminando...'
                                : 'Eliminar'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {mostrarCreacion && (
          <UsuarioInternoModal
            usuarios={estado.usuarios}
            cerrar={() => setMostrarCreacion(false)}
            guardar={guardarCreacion}
          />
        )}

        {usuarioEditando && (
          <EditarUsuarioModal
            key={usuarioEditando.id}
            usuario={usuarioEditando}
            cerrar={() => setUsuarioEditando(null)}
            guardar={guardarEdicion}
          />
        )}
      </div>
    </section>
  )
}

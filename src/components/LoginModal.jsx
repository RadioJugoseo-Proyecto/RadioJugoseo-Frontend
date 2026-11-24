import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import Modal from 'react-bootstrap/Modal'

import { solicitarApi } from '../services/api.js'

import {
  normalizarCorreo,
  validarCorreoLogin,
  validarCorreoParaRol,
} from '../utils/validacionesCorreo.js'

export default function LoginModal({ mostrar, cerrar }) {
  const navigate = useNavigate()

  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function iniciarSesion(evento) {
    evento.preventDefault()

    if (enviando) {
      return
    }

    setMensaje('')

    const correoLimpio = normalizarCorreo(correo)
    const nuevosErrores = {}
    const errorCorreo = validarCorreoLogin(correoLimpio)

    if (errorCorreo) {
      nuevosErrores.correo = errorCorreo
    }

    // No limitar la longitud al iniciar sesión: pueden existir cuentas antiguas.
    if (!password) {
      nuevosErrores.password = 'Ingrese su contraseña'
    }

    setErrores(nuevosErrores)

    if (Object.keys(nuevosErrores).length > 0) {
      setMensaje('Revisa los campos marcados en rojo')
      return
    }

    setEnviando(true)

    try {
      const respuesta = await solicitarApi('/api/v1/auth/login', {
        metodo: 'POST',
        datos: {
          correo: correoLimpio,
          password,
        },
      })

      const correoRespuesta = normalizarCorreo(respuesta?.correo || '')
      const rol = respuesta?.rol

      if (
        !['Cliente', 'Locutor', 'Administrador'].includes(rol) ||
        !correoRespuesta ||
        validarCorreoParaRol(correoRespuesta, rol) ||
        !Number.isSafeInteger(respuesta?.id) ||
        respuesta.id <= 0 ||
        typeof respuesta.nombre !== 'string' ||
        !respuesta.nombre.trim() ||
        typeof respuesta.token !== 'string' ||
        !respuesta.token.trim() ||
        typeof respuesta.tokenRenovacion !== 'string' ||
        !respuesta.tokenRenovacion.trim()
      ) {
        throw new Error('El servidor devolvió una sesión no válida.')
      }

      // Se conserva al recargar la pestaña, pero no se guarda la contraseña.
      sessionStorage.setItem(
        'jugoseoUsuario',
        JSON.stringify({
          origen: 'api',
          usuario: respuesta.nombre.trim(),
          correo: correoRespuesta,
          rol,
          tipo: null,
          cuentaId: respuesta.id,
          token: respuesta.token,
          tokenRenovacion: respuesta.tokenRenovacion,
        }),
      )

      setPassword('')
      cerrar()
      navigate('/app/inicio', { replace: true })
    } catch (error) {
      const detalle = error instanceof Error ? error.message : ''
      const credencialesInvalidas =
        /credenciales incorrectas|correo o contraseña incorrectos|\b401\b/i.test(detalle)

      if (credencialesInvalidas) {
        setErrores({ password: 'Correo o contraseña incorrectos' })
        setMensaje('Correo o contraseña incorrectos')
      } else {
        setMensaje(detalle || 'No se pudo iniciar sesión. Inténtalo nuevamente.')
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      show={mostrar}
      onHide={cerrar}
      centered
      contentClassName="jugoseo-modal"
      aria-labelledby="modalLoginLabel"
    >
      <Modal.Header className="border-0">
        <Modal.Title
          as="h5"
          id="modalLoginLabel"
          className="jugoseo-modal-title"
        >
          Iniciar sesión
        </Modal.Title>

        <button
          type="button"
          className="btn-close btn-close-white"
          onClick={cerrar}
          aria-label="Cerrar"
        />
      </Modal.Header>

      <Modal.Body>
        <form onSubmit={iniciarSesion} noValidate>
          <div className="mb-3">
            <label
              htmlFor="loginUsuario"
              className="form-label"
            >
              Correo electrónico
            </label>

            <input
              type="text"
              id="loginUsuario"
              className={`form-control jugoseo-input ${
                errores.correo ? 'is-invalid' : ''
              }`}
              placeholder="tu@duocuc.cl / tu@gmail.com / tu@jugoseo.com"
              autoComplete="username"
              value={correo}
              onChange={(evento) => {
                setCorreo(evento.target.value)
                setErrores({})
                setMensaje('')
              }}
              required
              aria-invalid={Boolean(errores.correo)}
              aria-describedby="errorLoginCorreo"
            />

            <div
              id="errorLoginCorreo"
              className="invalid-feedback"
            >
              {errores.correo}
            </div>
          </div>

          <div className="mb-3">
            <label
              htmlFor="loginPassword"
              className="form-label"
            >
              Contraseña
            </label>

            <input
              type="password"
              id="loginPassword"
              className={`form-control jugoseo-input ${
                errores.password ? 'is-invalid' : ''
              }`}
              placeholder="••••••••"
              autoComplete="current-password"
              value={password}
              onChange={(evento) => {
                setPassword(evento.target.value)
                setErrores({})
                setMensaje('')
              }}
              required
              aria-invalid={Boolean(errores.password)}
              aria-describedby="errorLoginPassword"
            />

            <div
              id="errorLoginPassword"
              className="invalid-feedback"
            >
              {errores.password}
            </div>
          </div>

          <button
            type="submit"
            className="btn jugoseo-btn-login w-100"
            disabled={enviando}
          >
            {enviando ? 'Ingresando...' : 'Entrar'}
          </button>
        </form>

        {mensaje && (
          <div
            className="alert alert-danger mt-3 mb-0"
            role="status"
          >
            {mensaje}
          </div>
        )}

        <p className="text-center mt-3 mb-0 jugoseo-modal-footer-text">
          ¿No tienes cuenta?{' '}
          <Link
            to="/registro"
            className="jugoseo-link"
            onClick={cerrar}
          >
            Regístrate aquí
          </Link>
        </p>
      </Modal.Body>
    </Modal>
  )
}
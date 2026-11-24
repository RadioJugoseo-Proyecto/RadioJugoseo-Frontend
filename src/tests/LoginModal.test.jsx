import {
  render,
  screen,
  waitFor,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
  MemoryRouter,
  useLocation,
} from 'react-router-dom'

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import LoginModal from '../components/LoginModal.jsx'
import { solicitarApi } from '../services/api.js'

vi.mock('../services/api.js', () => ({
  solicitarApi: vi.fn(),
}))

const RESPUESTA_LOGIN = {
  token: 'jwt-acceso-de-prueba',
  tipoToken: 'Bearer',
  id: 101,
  nombre: 'Ana Pérez',
  correo: 'ana@gmail.com',
  rol: 'Cliente',
  tokenRenovacion: 'jwt-renovacion-de-prueba',
}

function RutaActual() {
  const ubicacion = useLocation()

  return (
    <div data-testid="ruta-actual">
      {ubicacion.pathname}
    </div>
  )
}

function montarLogin() {
  const cerrar = vi.fn()

  render(
    <MemoryRouter initialEntries={['/']}>
      <LoginModal mostrar cerrar={cerrar} />
      <RutaActual />
    </MemoryRouter>,
  )

  return { cerrar }
}

function obtenerCampos() {
  return {
    correo: screen.getByLabelText('Correo electrónico', {
      exact: true,
    }),
    password: screen.getByLabelText('Contraseña', {
      exact: true,
    }),
  }
}

async function completarLogin(
  usuario,
  correo = 'ana@gmail.com',
  password = 'clave123',
) {
  const campos = obtenerCampos()
  await usuario.type(campos.correo, correo)
  await usuario.type(campos.password, password)
}

async function pulsarEntrar(usuario) {
  await usuario.click(
    screen.getByRole('button', {
      name: 'Entrar',
      exact: true,
    }),
  )
}

describe('LoginModal con API REST', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
  })

  afterEach(() => {
    sessionStorage.clear()
  })

  it('muestra el formulario y permite cerrar el modal', async () => {
    const usuario = userEvent.setup()
    const { cerrar } = montarLogin()

    expect(
      screen.getByRole('dialog', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument()
    expect(obtenerCampos().correo).toHaveValue('')
    expect(obtenerCampos().password).toHaveAttribute(
      'type',
      'password',
    )

    await usuario.click(
      screen.getByRole('button', { name: 'Cerrar' }),
    )

    expect(cerrar).toHaveBeenCalledOnce()
  })

  it('rechaza campos vacíos sin llamar a la API', async () => {
    const usuario = userEvent.setup()
    montarLogin()

    await pulsarEntrar(usuario)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Revisa los campos marcados en rojo',
    )
    expect(obtenerCampos().correo).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(obtenerCampos().password).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(solicitarApi).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('jugoseoUsuario')).toBeNull()
  })

  it('rechaza un dominio de correo no permitido', async () => {
    const usuario = userEvent.setup()
    montarLogin()

    await completarLogin(usuario, 'ana@example.com')
    await pulsarEntrar(usuario)

    expect(obtenerCampos().correo).toHaveClass('is-invalid')
    expect(solicitarApi).not.toHaveBeenCalled()
  })

  it('envía credenciales normalizadas al endpoint de login', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue(RESPUESTA_LOGIN)
    montarLogin()

    await completarLogin(usuario, 'ANA@GMAIL.COM', 'clave123')
    await pulsarEntrar(usuario)

    await waitFor(() => {
      expect(solicitarApi).toHaveBeenCalledWith(
        '/api/v1/auth/login',
        {
          metodo: 'POST',
          datos: {
            correo: 'ana@gmail.com',
            password: 'clave123',
          },
        },
      )
    })
  })

  it('guarda JWT y datos de sesión, cierra el modal y navega al inicio', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue(RESPUESTA_LOGIN)
    const { cerrar } = montarLogin()

    await completarLogin(usuario)
    await pulsarEntrar(usuario)

    await waitFor(() => {
      expect(cerrar).toHaveBeenCalledOnce()
    })

    expect(screen.getByTestId('ruta-actual')).toHaveTextContent(
      '/app/inicio',
    )

    const sesion = JSON.parse(
      sessionStorage.getItem('jugoseoUsuario'),
    )

    expect(sesion).toEqual({
      origen: 'api',
      usuario: 'Ana Pérez',
      correo: 'ana@gmail.com',
      rol: 'Cliente',
      tipo: null,
      cuentaId: 101,
      token: 'jwt-acceso-de-prueba',
      tokenRenovacion: 'jwt-renovacion-de-prueba',
    })
    expect(sesion).not.toHaveProperty('password')
  })

  it('permite enviar una contraseña corta de una cuenta antigua', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue(RESPUESTA_LOGIN)
    montarLogin()

    await completarLogin(usuario, 'ana@gmail.com', '123')
    await pulsarEntrar(usuario)

    await waitFor(() => {
      expect(solicitarApi).toHaveBeenCalledWith(
        '/api/v1/auth/login',
        {
          metodo: 'POST',
          datos: { correo: 'ana@gmail.com', password: '123' },
        },
      )
    })
  })

  it('muestra error de credenciales incorrectas sin crear sesión', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockRejectedValue(
      new Error('Credenciales incorrectas'),
    )
    const { cerrar } = montarLogin()

    await completarLogin(usuario)
    await pulsarEntrar(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Correo o contraseña incorrectos',
    )
    expect(obtenerCampos().password).toHaveClass('is-invalid')
    expect(sessionStorage.getItem('jugoseoUsuario')).toBeNull()
    expect(cerrar).not.toHaveBeenCalled()
  })

  it('informa problemas de conexión con el servidor', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockRejectedValue(
      new Error('No se pudo conectar con el servidor.'),
    )
    montarLogin()

    await completarLogin(usuario)
    await pulsarEntrar(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
    expect(sessionStorage.getItem('jugoseoUsuario')).toBeNull()
  })

  it('rechaza una respuesta sin token de renovación', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue({
      ...RESPUESTA_LOGIN,
      tokenRenovacion: null,
    })
    const { cerrar } = montarLogin()

    await completarLogin(usuario)
    await pulsarEntrar(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'El servidor devolvió una sesión no válida.',
    )
    expect(sessionStorage.getItem('jugoseoUsuario')).toBeNull()
    expect(cerrar).not.toHaveBeenCalled()
  })

  it('rechaza una respuesta con rol no autorizado', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue({
      ...RESPUESTA_LOGIN,
      rol: 'Superusuario',
    })
    montarLogin()

    await completarLogin(usuario)
    await pulsarEntrar(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'El servidor devolvió una sesión no válida.',
    )
    expect(sessionStorage.getItem('jugoseoUsuario')).toBeNull()
  })

  it('permite ir al registro desde el enlace del modal', async () => {
    const usuario = userEvent.setup()
    const { cerrar } = montarLogin()

    await usuario.click(
      screen.getByRole('link', { name: 'Regístrate aquí' }),
    )

    expect(cerrar).toHaveBeenCalledOnce()
    expect(screen.getByTestId('ruta-actual')).toHaveTextContent(
      '/registro',
    )
  })
})

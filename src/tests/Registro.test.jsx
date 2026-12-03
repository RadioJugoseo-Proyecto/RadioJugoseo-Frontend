import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import Registro from '../components/Registro.jsx'
import { regionesComunas } from '../data/regionesComunas.js'
import { solicitarApi } from '../services/api.js'

// El registro se prueba sin acceder a un servidor ni modificar MySQL.
vi.mock('../services/api.js', () => ({
  solicitarApi: vi.fn(),
}))

const regiones = Object.keys(regionesComunas)
const regionPrueba = regiones[0]
const comunaPrueba = regionesComunas[regionPrueba][0]

function montarRegistro() {
  render(
    <MemoryRouter>
      <Registro />
    </MemoryRouter>,
  )
}

function obtenerCampos() {
  return {
    nombre: screen.getByLabelText('Nombre', { exact: true }),
    apellido: screen.getByLabelText('Apellido', { exact: true }),
    correo: screen.getByLabelText('Correo electrónico', { exact: true }),
    run: screen.getByLabelText('RUN (sin puntos ni guion)', { exact: true }),
    password: screen.getByLabelText('Contraseña', { exact: true }),
    passwordConfirm: screen.getByLabelText('Confirmar contraseña', { exact: true }),
    region: screen.getByLabelText('Región', { exact: true }),
    comuna: screen.getByLabelText('Comuna', { exact: true }),
  }
}

function completarFormulario(cambios = {}) {
  const datos = {
    nombre: 'Ana',
    apellido: 'Pérez',
    correo: 'registro.pruebas@gmail.com',
    run: '123456785',
    password: 'clave123',
    passwordConfirm: 'clave123',
    ...cambios,
  }

  const campos = obtenerCampos()

  for (const [nombre, valor] of Object.entries(datos)) {
    fireEvent.change(campos[nombre], {
      target: { value: valor },
    })
  }

  fireEvent.change(campos.region, {
    target: { value: regionPrueba },
  })

  fireEvent.change(campos.comuna, {
    target: { value: comunaPrueba },
  })

  fireEvent.click(
    screen.getByRole('radio', {
      name: 'Radioescucha Oficial',
      exact: true,
    }),
  )

  return campos
}

async function crearCuenta(usuario) {
  await usuario.click(
    screen.getByRole('button', {
      name: 'Crear cuenta',
      exact: true,
    }),
  )
}

describe('Registro con API REST', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('muestra el formulario y mantiene la comuna deshabilitada al inicio', () => {
    montarRegistro()

    expect(
      screen.getByRole('heading', {
        name: 'Únete a Jugoseo',
        exact: true,
      }),
    ).toBeInTheDocument()

    const campos = obtenerCampos()
    expect(campos.nombre).toHaveValue('')
    expect(campos.correo).toHaveValue('')
    expect(campos.comuna).toBeDisabled()

    expect(screen.getByRole('radio', {
      name: 'Socio VIP', exact: true,
    })).not.toBeChecked()
    expect(screen.getByRole('radio', {
      name: 'Radioescucha Oficial', exact: true,
    })).not.toBeChecked()

    expect(screen.getByRole('link', {
      name: /Volver a la portada/,
    })).toHaveAttribute('href', '/')

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('rechaza el envío vacío sin consultar la API', async () => {
    const usuario = userEvent.setup()
    montarRegistro()

    await crearCuenta(usuario)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Revisa los campos marcados en rojo antes de continuar.',
    )

    const campos = obtenerCampos()
    expect(campos.nombre).toHaveClass('is-invalid')
    expect(campos.apellido).toHaveClass('is-invalid')
    expect(campos.correo).toHaveClass('is-invalid')
    expect(campos.run).toHaveClass('is-invalid')
    expect(campos.password).toHaveClass('is-invalid')

    expect(screen.getByText('Selecciona un tipo de registro.'))
      .toBeInTheDocument()
    expect(solicitarApi).not.toHaveBeenCalled()
  })

  it('valida el nombre al salir del campo y permite corregirlo', async () => {
    const usuario = userEvent.setup()
    montarRegistro()

    const { nombre } = obtenerCampos()
    expect(nombre).not.toHaveClass('is-invalid')

    await usuario.click(nombre)
    await usuario.tab()
    expect(nombre).toHaveClass('is-invalid')
    expect(nombre).toHaveAttribute('aria-invalid', 'true')

    await usuario.type(nombre, 'Ana')
    await usuario.tab()
    expect(nombre).toHaveClass('is-valid')
    expect(nombre).toHaveAttribute('aria-invalid', 'false')
  })

  it('habilita comunas y limpia la selección al cambiar de región', async () => {
    const usuario = userEvent.setup()
    montarRegistro()

    const { region, comuna } = obtenerCampos()
    expect(comuna).toBeDisabled()

    await usuario.selectOptions(region, regionPrueba)
    expect(comuna).toBeEnabled()

    await usuario.selectOptions(comuna, comunaPrueba)
    expect(comuna).toHaveValue(comunaPrueba)

    await usuario.selectOptions(region, regiones[1])
    expect(comuna).toHaveValue('')
    expect(screen.getByRole('option', {
      name: 'Selecciona una comuna', exact: true,
    })).toBeInTheDocument()
  })

  it('rechaza un RUN incorrecto y contraseñas distintas sin llamar a la API', async () => {
    const usuario = userEvent.setup()
    montarRegistro()

    const campos = completarFormulario({
      run: '123456784',
      passwordConfirm: 'otra123',
    })

    await crearCuenta(usuario)

    expect(screen.getByText(
      'El RUN ingresado tiene un dígito verificador incorrecto.',
    )).toBeInTheDocument()
    expect(screen.getByText('Las contraseñas no coinciden.'))
      .toBeInTheDocument()
    expect(campos.run).toHaveClass('is-invalid')
    expect(campos.passwordConfirm).toHaveClass('is-invalid')
    expect(solicitarApi).not.toHaveBeenCalled()
  })

  it('registra por la API con datos normalizados y limpia el formulario', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockResolvedValue({ nombre: 'Ana' })
    montarRegistro()

    const campos = completarFormulario({
      nombre: '  Ana  ',
      apellido: '  Pérez  ',
      correo: 'REGISTRO.PRUEBAS@GMAIL.COM',
    })

    await crearCuenta(usuario)

    await waitFor(() => {
      expect(solicitarApi).toHaveBeenCalledWith('/api/v1/auth/registro', {
        metodo: 'POST',
        datos: {
          nombre: 'Ana',
          apellido: 'Pérez',
          correo: 'registro.pruebas@gmail.com',
          run: '123456785',
          password: 'clave123',
          fechaNacimiento: null,
          direccion: null,
          region: regionPrueba,
          comuna: comunaPrueba,
          tipo: 'Radioescucha Oficial',
        },
      })
    })

    expect(await screen.findByRole('status')).toHaveClass('alert-success')
    expect(screen.getByRole('status')).toHaveTextContent(
      '¡Listo, Ana! Tu cuenta como Radioescucha Oficial fue creada.',
    )

    expect(campos.nombre).toHaveValue('')
    expect(campos.correo).toHaveValue('')
    expect(campos.password).toHaveValue('')
    expect(campos.region).toHaveValue('')
    expect(campos.comuna).toBeDisabled()
    expect(screen.getByRole('radio', {
      name: 'Radioescucha Oficial', exact: true,
    })).not.toBeChecked()
  })

  it('muestra el error de correo duplicado que responde la API', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockRejectedValue(new Error('El correo ya está registrado.'))
    montarRegistro()
    const campos = completarFormulario()

    await crearCuenta(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'El correo ya está registrado.',
    )
    expect(campos.correo).toHaveClass('is-invalid')
    expect(campos.nombre).toHaveValue('Ana')
    expect(solicitarApi).toHaveBeenCalledOnce()
  })

  it('muestra el error de RUN duplicado que responde la API', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockRejectedValue(new Error('El RUN ya está registrado.'))
    montarRegistro()
    const campos = completarFormulario()

    await crearCuenta(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'El RUN ya está registrado.',
    )
    expect(campos.run).toHaveClass('is-invalid')
    expect(campos.nombre).toHaveValue('Ana')
    expect(solicitarApi).toHaveBeenCalledOnce()
  })

  it('rechaza localmente un correo interno reservado para personal', async () => {
    const usuario = userEvent.setup()
    montarRegistro()
    const campos = completarFormulario({
      correo: 'admin@jugoseo.com',
    })

    await crearCuenta(usuario)

    expect(campos.correo).toHaveClass('is-invalid')
    expect(screen.getByText(/Los correos @jugoseo\.com están reservados/))
      .toBeInTheDocument()
    expect(solicitarApi).not.toHaveBeenCalled()
  })

  it('informa errores de conexión sin limpiar los datos ingresados', async () => {
    const usuario = userEvent.setup()
    solicitarApi.mockRejectedValue(
      new Error('No se pudo conectar con el servidor.'),
    )
    montarRegistro()
    const campos = completarFormulario()

    await crearCuenta(usuario)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
    expect(screen.getByRole('status')).toHaveClass('alert-danger')
    expect(campos.nombre).toHaveValue('Ana')
    expect(campos.correo).toHaveValue('registro.pruebas@gmail.com')
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled()
    expect(solicitarApi).toHaveBeenCalledOnce()
  })
})

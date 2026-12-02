import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import PanelUsuarios from '../components/PanelUsuarios.jsx'
import {
  listarUsuariosApi,
  crearUsuarioInternoApi,
  actualizarUsuarioApi,
  eliminarUsuarioApi,
} from '../services/usuariosApi.js'

const { datosCreacion, datosEdicion } = vi.hoisted(() => ({
  datosCreacion: {
    nombre: 'Pedro',
    apellido: 'Soto',
    correo: 'pedro@jugoseo.com',
    rol: 'Locutor',
    password: 'clave123',
    passwordConfirm: 'clave123',
  },
  datosEdicion: {
    nombre: 'Ana María',
    apellido: 'Pérez',
    rol: 'Cliente',
    tipo: 'Socio VIP',
    password: '',
    passwordConfirm: '',
  },
}))

vi.mock('../services/usuariosApi.js', () => ({
  listarUsuariosApi: vi.fn(),
  crearUsuarioInternoApi: vi.fn(),
  actualizarUsuarioApi: vi.fn(),
  eliminarUsuarioApi: vi.fn(),
}))

vi.mock('../components/UsuarioInternoModal.jsx', async () => {
  const { useState } = await import('react')
  return {
    default: function CreacionSimulada({ usuarios, cerrar, guardar }) {
      const [error, setError] = useState('')
      return (
        <div role="dialog" aria-label="Creación interna de prueba">
          <p>Usuarios recibidos: {usuarios.length}</p>
          {error && <p role="alert">{error}</p>}
          <button
            type="button"
            onClick={async () => {
              try {
                await guardar(datosCreacion)
              } catch (fallo) {
                setError(fallo.message)
              }
            }}
          >
            Guardar creación de prueba
          </button>
          <button type="button" onClick={cerrar}>
            Cerrar creación de prueba
          </button>
        </div>
      )
    },
  }
})

vi.mock('../components/EditarUsuarioModal.jsx', async () => {
  const { useState } = await import('react')
  return {
    default: function EdicionSimulada({ usuario, cerrar, guardar }) {
      const [error, setError] = useState('')
      return (
        <div role="dialog" aria-label="Edición de usuario de prueba">
          <p>Cuenta recibida: {usuario.correo}</p>
          {error && <p role="alert">{error}</p>}
          <button
            type="button"
            onClick={async () => {
              const resultado = await guardar(datosEdicion)
              if (!resultado.ok) setError(resultado.mensaje)
            }}
          >
            Guardar edición de prueba
          </button>
          <button type="button" onClick={cerrar}>
            Cerrar edición de prueba
          </button>
        </div>
      )
    },
  }
})

const usuariosPrueba = [
  {
    id: 1,
    nombre: 'Administradora',
    apellido: 'Actual',
    correo: 'ADMIN@JUGOSEO.COM',
    rol: 'Administrador',
    tipo: null,
    fechaCreacion: '2026-10-01T12:00:00.000Z',
  },
  {
    id: 2,
    nombre: 'Cuenta',
    apellido: 'Demo',
    correo: 'demo@gmail.com',
    rol: 'Cliente',
    tipo: 'Radioescucha Oficial',
    fechaCreacion: null,
  },
  {
    id: 3,
    nombre: 'Ana',
    apellido: 'Pérez',
    correo: 'ana@gmail.com',
    rol: 'Cliente',
    tipo: 'Socio VIP',
    fechaCreacion: 'fecha-invalida',
  },
]

function MarcoConSesion() {
  return (
    <Outlet
      context={{
        sesion: {
          cuentaId: 1,
          usuario: 'Administradora Actual',
          correo: 'admin@jugoseo.com',
          rol: 'Administrador',
        },
      }}
    />
  )
}

function montarPanel() {
  render(
    <MemoryRouter initialEntries={['/panel-prueba']}>
      <Routes>
        <Route element={<MarcoConSesion />}>
          <Route path="/panel-prueba" element={<PanelUsuarios />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function boton(nombre) {
  return screen.getByRole('button', { name: nombre, exact: true })
}

function filaUsuario(correo) {
  return within(screen.getByText(correo, { exact: true }).closest('tr'))
}

async function cargarPanel() {
  montarPanel()
  await screen.findByRole('table')
}

async function abrirEdicion(usuario) {
  await usuario.click(
    filaUsuario('ana@gmail.com').getByRole('button', { name: 'Editar' }),
  )
}

async function solicitarEliminacion(usuario) {
  await usuario.click(
    filaUsuario('ana@gmail.com').getByRole('button', { name: 'Eliminar' }),
  )
}

describe('PanelUsuarios con API REST', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    listarUsuariosApi.mockResolvedValue(usuariosPrueba)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('carga desde la API y muestra los usuarios reales', async () => {
    montarPanel()
    expect(screen.getByText('Cargando usuarios...')).toBeInTheDocument()
    await screen.findByRole('table')
    expect(listarUsuariosApi).toHaveBeenCalledOnce()
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4)
    expect(filaUsuario('ADMIN@JUGOSEO.COM').getByText('Tu cuenta')).toBeInTheDocument()
    expect(filaUsuario('ADMIN@JUGOSEO.COM').queryByRole('button')).toBeNull()
    expect(filaUsuario('demo@gmail.com').getByRole('button', { name: 'Editar' })).toBeEnabled()
    expect(filaUsuario('ana@gmail.com').getByText('MySQL')).toBeInTheDocument()
    expect(filaUsuario('ana@gmail.com').getByText('—')).toBeInTheDocument()
  })

  it('permite ver una lista de usuarios vacía', async () => {
    listarUsuariosApi.mockResolvedValue([])
    await cargarPanel()
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(1)
    expect(boton('Crear cuenta interna')).toBeEnabled()
  })

  it('muestra el error de GET y bloquea la creación', async () => {
    listarUsuariosApi.mockRejectedValue(new Error('Error simulado de lectura'))
    montarPanel()
    expect(await screen.findByRole('alert')).toHaveTextContent('Error simulado de lectura')
    expect(boton('Crear cuenta interna')).toBeDisabled()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('abre y cierra la creación sin llamar a POST', async () => {
    const usuario = userEvent.setup()
    await cargarPanel()
    await usuario.click(boton('Crear cuenta interna'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Usuarios recibidos: 3')).toBeInTheDocument()
    await usuario.click(boton('Cerrar creación de prueba'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(crearUsuarioInternoApi).not.toHaveBeenCalled()
  })

  it('crea una cuenta con POST y vuelve a consultar el listado', async () => {
    const usuario = userEvent.setup()
    crearUsuarioInternoApi.mockResolvedValue({ id: 4 })
    listarUsuariosApi
      .mockResolvedValueOnce(usuariosPrueba)
      .mockResolvedValueOnce([
        ...usuariosPrueba,
        { ...datosCreacion, id: 4, fechaCreacion: null },
      ])
    await cargarPanel()
    await usuario.click(boton('Crear cuenta interna'))
    await usuario.click(boton('Guardar creación de prueba'))
    await waitFor(() => {
      expect(crearUsuarioInternoApi).toHaveBeenCalledWith(datosCreacion)
    })
    expect(await screen.findByText('pedro@jugoseo.com')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Cuenta creada correctamente en MySQL.')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(listarUsuariosApi).toHaveBeenCalledTimes(2)
  })

  it('mantiene el modal abierto cuando POST falla', async () => {
    const usuario = userEvent.setup()
    crearUsuarioInternoApi.mockRejectedValue(new Error('Creación rechazada'))
    await cargarPanel()
    await usuario.click(boton('Crear cuenta interna'))
    await usuario.click(boton('Guardar creación de prueba'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Creación rechazada')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('abre la edición y permite cancelarla', async () => {
    const usuario = userEvent.setup()
    await cargarPanel()
    await abrirEdicion(usuario)
    expect(screen.getByText('Cuenta recibida: ana@gmail.com')).toBeInTheDocument()
    await usuario.click(boton('Cerrar edición de prueba'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(actualizarUsuarioApi).not.toHaveBeenCalled()
  })

  it('edita por ID con PUT y actualiza el listado', async () => {
    const usuario = userEvent.setup()
    actualizarUsuarioApi.mockResolvedValue({ id: 3 })
    listarUsuariosApi
      .mockResolvedValueOnce(usuariosPrueba)
      .mockResolvedValueOnce([
        usuariosPrueba[0],
        usuariosPrueba[1],
        { ...usuariosPrueba[2], ...datosEdicion },
      ])
    await cargarPanel()
    await abrirEdicion(usuario)
    await usuario.click(boton('Guardar edición de prueba'))
    await waitFor(() => {
      expect(actualizarUsuarioApi).toHaveBeenCalledWith(3, datosEdicion)
    })
    expect(await screen.findByText('Ana María Pérez')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Cuenta actualizada correctamente.')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('muestra el error de PUT sin cerrar el modal', async () => {
    const usuario = userEvent.setup()
    actualizarUsuarioApi.mockRejectedValue(new Error('Edición rechazada'))
    await cargarPanel()
    await abrirEdicion(usuario)
    await usuario.click(boton('Guardar edición de prueba'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Edición rechazada')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('elimina por ID con DELETE y recarga la tabla', async () => {
    const usuario = userEvent.setup()
    eliminarUsuarioApi.mockResolvedValue(null)
    listarUsuariosApi
      .mockResolvedValueOnce(usuariosPrueba)
      .mockResolvedValueOnce(usuariosPrueba.slice(0, 2))
    await cargarPanel()
    await solicitarEliminacion(usuario)
    await waitFor(() => {
      expect(eliminarUsuarioApi).toHaveBeenCalledWith(3)
    })
    await waitFor(() => {
      expect(screen.queryByText('ana@gmail.com')).not.toBeInTheDocument()
    })
    expect(window.confirm).toHaveBeenCalledWith(
      '¿Eliminar la cuenta "ana@gmail.com"? Esta acción no se puede deshacer.',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Cuenta eliminada correctamente.')
  })

  it('no llama a DELETE si se cancela la confirmación', async () => {
    const usuario = userEvent.setup()
    window.confirm.mockReturnValue(false)
    await cargarPanel()
    await solicitarEliminacion(usuario)
    expect(eliminarUsuarioApi).not.toHaveBeenCalled()
    expect(screen.getByText('ana@gmail.com')).toBeInTheDocument()
  })

  it('mantiene la cuenta y muestra el error si DELETE falla', async () => {
    const usuario = userEvent.setup()
    eliminarUsuarioApi.mockRejectedValue(new Error('El servidor rechazó la eliminación'))
    await cargarPanel()
    await solicitarEliminacion(usuario)
    expect(await screen.findByRole('status')).toHaveTextContent(
      'El servidor rechazó la eliminación',
    )
    expect(screen.getByText('ana@gmail.com')).toBeInTheDocument()
    expect(eliminarUsuarioApi).toHaveBeenCalledWith(3)
  })

  it('advierte cuando el dominio no corresponde al rol', async () => {
    listarUsuariosApi.mockResolvedValue([
      usuariosPrueba[0],
      { ...usuariosPrueba[2], correo: 'locutor@gmail.com', rol: 'Locutor' },
    ])
    await cargarPanel()
    expect(filaUsuario('locutor@gmail.com').getByText('Revisar dominio o rol'))
      .toBeInTheDocument()
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import PanelProgramasApi from '../components/PanelProgramasApi.jsx'
import * as api from '../services/programasApi.js'
import { listarUsuariosApi } from '../services/usuariosApi.js'

vi.mock('../services/programasApi.js', () => ({
  listarProgramasApi: vi.fn(), crearProgramaApi: vi.fn(),
  actualizarProgramaApi: vi.fn(), eliminarProgramaApi: vi.fn(),
}))
vi.mock('../services/usuariosApi.js', () => ({ listarUsuariosApi: vi.fn() }))

const horario = { diaSemana: 'MONDAY', horaInicio: '20:00', horaFin: '22:00' }
const programa = { id: 1, nombre: 'Programa original', descripcion: 'Música', locutorId: 3, slug: 'programa-original', conductor: 'DJ', imagen: 'radio.png', activo: true, horarios: [horario], ...horario, parrafos: [], caracteristicas: [] }
const nuevo = { ...programa, id: 2, nombre: 'Programa nuevo', slug: 'programa-nuevo', locutorId: null }
const locutores = [{ id: 3, nombre: 'Ana', apellido: 'Prueba', rol: 'Locutor', activo: true, correo: 'ana@example.test' }, { id: 4, nombre: 'Luis', apellido: 'Inactivo', rol: 'Locutor', activo: false }, { id: 5, nombre: 'Otro', apellido: 'Cliente', rol: 'Cliente', activo: true }]
const boton = nombre => screen.getByRole('button', { name: nombre, exact: true })
const cargar = async () => { render(<PanelProgramasApi />); await screen.findByRole('heading', { name: programa.nombre }) }
const cambiar = (d, nombre, valor) => fireEvent.change(d.getByLabelText(nombre), { target: { value: valor } })

beforeEach(() => {
  vi.resetAllMocks()
  api.listarProgramasApi.mockImplementation(async () => [programa])
  listarUsuariosApi.mockImplementation(async () => locutores)
  api.crearProgramaApi.mockImplementation(async () => nuevo)
  api.actualizarProgramaApi.mockImplementation(async () => ({ ...programa, nombre: 'Programa editado' }))
  api.eliminarProgramaApi.mockImplementation(async () => null)
})

describe('PanelProgramasApi', () => {
  it('consulta programas y locutores reales y muestra sus horarios y estados', async () => {
    api.listarProgramasApi.mockImplementation(async () => [programa, { ...nuevo, activo: false, descripcion: '', horarios: [{ ...horario, horaInicio: '22:00', horaFin: '01:00' }] }, { ...nuevo, id: 4, nombre: 'Sin locutor válido', locutorId: 99 }])
    render(<PanelProgramasApi />)
    expect(boton('Crear programa')).toBeDisabled()
    await screen.findByRole('heading', { name: programa.nombre })
    expect(screen.getByText(/Ana Prueba/)).toBeInTheDocument()
    expect(screen.getByText(/Sin asignar/)).toBeInTheDocument()
    expect(screen.getByText(/Locutor ID 99/)).toBeInTheDocument()
    expect(screen.getByText('Sin descripción.')).toBeInTheDocument()
    expect(screen.getByText(/día siguiente/)).toBeInTheDocument()
    expect(screen.getByText(/Inactivo/)).toBeInTheDocument()
    expect(listarUsuariosApi).toHaveBeenCalledTimes(1)
  })
  it('muestra un catálogo vacío', async () => {
    api.listarProgramasApi.mockImplementation(async () => [])
    render(<PanelProgramasApi />)
    await screen.findByText(/Todavía no hay programas registrados/)
    expect(boton('Crear programa')).toBeEnabled()
  })
  it('informa el error cuando no se pueden consultar los locutores', async () => {
    listarUsuariosApi.mockImplementationOnce(async () => { throw new Error('Usuarios no disponible') })
    render(<PanelProgramasApi />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuarios no disponible')
    expect(boton('Crear programa')).toBeDisabled()
  })
  it('ofrece solo locutores activos y permite cancelar la creación', async () => {
    await cargar()
    fireEvent.click(boton('Crear programa'))
    const d = within(await screen.findByRole('dialog'))
    const selector = within(d.getByLabelText('Locutor asignado'))
    expect(selector.getByRole('option', { name: /Ana Prueba/ })).toBeInTheDocument()
    expect(selector.queryByRole('option', { name: /Luis Inactivo/ })).not.toBeInTheDocument()
    expect(selector.queryByRole('option', { name: /Otro Cliente/ })).not.toBeInTheDocument()
    fireEvent.click(d.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.crearProgramaApi).not.toHaveBeenCalled()
  })
  it('crea un programa con un horario y actualiza el listado', async () => {
    await cargar()
    fireEvent.click(boton('Crear programa'))
    const d = within(await screen.findByRole('dialog'))
    cambiar(d, 'Nombre del programa', nuevo.nombre)
    cambiar(d, 'Inicio 1', '20:00')
    cambiar(d, 'Término 1', '22:00')
    fireEvent.click(d.getByRole('button', { name: 'Crear programa' }))
    await screen.findByText('Programa creado correctamente.')
    expect(api.crearProgramaApi).toHaveBeenCalledWith(expect.objectContaining({ nombre: nuevo.nombre, slug: nuevo.slug, locutorId: null, horarios: [expect.objectContaining({ diaSemana: 'MONDAY' })] }))
    expect(screen.getByRole('heading', { name: nuevo.nombre })).toBeInTheDocument()
  })
  it('edita un programa mediante su identificador', async () => {
    await cargar()
    fireEvent.click(boton('Editar'))
    const d = within(await screen.findByRole('dialog'))
    cambiar(d, 'Nombre del programa', 'Programa editado')
    fireEvent.click(d.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('Programa actualizado correctamente.')
    expect(api.actualizarProgramaApi).toHaveBeenCalledWith(1, expect.objectContaining({ nombre: 'Programa editado', locutorId: 3 }))
    expect(screen.getByRole('heading', { name: 'Programa editado' })).toBeInTheDocument()
  })
  it('informa el error de guardado sin cerrar el formulario', async () => {
    api.actualizarProgramaApi.mockImplementationOnce(async () => { throw new Error('Horario ocupado') })
    await cargar()
    fireEvent.click(boton('Editar'))
    const d = within(await screen.findByRole('dialog'))
    fireEvent.click(d.getByRole('button', { name: 'Guardar cambios' }))
    expect(await d.findByRole('alert')).toHaveTextContent('Horario ocupado')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
  it('no elimina si se rechaza la confirmación', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    await cargar()
    fireEvent.click(boton('Eliminar'))
    expect(api.eliminarProgramaApi).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: programa.nombre })).toBeInTheDocument()
  })
  it('elimina un programa tras confirmar', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await cargar()
    fireEvent.click(boton('Eliminar'))
    await screen.findByText('Programa eliminado correctamente.')
    expect(api.eliminarProgramaApi).toHaveBeenCalledWith(1)
    expect(screen.queryByRole('heading', { name: programa.nombre })).not.toBeInTheDocument()
  })
  it('conserva el programa y muestra el error de eliminación', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.eliminarProgramaApi.mockImplementationOnce(async () => { throw new Error('Programa en emisión') })
    await cargar()
    fireEvent.click(boton('Eliminar'))
    await screen.findByText('Programa en emisión')
    expect(screen.getByRole('heading', { name: programa.nombre })).toBeInTheDocument()
    expect(boton('Eliminar')).toBeEnabled()
  })
})

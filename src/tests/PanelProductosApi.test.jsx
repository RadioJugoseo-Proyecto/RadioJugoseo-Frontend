import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import PanelProductosApi from '../components/PanelProductosApi.jsx'
import * as api from '../services/tiendaApi.js'

vi.mock('../services/tiendaApi.js', () => ({
  listarProductosApi: vi.fn(), obtenerProductoApi: vi.fn(),
  guardarProductoApi: vi.fn(), eliminarProductoApi: vi.fn(),
}))

const producto = { id: 1, codigo: 'POL001', nombre: 'Polera original', descripcion: 'Algodón', categoria: 'Poleras', precio: 1000, stock: 8, imagen: 'img/polera1.jpg' }
const nuevo = { ...producto, id: 2, codigo: 'TEST002', nombre: 'Polera nueva', stock: 0 }
const boton = nombre => screen.getByRole('button', { name: nombre, exact: true })
const cargar = async () => { render(<PanelProductosApi />); await screen.findByText(producto.nombre) }
const cambiar = (d, nombre, valor) => fireEvent.change(d.getByLabelText(nombre), { target: { value: valor } })

beforeEach(() => {
  vi.resetAllMocks()
  api.listarProductosApi.mockImplementation(async () => [producto])
  api.obtenerProductoApi.mockImplementation(async () => producto)
  api.guardarProductoApi.mockImplementation(async () => nuevo)
  api.eliminarProductoApi.mockImplementation(async () => null)
})

describe('PanelProductosApi', () => {
  it('carga el catálogo remoto y distingue stock bajo y agotado', async () => {
    api.listarProductosApi.mockImplementation(async () => [producto, nuevo, { ...nuevo, id: 3, codigo: 'TEST003', nombre: 'Polera escasa', stock: 3 }])
    render(<PanelProductosApi />)
    expect(boton('Crear producto')).toBeDisabled()
    await screen.findByText('Polera original')
    expect(screen.getByText('0 · Agotado')).toBeInTheDocument()
    expect(screen.getByText('3 · Stock bajo')).toBeInTheDocument()
    expect(api.listarProductosApi).toHaveBeenCalledTimes(1)
  })
  it('muestra un catálogo vacío', async () => {
    api.listarProductosApi.mockImplementation(async () => [])
    render(<PanelProductosApi />)
    await screen.findByText('No hay productos disponibles.')
    expect(boton('Crear producto')).toBeEnabled()
  })
  it('informa un error de carga y permite actualizar', async () => {
    api.listarProductosApi.mockImplementationOnce(async () => { throw new Error('Catálogo no disponible') })
    render(<PanelProductosApi />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Catálogo no disponible')
    expect(boton('Crear producto')).toBeDisabled()
    fireEvent.click(boton('Actualizar'))
    await screen.findByText(producto.nombre)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('crea un producto mediante el formulario y actualiza el listado', async () => {
    await cargar()
    fireEvent.click(boton('Crear producto'))
    const d = within(await screen.findByRole('dialog'))
    cambiar(d, 'Código', nuevo.codigo)
    cambiar(d, 'Nombre', nuevo.nombre)
    cambiar(d, 'Categoría', nuevo.categoria)
    cambiar(d, 'Precio en pesos chilenos', '1000')
    cambiar(d, 'Stock', '0')
    cambiar(d, 'Archivo de imagen', 'polera1.jpg')
    fireEvent.click(d.getByRole('button', { name: 'Crear producto' }))
    await screen.findByText('Producto creado.')
    expect(api.guardarProductoApi).toHaveBeenCalledWith(null, expect.objectContaining({ codigo: nuevo.codigo, nombre: nuevo.nombre, stock: '0' }))
    expect(screen.getByText(nuevo.nombre)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
  it('edita un producto después de verificar que no cambió en el servidor', async () => {
    api.guardarProductoApi.mockImplementation(async () => ({ ...producto, precio: 2000 }))
    await cargar()
    fireEvent.click(boton('Editar'))
    const d = within(await screen.findByRole('dialog'))
    cambiar(d, 'Precio en pesos chilenos', '2000')
    fireEvent.click(d.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('Producto actualizado.')
    expect(api.obtenerProductoApi).toHaveBeenCalledWith(1)
    expect(api.guardarProductoApi).toHaveBeenCalledWith(1, expect.objectContaining({ precio: '2000' }))
  })
  it('rechaza una edición obsoleta y vuelve a consultar el catálogo', async () => {
    api.obtenerProductoApi.mockImplementation(async () => ({ ...producto, stock: 7 }))
    await cargar()
    fireEvent.click(boton('Editar'))
    const d = within(await screen.findByRole('dialog'))
    fireEvent.click(d.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('El producto cambió. Cierra el formulario y vuelve a abrirlo.')
    expect(api.guardarProductoApi).not.toHaveBeenCalled()
    await waitFor(() => expect(api.listarProductosApi).toHaveBeenCalledTimes(2))
  })
  it('informa errores de guardado sin insertar un producto', async () => {
    api.guardarProductoApi.mockImplementationOnce(async () => { throw new Error('Código duplicado en servidor') })
    await cargar()
    fireEvent.click(boton('Editar'))
    const d = within(await screen.findByRole('dialog'))
    fireEvent.click(d.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('Código duplicado en servidor')
    expect(screen.queryByText(nuevo.nombre)).not.toBeInTheDocument()
  })
  it('cierra el formulario sin guardar', async () => {
    await cargar()
    fireEvent.click(boton('Crear producto'))
    const d = within(await screen.findByRole('dialog'))
    fireEvent.click(d.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.guardarProductoApi).not.toHaveBeenCalled()
  })
  it('no elimina si se cancela la confirmación', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    await cargar()
    fireEvent.click(boton('Eliminar'))
    expect(api.eliminarProductoApi).not.toHaveBeenCalled()
    expect(screen.getByText(producto.nombre)).toBeInTheDocument()
  })
  it('elimina un producto y actualiza el listado', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await cargar()
    fireEvent.click(boton('Eliminar'))
    await screen.findByText('Producto eliminado.')
    expect(api.eliminarProductoApi).toHaveBeenCalledWith(1)
    expect(screen.queryByText(producto.nombre)).not.toBeInTheDocument()
  })
  it('conserva el producto cuando falla la eliminación', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.eliminarProductoApi.mockImplementationOnce(async () => { throw new Error('No se pudo eliminar') })
    await cargar()
    fireEvent.click(boton('Eliminar'))
    await screen.findByText('No se pudo eliminar')
    await screen.findByText(producto.nombre)
    expect(api.listarProductosApi).toHaveBeenCalledTimes(2)
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import PedidosApi, { PanelPedidosApi } from '../components/PedidosApi.jsx'
import { solicitarApi } from '../services/api.js'

vi.mock('../services/api.js', () => ({ solicitarApi: vi.fn() }))
const pedido = { id: 9, usuarioId: 3, fechaCreacion: '2026-11-25T15:00:00', estado: 'PENDIENTE', total: 2000, detalles: [{ productoId: 1, nombre: 'Polera', precioUnitario: 1000, cantidad: 2, subtotal: 2000 }] }
let pedidos, usuarios, errorLectura, errorOperacion, errorUsuarios
const btn = name => screen.getByRole('button', { name, exact: true })
const abrir = async (admin = false) => { render(admin ? <PanelPedidosApi /> : <PedidosApi />); await screen.findByRole('heading', { name: 'Pedido #9' }) }
beforeEach(() => {
  vi.resetAllMocks()
  pedidos = [structuredClone(pedido)]
  usuarios = [{ id: 3, correo: 'cliente@example.test' }]
  errorLectura = errorOperacion = errorUsuarios = ''
  solicitarApi.mockImplementation(async (ruta, opciones) => {
    if (ruta === '/api/v1/usuarios') { if (errorUsuarios) throw new Error(errorUsuarios); return usuarios }
    if (['/api/v1/pedidos', '/api/v1/pedidos/mios'].includes(ruta)) { if (errorLectura) throw new Error(errorLectura); return pedidos }
    if (ruta.endsWith('/estado') || ruta.endsWith('/cancelar')) {
      if (errorOperacion) throw new Error(errorOperacion)
      pedidos = pedidos.map(p => ({ ...p, estado: opciones.datos.estado || 'CANCELADO', motivoCancelacion: opciones.datos.motivo }))
      return pedidos[0]
    }
    throw new Error('Ruta inesperada: ' + ruta)
  })
})
describe('PedidosApi', () => {
  it('consulta pedidos propios y permite abrir y cerrar el detalle', async () => {
    await abrir()
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/pedidos/mios')
    expect(solicitarApi).not.toHaveBeenCalledWith('/api/v1/usuarios')
    expect(screen.queryByRole('button', { name: /Pasar a/ })).not.toBeInTheDocument()
    fireEvent.click(btn('Ver detalle'))
    expect(screen.getByRole('cell', { name: 'Polera' })).toBeInTheDocument()
    fireEvent.click(btn('Ocultar detalle'))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
  it.each([false,true])('informa un listado vacío (admin=%s)', async admin => {
    pedidos = []; render(admin ? <PanelPedidosApi /> : <PedidosApi />)
    await screen.findByText(admin ? 'No hay pedidos registrados.' : 'Todavía no tienes pedidos registrados.')
  })
  it('permite reintentar después de un error de lectura', async () => {
    errorLectura = 'Servidor no disponible'; render(<PedidosApi />)
    expect(await screen.findByRole('alert')).toHaveTextContent(errorLectura)
    errorLectura = ''; fireEvent.click(btn('Actualizar'))
    await screen.findByRole('heading', {name:'Pedido #9'})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('admin consulta todos los pedidos y los identifica por correo', async () => {
    await abrir(true)
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/pedidos')
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/usuarios')
    await screen.findByText('Cliente: cliente@example.test')
    expect(btn('Pasar a En preparación')).toBeEnabled()
  })
  it('conserva el listado si no se pueden consultar los usuarios', async () => {
    errorUsuarios = 'Usuarios no disponibles'; await abrir(true)
    await screen.findByText('Cliente: ID 3')
  })
  it('avanza el estado y vuelve a consultar los pedidos', async () => {
    vi.spyOn(window,'confirm').mockReturnValue(true)
    await abrir(true); fireEvent.click(btn('Pasar a En preparación'))
    await screen.findByText('El pedido #9 cambió a "En preparación".')
    await screen.findByText('En preparación', {exact:true})
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/pedidos/9/estado',{metodo:'PATCH',datos:{estado:'PREPARANDO'}})
    expect(btn('Pasar a Enviado')).toBeEnabled()
  })
  it('no avanza si el administrador rechaza la confirmación', async () => {
    vi.spyOn(window,'confirm').mockReturnValue(false)
    await abrir(true); fireEvent.click(btn('Pasar a En preparación'))
    expect(solicitarApi.mock.calls.some(([r])=>r.endsWith('/estado'))).toBe(false)
  })
  it('cliente cancela el pedido con motivo y conserva el detalle', async () => {
    vi.spyOn(window,'prompt').mockReturnValue('  Prueba de integración  ')
    await abrir(); fireEvent.click(btn('Cancelar pedido'))
    await screen.findByText('El pedido #9 fue cancelado.')
    await screen.findByText('Cancelado',{exact:true})
    expect(solicitarApi).toHaveBeenCalledWith('/api/v1/pedidos/9/cancelar',{metodo:'PATCH',datos:{motivo:'Prueba de integración'}})
    expect(screen.queryByRole('button',{name:'Cancelar pedido'})).not.toBeInTheDocument()
    fireEvent.click(btn('Ver detalle')); expect(screen.getByText('Motivo de cancelación: Prueba de integración')).toBeInTheDocument()
  })
  it('no cancela al cerrar el diálogo del motivo', async () => {
    vi.spyOn(window,'prompt').mockReturnValue(null)
    await abrir(); fireEvent.click(btn('Cancelar pedido'))
    expect(solicitarApi.mock.calls.some(([r])=>r.endsWith('/cancelar'))).toBe(false)
  })
  it('rechaza motivos superiores a 200 caracteres', async () => {
    vi.spyOn(window,'prompt').mockReturnValue('a'.repeat(201))
    await abrir(); fireEvent.click(btn('Cancelar pedido'))
    await screen.findByText('El motivo no puede superar 200 caracteres.')
    expect(solicitarApi.mock.calls.some(([r])=>r.endsWith('/cancelar'))).toBe(false)
  })
  it('informa un conflicto de cancelación y vuelve a cargar el estado', async () => {
    vi.spyOn(window,'prompt').mockReturnValue(''); errorOperacion='El pedido cambió'
    await abrir(); fireEvent.click(btn('Cancelar pedido'))
    await screen.findByText(errorOperacion)
    await waitFor(()=>expect(btn('Cancelar pedido')).toBeEnabled())
    expect(solicitarApi.mock.calls.filter(([r])=>r==='/api/v1/pedidos/mios')).toHaveLength(2)
  })
  it('no ofrece acciones para un pedido entregado y muestra fecha inválida', async () => {
    pedidos=[{...pedido,estado:'ENTREGADO',fechaCreacion:'incorrecta'}]
    await abrir(true)
    expect(screen.getByText('Creado: —')).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:/Pasar a|Cancelar pedido/})).not.toBeInTheDocument()
  })
})

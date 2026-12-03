import { solicitarApi } from './api.js'

const productos = '/api/v1/productos'
const carrito = '/api/v1/carrito'
const pedidos = '/api/v1/pedidos'

export function adaptarProducto(p) {
  if (!p || !Number.isSafeInteger(p.id) || typeof p.imagenUrl !== 'string' ||
      typeof p.codigo !== 'string' || typeof p.categoria !== 'string' ||
      !Number.isSafeInteger(p.precio) || p.precio < 0 || !Number.isSafeInteger(p.stock) || p.stock < 0) {
    throw new Error('El catálogo contiene datos no válidos.')
  }
  return { ...p, descripcion: p.descripcion ?? '', imagen: p.imagenUrl }
}

export function datosProducto(d) {
  return { codigo: d.codigo.trim().toUpperCase(), nombre: d.nombre.trim(),
    descripcion: d.descripcion.trim(), categoria: d.categoria, precio: Number(d.precio),
    stock: Number(d.stock), imagenUrl: `img/${d.imagen.trim().replace(/^img\//, '')}` }
}

export async function listarProductosApi() {
  const lista = await solicitarApi(productos, { token: '' })
  if (!Array.isArray(lista)) throw new Error('No se pudo leer el catálogo.')
  return lista.map(adaptarProducto).sort((a,b) => a.id-b.id)
}
export async function obtenerProductoApi(id) {
  return adaptarProducto(await solicitarApi(`${productos}/${id}`, { token: '' }))
}
export async function guardarProductoApi(id, datos) {
  return adaptarProducto(await solicitarApi(id == null ? productos : `${productos}/${id}`, {
    metodo: id == null ? 'POST' : 'PUT', datos: datosProducto(datos),
  }))
}
export const eliminarProductoApi = id => solicitarApi(`${productos}/${id}`, { metodo: 'DELETE' })

export function adaptarCarrito(c) {
  if (!Array.isArray(c?.items)) throw new Error('Respuesta de carrito no válida.')
  return c.items.map(i => ({ ...i, id: i.productoId }))
}
export async function obtenerCarritoApi() { return adaptarCarrito(await solicitarApi(carrito)) }
export async function agregarItemApi(id, cantidad) {
  return adaptarCarrito(await solicitarApi(`${carrito}/items`, { metodo: 'POST', datos: { productoId: id, cantidad } }))
}
export async function cambiarCantidadApi(id, cantidad) {
  return adaptarCarrito(await solicitarApi(`${carrito}/items/${id}`, { metodo: 'PUT', datos: { cantidad } }))
}
export async function eliminarItemApi(id) {
  return adaptarCarrito(await solicitarApi(`${carrito}/items/${id}`, { metodo: 'DELETE' }))
}
export const vaciarCarritoApi = () => solicitarApi(carrito, { metodo: 'DELETE' })
export const confirmarPedidoApi = items => solicitarApi(pedidos, {
  metodo: 'POST',
  datos: { articulos: items.map(i => ({ productoId: i.id, cantidad: i.cantidad, precioUnitario: i.precio })) },
})

export const ETIQUETAS_PEDIDO = { PENDIENTE: 'Pendiente', PREPARANDO: 'En preparación', ENVIADO: 'Enviado', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' }
export const SIGUIENTE_PEDIDO = { PENDIENTE: 'PREPARANDO', PREPARANDO: 'ENVIADO', ENVIADO: 'ENTREGADO' }
export function adaptarPedido(p) {
  if (!Array.isArray(p?.detalles)) throw new Error('Respuesta de pedido no válida.')
  return { ...p, articulos: p.detalles.map(d => ({ ...d, id: d.productoId, precio: d.precioUnitario })) }
}
export async function listarPedidosApi(admin = false) {
  const lista = await solicitarApi(admin ? pedidos : `${pedidos}/mios`)
  if (!Array.isArray(lista)) throw new Error('No se pudieron leer los pedidos.')
  return lista.map(adaptarPedido).sort((a,b) => b.id-a.id)
}
export const avanzarPedidoApi = (id, estado) => solicitarApi(`${pedidos}/${id}/estado`, { metodo: 'PATCH', datos: { estado } })
export const cancelarPedidoApi = (id, motivo) => solicitarApi(`${pedidos}/${id}/cancelar`, { metodo: 'PATCH', datos: { motivo } })

export function conflictosCarrito(items, catalogo) {
  const porId = new Map(catalogo.map(p => [p.id, p]))
  const conflictos = {}
  for (const item of items) {
    const p = porId.get(item.id)
    if (!p) conflictos[item.id] = 'Producto no disponible. Quita este artículo para continuar.'
    else if (item.cantidad > p.stock) conflictos[item.id] = `Hay ${p.stock} unidades disponibles. Reduce la cantidad para continuar.`
  }
  return conflictos
}
export function firmaCarrito(items) {
  return JSON.stringify(items.map(i => [i.id, i.nombre, i.precio, i.cantidad]).sort((a,b) => a[0]-b[0]))
}

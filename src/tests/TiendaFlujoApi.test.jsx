import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import TiendaApi from '../components/TiendaApi.jsx'
import { solicitarApi } from '../services/api.js'
vi.mock('../services/api.js',()=>({solicitarApi:vi.fn()}))
Object.defineProperty(window,'matchMedia',{writable:true,configurable:true,value:query=>({matches:false,media:query,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return false}})})
const producto={id:1,codigo:'POL001',nombre:'Polera',categoria:'Poleras',descripcion:'Algodón',precio:1000,stock:5,imagenUrl:'img/polera1.jpg'}
const item=(cantidad=1,precio=1000)=>({productoId:1,nombre:'Polera',precio,cantidad,stockDisponible:5,subtotal:cantidad*precio})
let catalogo, items, errorCompra, errorCarga, errorItem
const btn = (name) => screen.getByRole('button',{name,exact:true})
const cargar=async()=>{render(<TiendaApi/>);await screen.findByRole('heading',{name:'Polera'})}
const carrito=async()=>{fireEvent.click(screen.getByRole('button',{name:/Ver carrito/}));const d=await screen.findByRole('dialog',{name:'Tu carrito'});await waitFor(()=>expect(within(d).getByRole('button',{name:'Ir a pagar'})).toBeEnabled());return within(d)}
const pagar=async()=>{const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Ir a pagar'}));return within(await screen.findByRole('dialog',{name:'Confirmar pedido'}))}
const solicitud=(ruta,metodo)=>solicitarApi.mock.calls.some(([r,o])=>r===ruta&&o?.metodo===metodo)
beforeEach(()=>{
  vi.resetAllMocks();catalogo=[{...producto}];items=[item()];errorCompra=errorCarga=errorItem=''
  solicitarApi.mockImplementation(async(ruta,op)=>{
    if(ruta==='/api/v1/productos'){if(errorCarga)throw new Error(errorCarga);return catalogo}
    if(ruta==='/api/v1/carrito' && op?.metodo==='DELETE'){items=[];return null}
    if(ruta==='/api/v1/carrito')return {items}
    if(ruta==='/api/v1/carrito/items/1'){
      if(errorItem)throw new Error(errorItem)
      items=op.metodo==='DELETE'?[]:[item(op.datos.cantidad)];return {items}
    }
    if(ruta==='/api/v1/carrito/items'){if(errorItem)throw new Error(errorItem);items=[item(op.datos.cantidad)];return {items}}
    if(ruta==='/api/v1/pedidos' && op?.metodo==='POST'){if(errorCompra)throw new Error(errorCompra);items=[];return {id:42}}
    throw new Error('Ruta inesperada: '+ruta)
  })
})
describe('TiendaApi - flujo comercial',()=>{
  it('muestra un catálogo vacío',async()=>{catalogo=[];render(<TiendaApi/>);await screen.findByText('No hay productos disponibles por el momento.')})
  it('permite reintentar la carga tras un error',async()=>{errorCarga='Sin conexión';render(<TiendaApi/>);await screen.findByRole('alert');errorCarga='';fireEvent.click(btn('Reintentar'));await screen.findByRole('heading',{name:'Polera'});expect(screen.queryByRole('alert')).not.toBeInTheDocument()})
  it('rechaza cantidades inválidas antes de consultar la API',async()=>{await cargar();fireEvent.change(screen.getByLabelText('Cantidad de Polera'),{target:{value:'0'}});fireEvent.click(btn('Agregar'));await screen.findByText('Ingresa una cantidad entera mayor o igual a 1.');expect(solicitud('/api/v1/carrito/items','POST')).toBe(false)})
  it('aumenta y reduce cantidades en el carrito remoto',async()=>{await cargar();const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Sumar una unidad de Polera'}));await d.findByText('Cantidad actualizada.');expect(solicitarApi).toHaveBeenCalledWith('/api/v1/carrito/items/1',{metodo:'PUT',datos:{cantidad:2}});fireEvent.click(d.getByRole('button',{name:'Restar una unidad de Polera'}));await waitFor(()=>expect(solicitarApi).toHaveBeenCalledWith('/api/v1/carrito/items/1',{metodo:'PUT',datos:{cantidad:1}}));await waitFor(()=>expect(d.getByRole('button',{name:'Ir a pagar'})).toBeEnabled())})
  it('elimina al restar la última unidad',async()=>{await cargar();const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Restar una unidad de Polera'}));await d.findByText('Tu carrito está vacío.');expect(solicitud('/api/v1/carrito/items/1','DELETE')).toBe(true)})
  it('elimina el artículo con su botón',async()=>{await cargar();const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Eliminar Polera'}));await d.findByText('Tu carrito está vacío.');expect(solicitud('/api/v1/carrito/items/1','DELETE')).toBe(true)})
  it('vacía el carrito remoto',async()=>{await cargar();const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Vaciar carrito'}));await d.findByText('Tu carrito está vacío.');expect(solicitud('/api/v1/carrito','DELETE')).toBe(true)})
  it('informa una operación rechazada y recupera el carrito remoto',async()=>{await cargar();const d=await carrito();errorItem='Stock insuficiente';fireEvent.click(d.getByRole('button',{name:'Sumar una unidad de Polera'}));await d.findByText(errorItem);await waitFor(()=>expect(d.getByRole('button',{name:'Ir a pagar'})).toBeEnabled());expect(items[0].cantidad).toBe(1)})
  it('impide confirmar un carrito vacío',async()=>{items=[];await cargar();const d=await carrito();fireEvent.click(d.getByRole('button',{name:'Ir a pagar'}));await d.findByText('Agrega productos al carrito antes de continuar.');expect(solicitud('/api/v1/pedidos','POST')).toBe(false)})
  it('detecta cambios de precio al iniciar el pago',async()=>{await cargar();const d=await carrito();items=[item(1,2000)];fireEvent.click(d.getByRole('button',{name:'Ir a pagar'}));await d.findByText('El carrito o sus precios cambiaron. Revisa el total y vuelve a continuar.');expect(solicitud('/api/v1/pedidos','POST')).toBe(false)})
  it('detecta falta de stock al iniciar el pago',async()=>{await cargar();const d=await carrito();catalogo=[{...producto,stock:0}];fireEvent.click(d.getByRole('button',{name:'Ir a pagar'}));await d.findByText('Revisa los artículos no disponibles o sus cantidades.');expect(solicitud('/api/v1/pedidos','POST')).toBe(false)})
  it('confirma el resumen aceptado y vacía el carrito',async()=>{await cargar();const d=await pagar();fireEvent.click(d.getByRole('button',{name:'Confirmar pedido'}));await screen.findByText('Pedido #42 creado. Quedó en estado Pendiente.');expect(solicitarApi).toHaveBeenCalledWith('/api/v1/pedidos',{metodo:'POST',datos:{articulos:[{productoId:1,cantidad:1,precioUnitario:1000}]}});await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Confirmar pedido'})).not.toBeInTheDocument());const c=await carrito();await c.findByText('Tu carrito está vacío.')})
  it('rechaza cambios posteriores a la aceptación del resumen',async()=>{await cargar();const d=await pagar();items=[item(2)];fireEvent.click(d.getByRole('button',{name:'Confirmar pedido'}));await waitFor(()=>expect(screen.getAllByText('El carrito cambió. Revisa el total antes de confirmar.').length).toBeGreaterThan(0));expect(solicitud('/api/v1/pedidos','POST')).toBe(false)})
  it('informa una compra rechazada por el servidor sin vaciar el carrito',async()=>{await cargar();const d=await pagar();errorCompra='Conflicto de compra';fireEvent.click(d.getByRole('button',{name:'Confirmar pedido'}));await waitFor(()=>expect(screen.getAllByText(errorCompra).length).toBeGreaterThan(0));expect(solicitud('/api/v1/pedidos','POST')).toBe(true);expect(items).toHaveLength(1)})
  it('cierra el resumen sin confirmar la compra',async()=>{await cargar();const d=await pagar();fireEvent.click(d.getByRole('button',{name:'Cancelar'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Confirmar pedido'})).not.toBeInTheDocument());expect(solicitud('/api/v1/pedidos','POST')).toBe(false)})
})

import { useEffect, useRef, useState } from 'react'
import ProductoCard from './ProductoCard.jsx'
import CarritoPanel from './CarritoPanel.jsx'
import ConfirmarPedidoModal from './ConfirmarPedidoModal.jsx'
import { listarProductosApi, obtenerCarritoApi, agregarItemApi, cambiarCantidadApi, eliminarItemApi, vaciarCarritoApi, confirmarPedidoApi, conflictosCarrito, firmaCarrito } from '../services/tiendaApi.js'

export default function TiendaApi() {
  const [productos, setProductos] = useState([])
  const [items, setItems] = useState([])
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState(null)
  const [mostrar, setMostrar] = useState(false)
  const [resumen, setResumen] = useState(null)
  const bloqueo = useRef(false)
  const conflictos = conflictosCarrito(items, productos)
  const notificar = (texto, tipo='success') => setAviso({texto,tipo})
  async function consultar() {
    const catalogo = await listarProductosApi()
    const carrito = await obtenerCarritoApi()
    setProductos(catalogo);setItems(carrito);setError('')
    return {catalogo, carrito}
  }
  async function recargar() {
    if (bloqueo.current) return
    bloqueo.current = true;setCargando(true)
    try { await consultar() }
    catch(e) {setError(e.message)}
    finally {bloqueo.current=false;setCargando(false)}
  }
  useEffect(() => {
    recargar()
    window.addEventListener('focus',recargar)
    return () => window.removeEventListener('focus',recargar)
  }, [])
  async function operar(tarea, mensaje) {
    if (bloqueo.current || error) return false
    bloqueo.current=true;setOcupado(true);setAviso(null)
    try { const nuevos = await tarea();setItems(nuevos);notificar(mensaje);return true }
    catch(e) {notificar(e.message,'danger');try {await consultar()} catch(f) {setError(f.message)};return false}
    finally {bloqueo.current=false;setOcupado(false)}
  }
  function agregar(id,cantidad) {
    if (!Number.isSafeInteger(cantidad) || cantidad < 1) {notificar('Ingresa una cantidad entera mayor o igual a 1.','danger');return false}
    return operar(() => agregarItemApi(id,cantidad),'Producto agregado al carrito.')
  }
  function cambiar(id,delta) {
    const item=items.find(i=>i.id===id)
    if (!item || ![1,-1].includes(delta)) return
    return operar(() => item.cantidad+delta < 1 ? eliminarItemApi(id) : cambiarCantidadApi(id,item.cantidad+delta),'Cantidad actualizada.')
  }
  async function pagar() {
    if (bloqueo.current || error) return
    bloqueo.current=true;setOcupado(true);setAviso(null)
    try {
      const {catalogo,carrito}=await consultar()
      if (!carrito.length) throw new Error('Agrega productos al carrito antes de continuar.')
      if (Object.keys(conflictosCarrito(carrito,catalogo)).length) throw new Error('Revisa los artículos no disponibles o sus cantidades.')
      if (firmaCarrito(items)!==firmaCarrito(carrito)) throw new Error('El carrito o sus precios cambiaron. Revisa el total y vuelve a continuar.')
      setMostrar(false);setResumen(carrito)
    } catch(e){notificar(e.message,'danger')}
    finally {bloqueo.current=false;setOcupado(false)}
  }
  async function confirmar() {
    if (bloqueo.current || !resumen) return {ok:false,mensaje:'Operación en curso.'}
    bloqueo.current=true;setOcupado(true)
    try {
      const {catalogo,carrito}=await consultar()
      if (firmaCarrito(resumen)!==firmaCarrito(carrito) || Object.keys(conflictosCarrito(carrito,catalogo)).length) throw new Error('El carrito cambió. Revisa el total antes de confirmar.')
      const pedido=await confirmarPedidoApi(resumen)
      setResumen(null);setMostrar(false);setItems([])
      notificar(`Pedido #${pedido.id} creado. Quedó en estado Pendiente.`)
      // Un fallo de lectura posterior no convierte una compra ya confirmada en fallida.
      try {await consultar()} catch(e){setError(e.message)}
      return {ok:true}
    } catch(e) {
      setResumen(null);setMostrar(true);notificar(e.message,'danger')
      try {await consultar()} catch(f){setError(f.message)}
      return {ok:false,mensaje:e.message}
    } finally {bloqueo.current=false;setOcupado(false)}
  }
  const total=items.reduce((s,i)=>s+i.cantidad,0)
  const bloqueado=cargando || ocupado || Boolean(error)
  return <section className="pagina-interna"><div className="container">
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4"><div><h1 className="pagina-titulo h3 mb-1">Tienda</h1><p className="mb-0" style={{color:'var(--jugoseo-texto-tenue)'}}>Merch oficial y entradas a eventos de Jugoseo.</p></div><button type="button" className="btn jugoseo-btn-login position-relative" onClick={()=>{setMostrar(true);recargar()}}>🛒 Ver carrito{total>0 && <span className="jugoseo-cart-badge">{total}</span>}</button></div>
    {aviso && <div className={`alert alert-${aviso.tipo}`} role="status">{aviso.texto}</div>}
    {error && <div className="alert alert-danger" role="alert">{error} <button type="button" className="btn btn-outline-light" onClick={recargar}>Reintentar</button></div>}
    {cargando && <p role="status">Cargando tienda...</p>}
    {!cargando && !error && !productos.length && <p className="jugoseo-card-texto text-center py-4">No hay productos disponibles por el momento.</p>}
    <div className="row g-4">{productos.map(p=><div className="col-sm-6 col-lg-4 col-xl-3" key={p.id}><ProductoCard key={`${p.id}-${p.imagen}`} producto={p} agregarProducto={agregar} bloqueado={bloqueado}/></div>)}</div>
    <CarritoPanel mostrar={mostrar} cerrar={()=>setMostrar(false)} items={items} conflictos={conflictos} aviso={aviso} errorCarga={error || (cargando || ocupado ? 'Operación en curso...' : '')} cambiarCantidad={cambiar} eliminarProducto={id=>operar(()=>eliminarItemApi(id),'Producto eliminado del carrito.')} vaciarCarrito={()=>operar(async()=>{await vaciarCarritoApi();return []},'Carrito vaciado.')} irAPagar={pagar}/>
    {resumen && <ConfirmarPedidoModal items={resumen} cerrar={()=>setResumen(null)} confirmar={confirmar}/>}
  </div></section>
}

import { useEffect, useRef, useState } from 'react'
import { formatearCLP } from '../utils/formatoMoneda.js'
import { listarUsuariosApi } from '../services/usuariosApi.js'
import { listarPedidosApi, avanzarPedidoApi, cancelarPedidoApi, ETIQUETAS_PEDIDO, SIGUIENTE_PEDIDO } from '../services/tiendaApi.js'

const colores={PENDIENTE:'warning text-dark',PREPARANDO:'info text-dark',ENVIADO:'primary',ENTREGADO:'success',CANCELADO:'danger'}
function fecha(valor){const d=new Date(valor);return valor && !Number.isNaN(d.getTime()) ? d.toLocaleString('es-CL') : '—'}
export default function PedidosApi({admin=false}){
  const [pedidos,setPedidos]=useState([])
  const [usuarios,setUsuarios]=useState([])
  const [cargando,setCargando]=useState(true)
  const [error,setError]=useState('')
  const [aviso,setAviso]=useState(null)
  const [abierto,setAbierto]=useState(null)
  const [ocupado,setOcupado]=useState(false)
  const bloqueo=useRef(false)
  async function consultar(){setPedidos(await listarPedidosApi(admin));setError('')}
  async function cargar(){
    if(bloqueo.current)return
    bloqueo.current=true;setCargando(true)
    try{await consultar();if(admin){try{setUsuarios(await listarUsuariosApi())}catch{setUsuarios([])}}}
    catch(e){setError(e.message)}finally{bloqueo.current=false;setCargando(false)}
  }
  useEffect(()=>{cargar();window.addEventListener('focus',cargar);return()=>window.removeEventListener('focus',cargar)},[admin])
  async function operar(p,tipo){
    if(bloqueo.current)return
    const siguiente=SIGUIENTE_PEDIDO[p.estado]
    let motivo
    if(tipo==='avanzar'){
      if(!siguiente || !window.confirm(`¿Cambiar el pedido #${p.id} a ${ETIQUETAS_PEDIDO[siguiente]}?`))return
    }else{
      motivo=window.prompt(`Cancelar pedido #${p.id}. Puedes escribir un motivo o dejarlo vacío.`)
      if(motivo===null)return
      if(motivo.trim().length>200){setAviso({tipo:'danger',texto:'El motivo no puede superar 200 caracteres.'});return}
    }
    bloqueo.current=true;setOcupado(true);setAviso(null)
    try{
      if(tipo==='avanzar')await avanzarPedidoApi(p.id,siguiente)
      else await cancelarPedidoApi(p.id,motivo.trim())
      setAviso({tipo:'success',texto:tipo==='avanzar'?`El pedido #${p.id} cambió a "${ETIQUETAS_PEDIDO[siguiente]}".`:`El pedido #${p.id} fue cancelado.`})
      try{await consultar()}catch(e){setError(e.message)}
    }catch(e){setAviso({tipo:'danger',texto:e.message});try{await consultar()}catch(f){setError(f.message)}}
    finally{bloqueo.current=false;setOcupado(false)}
  }
  const Titulo=admin?'h2':'h1'
  return <section className="pagina-interna"><div className="container">
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4"><div><Titulo className="pagina-titulo h3 mb-1">{admin?'Gestión de pedidos':'Mis pedidos'}</Titulo><p className="jugoseo-card-texto mb-0">{admin?'Consulta todos los pedidos, avanza sus estados o cancela los que aún no hayan sido entregados.':'Revisa el estado de tus compras y cancela los pedidos que aún no hayan sido entregados.'}</p></div><button type="button" className="btn btn-outline-light" onClick={cargar} disabled={ocupado||cargando}>Actualizar</button></div>
    {aviso&&<div className={`alert alert-${aviso.tipo}`} role="status">{aviso.texto}</div>}
    {cargando?<p role="status">Cargando pedidos...</p>:error?<div role="alert" className="alert alert-danger">{error}</div>:!pedidos.length?<p className="jugoseo-card-texto text-center py-4">{admin?'No hay pedidos registrados.':'Todavía no tienes pedidos registrados.'}</p>:<div className="d-flex flex-column gap-3">{pedidos.map(p=><article key={p.id} className="jugoseo-card p-3">
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-3"><div><h3 className="jugoseo-card-titulo h6 mb-1">Pedido #{p.id}</h3>{admin&&<p className="jugoseo-card-texto text-break mb-1">Cliente: {usuarios.find(u=>String(u.id)===String(p.usuarioId))?.correo || `ID ${p.usuarioId}`}</p>}<p className="jugoseo-card-texto mb-0">Creado: {fecha(p.fechaCreacion)}</p></div><div><span className={`badge bg-${colores[p.estado]||'secondary'}`}>{ETIQUETAS_PEDIDO[p.estado]||p.estado}</span><p className="jugoseo-card-precio mt-2 mb-0">{formatearCLP(p.total)}</p></div></div>
      <div className="d-flex flex-wrap gap-2 mt-3"><button type="button" className="btn btn-sm btn-outline-light" aria-expanded={abierto===p.id} onClick={()=>setAbierto(abierto===p.id?null:p.id)}>{abierto===p.id?'Ocultar detalle':'Ver detalle'}</button>
      {admin&&SIGUIENTE_PEDIDO[p.estado]&&<button type="button" className="btn btn-sm jugoseo-btn-login" disabled={ocupado} onClick={()=>operar(p,'avanzar')}>Pasar a {ETIQUETAS_PEDIDO[SIGUIENTE_PEDIDO[p.estado]]}</button>}
      {SIGUIENTE_PEDIDO[p.estado]&&<button type="button" className="btn btn-sm btn-outline-danger" disabled={ocupado} onClick={()=>operar(p,'cancelar')}>Cancelar pedido</button>}</div>
      {abierto===p.id&&<div className="table-responsive mt-3"><table className="table jugoseo-tabla-programas align-middle"><thead><tr>{['Artículo','Precio unitario','Cantidad','Subtotal'].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{p.articulos.map(a=><tr key={a.id}><td>{a.nombre}</td><td>{formatearCLP(a.precio)}</td><td>{a.cantidad}</td><td>{formatearCLP(a.subtotal)}</td></tr>)}</tbody></table>{p.motivoCancelacion&&<p className="jugoseo-card-texto">Motivo de cancelación: {p.motivoCancelacion}</p>}</div>}
    </article>)}</div>}
  </div></section>
}
export function PanelPedidosApi(){return <PedidosApi admin/>}

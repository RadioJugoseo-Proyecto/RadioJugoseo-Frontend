import { useEffect, useRef, useState } from 'react'
import ProductoModal from './ProductoModal.jsx'
import { formatearCLP } from '../utils/formatoMoneda.js'
import { listarProductosApi, obtenerProductoApi, guardarProductoApi, eliminarProductoApi } from '../services/tiendaApi.js'

const vacio = () => ({ id: null, codigo: '', nombre: '', descripcion: '', categoria: '', precio: '', stock: '', imagen: '' })
export default function PanelProductosApi() {
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState(null)
  const [editando, setEditando] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const bloqueo = useRef(false)
  async function cargar() {
    setCargando(true)
    try { setProductos(await listarProductosApi()); setError('') }
    catch (e) { setError(e.message) }
    finally { setCargando(false) }
  }
  useEffect(() => { cargar() }, [])
  async function guardar(datos) {
    if (bloqueo.current || !editando) return false
    bloqueo.current = true; setOcupado(true); setAviso(null)
    try {
      if (editando.id != null) {
        const actual = await obtenerProductoApi(editando.id)
        const campos = ['codigo','nombre','descripcion','categoria','precio','stock','imagen']
        if (campos.some(c => actual[c] !== editando[c])) throw new Error('El producto cambió. Cierra el formulario y vuelve a abrirlo.')
      }
      const p = await guardarProductoApi(editando.id, datos)
      setProductos(prev => [...prev.filter(x => x.id !== p.id), p].sort((a,b) => a.id-b.id))
      setAviso({ tipo: 'success', texto: editando.id == null ? 'Producto creado.' : 'Producto actualizado.' })
      setEditando(null)
      return true
    } catch(e) { setAviso({ tipo: 'danger', texto: e.message }); await cargar(); return false }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  async function eliminar(p) {
    if (bloqueo.current || !window.confirm(`¿Eliminar "${p.nombre}" del catálogo?`)) return
    bloqueo.current = true; setOcupado(true); setAviso(null)
    try { await eliminarProductoApi(p.id); setProductos(prev => prev.filter(x => x.id !== p.id)); setAviso({tipo:'success',texto:'Producto eliminado.'}) }
    catch(e) { setAviso({tipo:'danger',texto:e.message}); await cargar() }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  return <section className="pagina-interna"><div className="container">
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
      <h2 className="pagina-titulo h3 mb-0">Gestión de productos</h2>
      <div className="d-flex gap-2"><button className="btn btn-outline-light" type="button" onClick={cargar} disabled={cargando || ocupado || Boolean(editando)}>Actualizar</button>
      <button type="button" className="btn jugoseo-btn-login" disabled={cargando || Boolean(error) || ocupado} onClick={() => {setAviso(null);setEditando(vacio())}}>Crear producto</button></div>
    </div>
    {aviso && <div className={`alert alert-${aviso.tipo}`} role="status">{aviso.texto}</div>}
    {cargando ? <p role="status">Cargando productos...</p> : error ? <div className="alert alert-danger" role="alert">{error}</div> : !productos.length ? <p className="jugoseo-card-texto">No hay productos disponibles.</p> :
      <div className="table-responsive"><table className="table jugoseo-tabla-programas align-middle"><thead><tr>{['Código','Nombre','Categoría','Precio','Stock','Acciones'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>
      {productos.map(p => <tr key={p.id}><td>{p.codigo}</td><td>{p.nombre}</td><td>{p.categoria}</td><td>{formatearCLP(p.precio)}</td><td>{p.stock <= 5 ? <span className="badge bg-danger">{p.stock}{p.stock === 0 ? ' · Agotado' : ' · Stock bajo'}</span> : p.stock}</td><td><div className="d-flex flex-wrap gap-2"><button type="button" className="btn btn-sm btn-outline-light" disabled={ocupado} onClick={() => {setAviso(null);setEditando(p)}}>Editar</button><button type="button" className="btn btn-sm btn-outline-danger" disabled={ocupado} onClick={() => eliminar(p)}>Eliminar</button></div></td></tr>)}
      </tbody></table></div>}
    {editando && <ProductoModal key={editando.id ?? 'nuevo'} producto={editando} productos={productos} cerrar={() => setEditando(null)} guardar={guardar}/>}
  </div></section>
}

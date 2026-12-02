import { useState } from 'react'
import Modal from 'react-bootstrap/Modal'

const campos = [
  { nombre: 'descripcion', etiqueta: 'Descripción del catálogo', maxLength: 500, filas: 3 },
  { nombre: 'imagen', etiqueta: 'Nombre del archivo en public/img', maxLength: 150 },
  { nombre: 'parrafos', etiqueta: 'Párrafos de la ficha (uno por línea)', maxLength: 30000, filas: 6 },
  { nombre: 'caracteristicas', etiqueta: 'Características (una por línea)', maxLength: 30000, filas: 4 },
]

function separarLineas(texto) {
  return texto.split(/\r?\n/).map((valor) => valor.trim()).filter(Boolean)
}

export default function FormularioContenidoProgramaApi({ programa, guardar, cerrar }) {
  const [datos, setDatos] = useState({
    descripcion: programa.descripcion ?? '',
    imagen: programa.imagen ?? '',
    parrafos: (programa.parrafos ?? []).join('\n'),
    caracteristicas: (programa.caracteristicas ?? []).join('\n'),
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  async function enviar(evento) {
    evento.preventDefault()
    if (guardando) return

    const solicitud = {
      descripcion: datos.descripcion.trim(),
      imagen: datos.imagen.trim(),
      parrafos: separarLineas(datos.parrafos),
      caracteristicas: separarLineas(datos.caracteristicas),
    }

    if (!solicitud.descripcion || solicitud.descripcion.length > 500) {
      setError('Ingresa una descripción de hasta 500 caracteres.')
      return
    }
    if (!/^[A-Za-z0-9._-]{1,150}$/.test(solicitud.imagen)) {
      setError('Usa solo el nombre del archivo existente en public/img (letras, números, punto, guion o guion bajo).')
      return
    }
    if (
      solicitud.parrafos.length > 30 ||
      solicitud.caracteristicas.length > 30 ||
      solicitud.parrafos.some((p) => p.length > 4000) ||
      solicitud.caracteristicas.some((c) => c.length > 1000)
    ) {
      setError('Máximo 30 elementos por lista, con hasta 4000 caracteres por párrafo y 1000 por característica.')
      return
    }

    setGuardando(true)
    setError('')
    try {
      await guardar(solicitud)
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo guardar el contenido.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal show onHide={guardando ? undefined : cerrar} centered size="lg" contentClassName="jugoseo-modal">
      <Modal.Header closeButton={!guardando} closeVariant="white">
        <Modal.Title className="jugoseo-modal-title">Editar contenido: {programa.nombre}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="jugoseo-card-texto">
          El Administrador controla el nombre, conductor, horarios y asignación. Aquí solo editas la ficha pública.
        </p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form onSubmit={enviar}>
          {campos.map((campo) => (
            <div className="mb-3" key={campo.nombre}>
              <label htmlFor={`locutor-${campo.nombre}`} className="form-label jugoseo-form-label">
                {campo.etiqueta}
              </label>
              {campo.filas ? (
                <textarea
                  id={`locutor-${campo.nombre}`}
                  name={campo.nombre}
                  className="form-control jugoseo-input"
                  rows={campo.filas}
                  maxLength={campo.maxLength}
                  value={datos[campo.nombre]}
                  onChange={(e) => setDatos((actual) => ({ ...actual, [campo.nombre]: e.target.value }))}
                  disabled={guardando}
                />
              ) : (
                <input
                  id={`locutor-${campo.nombre}`}
                  name={campo.nombre}
                  className="form-control jugoseo-input"
                  maxLength={campo.maxLength}
                  value={datos[campo.nombre]}
                  onChange={(e) => setDatos((actual) => ({ ...actual, [campo.nombre]: e.target.value }))}
                  disabled={guardando}
                  required
                />
              )}
            </div>
          ))}
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-light" onClick={cerrar} disabled={guardando}>
              Cancelar
            </button>
            <button type="submit" className="btn jugoseo-btn-login" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  )
}

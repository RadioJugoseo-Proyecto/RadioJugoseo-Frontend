import { useState } from 'react'
import Modal from 'react-bootstrap/Modal'

const diasSemana = [
  { valor: 'MONDAY', nombre: 'Lunes' },
  { valor: 'TUESDAY', nombre: 'Martes' },
  { valor: 'WEDNESDAY', nombre: 'Miércoles' },
  { valor: 'THURSDAY', nombre: 'Jueves' },
  { valor: 'FRIDAY', nombre: 'Viernes' },
  { valor: 'SATURDAY', nombre: 'Sábado' },
  { valor: 'SUNDAY', nombre: 'Domingo' },
]

export default function FormularioProgramaApi({
  programa = null,
  locutores = [],
  cerrar,
  guardar,
}) {
  const esNuevo = !programa

  const [datos, setDatos] = useState({
    nombre: programa?.nombre ?? '',
    descripcion: programa?.descripcion ?? '',
    locutorId: programa?.locutorId?.toString() ?? '',
    diaSemana: programa?.diaSemana ?? 'MONDAY',
    horaInicio: programa?.horaInicio?.slice(0, 5) ?? '',
    horaFin: programa?.horaFin?.slice(0, 5) ?? '',
    activo: programa?.activo ?? true,
  })

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  function cambiarCampo(evento) {
    const { name, value, type, checked } = evento.target

    setDatos((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : value,
    }))

    setError('')
  }

  async function enviar(evento) {
    evento.preventDefault()

    if (guardando) return

    if (!datos.nombre.trim()) {
      setError('Debes ingresar el nombre del programa.')
      return
    }

    if (!datos.horaInicio || !datos.horaFin) {
      setError('Debes completar ambos horarios.')
      return
    }

    if (datos.horaFin <= datos.horaInicio) {
      setError(
        'La hora de término debe ser posterior a la de inicio.',
      )
      return
    }

    const solicitud = {
      nombre: datos.nombre.trim(),
      descripcion: datos.descripcion.trim(),
      locutorId: datos.locutorId
        ? Number(datos.locutorId)
        : null,
      diaSemana: datos.diaSemana,
      horaInicio: datos.horaInicio,
      horaFin: datos.horaFin,
      activo: datos.activo,
    }

    setGuardando(true)
    setError('')

    try {
      await guardar(solicitud)
      cerrar()
    } catch (errorSolicitud) {
      setError(
        errorSolicitud.message ||
          'No se pudo guardar el programa.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      show
      onHide={cerrar}
      centered
      size="lg"
      contentClassName="jugoseo-modal"
    >
      <Modal.Header closeButton closeVariant="white">
        <Modal.Title className="jugoseo-modal-title">
          {esNuevo ? 'Crear programa' : 'Editar programa'}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={enviar}>
          <div className="mb-3">
            <label className="form-label jugoseo-form-label">
              Nombre del programa
            </label>
            <input
              name="nombre"
              className="form-control jugoseo-input"
              value={datos.nombre}
              onChange={cambiarCampo}
              maxLength={100}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label jugoseo-form-label">
              Descripción
            </label>
            <textarea
              name="descripcion"
              className="form-control jugoseo-input"
              value={datos.descripcion}
              onChange={cambiarCampo}
              maxLength={500}
              rows={3}
            />
          </div>

          <div className="mb-3">
            <label className="form-label jugoseo-form-label">
              Locutor asignado
            </label>
            <select
              name="locutorId"
              className="form-select jugoseo-input"
              value={datos.locutorId}
              onChange={cambiarCampo}
            >
              <option value="">Sin asignar</option>
              {locutores.map((locutor) => (
                <option key={locutor.id} value={locutor.id}>
                  {locutor.nombre} {locutor.apellido}
                  {' — '}
                  {locutor.correo}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label jugoseo-form-label">
              Día de la semana
            </label>
            <select
              name="diaSemana"
              className="form-select jugoseo-input"
              value={datos.diaSemana}
              onChange={cambiarCampo}
            >
              {diasSemana.map((dia) => (
                <option key={dia.valor} value={dia.valor}>
                  {dia.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label jugoseo-form-label">
                Hora de inicio
              </label>
              <input
                type="time"
                name="horaInicio"
                className="form-control jugoseo-input"
                value={datos.horaInicio}
                onChange={cambiarCampo}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label jugoseo-form-label">
                Hora de término
              </label>
              <input
                type="time"
                name="horaFin"
                className="form-control jugoseo-input"
                value={datos.horaFin}
                onChange={cambiarCampo}
                required
              />
            </div>
          </div>

          <div className="form-check mb-4">
            <input
              type="checkbox"
              id="programa-activo"
              name="activo"
              className="form-check-input"
              checked={datos.activo}
              onChange={cambiarCampo}
            />
            <label
              htmlFor="programa-activo"
              className="form-check-label"
            >
              Programa activo
            </label>
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={cerrar}
              disabled={guardando}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="btn jugoseo-btn-login"
              disabled={guardando}
            >
              {guardando
                ? 'Guardando...'
                : esNuevo
                  ? 'Crear programa'
                  : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  )
}
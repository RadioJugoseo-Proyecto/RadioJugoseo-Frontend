import { useRef, useState } from 'react'
import Modal from 'react-bootstrap/Modal'

import { diasSemana, obtenerHorarios, validarHorarios, ordenarHorarios, resumirHorarios, generarSlug } from '../utils/horariosProgramaApi.js'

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
    slug: programa?.slug ?? '',
    conductor: programa?.conductor ?? '',
    imagen: programa?.imagen ?? '',
    parrafos: (programa?.parrafos ?? []).join('\n'),
    caracteristicas: (programa?.caracteristicas ?? []).join('\n'),
    activo: programa?.activo ?? true,
  })

  const [horarios, setHorarios] = useState(() => {
    const iniciales = obtenerHorarios(programa)
    return (iniciales.length ? iniciales : [{ diaSemana: 'MONDAY', horaInicio: '', horaFin: '' }])
      .map((h, i) => ({ ...h, clave: i }))
  })
  const siguienteClave = useRef(horarios.length)

  function cambiarHorario(clave, campo, valor) {
    setHorarios(actual => actual.map(h => h.clave === clave ? { ...h, [campo]: valor } : h))
    setError('')
  }

  function agregarHorario() {
    const clave = siguienteClave.current++
    setHorarios(actual => [...actual, { clave, diaSemana: 'MONDAY', horaInicio: '', horaFin: '' }])
    setError('')
  }

  function quitarHorario(clave) {
    setHorarios(actual => actual.filter(h => h.clave !== clave))
    setError('')
  }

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

    const lista = ordenarHorarios(horarios.map(({ clave, ...h }) => h))
    const errorHorario = validarHorarios(lista)
    if (errorHorario) { setError(errorHorario); return }

    const slug = datos.slug.trim() || generarSlug(datos.nombre)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
      setError('Ingresa un identificador URL válido (letras minúsculas, números y guiones).')
      return
    }
    if (datos.imagen.trim() && !/^[A-Za-z0-9._-]{1,150}$/.test(datos.imagen.trim())) {
      setError('Ingresa solo el nombre del archivo de imagen.')
      return
    }
    const separar = texto => texto.split(/\r?\n/).map(p => p.trim()).filter(Boolean)
    const parrafos = separar(datos.parrafos)
    const caracteristicas = separar(datos.caracteristicas)
    if (parrafos.length > 30 || caracteristicas.length > 30 ||
        parrafos.some(p => p.length > 4000) || caracteristicas.some(c => c.length > 1000)) {
      setError('Revisa los límites del contenido: 30 elementos por lista, 4000 caracteres por párrafo y 1000 por característica.')
      return
    }
    const originales = ordenarHorarios(obtenerHorarios(programa))
    const sinCambios = JSON.stringify(lista) === JSON.stringify(originales)
    const resumen = resumirHorarios(lista)
    const horarioDetalle = sinCambios && programa?.horarioDetalle ? programa.horarioDetalle
      : resumen.length <= 150 ? resumen : 'Consulta la programación semanal para ver todos los horarios.'
    const solicitud = {
      nombre: datos.nombre.trim(),
      descripcion: datos.descripcion.trim(),
      locutorId: datos.locutorId ? Number(datos.locutorId) : null,
      activo: datos.activo,
      slug,
      conductor: datos.conductor.trim(),
      imagen: datos.imagen.trim(),
      horarioDetalle,
      parrafos,
      caracteristicas,
      horarios: lista,
      ...lista[0],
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
      onHide={guardando ? undefined : cerrar}
      centered
      scrollable
      size="lg"
      contentClassName="jugoseo-modal"
    >
      <Modal.Header closeButton={!guardando} closeVariant="white">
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
            <label htmlFor="programa-nombre" className="form-label jugoseo-form-label">
              Nombre del programa
            </label>
            <input
              id="programa-nombre"
              name="nombre"
              className="form-control jugoseo-input"
              value={datos.nombre}
              onChange={cambiarCampo}
              maxLength={100}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="programa-descripcion" className="form-label jugoseo-form-label">
              Descripción
            </label>
            <textarea
              id="programa-descripcion"
              name="descripcion"
              className="form-control jugoseo-input"
              value={datos.descripcion}
              onChange={cambiarCampo}
              maxLength={500}
              rows={3}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="programa-locutorId" className="form-label jugoseo-form-label">
              Locutor asignado
            </label>
            <select
              id="programa-locutorId"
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

          {[
            { name: 'conductor', label: 'Conductor (nombre artístico)', max: 100 },
            { name: 'slug', label: 'Identificador URL (opcional, automático si queda vacío)', max: 120 },
            { name: 'imagen', label: 'Nombre del archivo de imagen existente', max: 150 },
          ].map(c => (
            <div className="mb-3" key={c.name}>
              <label className="form-label jugoseo-form-label" htmlFor={`programa-${c.name}`}>{c.label}</label>
              <input id={`programa-${c.name}`} name={c.name} value={datos[c.name]}
                onChange={cambiarCampo} maxLength={c.max} className="form-control jugoseo-input" />
            </div>
          ))}
          {[
            { name: 'parrafos', label: 'Párrafos de la ficha (uno por línea)' },
            { name: 'caracteristicas', label: 'Características (una por línea)' },
          ].map(c => (
            <div className="mb-3" key={c.name}>
              <label className="form-label jugoseo-form-label" htmlFor={`programa-${c.name}`}>{c.label}</label>
              <textarea id={`programa-${c.name}`} name={c.name} value={datos[c.name]}
                onChange={cambiarCampo} rows={3} className="form-control jugoseo-input" />
            </div>
          ))}

          <fieldset className="mb-4">
            <legend className="h5 jugoseo-form-label">Horarios del programa</legend>
            <p className="jugoseo-card-texto">Agrega los días y horas de emisión. Una hora de término anterior a la de inicio corresponde al día siguiente.</p>
            {horarios.map((h, indice) => (
              <div key={h.clave} className="row g-2 align-items-end mb-3">
                <div className="col-md-4">
                  <label htmlFor={`dia-${h.clave}`} className="form-label jugoseo-form-label">Día {indice + 1}</label>
                  <select id={`dia-${h.clave}`} className="form-select jugoseo-input" value={h.diaSemana}
                    onChange={e => cambiarHorario(h.clave, 'diaSemana', e.target.value)}>
                    {diasSemana.map(d => <option key={d.valor} value={d.valor}>{d.nombre}</option>)}
                  </select>
                </div>
                <div className="col-md-3">
                  <label htmlFor={`inicio-${h.clave}`} className="form-label jugoseo-form-label">Inicio {indice + 1}</label>
                  <input id={`inicio-${h.clave}`} type="time" required className="form-control jugoseo-input"
                    value={h.horaInicio} onChange={e => cambiarHorario(h.clave, 'horaInicio', e.target.value)} />
                </div>
                <div className="col-md-3">
                  <label htmlFor={`fin-${h.clave}`} className="form-label jugoseo-form-label">Término {indice + 1}</label>
                  <input id={`fin-${h.clave}`} type="time" required className="form-control jugoseo-input"
                    value={h.horaFin} onChange={e => cambiarHorario(h.clave, 'horaFin', e.target.value)} />
                </div>
                <div className="col-md-2">
                  <button type="button" className="btn btn-outline-danger" disabled={horarios.length === 1 || guardando}
                    aria-label={`Quitar horario ${indice + 1}`} onClick={() => quitarHorario(h.clave)}>Quitar</button>
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-outline-light" disabled={horarios.length >= 50 || guardando}
              onClick={agregarHorario}>Agregar horario</button>
          </fieldset>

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

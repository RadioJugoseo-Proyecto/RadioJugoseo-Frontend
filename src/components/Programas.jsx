import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { obtenerProgramasPublicos } from '../services/catalogoPublicoApi.js'

const rutaImagenes = `${import.meta.env.BASE_URL}img/`

const DIAS = [
  { clave: 'MONDAY', nombre: 'Lunes' },
  { clave: 'TUESDAY', nombre: 'Martes' },
  { clave: 'WEDNESDAY', nombre: 'Miércoles' },
  { clave: 'THURSDAY', nombre: 'Jueves' },
  { clave: 'FRIDAY', nombre: 'Viernes' },
  { clave: 'SATURDAY', nombre: 'Sábado' },
  { clave: 'SUNDAY', nombre: 'Domingo' },
]

function construirProgramacion(programas) {
  const franjas = new Map()

  for (const programa of programas) {
    for (const horario of programa.horarios || []) {
      if (
        !DIAS.some((dia) => dia.clave === horario.diaSemana) ||
        !horario.horaInicio ||
        !horario.horaFin
      ) {
        continue
      }

      // La API entrega horas como 'HH:mm:ss'; la vista usa 'HH:mm'.
      const inicio = horario.horaInicio.slice(0, 5)
      const fin = horario.horaFin.slice(0, 5)
      const clave = `${inicio}-${fin}`

      if (!franjas.has(clave)) {
        franjas.set(clave, {
          clave,
          inicio,
          etiqueta: `${inicio} - ${fin}`,
          porDia: Object.fromEntries(DIAS.map((dia) => [dia.clave, []])),
        })
      }

      const nombres = franjas.get(clave).porDia[horario.diaSemana]

      if (!nombres.includes(programa.nombre)) {
        nombres.push(programa.nombre)
      }
    }
  }

  return [...franjas.values()].sort((a, b) =>
    a.inicio.localeCompare(b.inicio) || a.clave.localeCompare(b.clave),
  )
}

export default function Programas() {
  const [programas, setProgramas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true

    obtenerProgramasPublicos()
      .then((datos) => {
        if (vigente) setProgramas(datos)
      })
      .catch((fallo) => {
        if (vigente) {
          setError(fallo.message || 'No se pudieron cargar los programas.')
        }
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })

    return () => {
      vigente = false
    }
  }, [])

  const programacion = useMemo(
    () => construirProgramacion(programas),
    [programas],
  )

  if (error) {
    return (
      <section className="pagina-interna">
        <div className="container">
          <h1 className="pagina-titulo h3">Programas</h1>
          <div className="alert alert-danger" role="alert">{error}</div>
        </div>
      </section>
    )
  }

  return (
    <section className="pagina-interna">
      <div className="container">
        <h1 className="pagina-titulo h3 mb-1">Programas</h1>

        <p className="mb-4" style={{ color: 'var(--jugoseo-texto-tenue)' }}>
          Conoce a los conductores y horarios de Jugoseo.
        </p>

        {cargando ? (
          <p role="status" className="jugoseo-card-texto">
            Cargando programas...
          </p>
        ) : (
          <>
            <div className="row g-4 mb-5">
              {programas.length === 0 ? (
                <p className="jugoseo-card-texto">
                  No hay programas disponibles por el momento.
                </p>
              ) : (
                programas.map((programa) => (
                  <div className="col-sm-6 col-lg-3" key={programa.id}>
                    <div className="jugoseo-card d-flex flex-column h-100">
                      {programa.imagen && (
                        <img
                          src={`${rutaImagenes}${programa.imagen}`}
                          alt={programa.nombre}
                          className="jugoseo-card-img"
                          loading="lazy"
                          onError={(evento) => {
                            evento.currentTarget.style.display = 'none'
                          }}
                        />
                      )}

                      <div className="jugoseo-card-titulo mb-1">
                        {programa.nombre}
                      </div>

                      <p className="jugoseo-card-texto mb-3">
                        {programa.descripcion}
                      </p>

                      <Link
                        to={`/app/programas/${programa.slug || programa.id}`}
                        className="btn jugoseo-btn-login mt-auto"
                      >
                        Ir al Programa
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>

            <h2 className="pagina-titulo h5 mb-3">
              Programación semanal
            </h2>

            <div className="table-responsive">
              <table className="table jugoseo-tabla-programas align-middle">
                <thead>
                  <tr>
                    <th scope="col">Horario</th>
                    {DIAS.map((dia) => (
                      <th scope="col" key={dia.clave}>{dia.nombre}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {programacion.length === 0 ? (
                    <tr>
                      <td colSpan={DIAS.length + 1}>
                        No hay horarios programados.
                      </td>
                    </tr>
                  ) : (
                    programacion.map((fila) => (
                      <tr key={fila.clave}>
                        <td>{fila.etiqueta}</td>
                        {DIAS.map((dia) => (
                          <td key={dia.clave}>
                            {fila.porDia[dia.clave].join(', ') || '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

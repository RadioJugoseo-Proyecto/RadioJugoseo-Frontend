import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { obtenerProgramasPublicos } from '../services/catalogoPublicoApi.js'

const rutaImagenes = `${import.meta.env.BASE_URL}img/`

export default function DetallePrograma() {
  const { programaId } = useParams()
  const [programa, setPrograma] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    window.scrollTo(0, 0)

    let vigente = true

    obtenerProgramasPublicos()
      .then((programas) => {
        if (vigente) {
          setPrograma(programas.find((item) =>
            item.slug === programaId || String(item.id) === programaId,
          ) || null)
        }
      })
      .catch((fallo) => {
        if (vigente) {
          setError(fallo.message || 'No se pudo cargar el programa.')
        }
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })

    return () => {
      vigente = false
    }
  }, [programaId])

  if (cargando) {
    return (
      <section className="pagina-interna">
        <div className="container">
          <p role="status" className="jugoseo-card-texto">
            Cargando programa...
          </p>
        </div>
      </section>
    )
  }

  if (error || !programa) {
    return (
      <section className="pagina-interna">
        <div className="container">
          {error ? (
            <div className="alert alert-danger" role="alert">{error}</div>
          ) : (
            <>
              <h1 className="pagina-titulo h3">Programa no encontrado</h1>
              <p className="jugoseo-card-texto">
                El programa solicitado no está disponible.
              </p>
            </>
          )}
          <Link to="/app/programas" className="jugoseo-link">
            ← Volver a Programas
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="pagina-interna">
      <div className="container" style={{ maxWidth: 760 }}>
        <Link
          to="/app/programas"
          className="jugoseo-link d-inline-block mb-4"
        >
          ← Volver a Programas
        </Link>

        {programa.imagen && (
          <img
            src={`${rutaImagenes}${programa.imagen}`}
            alt={programa.nombre}
            className="jugoseo-programa-detalle-img mb-4"
          />
        )}

        {programa.horarioDetalle && (
          <span className="jugoseo-badge mb-2 d-inline-block">
            {programa.horarioDetalle}
          </span>
        )}

        <h1 className="pagina-titulo h3">{programa.nombre}</h1>

        {programa.conductor && (
          <p className="jugoseo-card-texto mb-4">
            Con {programa.conductor}
          </p>
        )}

        {(programa.parrafos || []).map((parrafo, indice) => (
          <p
            key={`${programa.id}-parrafo-${indice}`}
            style={{ color: 'var(--jugoseo-texto-claro)' }}
          >
            {parrafo}
          </p>
        ))}

        {Array.isArray(programa.caracteristicas) &&
          programa.caracteristicas.length > 0 && (
            <>
              <h2 className="pagina-titulo h6 mt-4">
                Lo que puedes esperar
              </h2>
              <ul style={{ color: 'var(--jugoseo-texto-claro)' }}>
                {programa.caracteristicas.map((caracteristica, indice) => (
                  <li key={`${programa.id}-caracteristica-${indice}`}>
                    {caracteristica}
                  </li>
                ))}
              </ul>
            </>
          )}
      </div>
    </section>
  )
}

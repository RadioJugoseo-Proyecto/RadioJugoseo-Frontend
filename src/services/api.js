
const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8080'

const CLAVE_SESION = 'jugoseoUsuario'

function leerSesionApi() {
  try {
    const sesion = JSON.parse(
      sessionStorage.getItem(CLAVE_SESION) || 'null',
    )

    if (
      sesion?.origen === 'api' &&
      typeof sesion.token === 'string' &&
      typeof sesion.tokenRenovacion === 'string'
    ) {
      return sesion
    }
  } catch {
    // Si no se puede leer el almacenamiento, no se adjunta un JWT.
  }

  return null
}

async function enviarSolicitud(ruta, { metodo, datos, token }) {
  const headers = {}

  if (datos !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    return await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers,
      ...(datos !== undefined
        ? { body: JSON.stringify(datos) }
        : {}),
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }
}

async function leerRespuesta(respuesta) {
  return respuesta.json().catch(() => null)
}

export async function solicitarApi(
  ruta,
  { metodo = 'GET', datos, token } = {},
) {
  const esRutaAuth = ruta.startsWith('/api/v1/auth/')
  const sesion = esRutaAuth ? null : leerSesionApi()
  const tokenInicial = token ?? sesion?.token

  let respuesta = await enviarSolicitud(ruta, {
    metodo,
    datos,
    token: tokenInicial,
  })

  // El token de acceso puede expirar, aunque el de renovación siga vigente.
  if (
    respuesta.status === 401 &&
    !esRutaAuth &&
    sesion?.tokenRenovacion &&
    tokenInicial === sesion.token
  ) {
    const renovacion = await enviarSolicitud('/api/v1/auth/renovar', {
      metodo: 'POST',
      datos: { tokenRenovacion: sesion.tokenRenovacion },
    })

    if (!renovacion.ok) {
      if (renovacion.status === 401 || renovacion.status === 403) {
        sessionStorage.removeItem(CLAVE_SESION)
        window.dispatchEvent(new Event('jugoseo:sesion-invalida'))
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.')
      }

      const error = await leerRespuesta(renovacion)
      throw new Error(
        error?.mensaje ||
          `No se pudo renovar la sesión (${renovacion.status}).`,
      )
    }

    const nuevaSesion = await leerRespuesta(renovacion)

    if (
      !nuevaSesion ||
      typeof nuevaSesion.token !== 'string' ||
      !nuevaSesion.token.trim() ||
      nuevaSesion.id !== sesion.cuentaId ||
      nuevaSesion.correo?.toLowerCase() !== sesion.correo?.toLowerCase() ||
      nuevaSesion.rol !== sesion.rol
    ) {
      sessionStorage.removeItem(CLAVE_SESION)
        window.dispatchEvent(new Event('jugoseo:sesion-invalida'))
      throw new Error('No se pudo validar la renovación de la sesión.')
    }

    // No restaurar una sesión que haya sido cerrada mientras se renovaba.
    const sesionActual = leerSesionApi()

    if (!sesionActual || sesionActual.token !== sesion.token) {
      throw new Error('La sesión cambió. Vuelve a intentarlo.')
    }

    sessionStorage.setItem(
      CLAVE_SESION,
      JSON.stringify({
        ...sesionActual,
        token: nuevaSesion.token,
        tokenRenovacion:
          nuevaSesion.tokenRenovacion || sesionActual.tokenRenovacion,
      }),
    )

    // Reintentar solamente una vez la solicitud original con el nuevo JWT.
    respuesta = await enviarSolicitud(ruta, {
      metodo,
      datos,
      token: nuevaSesion.token,
    })
  }

  const contenido = await leerRespuesta(respuesta)

  if (!respuesta.ok) {
    throw new Error(
      contenido?.mensaje ||
        `Error del servidor (${respuesta.status}).`,
    )
  }

  return contenido
}

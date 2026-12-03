import {
  normalizarCorreo,
  validarCorreoParaRol,
} from '../utils/validacionesCorreo.js'

const CLAVE_SESION = 'jugoseoUsuario'

export function leerSesion() {
  try {
    const texto = sessionStorage.getItem(CLAVE_SESION)
    if (!texto) return null

    const sesion = JSON.parse(texto)

    // No admitir cuentas ni sesiones locales de demostración.
    if (sesion?.origen !== 'api') {
      eliminarSesion()
      return null
    }

    const correo = normalizarCorreo(sesion.correo)
    const rolValido = ['Cliente', 'Locutor', 'Administrador'].includes(sesion.rol)
    const sesionValida =
      rolValido &&
      !validarCorreoParaRol(correo, sesion.rol) &&
      typeof sesion.usuario === 'string' &&
      Boolean(sesion.usuario.trim()) &&
      Number.isSafeInteger(sesion.cuentaId) &&
      sesion.cuentaId > 0 &&
      typeof sesion.token === 'string' &&
      Boolean(sesion.token.trim()) &&
      typeof sesion.tokenRenovacion === 'string' &&
      Boolean(sesion.tokenRenovacion.trim())

    if (!sesionValida) {
      eliminarSesion()
      return null
    }

    // La firma y vigencia de los JWT se verifican en el backend.
    return {
      ...sesion,
      correo,
      usuario: sesion.usuario.trim(),
      tipo: sesion.tipo || null,
    }
  } catch {
    eliminarSesion()
    return null
  }
}

export function eliminarSesion() {
  try {
    sessionStorage.removeItem(CLAVE_SESION)
    return true
  } catch {
    return false
  }
}

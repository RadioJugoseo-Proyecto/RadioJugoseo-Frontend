import {
  normalizarCorreo,
  validarCorreoParaRol,
} from '../utils/validacionesCorreo.js'

import {
  buscarCuentaPorCorreo,
} from '../utils/cuentasLectura.js'

const CLAVE_SESION = 'jugoseoUsuario'

export function leerSesion() {
  try {
    const texto = sessionStorage.getItem(CLAVE_SESION)

    if (!texto) {
      return null
    }

    const sesion = JSON.parse(texto)

    // Sesiones autenticadas mediante Spring Boot y JWT
    if (sesion?.origen === 'api') {
      const correo =
        typeof sesion.correo === 'string'
          ? normalizarCorreo(sesion.correo)
          : ''

      const rolValido = [
        'Cliente',
        'Locutor',
        'Administrador',
      ].includes(sesion.rol)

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

      return {
        ...sesion,
        correo,
        usuario: sesion.usuario.trim(),
        tipo: sesion.tipo || null,
      }
    }

    if (
      !sesion ||
      typeof sesion.correo !== 'string'
    ) {
      eliminarSesion()
      return null
    }

    const correo = normalizarCorreo(sesion.correo)
    const cuenta = buscarCuentaPorCorreo(correo)

    if (!cuenta) {
      eliminarSesion()
      return null
    }

    const rol = cuenta.rol || 'Cliente'
    const version = cuenta.versionCuenta ?? 0

    const coincide =
      sesion.rol === rol &&
      (sesion.cuentaId ?? null) === (cuenta.id || null) &&
      (sesion.versionCuenta ?? 0) === version

    const correoValido = !validarCorreoParaRol(
      correo,
      rol,
    )

    const nombre = [
      cuenta.nombre,
      cuenta.apellido,
    ]
      .filter((parte) => typeof parte === 'string')
      .join(' ')
      .trim()

    if (
      !coincide ||
      !correoValido ||
      !nombre ||
      !Number.isSafeInteger(version) ||
      version < 0
    ) {
      eliminarSesion()
      return null
    }

    return {
      ...sesion,
      usuario: nombre,
      correo,
      rol,
      tipo: cuenta.tipo || null,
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

import { solicitarApi } from './api.js'

const RUTA_USUARIOS = '/api/v1/usuarios'

// Consultar todos los usuarios (solo Administrador).
export async function listarUsuariosApi() {
  return solicitarApi(RUTA_USUARIOS)
}

// Crear cuentas internas de Locutor o Administrador.
export async function crearUsuarioInternoApi(datos) {
  return solicitarApi(RUTA_USUARIOS, {
    metodo: 'POST',
    datos: {
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      correo: datos.correo.trim().toLowerCase(),
      password: datos.password,
      rol: datos.rol,
    },
  })
}

// Actualizar los datos de un usuario existente.
export async function actualizarUsuarioApi(id, datos) {
  return solicitarApi(`${RUTA_USUARIOS}/${id}`, {
    metodo: 'PUT',
    datos: {
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      rol: datos.rol,
      tipo: datos.rol === 'Cliente' ? datos.tipo : null,
      password: datos.password || '',
    },
  })
}

// Eliminar un usuario por su ID.
export async function eliminarUsuarioApi(id) {
  return solicitarApi(`${RUTA_USUARIOS}/${id}`, {
    metodo: 'DELETE',
  })
}

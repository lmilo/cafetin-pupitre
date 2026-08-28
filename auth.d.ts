/**
 * Forma de la sesion de nuxt-auth-utils.
 *
 * Sin esta ampliacion, `user` es un objeto vacio y cualquier `user.nombre` es un
 * error de tipos. La declaracion vive en la raiz y no dentro de `app/` porque la
 * usan las dos mitades: el layout del panel y las guardas del servidor.
 */
declare module '#auth-utils' {
  interface User {
    id: number
    nombre: string
    email: string
    /** Generación de la sesión: sube con cada cambio de contraseña. */
    versionSesion: number
  }
}

export {}

/**
 * Error de aplicacion con un mensaje legible para la persona.
 *
 * `statusMessage` viaja en la linea de estado de HTTP, que solo admite ASCII:
 * h3 le quita los caracteres no-ASCII y "Ese codigo ya esta usado" llega a
 * pantalla como "Ese cdigo ya est usado". El mensaje de verdad va en el cuerpo
 * JSON, que si es UTF-8.
 */
export function errorApp(statusCode: number, mensaje: string, extra?: Record<string, unknown>) {
  return createError({
    statusCode,
    // Solo para logs y para clientes que no lean el cuerpo. Sin acentos a
    // proposito: aqui se perderian de todas formas.
    statusMessage: sinAcentos(mensaje),
    data: { mensaje, ...extra }
  })
}

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

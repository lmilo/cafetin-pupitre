/**
 * Saca el mensaje legible del cuerpo de un error de la API.
 *
 * `errorApp` en el servidor manda el texto bueno en `data.mensaje` porque
 * `statusMessage` viaja por la linea de estado de HTTP, que pierde los acentos.
 * Leer `statusMessage` aqui mostraria "Revisa los datos del formulario" sin
 * tildes, o peor, un "Internal Server Error" en ingles.
 */
export function mensajeError(e: unknown, respaldo = 'Algo salió mal. Intenta de nuevo.'): string {
  const err = e as { data?: { mensaje?: string; data?: { mensaje?: string } }; statusMessage?: string }
  return err?.data?.mensaje ?? err?.data?.data?.mensaje ?? respaldo
}

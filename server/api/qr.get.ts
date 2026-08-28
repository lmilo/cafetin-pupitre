import QRCode from 'qrcode'

/**
 * El QR que se pega en la pared, en SVG.
 *
 * SVG y no PNG porque esto se imprime: un PNG de 300px escalado a 8 cm en papel
 * sale con el borde de cada modulo emborronado, y un lector con poca luz —unas
 * escaleras— falla justo cuando mas cuesta. El vector imprime nitido a
 * cualquier tamaño.
 *
 * Correccion de errores en nivel H (30%): la hoja se va a mojar, se va a
 * despegar por una esquina y alguien la va a rayar. Con nivel L, una mancha
 * inutiliza el codigo; con H, sigue leyendose con casi un tercio dañado.
 */
export default defineEventHandler(async (event) => {
  await exigirSesion(event)

  const url = useRuntimeConfig(event).urlPublica

  const svg = await QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    // Sin margen propio: el aire lo pone la hoja con su propio espaciado, y el
    // margen por defecto de la libreria descuadra el centrado del diseño.
    margin: 0,
    color: { dark: '#000000', light: '#ffffff' }
  })

  setResponseHeader(event, 'content-type', 'image/svg+xml; charset=utf-8')
  // No se cachea: si Mara cambia la URL publica, el QR viejo lleva a otro sitio.
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return svg
})

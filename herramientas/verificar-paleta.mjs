import { contraste, fueraDeGama } from './contraste.mjs'

/**
 * Fuente de verdad de los valores: `app/assets/css/main.css`.
 * Aqui viven duplicados a proposito, en forma de numeros sueltos, para poder
 * calcular sin parsear CSS. Si se toca uno alla, se toca aqui.
 *
 * El sistema es claymorfista y eso obliga a verificar: pastel sobre pastel da
 * 2:1 y reprueba AA de lejos. Y esto se lee al sol, en unas escaleras, en un
 * celular con el brillo a medias — el peor escenario de legibilidad que hay.
 * Por eso el texto de cuerpo pide 7:1 (AAA) y no 4.5.
 */

/* ─── Claro: masmelo ───
   Crema calida, matiz ~52. Es el modo por defecto porque el cliente compra
   de dia. El croma se queda bajo (0.014-0.050): mas arriba se va a durazno
   chillon y el producto es una tienda, no un chiste. */
const CLARO = {
  paper:        [0.930, 0.040,  52],
  surface:      [0.972, 0.014,  54],
  sunken:       [0.902, 0.050,  50],

  // Tinta parda-ciruela: de la familia del acento, no negro puro
  ink:          [0.250, 0.045,  32],
  inkMuted:     [0.440, 0.040,  34],
  inkSubtle:    [0.570, 0.034,  36],
  inkPlace:     [0.470, 0.038,  36],

  line:         [0.865, 0.038,  50],
  lineStrong:   [0.600, 0.048,  44],

  // Uva: el color de accion. Matiz 310, a 78 grados del rojo de peligro y a
  // 102 del ambar de aviso, para que ningun estado se confunda con un boton.
  primary:      [0.435, 0.150, 310],
  primaryHover: [0.375, 0.140, 310],
  primaryFg:    [0.985, 0.009, 320],
  primarySub:   [0.910, 0.055, 312],
  primarySubFg: [0.360, 0.130, 310],

  // Ambar: `reportada` — la plata que dice que llego pero nadie confirmo.
  // Matiz 82 y croma 0.112 frente al 0.040 del papel: 30 grados no alcanzan
  // para separarse, el croma casi tres veces mas alto si. 0.112 es el techo
  // real de la gama sRGB a esta luminancia y matiz, no un numero elegido:
  // el amarillo no da mas croma sin salirse.
  warning:      [0.560, 0.112,  82],
  warnSub:      [0.915, 0.065,  85],
  warnSubFg:    [0.415, 0.084,  76],

  // Rojo: `anulada` y borrados
  danger:       [0.500, 0.180,  25],
  dangerHover:  [0.435, 0.165,  25],
  dangerSub:    [0.918, 0.038,  24],
  dangerSubFg:  [0.415, 0.155,  25],

  // Verde: `verificada` — la plata que Mara vio en su Nequi
  success:      [0.465, 0.110, 155],
  successSub:   [0.915, 0.070, 157],
  successSubFg: [0.355, 0.085, 155],

  // Origen de la venta. Dos matices separados >90 grados, y ademas cada uno
  // lleva su etiqueta: el color no es el unico portador del dato.
  autoservicio: [0.470, 0.140, 265],
  mostrador:    [0.480, 0.120,  35]
}

/* ─── Oscuro: ciruela de noche ───
   Matiz 305. NO se deriva bajando la L del claro: crema oscurecida da lodo,
   que es el error que gestor-fincas documento y pago dos veces.

   Aqui el modo oscuro no es cosmetico. Mara revisa sus ventas sentada en clase;
   una pantalla crema a pantalla completa la delata. */
const OSCURO = {
  paper:        [0.205, 0.028, 305],
  surface:      [0.240, 0.028, 305],
  sunken:       [0.172, 0.024, 305],

  ink:          [0.950, 0.012, 310],
  inkMuted:     [0.760, 0.020, 312],
  inkSubtle:    [0.640, 0.020, 312],
  inkPlace:     [0.640, 0.020, 312],

  line:         [0.335, 0.028, 305],
  lineStrong:   [0.560, 0.036, 305],

  // La uva se queda en ~310: es la identidad, no el sustrato
  primary:      [0.780, 0.140, 310],
  primaryHover: [0.845, 0.098, 310],
  primaryFg:    [0.185, 0.032, 310],
  primarySub:   [0.325, 0.070, 310],
  primarySubFg: [0.860, 0.088, 310],

  warning:      [0.815, 0.135,  85],
  warnSub:      [0.330, 0.050,  82],
  warnSubFg:    [0.875, 0.095,  85],

  danger:       [0.735, 0.155,  28],
  dangerHover:  [0.800, 0.110,  28],
  dangerSub:    [0.320, 0.060,  25],
  dangerSubFg:  [0.855, 0.075,  30],

  success:      [0.790, 0.135, 157],
  successSub:   [0.320, 0.060, 157],
  successSubFg: [0.870, 0.105, 157],

  autoservicio: [0.760, 0.115, 265],
  mostrador:    [0.790, 0.110,  40]
}

/**
 * Pares que de verdad ocurren en pantalla, no combinaciones teoricas.
 * El minimo va por par y no global: un metadato puede vivir en 3:1 porque no
 * es esencial, pero un precio que alguien va a pagar no.
 */
const PARES = [
  // Texto de cuerpo a 7:1 (AAA). Este sistema se lee al sol.
  ['ink', 'paper', 7.0, 'texto de cuerpo'],
  ['ink', 'surface', 7.0, 'texto en ficha'],
  ['ink', 'sunken', 7.0, 'texto en zona hundida'],
  ['inkMuted', 'paper', 4.5, 'texto secundario'],
  ['inkMuted', 'surface', 4.5, 'etiqueta en ficha'],
  ['inkMuted', 'sunken', 4.5, 'etiqueta en zona hundida'],
  ['inkSubtle', 'surface', 3.0, 'metadato (no esencial)'],
  // Los campos se hunden en la arcilla: van sobre `sunken`, no sobre `surface`.
  // El placeholder es texto que hay que leer: 4.5, no 3.
  ['inkPlace', 'sunken', 4.5, 'placeholder de campo'],

  // Botones y acciones
  ['primaryFg', 'primary', 4.5, 'texto en boton primario'],
  ['primaryFg', 'primaryHover', 4.5, 'texto en boton primario (hover)'],
  ['primary', 'paper', 3.0, 'enlace / anillo de foco'],
  ['primary', 'surface', 3.0, 'enlace en ficha'],
  ['primarySubFg', 'primarySub', 4.5, 'insignia de acento'],
  ['primaryFg', 'danger', 4.5, 'texto en boton de peligro'],
  ['primaryFg', 'dangerHover', 4.5, 'texto en boton de peligro (hover)'],

  // Los cuatro estados del pedido: se leen como insignia sobre la ficha
  ['warnSubFg', 'warnSub', 4.5, 'insignia reportada'],
  ['successSubFg', 'successSub', 4.5, 'insignia verificada'],
  ['dangerSubFg', 'dangerSub', 4.5, 'insignia anulada'],
  ['inkSubtle', 'sunken', 3.0, 'insignia pendiente'],
  ['warnSubFg', 'surface', 4.5, 'aviso sobre ficha'],
  ['danger', 'surface', 4.5, 'texto de peligro'],
  ['success', 'surface', 3.0, 'icono de verificado'],
  ['warning', 'surface', 3.0, 'icono de atencion'],

  // Origen de la venta, en las graficas
  ['autoservicio', 'surface', 3.0, 'barra de autoservicio'],
  ['mostrador', 'surface', 3.0, 'barra de mostrador'],

  ['lineStrong', 'surface', 3.0, 'regla de totales']
]

let fallos = 0
for (const [nombre, tema] of [['CLARO — masmelo', CLARO], ['OSCURO — ciruela', OSCURO]]) {
  console.log(`\n─── ${nombre} ───`)
  for (const [k, v] of Object.entries(tema)) {
    if (fueraDeGama(...v)) {
      console.log(`  ⚠ ${k} fuera de gama sRGB`)
      fallos++
    }
  }
  for (const [a, b, min, uso] of PARES) {
    const c = contraste(tema[a], tema[b])
    const ok = c >= min
    if (!ok) fallos++
    console.log(
      `  ${ok ? '✓' : '✗'} ${(a + ' / ' + b).padEnd(30)} ${c.toFixed(2).padStart(6)}:1  (min ${min})  ${uso}`
    )
  }
}
console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo pasa')
process.exit(fallos ? 1 : 0)

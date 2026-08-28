# Tokens — Cafetín Pupitre

Fuente de verdad: `app/assets/css/main.css`. Este documento explica **por qué**
cada token vale lo que vale; el CSS solo dice cuánto.

Todo el color va en **OKLCH**.

**Los dos modos no son el mismo color con la luz apagada.** Son dos materiales.
Claro es masmelo: crema cálida, matiz ~52. Oscuro es ciruela de noche, matiz
~305, frío. Solo la uva de acción se queda anclada en ~310 en ambos, porque es
la identidad y no el sustrato.

**Y las cosas tienen volumen.** El sistema es claymorfista: lo que se toca es una
ficha de arcilla con relieve —fichas, botones, campos, insignias— y lo que se lee
se queda plano encima.

**Verificación.** `pnpm verificar:paleta` calcula el contraste WCAG real de los
27 pares que ocurren en pantalla y comprueba que ningún token se salga de la gama
sRGB. Un token que *parece* accesible no lo es, y uno fuera de gama lo recorta el
navegador a un color que nadie eligió. **Correrlo es obligatorio al tocar
cualquier valor de esta página.**

Nueve de los valores de la primera versión estaban fuera de gama y se corrigieron
bajando el croma al techo real que da sRGB a esa luminancia y matiz — no a un
número elegido a ojo.

---

## Por qué aquí el contraste pide más que AA

Este sistema se lee **de pie, en unas escaleras, a plena luz, en un celular con
el brillo a medias**. Es el peor escenario de legibilidad que hay, y el
claymorfismo es justo el estilo que más fácil lo reprueba: pastel sobre pastel da
2:1.

Por eso el texto de cuerpo pide **7:1 (AAA)** y no 4.5. Las cuatro reglas que lo
sostienen:

1. El clay vive en **sombras y radios**, nunca en el contraste del texto.
2. Botón primario: **relleno saturado + texto claro**. Nunca pastel sobre pastel.
3. Tipografía redondeada en peso 600–800: el peso sube el contraste percibido.
4. El color nunca es el único portador de un dato: cada estado lleva su etiqueta.

---

## Superficies

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--paper` | `oklch(0.93 0.04 52)` | `oklch(0.205 0.028 305)` | Fondo de página |
| `--surface` | `oklch(0.972 0.014 54)` | `oklch(0.24 0.028 305)` | Fichas y listas |
| `--sunken` | `oklch(0.902 0.05 50)` | `oklch(0.172 0.024 305)` | Campos, tiles de emoji, barras de fondo |

**La jerarquía va al revés de lo intuitivo.** En claro, el fondo de página es el
más oscuro de los tres, como la mesa, y las fichas encima son más claras. Así la
ficha flota en vez de disolverse en el fondo.

**Los tres están cerca a propósito.** Los separa la sombra de la arcilla, no la
luminancia. Hacer las dos cosas es decir lo mismo dos veces y aplana el volumen:
la ficha se lee recortada en vez de levantada.

**El croma de `surface` tiene techo.** A `L 0.972` la gama sRGB no admite más de
`C 0.016` en el matiz 54. Se dejó en `0.014` con margen.

## Tinta

| Token | Claro | Oscuro | Contraste sobre `surface` |
|---|---|---|---|
| `--ink` | `oklch(0.25 0.045 32)` | `oklch(0.95 0.012 310)` | 14.7:1 / 14.3:1 |
| `--ink-muted` | `oklch(0.44 0.04 34)` | `oklch(0.76 0.02 312)` | 7.2:1 / 7.7:1 |
| `--ink-subtle` | `oklch(0.57 0.034 36)` | `oklch(0.64 0.02 312)` | 4.1:1 / 4.9:1 — solo metadatos |
| `--ink-placeholder` | `oklch(0.47 0.038 36)` | `oklch(0.64 0.02 312)` | 5.1:1 sobre `sunken` |

Tinta parda-ciruela, de la familia del acento. **Nunca negro puro**: negro sobre
una crema cálida se lee como una corrección hecha con otro bolígrafo.

`--ink-placeholder` es un token propio y no `ink-subtle` porque los campos se
hunden y van sobre `sunken`, donde `ink-subtle` no llega a 4.5. Un metadato puede
vivir en 3:1 porque no es esencial; el placeholder es texto que hay que leer.

## Acento: uva

| Token | Claro | Oscuro |
|---|---|---|
| `--primary` | `oklch(0.435 0.15 310)` | `oklch(0.78 0.14 310)` |
| `--primary-fg` | `oklch(0.985 0.009 320)` | `oklch(0.185 0.032 310)` |

**Matiz 310, elegido con sus vecinos en mente**: a 78° del rojo de peligro y a
102° del ámbar de aviso. Ningún estado de un pedido se puede confundir con un
botón.

El par `primary-fg / primary` da 8.2:1 en claro y 8.9:1 en oscuro. Un botón
primario nunca es pastel sobre pastel.

## Los cuatro estados del pedido

Cada uno tiene su color **y su etiqueta escrita**. Un daltónico distingue
"Verificada" de "Anulada" leyendo, no adivinando el matiz.

| Estado | Token | Significado |
|---|---|---|
| `pendiente` | `ink-subtle` sobre `sunken` | Carrito abandonado. **No es un ingreso.** |
| `reportada` | `warning` — ámbar 82 | El cliente dice que pagó. Lo único que pide acción. |
| `verificada` | `success` — verde 155 | Mara vio la plata. |
| `anulada` | `danger` — rojo 25 | Revisó y no llegó nada. |

**El ámbar tiene el croma al techo.** Matiz 82 y croma `0.112` frente al `0.040`
del papel. Treinta grados de matiz no alcanzan para separarse de un sustrato
cálido; el croma casi tres veces más alto sí. `0.112` es el máximo real de sRGB a
esa luminancia y matiz: el amarillo no da más sin salirse.

## Origen de la venta

| Token | Claro | Oscuro |
|---|---|---|
| `--autoservicio` | `oklch(0.47 0.14 265)` | `oklch(0.76 0.115 265)` |
| `--mostrador` | `oklch(0.48 0.12 35)` | `oklch(0.79 0.11 40)` |

Separados más de 90°, y cada barra lleva su etiqueta al lado.

## Arcilla

| Token | Claro | Oscuro |
|---|---|---|
| `--clay-sombra` | `ink / 0.12` | `negro / 0.45` |
| `--clay-sombra-honda` | `ink / 0.18` | `negro / 0.60` |
| `--clay-luz` | `blanco / 0.85` | `blanco / 0.10` |
| `--clay-oclusion` | `ink / 0.11` | `negro / 0.32` |

**Tres piezas hacen el volumen, y quitar cualquiera lo rompe**: la sombra
proyectada separa la ficha de la mesa, la luz interior del borde de arriba dice
de dónde viene la luz, y la oclusión interior de abajo cierra la forma. Sin la
luz interior es una caja con sombra; sin la oclusión, una pegatina.

La sombra toma el matiz de la tinta y no negro puro: negro sobre crema cálida da
un gris sucio que ensucia todo el tinte del sustrato.

**En oscuro la opacidad de la luz sube en vez de bajar.** Ahí la sombra proyectada
casi no se ve —ya está todo oscuro— y el volumen lo carga la luz interior del
borde superior, que es el único sitio de donde puede venir la luz.

### Las cuatro utilidades

| Clase | Qué es |
|---|---|
| `.clay` | Una ficha apoyada en la mesa. La unidad de contenido. |
| `.clay-alto` | Lo que flota de verdad: la barra del carrito, los tooltips. |
| `.clay-hundido` | Un hueco: campos de texto, barras de progreso, **y la opción ya elegida**. |
| `.clay-levanta` | Una ficha que responde al puntero se levanta, no cambia de color. |

**`.clay-hundido` como estado seleccionado** es la decisión de interacción más
importante del sistema. Marcar la opción elegida con un borde de otro color
obliga a comparar dos pasteles; hundirla se distingue de reojo y además es lo que
el material dice: lo elegido está apretado contra la mesa, lo disponible sigue en
relieve.

## Presupuesto de rendimiento

`box-shadow` de cuatro capas es caro de pintar. Entra en presupuesto porque son
elementos contados y a 120 ms.

**Lo que NO entra es ponerlo en cada ítem de una lista.** El menú del cliente
carga con datos móviles en un campus y tiene que scrollear liso en un celular de
gama media: las cuatro capas van en el **contenedor** y los ítems van planos
dentro. Es la misma regla del sistema dicha en términos de milisegundos.

Cero `backdrop-filter`. Emoji en vez de foto de producto: identidad visual con
0 KB.

## Tipografía

- **Nunito** (600/700/800) para titulares y cifras grandes. El redondeo es la
  forma escrita del mismo material que dibujan las sombras, y el peso alto sube
  el contraste percibido al sol.
- **Nunito Sans** (400/600/700) para el cuerpo: comparte el esqueleto sin el
  redondeo exagerado, que a 14 px es ruido.
- `.tabular` — cifras tabulares para que las columnas de plata se comparen dígito
  a dígito.
- `.codigo` — mono real con `letter-spacing: 0.14em`. El código se dicta en voz
  alta y se compara contra una lista: aquí la ambigüedad cuesta una venta mal
  conciliada.

La escala **arranca en 16 px**, no en 13 como una app de escritorio. El cliente
lee esto de pie, con una mano, en un pasillo con gente pasando.

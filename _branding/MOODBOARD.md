# Moodboard — Cafetín Pupitre

## La imagen de partida

Una **caja de masmelos abierta sobre un escalón de concreto**, a las tres de la
tarde, con el sol entrando de lado por una ventana de pasillo.

Eso es el modo claro: crema cálida, un poco de grano, nada brillante. No es el
blanco de una app de banco ni el gradiente de una startup. Es el color de algo
comestible dejado a la vista, en un sitio de paso, por alguien que confía en que
la gente pague.

Y el modo oscuro es **la misma caja a las seis y media**, cuando ya se fue la luz
del pasillo: ciruela, no gris. Las cosas no se vuelven grises de noche, se
vuelven moradas.

## Referencias reales, no de Dribbble

- **La plastilina de colegio.** No la arcilla de ceramista: la barra de
  plastilina blanda que se aplasta con el pulgar y deja la huella. De ahí sale
  que un botón al presionarse **colapse su sombra** en vez de solo encogerse.
- **El cuaderno de cuentas de una tienda de barrio.** Cifras alineadas en
  columna, escritas con la misma letra del resto, no en una tipografía "de
  datos". De ahí salen las cifras tabulares.
- **La señalética de un puesto sin dueño**: la caja de las monedas del cafetero,
  el letrero de "deja la plata acá" escrito a mano. Tono directo, sin fingir
  autoridad que no se tiene.
- **Los stickers de un cuaderno de universidad.** De ahí el emoji como
  iconografía en vez de una familia de iconos de línea. Es el idioma nativo de
  quien va a usar esto, y pesa cero.

## Lo que se rechazó, y por qué

**Neumorfismo puro** (el gris con sombras suaves de 2020). Es el vecino del
claymorfismo y es exactamente lo que este proyecto no puede permitirse: contraste
imposible, todo del mismo color, ilegible al sol. El claymorfismo se separa de él
en un punto concreto: **el color y el volumen viven en capas distintas**, así que
se puede tener relieve y contraste AAA a la vez.

**Glassmorphism.** `backdrop-filter` en una lista que scrollea, en un celular de
gama media, con datos móviles. No.

**Fotos de producto.** Un brownie fotografiado pesa 40 KB, obliga a montar
storage y a que Mara las suba desde el celular. Y sobre todo: **el cliente tiene
la mercancía delante de los ojos.** Una foto de lo que ya estás mirando es la
definición de ruido.

**Estética de fintech** — azules corporativos, escudos, "transacción segura". El
sistema no verifica nada; funciona a la fe. Vestirlo de banco sería mentir sobre
lo que hace, y el día que alguien no pague, la mentira se nota.

**Estética infantil.** Redondeado no es lo mismo que de juguete. La diferencia
está en el peso tipográfico (600–800, no 400) y en que las cifras se toman en
serio: esto es la contabilidad de alguien.

## Movimiento

Poco, y siempre con masa.

- La curva es `cubic-bezier(0.16, 1, 0.3, 1)`: **arranca rápido y frena largo**,
  como algo que pesa.
- El carrito **entra deslizándose desde abajo**, que es de donde vendría un
  objeto que se levanta hacia la mano.
- Al presionar, la ficha se aprieta contra la mesa: `scale(0.97)` **más** el
  colapso de la sombra. Las dos cosas juntas, o se lee como una imagen que se
  achica en vez de como plastilina.
- La fila que cambia de estado **destella verde una vez y se apaga**. Es la única
  animación que comunica algo en vez de decorar.
- Todo se apaga bajo `prefers-reduced-motion`.

Nada de spinners eternos, nada de skeletons animados, nada de parallax. Una
sesión de cliente dura noventa segundos: no hay tiempo para que nada se luzca.

## Textura

Dos materiales, dos texturas, y esto es lo que impide que el oscuro parezca el
claro con la luz apagada:

- **Claro**: grano finísimo de `feTurbulence` embebido como data-URI al 2.8 % de
  opacidad. Sin una petición, sin una imagen. Da la fibra del papel de estraza.
- **Oscuro**: **no lleva grano** —la ciruela es lisa— sino una viñeta radial que
  hunde el borde superior de la pantalla.

## La paleta, en una línea

> Masmelo con una uva encima. Ámbar cuando alguien dice que pagó, verde cuando la
> plata llegó, rojo cuando no.

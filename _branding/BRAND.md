# Marca — Cafetín Pupitre

## Qué es esto

Una tienda de snacks en las escaleras de una universidad. Unas cajitas, unos
vasitos, y una persona que atiende cuando no tiene clase. El resto del tiempo la
tienda queda sola y funciona a la fe.

El producto no es un e-commerce. Es **la señalética de un puesto físico que a
veces no tiene a nadie detrás**, más el cuaderno de cuentas de quien lo monta.

## A quién le habla, y eso lo cambia todo

Hay dos personas y **casi nada de lo que les sirve es lo mismo**.

**El cliente** está de pie en unas escaleras, con la mochila puesta, entre dos
clases, mirando las cajitas que tiene delante. Le sobran noventa segundos. No
tiene cuenta, no la va a crear, y no va a volver a esta pantalla nunca más en su
vida. Lo único que necesita es: qué hay, cuánto vale, cómo pago.

**Mara** está sentada en clase mirando el celular por debajo del pupitre, o
recogiendo sus cosas a las seis de la tarde. Vuelve todos los días. Necesita
saber qué se vendió mientras no estaba, si le llegó la plata, y a qué horas se
mueve el negocio.

De ahí sale la única regla de jerarquía del sistema: **la pantalla del cliente
no puede tener nada que no sea necesario para comprar**, y el panel de Mara puede
ser denso porque ella aprende la herramienta.

## Tono

Se tutea. Se habla como le habla un estudiante a otro, no como una plataforma de
pagos.

- "Toca lo que te llevas" antes que "Seleccione los productos deseados".
- "Ya pagué" antes que "Confirmar transacción".
- "Me llegó" antes que "Marcar como verificado".
- "¡Gracias por la honestidad! 💜" en la hoja del QR, porque el sistema se
  sostiene literalmente sobre eso y decirlo en voz alta ayuda más que fingir que
  hay un control que no existe.

Los emoji se usan como iconografía, no como decoración: uno por producto, uno
por estado, uno por sección del panel. Cargan cero bytes, se ven bien sobre
arcilla y son el idioma nativo de quien va a usar esto.

## El material: arcilla

El sistema es claymorfista. **Lo que se toca tiene volumen; lo que se lee, no.**

No es una elección estética suelta, es la regla que ordena la interfaz entera.
Una ficha de arcilla se puede tomar con la mano, así que las cosas que se
deciden —un producto del menú, un botón, un pedido de la bandeja— tienen
relieve. Las cifras de una tabla no se toman: se leen. Inflar cada fila de una
lista pone a cada celda a pedir atención y destruye lo único que hace legible
una lista, que se lea como un bloque.

Por eso la lista vive **dentro** de una ficha, pero sus filas son planas.

Ver `TOKENS.md` para la implementación, y `LAYOUT.md` para cómo se compone.

## Dos materiales, no un tema con la luz apagada

- **Claro — masmelo.** Crema cálida, matiz ~52. Es el modo por defecto porque el
  cliente compra de día, en unas escaleras, con el brillo del celular a medias.
- **Oscuro — ciruela de noche.** Matiz ~305, frío. **No se deriva bajando la
  luminancia del claro**: crema oscurecida da lodo.

El modo oscuro aquí no es cosmético. Mara revisa sus ventas sentada en clase, y
una pantalla crema a pantalla completa la delata. La ciruela no.

## El acento: uva

Un solo color de acción en todo el sistema, matiz 310. Está elegido con sus
vecinos en mente: a 78° del rojo de peligro y a 102° del ámbar de aviso, para
que **ningún estado de un pedido se pueda confundir con un botón**.

Los cuatro estados del pedido tienen su propio color y su propia etiqueta
escrita — el color acompaña, nunca carga el dato solo.

## Lo que esta marca no es

- **No es una app de fintech.** No hay pasarela, no hay verificación, no hay
  garantía. Fingir seriedad bancaria sería mentir sobre lo que el sistema hace.
- **No es infantil.** Redondeado no es lo mismo que de juguete: la tipografía va
  en pesos altos y las cifras son tabulares, como en un cuaderno de cuentas.
- **No es un catálogo.** El cliente tiene la mercancía delante de los ojos. Las
  fotos de producto sobran, y por eso no existen.

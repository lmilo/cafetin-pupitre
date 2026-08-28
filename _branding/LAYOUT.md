# Composición — Cafetín Pupitre

## Dos anchos, porque son dos productos

```
--container-cliente: 480px
--container-panel:  1200px
```

**El cliente vive en una columna de móvil y no necesita más.** El menú es una
lista de productos, no una tabla. El ancho máximo existe solo para que en un
escritorio no se estire a 1600 px y quede ridículo — no para llenar el espacio.

**El panel sí tiene tablas** y una navegación de seis secciones, así que respira
hasta 1200.

Ninguna de las dos pantallas tiene barra lateral. En el cliente sobraría; en el
panel, en un celular, sería un cajón que hay que abrir para cada cambio de
sección, y Mara lo usa de pie entre clase y clase.

## La regla que ordena todo

> **Lo que se toca tiene volumen; lo que se lee, no.**

De ahí sale la composición entera:

- La **lista de productos** es una sola ficha de arcilla. Las filas de dentro son
  planas. Inflar cada fila pone a cada producto a competir por atención y
  destruye lo único que hace legible una lista: que se lea como bloque.
- Los **botones de cantidad** sí tienen relieve: son lo que el dedo va a tocar.
- La **barra del carrito** lleva `clay-alto` porque es la única pieza que no está
  apoyada en la mesa: flota sobre el contenido.
- Las **cifras** de una tabla no se toman, se leen: van planas, en tabulares.

## Pantalla del cliente

```
┌─────────────────────────────┐
│  Cafetín Pupitre                │  ← la marca primero: quien llega desde un
│  La tiendita de Mara. Toca…  │     QR necesita saber que acertó de sitio
│                             │
│  DULCE                      │  ← categoría: etiqueta plana, fuera de la ficha
│  ┌───────────────────────┐  │
│  │ 🍫  Brownie      [−]2[+]│  │  ← la FICHA es la lista
│  │ 🍪  Galletas        [+]│  │     las filas van planas dentro
│  │ 🍰  Chocorramo      [+]│  │
│  └───────────────────────┘  │
│                             │
│  BEBIDA                     │
│  ┌───────────────────────┐  │
│  │ 🥤  Gaseosa         [+]│  │
│  └───────────────────────┘  │
│                             │
│         ▽ (scroll)          │
│  ┌───────────────────────┐  │
│  │ 3 cosas      $ 10.000 │  │  ← clay-alto, pegada abajo
│  │ [Vaciar] [ Continuar ]│  │     donde llega el pulgar
│  └───────────────────────┘  │
└─────────────────────────────┘
```

**El carrito vive abajo, no arriba.** Un carrito en la esquina superior derecha
es una convención de escritorio heredada del ratón. Aquí la mano sostiene el
teléfono y el pulgar alcanza el tercio inferior.

**Aparece y desaparece con el contenido.** Un carrito vacío pegado a la pantalla
es una barra que ocupa sitio sin decir nada.

**El área táctil es de 40 px como mínimo** en los botones de cantidad y de 56 px
en el botón grande. Se toca de pie, con una mano, a veces con la mochila puesta.

## Pantalla de pago

El orden importa y va **al revés de lo que parece natural**:

```
1. Código del pedido        ← grande, mono, es lo que Mara busca para conciliar
2. La "factura"             ← qué se lleva y cuánto
3. ¿Cómo vas a pagar?       ← PRIMERO el método
4. Lo que hace falta        ← SOLO entonces el número, o dónde dejar la plata
5. [ Ya pagué ]             ← deshabilitado hasta elegir
```

Mostrar el número de la cuenta antes de preguntar el método le pone ruido delante a
quien va a pagar en efectivo, justo en el momento de decidir. La revelación
progresiva no es un adorno: cada camino solo ve lo suyo.

**La opción elegida se hunde** (`clay-hundido`), la disponible sigue en relieve.
Se distingue de reojo sin comparar dos pasteles.

Después de reportar, la pantalla cambia entera: ya no hay nada que decidir, solo
un botón de WhatsApp que ocupa todo el ancho.

## Panel de Mara

```
┌──────────────────────────────────────────────┐
│ Cafetín Pupitre  Mara              [🌙] [Salir]      │  ← sticky, con blur
│ 📊Resumen 🧾Pedidos(2) 🛒Vender 🍫Menú …    │  ← scroll horizontal
├──────────────────────────────────────────────┤
│  ┌────────┬────────┬────────┬────────┐       │
│  │Ingresos│ Ventas │ Ticket │Por ver.│       │  ← 2 columnas en móvil
│  │ $16.500│   2    │ $8.250 │ $9.000 │       │     4 en escritorio
│  └────────┴────────┴────────┴────────┘       │
│  ┌──────────────────────────────────┐        │
│  │ Te dijeron que pagaron           │        │  ← lo único que pide acción
│  └──────────────────────────────────┘        │
└──────────────────────────────────────────────┘
```

**La navegación no se esconde en un menú.** Son seis secciones que no caben en
móvil, y apilarlas detrás de un botón añade un toque a cada cambio. Se desplazan
en horizontal, que cuesta cero.

**El contador de "por verificar" vive en la navegación.** Es lo único del sistema
que reclama atención sin que Mara entre a mirar, y por eso es lo único que se
anuncia.

**Se refresca al cambiar de ruta, no en un intervalo.** Un sondeo cada treinta
segundos para una tienda que vende cinco veces al día es gastar batería por nada.

### La bandeja

Cada pedido es una ficha con tres bandas:

```
┌──────────────────────────────────┐
│ #K7F2  [Por verificar]   $9.000  │  ← identidad, estado, plata
│ 27 ago, 7:34 p.m. · Autoservicio │  ← metadatos, en subtle
├──────────────────────────────────┤
│ 2× Brownie              $6.000   │  ← qué se llevó, plano
│ 1× Gaseosa              $3.000   │
├──────────────────────────────────┤
│ [ Me llegó ]        [ Anular ]   │  ← solo las acciones posibles
└──────────────────────────────────┘
```

**Solo salen las acciones que la máquina de estados permite.** Un botón que
siempre falla es peor que no tener botón.

**Al cambiar de estado, la fila destella una vez y se apaga.** Es indicación de
estado donde el ojo ya está mirando, no un aviso en otra esquina de la pantalla.

## Gráficas

SVG a mano, sin librería. Tres gráficas de una decena de barras no justifican
200 KB, y una librería de canvas no deja el dato en el DOM: aquí cada barra tiene
`role="listitem"`, una etiqueta legible por lector de pantalla y es alcanzable
con el tabulador.

**Las 24 horas se pintan siempre**, tengan ventas o no. El valor de esa gráfica
está en los huecos: saber que entre las 10 y las 11 no se vende nada es tan útil
como saber que a las 3 se dispara. Si solo se pintaran las horas con datos, tres
barras seguidas parecerían tres horas seguidas sin serlo.

**La semana arranca en lunes**, no en domingo: una semana de universidad no
empieza el domingo aunque Postgres numere así.

## La hoja del QR

Es un entregable **físico**, y el único que sale de la pantalla.

En pantalla se ve como una ficha de arcilla más. Al imprimir, la regla
`@media print` se lleva las sombras, el grano y el fondo — **la arcilla no existe
en papel** — y queda lo único que importa a dos metros de distancia:

```
         Cafetín Pupitre
      La tiendita de Mara

     Escanea, pide y paga

       ███  ▄▄  ███
       █ █ ▀██▄ █ █          ← QR en SVG, nítido a cualquier tamaño
       ███  ██▀ ███             corrección de errores nivel H (30%)

     1. Escanea con la cámara
     2. Marca lo que te llevas
     3. Paga y avísame

    ¡Gracias por la honestidad! 💜
```

Tres pasos, no cinco. Se lee de pie, de lejos, por alguien que va tarde a clase.

## Responsive

Un solo punto de quiebre real, y solo en el panel: las rejillas de KPI pasan de
2 a 4 columnas y las dos tarjetas de reparto se ponen lado a lado. El cliente no
tiene puntos de quiebre porque **su diseño de móvil ya es el correcto en
escritorio**: una columna angosta y centrada.

`env(safe-area-inset-bottom)` en las barras flotantes, o el botón queda debajo de
la barra de gestos del iPhone.

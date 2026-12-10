# Cafetín Pupitre

Autoservicio por QR para una tienda de snacks en las escaleras de una
universidad. El cliente escanea, pide y paga; Mara gestiona el menú, concilia lo
que le llegó y ve los números.

- **Cliente**: `/` — menú, carrito y pago. Sin cuenta, sin registro.
- **Mara**: `/panel` — bandeja de conciliación, venta de mostrador, menú,
  estadísticas y el QR para imprimir.

<p align="center"><img src="docs/catalogo-movil.png" alt="Menú en el celular" width="300"></p>

> Proyecto de portafolio. La marca, el menú, los precios y la persona son
> ficticios.

<details>
<summary>English summary</summary>

QR self-service ordering for a small campus snack stand. Customers scan a code,
build a cart and pay by mobile transfer, cash or on credit; the seller reconciles
payments in a panel, rings up in-person sales, manages the menu (with cost and
real profit) and sees stats. Nuxt 4 + Drizzle + Postgres, deployed as Netlify
Functions on Neon. 100 tests (unit + API integration against a real Postgres),
a WCAG contrast checker for every colour pair on screen, and CI on GitHub
Actions. Spanish UI.

</details>

## El problema que resuelve

Mara atiende cuando no tiene clase. El resto del tiempo la tienda queda sola y
funciona a la fe. Cobrar no era el problema —la plata llega por Nequi o queda en
la caja— sino que **no existía registro de nada**: qué se vendió mientras estaba
en clase, a qué horas se mueve, qué producto no rota, si alguien se llevó algo
sin pagar.

## Cómo funciona un pedido

```
Escanea el QR ──► menú ──► carrito ──► "Continuar"
                                            │
                            el servidor crea el pedido: #K7F2, pendiente
                                            │
                              ¿transferencia o efectivo? ──► lo que haga falta
                                            │
                                      "Ya pagué" ──► reportada
                                            │
                            [ Avisarle por WhatsApp ] ──► mensaje con el código
                                            │
                              Mara revisa su Nequi ──► verificada | anulada
```

Los cuatro estados son la razón de ser del sistema. El modelo a la fe abre dos
agujeros de signo opuesto —quien paga y no reporta, y quien reporta y no paga— y
los estados los hacen visibles en vez de invisibles. Un `pendiente` **no es un
ingreso**: es un carrito abandonado.

## Arrancar en local

```bash
mise install                 # node 24 + pnpm 11
pnpm install
cp .env.example .env         # ajusta NUXT_SESSION_PASSWORD y NUXT_SAL_IP
docker compose up -d         # Postgres en el 5440
pnpm db:migrar
pnpm db:sembrar              # cuenta de Mara + menú de arranque
pnpm dev
```

La cuenta sale de `SEMILLA_EMAIL` y `SEMILLA_CLAVE` en el `.env`.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm typecheck` | `vue-tsc` sobre todo el proyecto |
| `pnpm verificar:paleta` | **Contraste WCAG y gama sRGB de todos los pares.** Obligatorio al tocar un color |
| `pnpm test` | Las dos suites |
| `pnpm test:unit` | Solo las rápidas (totales, códigos, mensaje, fechas) |
| `pnpm test:api` | Integración contra `cafetin_pupitre_test` |
| `pnpm db:generar` | Nueva migración desde el esquema |
| `pnpm db:migrar` | Aplica migraciones |

La suite de integración necesita su propia base:

```bash
docker exec cafetin-pupitre-postgres psql -U cafetin-pupitre -c "CREATE DATABASE cafetin_pupitre_test"
DATABASE_URL="postgresql://cafetin_pupitre:cafetin_pupitre@localhost:5440/cafetin_pupitre_test" \
  npx tsx server/db/migrar.ts
```

## Stack

Nuxt 4 · Vue 3.5 · TypeScript · Tailwind 4 (vía `@tailwindcss/vite`) ·
Drizzle + Postgres · nuxt-auth-utils · zod v4 · vitest.

Código, rutas y nombres de archivo en español.

## Decisiones que no son obvias

**El total lo calcula el servidor, siempre.** El cliente manda
`[{productoId, cantidad}]` y nada más. Es la frontera de confianza del sistema:
sin esto, cualquiera edita el JSON y compra por mil pesos, y el WhatsApp que Mara
recibe diría exactamente lo mismo. Verificado en `tests/api/pedidos.spec.ts`.

**Las líneas de pedido congelan nombre y precio.** El precio de un producto es un
dato de hoy; el precio de una línea vendida es un hecho de ayer. Sin el snapshot,
subir el brownie de $3.000 a $3.500 reescribiría todas las ventas de la semana
pasada.

**Todo se agrupa en hora de Bogotá, no en UTC.** A las 7 p.m. hora local el reloj
UTC ya está en el día siguiente: un "hoy" calculado en UTC sale vacío justo en la
franja de más ventas. Hay un test que fija exactamente ese caso.

**El botón de WhatsApp no es lo que registra la venta.** El plan original lo
ataba con `sendBeacon`; se separó porque el WhatsApp es un aviso que el cliente
puede editar o no enviar. Lo que sí es una afirmación suya es "pagué con esto", y
eso pasa un paso antes. Como efecto, el enlace se devuelve ya armado y la
pantalla final lo pinta como un `<a href>` real — una navegación nativa que
ningún navegador móvil bloquea.

**El código del pedido va en la URL.** El cliente sale a la app de Nequi y al
volver el navegador muchas veces recarga la pestaña. Con el estado en el servidor
y el código en la dirección, no se pierde nada. El carrito *previo* a confirmar
sí vive en `localStorage`, por lo mismo.

**El código usa un alfabeto sin `0/O/1/I/L`.** Se dicta en voz alta y se compara
contra una lista. Y `normalizarCodigo` **no** intenta corregir ambigüedades:
adivinar llevaría a Mara al pedido equivocado con cara de acierto.

**No hay control de agotados, a propósito.** El cliente está parado frente a las
cajitas: ve con los ojos lo que hay. `activo` significa "está en el menú", no
"hay existencias".

**No hay `neon-http`.** El plan lo proponía por ser serverless, pero solo habla
con Neon: el desarrollo local y la suite de integración habrían necesitado un
segundo driver en paralelo. `postgres-js` sirve los dos entornos con un camino
único, y la rotación de conexiones de Netlify Functions la absorbe PgBouncer con
la cadena `-pooler`. Ver el comentario en `server/db/cliente.ts`.

**Las versiones de Tailwind están fijadas con `~` y no son la misma.**
`tailwindcss` va en 4.1.x y `@tailwindcss/vite` en 4.3.x — la misma combinación
que corre en `gestor-fincas`. Nuxt 4.5 trae Vite 8 y vitest 3.2 trae Vite 7, y
con las dos en el árbol el plugin de 4.1.x hace que `pnpm typecheck` muera con un
muro de `Plugin<any> is not assignable to PluginOption` que no describe ningún
problema real: el build funciona igual. Subir `@tailwindcss/vite` lo resuelve.
Antes de "arreglar" ese desalineamiento, corre `pnpm typecheck`.

**Sin librería de gráficas.** SVG a mano: tres gráficas de una decena de barras
no justifican 200 KB, y así cada barra queda en el DOM, con etiqueta para lector
de pantalla y alcanzable con el tabulador.

## Diseño

Claymorfismo. La documentación completa está en `_branding/`:
`BRAND.md`, `TOKENS.md`, `LAYOUT.md`, `MOODBOARD.md`.

La regla que ordena todo: **lo que se toca tiene volumen; lo que se lee, no.**

El contraste se calcula, no se estima. `pnpm verificar:paleta` comprueba los 27
pares que ocurren en pantalla contra WCAG y contra la gama sRGB. El texto de
cuerpo pide 7:1 (AAA) porque esto se lee de pie, al sol, en unas escaleras.

## Despliegue

Netlify (`nitro preset netlify`) + Neon.

Render en plan gratuito **duerme sin tráfico**: un cliente escaneando el QR
esperaría ~50 s a que despierte el servicio y se iría a la cafetería. Netlify
Functions no duermen.

Variables de entorno en producción:

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Cadena de Neon **con `-pooler`** |
| `NUXT_SESSION_PASSWORD` | Mínimo 32 caracteres |
| `NUXT_SAL_IP` | Sal del hash de IP del freno de spam |
| `NUXT_URL_PUBLICA` | **La URL real.** Es la que se codifica dentro del QR impreso |

Las migraciones se corren a mano antes de desplegar (`pnpm db:migrar`), no en el
arranque: en funciones serverless eso correría en cada arranque en frío.

## Estado

Funciona de punta a punta: pedido, conciliación, venta de mostrador, fiado,
menú con costos y estadísticas. `typecheck`, `build`, `verificar:paleta` y los
100 tests pasan en CI. Lo que no hay: pasarela de pago (la conciliación es
manual a propósito), notificaciones push y multi-tienda.

## Licencia

MIT.

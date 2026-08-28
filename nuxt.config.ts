import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-08-27',
  devtools: { enabled: true },

  modules: ['@nuxtjs/color-mode', 'nuxt-auth-utils', '@nuxt/fonts'],

  css: ['~/assets/css/main.css'],

  // Netlify Functions: no duermen. Render en plan gratuito si, y un cliente que
  // escanea el QR en unas escaleras no espera 50 segundos a que despierte el
  // servicio — se va a la cafeteria y el sistema no existe.
  nitro: {
    preset: 'netlify'
  },

  routeRules: {
    // El menu se sirve de cache y se revalida por detras. El cliente ve el menu
    // en el primer viaje sin tocar la base de datos; un cambio de precio tarda
    // como maximo un minuto en propagarse, que es una eternidad de sobra para
    // una tienda de escaleras.
    '/': { swr: 60 },
    // El panel es de una sola persona y siempre lee estado fresco.
    '/panel/**': { ssr: true },
    '/api/publico/**': { cors: false }
  },

  fonts: {
    families: [
      // Nunito redondeada para titulares y cifras grandes: es la forma escrita
      // del mismo material que dibujan las sombras de arcilla. 800 y no 700
      // porque el total del pedido y el codigo se leen al sol.
      { name: 'Nunito', provider: 'google', weights: [600, 700, 800] },
      // Nunito Sans para el cuerpo: comparte el esqueleto sin el redondeo
      // exagerado, que a 14px es ruido.
      { name: 'Nunito Sans', provider: 'google', weights: [400, 600, 700] }
    ]
  },

  app: {
    head: {
      htmlAttrs: { lang: 'es-CO' },
      titleTemplate: '%s · Cafetín Pupitre',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'color-scheme', content: 'light dark' },
        // El color de la barra del navegador acompaña al sustrato: masmelo en
        // claro, ciruela en oscuro. Sin esto, la barra blanca de Chrome corta
        // la pantalla en dos en el modo oscuro.
        { name: 'theme-color', content: '#f8e9d9', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#221c28', media: '(prefers-color-scheme: dark)' }
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }]
    }
  },

  vite: {
    plugins: [tailwindcss()]
  },

  colorMode: {
    classSuffix: '',
    // Claro por defecto y no `system`: el cliente compra de dia, en unas
    // escaleras, y la crema es la que aguanta el sol. Mara si tiene conmutador
    // en el panel, que es donde el modo oscuro hace falta de verdad.
    preference: 'light',
    fallback: 'light',
    storageKey: 'cafetin-pupitre-modo-color'
  },

  runtimeConfig: {
    // DATABASE_URL se comparte con drizzle-kit, por eso no lleva prefijo NUXT_
    databaseUrl: process.env.DATABASE_URL || '',
    // Sal del hash de IP con el que se frena el spam de pedidos. Nunca se
    // guarda la IP cruda: para contar pedidos por origen basta el hash.
    salIp: '',
    // Base publica que se codifica dentro del QR impreso
    urlPublica: 'http://localhost:3000'
  }
})

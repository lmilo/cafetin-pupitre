export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession()
  if (loggedIn.value) return

  // `redirigir` deja volver a donde iba despues de entrar: si Mara abre un enlace
  // directo a la bandeja y esta deslogueada, no tiene por que aterrizar en el
  // resumen y navegar otra vez.
  return navigateTo({ path: '/entrar', query: { redirigir: to.fullPath } })
})

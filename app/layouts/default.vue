<template>
  <!-- Una columna angosta y centrada: el cliente compra de pie, con una mano.
       Ni rejillas ni barras laterales; el ancho maximo existe solo para que en
       un escritorio no se estire a 1600px. -->
  <div class="relative isolate mx-auto flex min-h-dvh w-full max-w-(--container-cliente) flex-col px-4">
    <slot />
  </div>
</template>

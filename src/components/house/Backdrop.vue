<template>
  <div class="relative overflow-clip rounded-3xl bg-gray-950 px-6 sm:px-10 py-10">
    <div class="pointer-events-none absolute inset-0">
      <div class="absolute -top-56 -left-44 w-[34rem] h-[34rem] rounded-full bg-emerald-500/20 [mask-image:radial-gradient(closest-side,black,transparent)]" />
      <div class="absolute -top-8 -right-24 w-[34rem] h-[34rem] rounded-full bg-amber-500/10 [mask-image:radial-gradient(closest-side,black,transparent)]" />
    </div>
    <div class="relative">
      <slot />
    </div>
  </div>
</template>

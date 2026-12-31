<script setup lang="ts">
import { mountComparison } from '../../src/app.js'

defineOptions({ name: 'ScreenList' })
definePageMeta({
  scrollToTop: (to, from) => from.path !== '/help/' || Boolean(to.hash),
})

// 初回は生成済みのHTMLをそのまま使い、一覧全体をJSでも転送しない。
const initial = import.meta.client && useNuxtApp().isHydrating
  ? document.getElementById('comparison')?.innerHTML
  : undefined
const comparison = import.meta.server
  ? (await import('../../generated/comparison.html?raw')).default
  : initial ?? (await $fetch<{ html: string }>('/comparison/list.json', { cache: 'no-cache' })).html

let list: ReturnType<typeof mountComparison> | undefined
onMounted(() => {
  list = mountComparison()
})
// KeepAliveから復帰すると、表のスクロール位置はブラウザでは復元されない。
let position: { page: number, top: number, left: number } | undefined
onBeforeRouteLeave((to) => {
  const grid = document.getElementById('grid')
  position = to.path === '/help/' && grid
    ? { page: window.scrollY, top: grid.scrollTop, left: grid.scrollLeft }
    : undefined
})
const router = useRouter()
onActivated(() => {
  list?.resume()
  if (position) document.getElementById('grid')?.scrollTo(position.left, position.top)
  // ハッシュ付きURLではページ自体の移動だけをルーターに任せる。
  if (!router.currentRoute.value.hash) window.scrollTo(0, position?.page ?? 0)
})
onBeforeUnmount(() => list?.dispose())
</script>

<!-- 劇場名やリンクを検証・エスケープしたビルド時のHTMLだけを使用する。 -->
<!-- eslint-disable vue/no-v-html -->
<template>
  <div
    v-once
    id="comparison"
    v-html="comparison"
  />
</template>
<!-- eslint-enable vue/no-v-html -->

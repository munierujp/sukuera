<script setup lang="ts">
import { mountComparison } from '../../generated/comparison.mjs'

defineOptions({ name: 'ScreenList' })

// 初回は生成済みのHTMLをそのまま使い、一覧全体をJSでも転送しない。
const initial = import.meta.client && useNuxtApp().isHydrating
  ? document.getElementById('comparison')?.innerHTML
  : undefined
const comparison = initial ?? (await import('../../generated/comparison.html?raw')).default

let list: ReturnType<typeof mountComparison> | undefined
onMounted(() => {
  list = mountComparison()
})
onActivated(() => list?.resume())
onBeforeUnmount(() => list?.dispose())
</script>

<!-- 劇場名やリンクを単体HTMLと同じ処理で検証・エスケープしたビルド時のHTMLだけを使用する。 -->
<!-- eslint-disable vue/no-v-html -->
<template>
  <div
    v-once
    id="comparison"
    v-html="comparison"
  />
</template>
<!-- eslint-enable vue/no-v-html -->

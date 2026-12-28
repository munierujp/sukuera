<script setup lang="ts">
import { PUBLIC_BASE, siteName } from '../../src/metadata.mjs'
import { mountRatios } from '../../src/shared.js'
import ratios from '../../generated/ratios.html?raw'

definePageMeta({ path: '/simulator/' })

const title = '見え方シミュレーター｜' + siteName
const description = '作品と映画館のスクリーンの比率を選んで、黒帯の位置や映像がカットされる範囲を図で比較できます。ScreenX・ULTRA 4DXの見え方も確認できます。'
const url = new URL('simulator/', PUBLIC_BASE).href
useHead({
  title,
  link: [{ rel: 'canonical', href: url }],
  meta: [
    { name: 'description', content: description },
    { property: 'og:description', content: description },
    { name: 'twitter:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:title', content: title },
    { name: 'twitter:title', content: title },
  ],
})
const filmRatio = useState('film-ratio', () => '1.85')
const screenRatio = useState('screen-ratio', () => '2.39')
const crop = useState<{ imageId: number | 'sample' | undefined, position: number }>('simulator-crop', () => ({ imageId: 'sample', position: 0 }))

const router = useRouter()
onMounted(() => {
  const examples = document.querySelector<HTMLAnchorElement>('#examples-link')!
  // 移動前の上映例へのブックマークも新しい掲載先に案内する。
  if (location.hash === examples.hash) {
    void router.replace(examples.pathname + examples.hash)
    return
  }
  mountRatios(filmRatio.value, screenRatio.value, (film, screen) => {
    filmRatio.value = film
    screenRatio.value = screen
  }, crop.value)
})
</script>

<!-- 固定テンプレートのみ。入力値はHTMLに挿入しない。 -->
<!-- eslint-disable vue/no-v-html -->
<template>
  <main
    v-once
    id="ratios"
    tabindex="-1"
    aria-label="見え方シミュレーター"
    v-html="ratios"
  />
</template>
<!-- eslint-enable vue/no-v-html -->

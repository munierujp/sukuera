<script setup lang="ts">
import { PUBLIC_BASE, siteName } from '../../src/metadata.mjs'
import help from '../../generated/help.html?raw'
import { mountHelpToc } from '../../generated/shared.mjs'

definePageMeta({ path: '/help/' })
onMounted(mountHelpToc)

const title = 'ヘルプ｜' + siteName
const description = '映画館の絞り込み、作品との相性、見え方シミュレーターの使い方、上映設備の違い、掲載情報の確認・訂正方法を紹介します。'
const url = new URL('help/', PUBLIC_BASE).href
useHead({
  title,
  link: [{ rel: 'canonical', href: url }],
})
useSeoMeta({ description, ogTitle: title, ogDescription: description, ogUrl: url, twitterTitle: title, twitterDescription: description })

// 生成した本文の内部リンクでも一覧の絞り込みを保つ。
const router = useRouter()
function openSimulator(event: MouseEvent) {
  if (event.defaultPrevented || !(event.target instanceof Element)) return
  const link = event.target.closest('a[href^="/simulator/"]')
  if (!(link instanceof HTMLAnchorElement)) return
  event.preventDefault()
  return router.push(link.pathname + link.hash)
}
</script>

<template>
  <main
    id="help"
    tabindex="-1"
    @click.left.exact="openSimulator"
  >
    <h2>ヘルプ</h2>
    <!-- 単体版と共有するビルド時生成の本文のみ。 -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-html="help" />
  </main>
</template>

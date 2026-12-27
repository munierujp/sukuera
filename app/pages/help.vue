<script setup lang="ts">
import { PUBLIC_BASE, siteName } from '../../src/metadata.mjs'
import help from '../../generated/help.html?raw'

definePageMeta({ path: '/help/' })

const title = 'ヘルプ｜' + siteName
const description = '映画館の絞り込み、作品との相性、見え方シミュレーターの使い方、上映設備の違い、掲載情報の確認・訂正方法を紹介します。'
const url = new URL('help/', PUBLIC_BASE).href
useHead({
  title,
  link: [{ rel: 'canonical', href: url }],
})
useSeoMeta({ description, ogTitle: title, ogDescription: description, ogUrl: url, twitterTitle: title, twitterDescription: description })
</script>

<template>
  <main
    id="help"
    tabindex="-1"
  >
    <h2>ヘルプ</h2>
    <!-- 単体版と共有するビルド時生成の本文のみ。 -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-html="help" />
  </main>
</template>

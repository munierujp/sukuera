<script setup lang="ts">
import site from '../generated/site.html?raw'
import '../generated/comparison.css'

const route = useRoute()
const skipTarget = computed(() => {
  if (route.path === '/help/') return '#help'
  return route.path === '/' ? '#grid' : '#ratios'
})
const color = useColorMode()
useHead(() => ({
  meta: [{ name: 'theme-color', content: color.value === 'dark' ? '#151515' : '#f8f8f8' }],
}))
</script>

<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <div class="comparison-page">
      <a
        class="skip-link"
        :href="skipTarget"
      >{{ route.path === '/' ? 'スクリーン一覧へスキップ' : '本文へスキップ' }}</a>
      <div class="site-header">
        <header>
          <h1>
            <img
              src="/favicon.svg"
              alt=""
              width="32"
              height="32"
            >
            スクエラ
          </h1>
          <div class="header-actions">
            <NuxtLink
              id="help-button"
              class="help-link"
              to="/help/"
              aria-label="ヘルプ"
              title="ヘルプ"
            >
              <UIcon
                name="i-lucide-circle-question-mark"
                mode="svg"
                class="size-5"
              />
            </NuxtLink>
            <ThemeMenu />
          </div>
        </header>
        <nav
          class="page-tabs"
          aria-label="メインナビゲーション"
        >
          <NuxtLink to="/">
            スクリーン一覧
          </NuxtLink>
          <NuxtLink to="/simulator/">
            見え方シミュレーター
          </NuxtLink>
        </nav>
      </div>
      <!-- 比較図を見て戻ったときに検索条件・表示形式・表示済みの行を維持する。 -->
      <NuxtPage :keepalive="{ include: 'ScreenList' }" />
      <!-- 共通のフッターはビルド時に生成したHTMLだけを使用する。 -->
      <!-- eslint-disable vue/no-v-html -->
      <div
        v-once
        v-html="site"
      />
      <!-- eslint-enable vue/no-v-html -->
    </div>
  </UApp>
</template>

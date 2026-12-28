<script setup lang="ts">
import { version } from '../../package.json'
import footer from '../../src/footer.html?raw'
import '../../src/style.css'
import '../../src/help.css'

defineProps<{ errorPage?: boolean }>()

// 一覧とシミュレーターの生成HTMLからヘルプを開くときも、選択状態を維持する。
const router = useRouter()
function openHelp(event: MouseEvent) {
  if (event.defaultPrevented || !(event.target instanceof Element)) return
  const link = event.target.closest('a[href^="/help/#"]')
  if (!(link instanceof HTMLAnchorElement)) return
  event.preventDefault()
  return router.push(link.pathname + link.hash)
}

// 文字拡大や折り返しで変わる高さを、ページ内移動と目次の配置で共有する。
const navigation = useTemplateRef('navigation')
let observer: ResizeObserver | undefined
onMounted(() => {
  const bar = navigation.value
  if (!bar) return
  const measure = () => document.documentElement.style.setProperty('--navigation-height', bar.offsetHeight + 'px')
  measure()
  // 直リンクではブラウザーが実測前に見出しまでスクロールしていることがある。
  const target = document.getElementById(location.hash.slice(1))
  if (target) {
    const top = target.getBoundingClientRect().top
    const inset = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    if (top >= 0 && top < inset) target.scrollIntoView()
  }
  observer = new ResizeObserver(measure)
  observer.observe(bar)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.documentElement.style.removeProperty('--navigation-height')
})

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
    <div
      class="comparison-page"
      :class="{ 'flex min-h-[calc(100svh_-_2_*_clamp(12px,2.4vw,44px))] flex-col': errorPage }"
      @click.left.exact="openHelp"
    >
      <a
        class="skip-link"
        :href="errorPage ? '#error' : skipTarget"
      >{{ route.path === '/' ? 'スクリーン一覧へスキップ' : '本文へスキップ' }}</a>
      <div
        ref="navigation"
        class="site-navigation"
      >
        <header class="site-header">
          <div class="site-brand">
            <h1>
              <img
                src="/favicon.svg"
                alt=""
                width="32"
                height="32"
              >
              スクエラ
            </h1>
            <span class="site-version">v{{ version }}</span>
          </div>
          <div class="header-actions">
            <NuxtLink
              id="help-button"
              class="help-link"
              to="/help/"
              :external="errorPage"
              :no-prefetch="errorPage"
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
          <NuxtLink
            to="/"
            :external="errorPage"
            :no-prefetch="errorPage"
          >
            スクリーン一覧
          </NuxtLink>
          <NuxtLink
            to="/simulator/"
            :external="errorPage"
            :no-prefetch="errorPage"
          >
            見え方シミュレーター
          </NuxtLink>
        </nav>
      </div>
      <slot />
      <!-- 共通フッターには固定のHTMLだけを使用する。 -->
      <!-- eslint-disable vue/no-v-html -->
      <div
        v-once
        v-html="footer"
      />
      <!-- eslint-enable vue/no-v-html -->
    </div>
  </UApp>
</template>

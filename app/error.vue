<script setup lang="ts">
import type { NuxtError } from '#app'

const { error } = defineProps<{ error: NuxtError }>()
const status = error.status ?? error.statusCode
const statusText = status === 404 ? 'ページが見つかりません' : 'ページを表示できません'
const message = status === 404
  ? 'URLが間違っているか、ページが移動または削除された可能性があります。'
  : '時間をおいて、もう一度お試しください。'

useSeoMeta({ title: statusText + '｜スクエラ', robots: 'noindex' })
</script>

<template>
  <SiteFrame error-page>
    <UError
      id="error"
      tabindex="-1"
      :error="{ status, statusText, message }"
      :as="{ statusMessage: 'h2' }"
      :ui="{
        statusCode: status === 404 ? 'text-6xl font-bold tracking-tight text-highlighted sm:text-8xl' : undefined,
        statusMessage: 'text-xl sm:text-3xl',
        message: 'max-w-md text-pretty',
      }"
      class="min-h-0 flex-1 px-5 py-12"
    >
      <template
        v-if="status === 404"
        #statusCode
      >
        404<span class="text-3xl sm:text-5xl">エラー</span>
      </template>
      <template #links>
        <a
          href="/"
          class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-current px-4 no-underline hover:underline"
        >
          <UIcon
            name="i-lucide-arrow-left"
            mode="svg"
            class="size-5"
          />
          スクリーン一覧へ戻る
        </a>
      </template>
    </UError>
  </SiteFrame>
</template>

<template>
  <SiteFrame>
    <!-- 比較図を見て戻ったときに検索条件・表示形式・表示済みの行を維持する。 -->
    <NuxtPage :keepalive="{ include: 'ScreenList' }" />
  </SiteFrame>
</template>

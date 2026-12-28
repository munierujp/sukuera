import type { RouterConfig } from '@nuxt/schema'

export default {
  // /simulator と /simulator/ を別のルートとして扱う。
  strict: true,
  // 静的生成時に転送元と転送先が同じindex.htmlを上書きしないようにする。
  routes: routes => import.meta.server ? routes : [
    ...routes,
    { path: '/help', redirect: '/help/' },
    { path: '/help/index.html', redirect: '/help/' },
    { path: '/index.html', redirect: '/' },
    { path: '/simulator', redirect: '/simulator/' },
    { path: '/simulator/index.html', redirect: '/simulator/' },
  ],
} satisfies RouterConfig

export const PUBLIC_BASE = 'https://sukuera.munieru.app/'
export const siteName = 'スクエラ'
export const shareImage = 'sukuera-ogp.png'
const formats = 'IMAX・Dolby Cinema・ScreenX・4DX・ULTRA 4DX・MX4DなどのPLF'
const focus = formats + '（プレミアム・ラージ・フォーマット）を中心に、'
const scope = '全国の映画館のスクリーン'
const features = '、座席数、音響、特殊演出などを比較できます。'
const simulator = '見え方シミュレーターでは、作品とスクリーンの比率を選んで、黒帯の位置や映像がカットされる範囲を確認できます。'
export const shortDescription = formats + 'を中心に、' + scope + 'を比較。見え方シミュレーターで黒帯の位置や映像がカットされる範囲も確認できます。'
export const description = focus + scope + 'のサイズやアスペクト比' + features + simulator
export const helpIntroduction = [
  siteName + 'は、' + scope + 'を比較できるサイトです。',
  focus + 'スクリーンのサイズや比率' + features,
  '作品とスクリーンの比率を選んで、黒帯の位置や映像がカットされる範囲を確認できる「見え方シミュレーター」もあります。',
]
export const tagline = '映画館のスクリーン選びに'
const alt = `赤い客席の奥の黒いスクリーンに「${tagline}」「${siteName}」「${PUBLIC_BASE}」が白文字で映っている。`
export const icons = /** @type {const} */ ([
  ['icon', 'image/x-icon', '16x16 32x32 48x48', 'favicon.ico'],
  ['icon', 'image/png', '32x32', 'icon-32.png'],
  ['icon', 'image/svg+xml', 'any', 'favicon.svg'],
  ['apple-touch-icon', 'image/png', '180x180', 'apple-touch-icon.png'],
])

const share = PUBLIC_BASE + shareImage
const xAccount = '@munieru_jp'
export const tags = {
  author: 'ムニエル',
  'og:type': 'website',
  'og:locale': 'ja_JP',
  'og:site_name': siteName,
  'og:title': siteName,
  'og:description': description,
  'og:url': PUBLIC_BASE,
  'og:image': share,
  'og:image:type': 'image/png',
  'og:image:width': '1200',
  'og:image:height': '630',
  'og:image:alt': alt,
  description,
  'twitter:site': xAccount,
  'twitter:creator': xAccount,
  'twitter:card': 'summary_large_image',
  'twitter:description': description,
  'twitter:image': share,
  'twitter:image:alt': alt,
  'twitter:title': siteName,
}

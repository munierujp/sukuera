import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { sharedNotices } from './licenses.mjs'
import { comparisonData, comparisonTemplate, renderTemplate } from '../build.mjs'

const generated = new URL('../generated/', import.meta.url)
const assets = new URL('../public/comparison/', import.meta.url)
const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8')
const write = (name, text) => writeFileSync(new URL(name, generated), text)
mkdirSync(generated, { recursive: true })
// 古い生成画像を次の公開サイトに残さない。
rmSync(assets, { recursive: true, force: true })
mkdirSync(assets, { recursive: true })
writeFileSync(new URL('LICENSE.txt', assets), sharedNotices + '\n')

const template = comparisonTemplate()
  .replace('data:image/jpeg;base64,ANIMEDATA', '/comparison/anime.jpg')
  .replace('data:image/jpeg;base64,CGDATA', '/comparison/cg.jpg')
  .replace('data:image/jpeg;base64,STILLDATA', '/comparison/landscape.jpg')
const pageSize = 24

// 画像は静的ファイルで配信し、一覧のHTMLやクライアントJSに重複して埋め込まない。
for (const name of ['landscape.jpg', 'anime.jpg', 'cg.jpg', 'cinefav.png', 'eiga.ico']) {
  copyFileSync(new URL('../assets/' + name, import.meta.url), new URL(name, assets))
}
const { values, rows } = comparisonData()

/**
 * Vueで描画するヘッダーと、両版で共有する比較画面の境界を確認する。
 * @param {string} start - 先頭のマーカー
 * @param {string} end - 次の部分のマーカー
 * @returns {string} テンプレートの該当部分
 */
function section (start, end) {
  const from = template.indexOf(start)
  const to = template.indexOf(end, from)
  assert.ok(from !== -1 && to > from, start)
  return template.slice(from, to)
}

const footer = section('<footer class="site-footer"', '</html>')
const ratios = section('<details id="ratios">', '<div id="views"')
const definitions = section('<svg width="0" height="0" class="svg-definitions"', '<dialog id="fit-dialog"')
write('ratios.html', definitions + ratios.slice(ratios.indexOf('</summary>') + '</summary>'.length, ratios.lastIndexOf('</details>')))
const guide = section('<dialog id="guide"', '<dialog id="glossary"')
const license = '<!-- ライセンス /comparison/LICENSE.txt -->\n'
write('site.html', license + renderTemplate(guide + footer, values)
  .replace('data:image/png;base64,CINEFAVICON', '/comparison/cinefav.png'))

const content = section('<main id="content"', '<script>\nAPP_JS').replace(ratios, '').replace(guide, '')
const html = renderTemplate(content
  // 一覧にはサンプル選択欄がないため、比較図に風景画像を指定する。
  .replace('id="sxLandscape"', 'id="sxLandscape" href="/comparison/landscape.jpg"')
  .replace('id="grid"', () => `id="grid" data-page-size="${pageSize}"`), {
  ...values,
  ROWSHERE: rows.slice(0, pageSize).join('\n'),
})
// template内の行は全件検索に使い、選択された行だけ実際の表に移す。
write('comparison.html', html +
  `<template id="deferred-rows"><table><tbody>${rows.slice(pageSize).join('\n')}</tbody></table></template>`)
write('comparison.css', source('style.css').replace('data:image/x-icon;base64,EIGA_FAVICON', '/comparison/eiga.ico'))
// 単体版の初期化処理を境に、比較図と一覧を別々のページから呼び出す。
const app = source('app.js')
const [helpers, list] = app.split('\nmountRatios()\nmountGuide()\n', 2)
assert.ok(helpers && list)
write('shared.mjs', helpers + 'export { addRatioOptions, enableBackdropClose, mountRatios, mountGuide, drawRatios, ratioPercent, unusedArea }\n')
write('comparison.mjs', `import { addRatioOptions, enableBackdropClose, drawRatios, ratioPercent, unusedArea } from './shared.mjs'
export function mountComparison () {
${list}
return {
  dispose: () => lifetime.abort(),
  resume: () => applyLayout()
}
}
`)

import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { effectIcon } from './effect-icons.mjs'
import { renderChanges } from './changes.mjs'
import { helpChapters } from './help.mjs'
import { sharedNotices } from './licenses.mjs'
import { helpIntroduction } from '../src/metadata.mjs'
import { loadTheaters, comparisonEffects, headers } from '../src/theaters.mjs'
import { escapeHtml, formats, renderProofData, renderRow, seatIcon } from '../src/render.mjs'

const generated = new URL('../generated/', import.meta.url)
const assets = new URL('../public/comparison/', import.meta.url)
const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8')
const write = (name, text) => writeFileSync(new URL(name, generated), text)
mkdirSync(generated, { recursive: true })
// 古い生成画像を次の公開サイトに残さない。
rmSync(assets, { recursive: true, force: true })
mkdirSync(assets, { recursive: true })
writeFileSync(new URL('LICENSE.txt', assets), sharedNotices + '\n')

// 画像は静的ファイルで配信し、一覧のHTMLやクライアントJSに重複して埋め込まない。
await sharp(fileURLToPath(new URL('../assets/landscape.jpg', import.meta.url)))
  .resize(1800)
  .avif({ quality: 60 })
  .toFile(fileURLToPath(new URL('landscape.avif', assets)))
for (const name of ['cinefav.png', 'eiga.ico']) {
  copyFileSync(new URL('../assets/' + name, import.meta.url), new URL(name, assets))
}

const effectLabels = new Map([
  ['ミスト', '水'], ['泡', 'バブル'],
  ['耳・首元', '耳・首元への風'], ['足元', '足元への刺激'], ['背中', '背中への刺激'],
])

const pageSize = 24
const entries = loadTheaters(fileURLToPath(new URL('../data/theaters', import.meta.url)))
const groups = JSON.parse(readFileSync(new URL('../data/groups.json', import.meta.url), 'utf8'))
const changeLog = JSON.parse(readFileSync(new URL('../data/changes.json', import.meta.url), 'utf8'))
const changes = renderChanges(changeLog)
const counts = new Map()
const rows = entries.map(({ row, meta }, index) => {
  assert.ok(Object.hasOwn(groups, row.グループ), 'グループが未登録です ' + row.劇場)
  counts.set(row.上映方式, (counts.get(row.上映方式) ?? 0) + 1)
  return renderRow(row, meta, index, headers)
})

const front = source('front.html')
const sides = source('sides.html')
const effectNames = comparisonEffects.map(name => effectLabels.get(name) ?? name)
const help = source('help.html').replaceAll(/EFFECT_ICON\(([^)]+)\)/g, (_, name) =>
  `<span class="help-effect">${effectIcon(name)}${escapeHtml(name)}</span>`)
const articles = help.slice(help.indexOf('</nav>'))
/**
 * Lucide BadgeCheck の輪郭を共用し、確認者に応じて色を変える。
 * @param {string} className - マークのクラス名
 * @returns {string} チェックマークのSVG
 */
function checkIcon (className) {
  return `<svg class="${className}" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path stroke="currentColor" stroke-width="1.5" d="M3.85 8.62a4 4 0 0 1 4.78-4.77a4 4 0 0 1 6.74 0a4 4 0 0 1 4.78 4.78a4 4 0 0 1 0 6.74a4 4 0 0 1-4.77 4.78a4 4 0 0 1-6.75 0a4 4 0 0 1-4.78-4.77a4 4 0 0 1 0-6.76Z"/><path d="m16 9-5.5 5.5L8 12" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

const values = {
  HELP_CHAPTERS: helpChapters(articles),
  DEFINITIONS: source('definitions.svg').trim(),
  HINT_ICON: '<svg class="hint-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="8.3"/><path d="M7.4 7.7a2.63 2.63 0 1 1 4.1 2.25C10.4 10.7 10 11 10 12"/><circle cx="10" cy="14.65" r=".65" fill="currentColor"/></svg>',
  SWAP_ICON: '<svg class="swap-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h18l-5-5M21 16H3l5 5"/></svg>',
  FILTER_ICON: '<svg class="funnel" width="17" height="17" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="M2.4 4h15.2L12 10.6v4.7l-4 1.9v-6.6Z"/></svg>',
  VERIFIED_ICON: checkIcon('verified-mark'),
  OWNER_ICON: checkIcon('owner-mark'),
  SOURCE_ICON: '<svg class="source-icon" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M10 1a9 9 0 1 1 0 18 9 9 0 1 1 0-18Zm0 3.5a1.16 1.16 0 1 0 0 2.32 1.16 1.16 0 1 0 0-2.32ZM8 8.5v1.55h1.05v3.63H8v1.55h4v-1.55h-1.05V8.5Z"/></svg>',
  REVIEW_ICON: '<img class="review-mark" src="/comparison/cinefav.png" width="19" height="19" alt="">',
  FRONT_FIGURES: front,
  SIDE_FIGURES: sides,
  PREVIEW_FRONT: front.replaceAll('id="', 'id="preview-'),
  PREVIEW_SIDES: sides.replaceAll('id="', 'id="preview-'),
  REPORT_INFORMATION_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSfp_zPQS3mape5NCdTwFqzhL86SXEn2PjX44R8wSpbNOzTpHg/viewform',
  REPORT_CORRECTION_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSepqrGvpcRC1SGj3mfztzWD1DzBVmu3uHnLX_gSIjknoRxuiw/viewform',
  HELP_INTRODUCTION: helpIntroduction.map(text => `<p>${escapeHtml(text)}</p>`).join('\n'),
  SEAT_OFFICIAL_ICON: seatIcon,
  EFFECT_ICONS: effectNames.map(name => effectIcon(name)).join(''),
  FXHEAD: effectNames.map(name => `<th>${escapeHtml(name)}</th>`).join(''),
  PAGE_SIZE: pageSize,
  PROOF_DATA: renderProofData(entries),
  DEFERRED_ROWS: rows.slice(pageSize).join('\n'),
  ROWSHERE: rows.slice(0, pageSize).join('\n'),
  FORMAT_TOTALS: formats.keys().filter(name => counts.has(name))
    .map(name => `<div><dt>${name}</dt><dd>${counts.get(name)}</dd></div>`).toArray().join('\n'),
  VENUECOUNT: new Set(entries.map(({ row }) => row.劇場)).size,
  SCREENCOUNT: rows.length,
  DATA_UPDATED: changes.summary,
  DATA_CHANGES: changes.history,
}

// 劇場データ内の文字列は再解釈せず、各テンプレートを一度だけ展開する。
const placeholder = new RegExp(Object.keys(values).join('|'), 'g')
for (const [input, output] of [[source('template.html'), 'comparison.html'], [source('ratios.html'), 'ratios.html'], [help, 'help.html']]) {
  const html = input.replace(placeholder, key => values[key])
  write(output, html)
  if (output === 'comparison.html') writeFileSync(new URL('list.json', assets), JSON.stringify({ html }))
}

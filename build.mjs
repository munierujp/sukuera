import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import nodePath from 'node:path'
import { sharedNotices } from './scripts/licenses.mjs'
import { encodeCsv } from './src/data.mjs'
import { helpIntroduction } from './src/metadata.mjs'
import { loadTheaters, csvColumns, comparisonEffects, headers } from './src/theaters.mjs'
import { escapeHtml, formats, standalonePage, renderRow, seatIcon } from './src/render.mjs'

const effectLabels = new Map([
  ['ミスト', '水'], ['泡', 'バブル'],
  ['耳・首元', '耳・首元への風'], ['足元', '足元への刺激'], ['背中', '背中への刺激'],
])
const root = import.meta.dirname
const read = name => readFileSync(nodePath.join(root, name), 'utf8')
const asset = name => readFileSync(nodePath.join(root, 'assets', name))

const json = name => JSON.parse(read('data/' + name))

/**
 * 単体版では比較ページと一覧の図が同居するため、一覧のIDを分ける。
 * @returns {string} 比較図を展開したテンプレート
 */
export function comparisonTemplate () {
  const front = read('src/front.html')
  const sides = read('src/sides.html')
  return renderTemplate(read('src/template.html').replace('HELP_BODY', () => read('src/help.html')), {
    HINT_ICON: '<svg class="hint-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="8.3"/><path d="M7.4 7.7a2.63 2.63 0 1 1 4.1 2.25C10.4 10.7 10 11 10 12"/><circle cx="10" cy="14.65" r=".65" fill="currentColor"/></svg>',
    SWAP_ICON: '<svg class="swap-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h18l-5-5M21 16H3l5 5"/></svg>',
    FILTER_ICON: '<svg class="funnel" width="17" height="17" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="M2.4 4h15.2L12 10.6v4.7l-4 1.9v-6.6Z"/></svg>',
    SOURCE_ICON: '<svg class="source-icon" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M10 1a9 9 0 1 1 0 18 9 9 0 1 1 0-18Zm0 3.5a1.16 1.16 0 1 0 0 2.32 1.16 1.16 0 1 0 0-2.32ZM8 8.5v1.55h1.05v3.63H8v1.55h4v-1.55h-1.05V8.5Z"/></svg>',
    REVIEW_ICON: '<img class="review-mark" src="data:image/png;base64,CINEFAVICON" width="19" height="19" alt="シネファボを開く">',
    FRONT_FIGURES: front,
    SIDE_FIGURES: sides,
    PREVIEW_FRONT: front.replaceAll('id="', 'id="preview-'),
    PREVIEW_SIDES: sides.replaceAll('id="', 'id="preview-'),
  })
}

/**
 * Nuxtと単体HTMLで同じデータ検証とHTML生成を使う。
 * @returns {object} 表示用の値、行ごとのHTML、CSVの元データ
 */
export function comparisonData () {
  const entries = loadTheaters(nodePath.join(root, 'data/theaters'))
  const screens = entries.map(entry => entry.row)
  const dates = entries.flatMap(entry => entry.dates)
  let latest = ''
  for (const row of dates) if (row.最終確認日 > latest) latest = row.最終確認日
  assert.ok(latest, '最終確認日がありません')
  const [year, month, day] = latest.split('-').map(Number)
  const groups = json('groups.json')
  const counts = new Map()
  const rows = entries.map(({ row, meta, stamps }) => {
    assert.ok(Object.hasOwn(groups, row.グループ), 'グループが未登録です ' + row.劇場)
    counts.set(row.上映方式, (counts.get(row.上映方式) ?? 0) + 1)
    return renderRow(row, meta, stamps, headers)
  })

  const values = {
    REPORT_INFORMATION_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSfp_zPQS3mape5NCdTwFqzhL86SXEn2PjX44R8wSpbNOzTpHg/viewform',
    REPORT_CORRECTION_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSepqrGvpcRC1SGj3mfztzWD1DzBVmu3uHnLX_gSIjknoRxuiw/viewform',
    HELP_INTRODUCTION: helpIntroduction.map(text => `<p>${escapeHtml(text)}</p>`).join('\n'),
    CODE_LICENSE: sharedNotices,
    SEAT_OFFICIAL_ICON: seatIcon,
    CINEFAVICON: asset('cinefav.png').toString('base64'),
    STILLDATA: asset('landscape.jpg').toString('base64'),
    EIGA_FAVICON: asset('eiga.ico').toString('base64'),
    FXHEAD: comparisonEffects.map(name => `<th>${escapeHtml(effectLabels.get(name) ?? name)}</th>`).join(''),
    ROWSHERE: rows.join('\n'),
    FORMAT_TOTALS: formats.keys().filter(name => counts.has(name))
      .map(name => `<div><dt>${name}</dt><dd>${counts.get(name)}</dd></div>`).toArray().join('\n'),
    VENUECOUNT: new Set(screens.map(row => row.劇場)).size,
    SCREENCOUNT: rows.length,
    LASTCHECKISO: latest,
    LASTCHECKDATE: `${year}年${month}月${day}日`,
  }
  return { values, rows, screens, dates }
}

/**
 * 置換対象を一度だけ展開し、劇場データ内の文字列を再解釈しない。
 * @param {string} template - 元のテンプレート
 * @param {Record<string, string | number>} values - 差し込む値
 * @returns {string} 展開済みのHTML
 */
export function renderTemplate (template, values) {
  return template.replace(new RegExp(Object.keys(values).join('|'), 'g'), key => values[key])
}

/**
 * 単体HTMLとCSVを生成する。
 * @param {string} [output] - 出力先ディレクトリ
 * @returns {string} 劇場数、スクリーン数と単体HTMLのパス
 */
export function build (output = nodePath.join(root, 'build')) {
  const { values, rows, screens, dates } = comparisonData()
  const template = comparisonTemplate()
    .replace('href="/simulator/"', 'href="#ratios"')
    .replace('href="/simulator/#examples-title"', 'href="#examples-title"')
    .replace('BRAND_ICON', () => readFileSync(nodePath.join(root, 'public/favicon.svg')).toString('base64'))
    .replace('SITE_CSS', () => read('src/style.css') + read('src/help.css'))
    .replace('THEME_JS', () => read('src/theme.js'))
    .replace('APP_JS', () => read('src/app.js'))
  for (const key of Object.keys(values)) assert.ok(template.includes(key), `テンプレートに ${key} がありません`)
  const page = renderTemplate(template, values)
  const preview = standalonePage(page, name => readFileSync(nodePath.join(root, 'public', name)))
  mkdirSync(output, { recursive: true })
  writeFileSync(nodePath.join(output, 'screenx.html'), preview)
  writeFileSync(nodePath.join(output, 'screens.csv'), encodeCsv(screens, csvColumns))
  writeFileSync(nodePath.join(output, 'dates.csv'), encodeCsv(dates))
  return `${values.VENUECOUNT}館・${rows.length}スクリーン  ${nodePath.join(output, 'screenx.html')}`
}

if (import.meta.main) console.log(build())

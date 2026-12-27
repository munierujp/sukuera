import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { host } from './data.mjs'
import { icons, PUBLIC_BASE, shareImage, siteName, tags } from './metadata.mjs'

const mapIcon = readFileSync(new URL('map.svg', import.meta.url), 'utf8').trim()
export const seatIcon = readFileSync(new URL('seat.svg', import.meta.url), 'utf8').trim()

// 値はテンプレートの上映方式別 CSS クラスに対応する。
export const formats = new Map([
  ['ScreenX', 0], ['4DX', 1], ['ULTRA 4DX', 2], ['MX4D', 6],
  ['Dolby Cinema', 3], ['Dolby Vision+Atmos', 4], ['IMAX', 5],
])

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }

/**
 * HTMLの本文と引用符付きの属性値に使う特殊文字をエスケープする。
 * @param {string} text - 表示する文字列
 * @returns {string} エスケープ済みの文字列
 */
export function escapeHtml (text) {
  return text.replaceAll(/[&<>"']/g, c => entities[c])
}

/**
 * 文字列の中身を保ち、JSONの区切りにだけ空白を入れる。
 * @param {unknown} value - JSONに変換できる値
 * @returns {string} HTML用のエスケープ前のJSON
 */
export function inlineJson (value) {
  return JSON.stringify(value).replaceAll(/"(?:[^"\\]|\\.)*"|[:,]/g, token =>
    token.length === 1 ? token + ' ' : token)
}

const theaterTops = new Map([
  ['humax-cinema.co.jp', ['https://www.humax-cinema.co.jp/', 'HUMAXシネマズ総合トップ']],
  ['109cinemas.net', ['https://109cinemas.net/', '109シネマズ総合トップ']],
])

/**
 * 出典の記録は保持し、直接リンクを表示できるかだけを判定する（#89）。
 * @param {string} url - 検証対象のURL
 * @param {boolean} isStandalone - 単体HTMLか
 * @returns {boolean} 直接リンクを表示するか
 */
function canLink (url, isStandalone) {
  const domain = host(url)
  const hasRestrictedLinks = theaterTops.has(domain.replace(/^www\./, '')) || ['www.aeoncinema.com', 'theater.aeoncinema.com', 'eiga.com'].includes(domain)
  const isWebOnly = ['www.tohotheater.jp', 'hlo.tohotheater.jp'].includes(domain)
  return !hasRestrictedLinks && !(isStandalone && isWebOnly)
}

/**
 * 劇場の公式情報と地図へのリンクを作る。
 * @param {object} row - 掲載行
 * @param {boolean} isStandalone - 単体HTMLか
 * @returns {string} 劇場欄のHTML
 */
function theaterLinks (row, isStandalone) {
  const name = escapeHtml(row.劇場)
  const top = theaterTops.get(host(row.公式サイト).replace(/^www\./, ''))
  let official = `<span class="theater">${name}</span>`
  if (canLink(row.公式サイト, isStandalone)) {
    official = `<a class="theater" href="${escapeHtml(row.公式サイト)}" target="_blank" rel="noopener noreferrer">${name}</a>`
  } else if (top) {
    const [url, title] = top
    official = `<a class="theater" href="${url}" target="_blank" rel="noopener noreferrer" title="${title}" aria-description="${title}">${name}</a>`
  }
  const query = new URLSearchParams({ api: '1', query: row.都道府県 + ' ' + row.劇場 })
  const label = name + 'をGoogle マップで開く（別タブ）'
  const location = `<a href="https://www.google.com/maps/search/?${escapeHtml(query.toString())}" target="_blank" rel="noopener noreferrer" class="mapLink" title="${label}" aria-label="${label}">${mapIcon}</a>`
  return `<span class="venue-links">${official}<span class="venue-actions">${location}</span></span>`
}

/**
 * 公式施設案内と座席表のリンク先を検証する。
 * @param {object} row - 掲載行
 * @param {string} facility - 施設案内のURL
 * @param {boolean} isStandalone - 単体HTMLか
 * @returns {string} スクリーン欄のHTML
 */
function screenLink (row, facility, isStandalone) {
  const site = host(row.公式サイト)
  assert.equal(host(facility), site, `施設案内のドメインを確認してください ${facility}`)
  const room = escapeHtml(row.スクリーン)
  const name = `${escapeHtml(row.劇場)}（${room}）`
  // USシネマの案内ページは、最後に選んだ劇場の情報を表示する。
  const hint = site === 'uscinemas.jp' && facility === row.公式サイト
    ? 'の劇場トップを別タブで開く。「劇場案内」を選択してください'
    : 'の公式施設案内を別タブで開く'
  const label = `<span class="visually-hidden">${escapeHtml(row.劇場)}（</span><span class="room-name">${room}</span><span class="visually-hidden">）${hint}</span>`
  let result = `<a class="screen-link" href="${escapeHtml(facility)}" target="_blank" rel="noopener noreferrer" title="${name}${hint}">${label}</a>`
  if (!canLink(facility, isStandalone)) result = `<span class="screen-link"><span class="room-name">${room}</span></span>`
  const seat = row.座席表URL
  if (seat) {
    const allowed = new Set([site])
    if (site === 'www.aeoncinema.com') allowed.add('theater.aeoncinema.com')
    assert.ok(allowed.has(host(seat)) && row.座席表出典 === '劇場公式', `公式座席表を確認してください ${seat}`)
    const seatLabel = name + 'の座席表を開く（劇場公式・別タブ）'
    if (canLink(seat, isStandalone)) result += `<a class="seatmap" href="${escapeHtml(seat)}" target="_blank" rel="noopener noreferrer" title="${seatLabel}" aria-label="${seatLabel}">${seatIcon}</a>`
  }
  return `<span class="room-links">${result}</span>`
}

/**
 * 施設や出典へのリンクを検証し、スクリーン1件の行を作る。
 * @param {Record<string, string>} row - 表示する値
 * @param {object} meta - 参照先と出典
 * @param {object} stamps - 各セルの日付情報
 * @param {string[]} headers - 列の順序
 * @param {boolean} [isStandalone] - 単体HTMLか
 * @returns {string} 一覧の行のHTML
 */
export function renderRow (row, meta, stamps, headers, isStandalone = false) {
  const key = row.劇場 + ' ' + row.スクリーン
  assert.ok(/^[1-9]\d*$/.test(row.座席数), `座席数が不正です ${key}`)
  assert.equal(host(meta.eiga), 'eiga.com', key)
  assert.ok(formats.has(row.上映方式), `未登録の上映方式です ${key}`)
  const refs = meta.refs.map(([label, url]) => canLink(url, isStandalone) ? [label, url] : [label, url, false])
  const attrs = { refs, dates: JSON.stringify(stamps) }
  for (const name of ['common', 'citations', 'conflicts', 'descriptions', 'shape', 'extra', 'schedule', 'cinefav']) {
    if (!Object.hasOwn(meta, name)) continue
    if (name === 'schedule' && !canLink(meta[name], isStandalone)) continue
    if (name === 'cinefav') host(meta[name])
    attrs[name] = meta[name]
  }
  const data = Object.entries(attrs).map(([name, value]) => {
    const text = typeof value === 'string' ? value : inlineJson(value)
    return `data-${name}="${escapeHtml(text)}"`
  }).join(' ')
  const values = headers.map(column => escapeHtml(row[column]))
  values[headers.indexOf('劇場')] = theaterLinks(row, isStandalone)
  values[3] = screenLink(row, meta.facility, isStandalone)
  values[4] = `<strong class="f${formats.get(row.上映方式)}">${values[4]}</strong>`
  const cells = values.map(value => {
    const start = ['-', '—', '未確認'].includes(value) ? '<td class="na">' : '<td>'
    return start + value + '</td>'
  })
  return `<tr ${data}>${cells.join('')}</tr>`
}

/**
 * 単体HTMLにアイコンと共有用のメタデータを埋め込む。
 * @param {string} page - データを埋め込んだHTML
 * @param {(name: string) => Buffer} asset - 素材を読み込む関数
 * @returns {Buffer} 単体表示用のHTML
 */
export function standalonePage (page, asset) {
  const marker = '<!--SITE_METADATA-->'
  assert.equal(page.split(marker).length, 2)
  assert.ok(PUBLIC_BASE.endsWith('/') && host(PUBLIC_BASE))
  const pic = asset(shareImage)
  assert.equal(pic.readUInt32BE(16), 1200)
  assert.equal(pic.readUInt32BE(20), 630)
  const head = Object.entries(tags).map(([key, value]) => {
    const attr = key.startsWith('og:') ? 'property' : 'name'
    return `<meta ${attr}="${key}" content="${escapeHtml(value)}">`
  })
  head.unshift(`<title>${escapeHtml(siteName)}</title>`)
  for (const [rel, mime, sizes, name] of icons) {
    const href = `data:${mime};base64,${asset(name).toString('base64')}`
    head.push(`<link rel="${rel}" type="${mime}" sizes="${sizes}" href="${href}">`)
  }
  const result = page.replace(marker, () => head.join('\n'))
  for (const domain of ['www.tripadvisor.jp', 'map.yahoo.co.jp', 'press.moviewalker.jp']) {
    assert.ok(!result.includes(domain), domain)
  }
  assert.doesNotMatch(result, /\b(?:fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket)|(?:src|poster|data-src)="https?:\/\/|<link[^>]*rel="(?:preconnect|prefetch|prerender)/i)
  return Buffer.from(result)
}

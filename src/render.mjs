import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { host } from './data.mjs'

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
 * 同じ出典や日付を一度だけ収録し、行内の参照順と列番号を保つ。
 * @param {object[]} entries - 一覧と同じ順序のスクリーン
 * @returns {string} template のテキストに埋め込む JSON
 */
export function renderProofData (entries) {
  const refs = new Map()
  const dates = new Map()
  /**
   * @param {Map<string, number>} table - 値と登録順の対応
   * @param {string[]} value - 出典の名前と URL、または日付と確認方法
   * @returns {number} 共通データ内の位置
   */
  function register (table, value) {
    const key = JSON.stringify(value)
    if (!table.has(key))table.set(key, table.size)
    return table.get(key)
  }
  const rows = entries.map(({ meta, stamps }) => ({
    refs: meta.refs.map(ref => register(refs, ref)),
    dates: Object.fromEntries(Object.entries(stamps).map(([i, stamp]) => [i, register(dates, stamp)])),
    common: meta.common,
    citations: meta.citations,
    descriptions: meta.descriptions,
    conflicts: meta.conflicts,
    extra: meta.extra
  }))
  const data = { refs: Array.from(refs.keys(), key => JSON.parse(key)), dates: Array.from(dates.keys(), key => JSON.parse(key)), rows }
  // template を閉じるタグと文字参照を防ぐ。JSON の引用符は本文ではそのまま使える。
  return JSON.stringify(data).replaceAll('<', String.raw`\u003c`).replaceAll('&', String.raw`\u0026`)
}

/**
 * 劇場の公式情報と地図、上映予定へのリンクを作る。
 * @param {object} row - 掲載行
 * @param {string} schedule - 上映予定ページのURL
 * @returns {string} 劇場欄のHTML
 */
function theaterLinks (row, schedule) {
  const name = escapeHtml(row.劇場)
  const official = `<a class="theater" href="${escapeHtml(row.公式サイト)}" target="_blank" rel="noopener noreferrer">${name}</a>`
  const query = new URLSearchParams({ api: '1', query: row.都道府県 + ' ' + row.劇場 })
  const label = name + 'をGoogle マップで開く（別タブ）'
  const location = `<a href="https://www.google.com/maps/search/?${escapeHtml(query.toString())}" target="_blank" rel="noopener noreferrer" class="mapLink" title="${label}" aria-label="${label}">${mapIcon}</a>`
  const movieLabel = name + 'の上映スケジュールを映画.comで開く（別タブ）'
  const movie = `<a href="${escapeHtml(schedule)}" target="_blank" rel="noopener noreferrer" class="eigaLink" title="${movieLabel}" aria-label="${movieLabel}"><span class="eiga-mark" aria-hidden="true"></span></a>`
  return `<span class="venue-links">${official}<span class="venue-actions">${location}${movie}</span></span>`
}

/**
 * 公式施設案内と座席表のリンク先を検証する。
 * @param {object} row - 掲載行
 * @param {string} facility - 施設案内のURL
 * @returns {string} スクリーン欄のHTML
 */
function screenLink (row, facility) {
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
  const seat = row.座席表URL
  if (seat) {
    const allowed = new Set([site])
    if (site === 'www.aeoncinema.com') allowed.add('theater.aeoncinema.com')
    assert.ok(allowed.has(host(seat)) && row.座席表出典 === '劇場公式', `公式座席表を確認してください ${seat}`)
    const seatLabel = name + 'の座席表を開く（劇場公式・別タブ）'
    result += `<a class="seatmap" href="${escapeHtml(seat)}" target="_blank" rel="noopener noreferrer" title="${seatLabel}" aria-label="${seatLabel}">${seatIcon}</a>`
  }
  return `<span class="room-links">${result}</span>`
}

/**
 * 施設や出典へのリンクを検証し、スクリーン1件の行を作る。
 * @param {Record<string, string>} row - 表示する値
 * @param {object} meta - 参照先と出典
 * @param {number} index - 出典データの行番号
 * @param {string[]} headers - 列の順序
 * @returns {string} 一覧の行のHTML
 */
export function renderRow (row, meta, index, headers) {
  const key = row.劇場 + ' ' + row.スクリーン
  assert.ok(/^[1-9]\d*$/.test(row.座席数), `座席数が不正です ${key}`)
  assert.equal(host(meta.eiga), 'eiga.com', key)
  assert.ok(formats.has(row.上映方式), `未登録の上映方式です ${key}`)
  for (const [, url] of meta.refs) host(url)
  let data = `data-proof-row="${index}"`
  for (const name of ['schedule', 'cinefav']) {
    if (!Object.hasOwn(meta, name)) continue
    host(meta[name])
    data += ` data-${name}="${escapeHtml(meta[name])}"`
  }
  const values = headers.map(column => escapeHtml(row[column]))
  values[headers.indexOf('劇場')] = theaterLinks(row, meta.eiga)
  values[3] = screenLink(row, meta.facility)
  values[4] = `<strong class="f${formats.get(row.上映方式)}">${values[4]}</strong>`
  const cells = values.map((value, i) => {
    if (headers[i] === '備考' && (value === '-' || value === '—')) {
      const label = value === '-' ? '対象外' : '特記事項なし'
      return `<td class="na" data-value="${value}">${label}</td>`
    }
    if (meta.verified?.[i] !== undefined) {
      const derived = i === meta.derivedRatio ? ' data-from-size' : ''
      return `<td data-verified="${meta.verified[i]}"${derived}>${value}</td>`
    }
    const start = ['-', '—', '未確認'].includes(value) ? '<td class="na">' : '<td>'
    return start + value + '</td>'
  })
  return `<tr ${data}>${cells.join('')}</tr>`
}

import assert from 'node:assert/strict'
import { escapeHtml } from '../src/render.mjs'

const labels = { addition: '追加', change: '変更', correction: '訂正', removal: '終了' }
const fields = new Set(['date', 'type', 'theater', 'screen', 'format', 'description'])

/**
 * @param {string} date - 更新日
 * @returns {string} 日付のHTML
 */
function time (date) {
  const [year, month, day] = date.split('-').map(Number)
  return `<time datetime="${date}">${year}年${month}月${day}日</time>`
}

/**
 * @param {object} entry - 劇場データの更新記録
 * @param {number} index - 配列内の位置
 */
function validateChange (entry, index) {
  const name = `changes.json の${index + 1}件目`
  assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry), name)
  for (const key of Object.keys(entry)) assert.ok(fields.has(key), `${name} に不明な項目 ${key}`)
  for (const key of fields) {
    if ((key === 'screen' || key === 'format') && !Object.hasOwn(entry, key)) continue
    assert.ok(typeof entry[key] === 'string' && entry[key].trim(), `${name} の ${key} が不正です`)
  }
  const { date, type } = entry
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date, `${name} の date が不正です`)
  assert.ok(Object.hasOwn(labels, type), `${name} の type が不正です`)
}

/**
 * @param {object[]} entries - 同じ更新日の記録
 * @param {boolean} isLatest - 最新日かどうか
 * @returns {string} 種別ごとの件数と開閉できる明細
 */
function renderDay (entries, isLatest) {
  const counts = Map.groupBy(entries, entry => entry.type)
  const badges = Object.entries(labels).filter(([type]) => counts.has(type)).map(([type, label]) =>
    `<span class="change-badge ${type}">${label} ${counts.get(type).length}件</span>`).join('')
  const items = entries.map(({ type, theater, screen, format, description }) => {
    const target = [theater, screen, format].filter(Boolean).map(value => escapeHtml(value)).join(' ／ ')
    return `<li><span class="change-badge ${type}">${labels[type]}</span><b>${target}</b><span>${escapeHtml(description)}</span></li>`
  })
  const open = isLatest && entries.length <= 5 ? ' open' : ''
  return `<details class="change-day"${open}><summary>${time(entries[0].date)}${badges}</summary><ul class="data-changes">${items.join('')}</ul></details>`
}

/**
 * 更新当時の名称を使い、掲載終了後も履歴を表示する。
 * @param {object[]} changes - 劇場データの更新記録
 * @returns {{summary: string, history: string}} 掲載数に添える日付と履歴のHTML
 */
export function renderChanges (changes) {
  assert.ok(Array.isArray(changes), 'changes.json は配列で指定してください')
  for (const [index, entry] of changes.entries()) validateChange(entry, index)
  const days = Map.groupBy(changes, entry => entry.date)
  if (days.size === 0) return { summary: '', history: '<p>記録開始以降の更新はありません。</p>' }
  const dates = days.keys().toArray().toSorted((a, b) => b.localeCompare(a))
  const groups = dates.map((date, index) => renderDay(days.get(date), index === 0))
  const older = groups.slice(5).join('')
  return {
    summary: `<span>データ更新日&emsp;${time(dates[0])}</span>`,
    history: groups.slice(0, 5).join('') + (older ? `<details class="older-changes"><summary>さらに表示（過去${groups.length - 5}日分）</summary>${older}</details>` : ''),
  }
}

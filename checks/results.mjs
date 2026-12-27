import assert from 'node:assert/strict'
import { loadTheaters } from '../src/theaters.mjs'

const entries = loadTheaters('data/theaters')
const byName = (a, b) => a.join('/').localeCompare(b.join('/'), 'ja')
const screen = ({ row }) => [row.劇場, row.スクリーン]
const screens = entries.map(entry => screen(entry))
const initialCount = new Set(screens.map(([name]) => name)).size + '館・' + screens.length + 'スクリーン'

/**
 * 実際に末尾までスクロールし、追加表示された分も含めて順序を取得する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} layout - リストまたはカード
 * @param {number} total - 表示されるスクリーン数
 * @returns {Promise<string[][]>} 劇場とスクリーンの組み合わせ
 */
async function readResults (page, layout, total) {
  await page.click('#layout-switch [data-layout="' + layout + '"]')
  const selector = layout === 'cards' ? '#cards article' : '#grid tbody tr'
  let count = await page.$$eval(selector, items => items.length)
  while (count < total) {
    await page.$eval(selector + ':last-child', last => last.scrollIntoView({ block: 'end' }))
    await page.waitForFunction((query, previous) => document.querySelectorAll(query).length > previous, {}, selector, count)
    count = await page.$$eval(selector, items => items.length)
  }
  return page.$$eval(selector, items => items.map(item => [
    item.querySelector('.theater, .card-theater').textContent,
    item.querySelector('.room-name').textContent,
  ]))
}

/**
 * 指定したフィルターの選択を検索結果で置き換える。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} field - フィルターを開くボタンのセレクター
 * @param {string} value - 候補の検索語
 */
export async function selectOnly (page, field, value) {
  await page.click(field)
  await page.type('#find', value)
  await page.click('#only')
  await page.click('#panel-close')
}

/**
 * 表示件数の境界をまたぐ再検索と並べ替えを検査する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 */
export async function checkResults (page) {
  const prefecture = '#field-filters .filter:nth-child(3)'
  const count = () => page.$eval('#count', el => el.textContent)
  for (const layout of ['cards', 'table']) {
    assert.equal(await count(), initialCount)
    assert.deepEqual(await readResults(page, layout, screens.length), screens)
  }

  const original = entries.filter(({ row }) => row.都道府県 === '東京都').map(entry => screen(entry))
  const total = original.length
  const resultCount = new Set(original.map(([name]) => name)).size + '館・' + total + 'スクリーン'
  await selectOnly(page, 'thead th:nth-child(3) .column-filter', '東京都')
  assert.equal(await count(), resultCount)
  assert.deepEqual(await readResults(page, 'table', total), original)
  assert.deepEqual(await readResults(page, 'cards', total), original)

  // 同じ候補の再選択では、残るカードを外して挿し直さない。
  await page.click(prefecture)
  await page.type('#find', '東京都')
  const mutations = await page.$eval('#cards', cards => {
    const observer = new globalThis.MutationObserver(() => {})
    observer.observe(cards, { childList: true })
    document.querySelector('#only').click()
    const changes = observer.takeRecords().length
    observer.disconnect()
    return changes
  })
  assert.equal(mutations, 0)
  await page.click('#panel-close')
  await page.select('#compareFilm', '2.39')
  await page.click('#closestFirst')
  const sorted = await readResults(page, 'cards', total)
  assert.notDeepEqual(sorted, original)
  assert.deepEqual(sorted.toSorted(byName), original.toSorted(byName))
  assert.deepEqual(await readResults(page, 'table', total), sorted)
  assert.equal(await count(), resultCount)
  assert.ok(await page.$('#closestFirst:checked'))

  await page.click('thead th:nth-child(3) .column-filter')
  await page.click('#clear')
  await page.click('#panel-close')
  assert.equal(await count(), '0館・0スクリーン')
  assert.ok(await page.$('#empty:not([hidden])'))
  assert.deepEqual(await readResults(page, 'cards', 0), [])
  await selectOnly(page, prefecture, '東京都')
  assert.deepEqual(await readResults(page, 'cards', total), sorted)
  await page.click('#reset')
  assert.equal(await count(), initialCount)
  assert.deepEqual(await readResults(page, 'cards', screens.length), screens)

  await page.click(prefecture)
  await page.click('#clear')
  assert.equal(await count(), '0館・0スクリーン')
  await page.click('#list input[value="東京都"]')
  assert.equal(await count(), resultCount)
  await page.click('#list input[value="神奈川県"]')
  const combined = await count()
  assert.notEqual(combined, resultCount)
  assert.equal(await page.$eval('#panel-count', el => el.textContent), combined)
  await page.keyboard.press('Escape')
  assert.ok(await page.$('#panel[hidden]'))
  assert.equal(await count(), combined)
  await selectOnly(page, '#field-filters .filter:nth-child(4)', 'ｉｍａｘ')
  const imax = entries.filter(({ row }) => ['東京都', '神奈川県'].includes(row.都道府県) && row.上映方式 === 'IMAX')
    .map(entry => screen(entry))
  for (const layout of ['cards', 'table']) {
    assert.deepEqual(await readResults(page, layout, imax.length), imax)
  }
}

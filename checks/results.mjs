import assert from 'node:assert/strict'
import { checkCompatibility } from './list.js'
import { loadTheaters } from '../src/theaters.mjs'

const entries = loadTheaters('data/theaters')
const byName = (a, b) => a.join('/').localeCompare(b.join('/'), 'ja')
const screen = ({ row }) => [row.劇場, row.スクリーン]
const screens = entries.map(entry => screen(entry))
const expectedCount = items => new Set(items.map(({ row }) => row.劇場)).size + '館・' + items.length + 'スクリーン'
const initialCount = expectedCount(entries)

/**
 * 一覧で作品を選ぶ前に、ダイアログだけで上映イメージを試す。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} layout - 表示形式
 */
async function checkWithoutFilm (page, layout) {
  const root = layout === 'cards' ? '#cards' : 'tbody'
  assert.ok(!await page.$(root + ' .compat-value'))
  const trigger = await page.$(root + ' .fit-open')
  await trigger.focus()
  await page.keyboard.press('Enter')
  await page.waitForSelector('#fit-dialog[open] #fit-film:focus')
  assert.deepEqual(await page.$$eval('#compareFilm, #fit-film', selects => selects.map(select => select.selectedOptions[0].textContent)), ['指定なし', '指定なし'])
  assert.ok(await page.$('#fit-preview[hidden]'))
  await page.select('#fit-film', '1.85')
  await page.waitForSelector('#fit-preview:not([hidden]) #preview-originalFilm use')
  assert.match(await page.$eval('#fit-description', el => el.textContent), /相性 .*%/)
  await page.click('#fit-dialog button')
  assert.equal(await page.$eval('#compareFilm', el => el.value), '')
  assert.ok(await trigger.evaluate(el => document.activeElement === el))
}

/**
 * 絞り込み・並べ替え後の見え方ボタンにキーボードで戻れることを確認する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} selector - 表示中の見え方ボタン
 */
async function checkPreview (page, selector) {
  const buttons = await page.$$(selector)
  const trigger = buttons[Math.floor(buttons.length / 2)]
  await trigger.evaluate(el => {
    el.scrollIntoView({ block: 'center', inline: 'center' })
    el.focus()
  })
  const position = () => page.$eval('#grid', grid => [globalThis.scrollY, grid.scrollTop, grid.scrollLeft])
  const before = await position()
  await page.keyboard.press('Enter')
  await page.waitForSelector('#fit-dialog[open] #preview-originalFilm use')
  assert.ok(await page.$eval('#fit-dialog', dialog => dialog.scrollWidth <= dialog.clientWidth))
  await page.keyboard.press('Escape')
  await page.waitForSelector('#fit-dialog:not([open])')
  assert.ok(await trigger.evaluate(el => document.activeElement === el))
  assert.deepEqual(await position(), before)
  assert.equal(await page.$eval('#screen-order', select => select.value), 'best')
}

/**
 * 実際に末尾までスクロールし、追加表示された分も含めて順序を取得する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} layout - テーブルまたはカード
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
 * 面数だけで絞り込んでから角度を追加し、配置図が出る条件も確認する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} layout - 表示形式
 * @param {string} facesFilter - 面数フィルター
 * @param {string} angleFilter - 角度フィルター
 */
async function checkScreenLayout (page, layout, facesFilter, angleFilter) {
  const root = layout === 'cards' ? '#cards' : '#grid tbody'
  for (const angle of ['直角', '鈍角']) {
    await selectOnly(page, angleFilter, angle)
    const expected = entries.filter(({ row }) => row.側面スクリーン角度 === angle)
    await readResults(page, layout, expected.length)
    const paths = await page.$$eval(root + ' .side-diagram svg', icons => icons.map(icon => icon.outerHTML))
    assert.equal(paths.length, expected.length)
    assert.equal(new Set(paths).size, 1, angle + 'の図は面数にかかわらず共通')
    await page.click(angleFilter)
    await page.click('#remove-filter')
  }
  await selectOnly(page, facesFilter, '5面')
  const five = entries.filter(({ row }) => row.スクリーン面数 === '5面')
  assert.equal(await page.$eval('#count', el => el.textContent), expectedCount(five))
  for (const angle of ['直角', '鈍角', '未確認']) {
    const expected = five.filter(({ row }) => row.側面スクリーン角度 === angle)
    await selectOnly(page, angleFilter, angle)
    assert.deepEqual(await readResults(page, layout, expected.length), expected.map(entry => screen(entry)))
    const diagrams = await page.$$(root + ' .side-diagram svg')
    assert.equal(diagrams.length, angle === '未確認' ? 0 : expected.length)
    await page.click(angleFilter)
    await page.click('#remove-filter')
  }
  await page.click(facesFilter)
  await page.click('#remove-filter')
}

/**
 * 上映方式を切り替えて非表示になった条件を、結果が0件でも解除できることを確認する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 */
export async function checkHiddenFilters (page) {
  const imax = entries.filter(({ row }) => row.上映方式 === 'IMAX')
  const tokyo = imax.filter(({ row }) => row.都道府県 === '東京都')
  const count = () => page.$eval('#count', el => el.textContent)
  const imaxButton = '#views [data-view="imax"]'
  const screenX = '#views [data-view="sx"]'
  for (const layout of ['table', 'cards']) {
    const isCards = layout === 'cards'
    const prefecture = isCards ? '#field-filters .filter:nth-child(3)' : 'thead .column-filter[aria-label^="都道府県で"]'
    const facesFilter = isCards ? '#field-filters .filter:nth-child(9)' : 'thead .column-filter[aria-label^="スクリーン面数で"]'
    const angleFilter = isCards ? '#field-filters .filter:nth-child(10)' : 'thead .column-filter[aria-label^="側面スクリーン角度で"]'
    await page.click('#layout-switch [data-layout="' + layout + '"]')
    if (isCards && page.viewport().width <= 700) await page.click('#field-toggle')
    await page.click(screenX)
    assert.ok(await page.$('#active-filters[hidden]'))
    await checkScreenLayout(page, layout, facesFilter, angleFilter)
    await selectOnly(page, prefecture, '東京都')
    await selectOnly(page, angleFilter, '直角')
    assert.ok(await page.$('#filter-details:not([open])'))
    await page.click(imaxButton)
    assert.equal(await count(), '0館・0スクリーン')
    assert.ok(await page.$('#filter-details[open]'))
    assert.equal(await page.$eval('#filter-summary', el => el.textContent), '絞り込み条件（2項目）')
    assert.deepEqual(await page.$$eval('#filter-conditions li', items => items.map(item =>
      [item.querySelector('strong').textContent, item.querySelector('span').textContent]
    )), [['都道府県', '東京都'], ['側面スクリーン角度', '直角']])
    await page.click('#filter-conditions button[aria-label^="側面スクリーン角度"]')
    assert.ok(await page.$('#filter-summary:focus'))
    assert.equal(await count(), expectedCount(tokyo))
    assert.deepEqual(await readResults(page, layout, tokyo.length), tokyo.map(entry => screen(entry)))
    await page.click(screenX)
    await selectOnly(page, facesFilter, '5面')
    assert.equal(await count(), expectedCount(entries.filter(({ row }) => row.都道府県 === '東京都' && row.スクリーン面数 === '5面')))
    await page.click(imaxButton)
    await page.click('#filter-summary')
    await page.click('#reset-filters')
    assert.ok(await page.$(imaxButton + '[aria-pressed="true"]:focus'))
    assert.ok(await page.$('#active-filters[hidden]'))
    assert.equal(await count(), expectedCount(imax))
    assert.ok(await page.$(isCards ? '#cards article' : '#grid tbody tr'))
  }
}

/**
 * 側面の方式で絞り込み、両表示の判定と出典を劇場データに照らす。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 */
async function checkSideTypes (page) {
  await page.click('button[data-view="sx"]')
  await page.click('#layout-switch [data-layout="cards"]')
  if (page.viewport().width <= 700) await page.click('#field-toggle')
  const field = '#field-filters .filter:nth-child(8)'
  const types = new Set(entries.map(({ row }) => row.側面スクリーン方式))
  types.delete('-')
  for (const value of types) {
    const expected = entries.filter(({ row }) => row.側面スクリーン方式 === value)
    await page.click(field)
    await page.click('#clear')
    await page.click('#list input[value="' + value + '"]')
    await page.click('#panel-close')
    for (const layout of ['table', 'cards']) {
      assert.deepEqual(await readResults(page, layout, expected.length), expected.map(entry => screen(entry)))
      const root = layout === 'cards' ? '#cards' : '#grid tbody'
      const actual = await page.$$eval(root + ' .proof[aria-label*="側面スクリーン方式の"]', buttons => buttons.map(button => {
        button.click()
        const proof = [
          button.closest('.fact').querySelector('.status').textContent,
          document.querySelector('#proofContext').textContent,
          document.querySelector('#proof-date time').dateTime,
          Array.from(document.querySelectorAll('#proofLinks a'), a => a.href),
        ]
        document.querySelector('#proof-close').click()
        return proof
      }))
      assert.deepEqual(actual, expected.map(({ meta, stamps }) => [
        value, meta.descriptions[8], stamps[8][1], meta.citations[8].map(index => new URL(meta.refs[index][1]).href),
      ]))
    }
    await page.click(field)
    await page.click('#remove-filter')
  }
}

/**
 * 表示件数の境界をまたぐ再検索と並べ替えを検査する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 */
export async function checkResults (page) {
  await checkSideTypes(page)
  await page.click('button[data-view="fx"]')
  await page.click('#layout-switch [data-layout="cards"]')
  const storm = '#fx-filters .filter:nth-child(2)'
  await page.click(storm)
  const rows = entries.filter(({ row }) => ['4DX', 'ULTRA 4DX', 'MX4D'].includes(row.上映方式))
  const unknown = rows.filter(({ row }) => ['未確認', '共通', '休止情報'].includes(row.嵐))
  const counts = await page.$$eval('#list label', labels => labels.map(label => [
    label.querySelector('input').value, Number(label.querySelector('span').textContent.replace('スクリーン', '')),
  ]))
  assert.deepEqual(counts, [
    ['対応', rows.filter(({ row }) => row.嵐 === 'あり').length],
    ['非対応', rows.filter(({ row }) => ['なし', '-'].includes(row.嵐)).length],
    ['未確認', unknown.length],
  ])
  await page.type('#find', '対応')
  assert.deepEqual(await page.$$eval('#list input', items => items.map(item => item.value)), ['対応'])
  await page.click('#panel-close')
  await selectOnly(page, storm, '未確認')
  for (const layout of ['table', 'cards']) {
    assert.deepEqual(await readResults(page, layout, unknown.length), unknown.map(entry => screen(entry)))
  }
  await page.click(storm)
  await page.click('#remove-filter')
  await page.click('button[data-view="base"]')

  const prefecture = '#field-filters .filter:nth-child(3)'
  const count = () => page.$eval('#count', el => el.textContent)
  for (const layout of ['cards', 'table']) {
    assert.equal(await count(), initialCount)
    assert.deepEqual(await readResults(page, layout, screens.length), screens)
    const root = layout === 'cards' ? '#cards' : 'tbody'
    for (const [screenName, expected] of [
      ['TOHOシネマズ仙台（6）', '17.0×9.2 m'],
      ['グランドシネマサンシャイン池袋（12）', '25.8×18.9 m'],
      ['TOHOシネマズ日本橋（7）', '未確認'],
      ['TOHOシネマズ宇都宮（10）', '未確認'],
      ['109シネマズ菖蒲（11）', '18.4×9.8 m'],
      ['ユナイテッドシネマとしまえん（8）', '19.0×9.5 m'],
      ['109シネマズ川崎（7）', '17.4×9.0 m'],
      ['109シネマズ名古屋（7）', '17.1×8.8 m'],
      ['成田HUMAXシネマズ（9）', '24.4×13.8 m'],
    ]) {
      const proof = root + ' .proof[aria-label^="' + screenName + '正面スクリーンサイズの"]'
      assert.equal(await page.$eval(proof, button => button.closest('.fact').querySelector('.cell-value').textContent), expected)
    }
    await checkWithoutFilm(page, layout)
  }

  await page.evaluate(checkCompatibility)
  const bestOption = '#screen-order option[value="best"]:not([hidden])'
  assert.deepEqual(await page.$$eval('#screen-order option', options => options.map(option => option.value)), ['default', 'many', 'few', 'best'])
  assert.ok(await page.$(bestOption + ':disabled'))
  const sort = value => page.select('#screen-order', value)
  for (const direction of [-1, 1]) {
    await sort(direction === -1 ? 'many' : 'few')
    const expected = entries.toSorted((a, b) => direction * (a.row.座席数 - b.row.座席数)).map(entry => screen(entry))
    assert.deepEqual(await readResults(page, 'table', screens.length), expected)
  }
  await sort('default')
  assert.deepEqual(await readResults(page, 'table', screens.length), screens)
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
  const mutations = await page.$eval('#card-list', cards => {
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
  assert.ok(await page.$(bestOption + ':enabled'))
  assert.deepEqual(await readResults(page, 'cards', total), original)
  await sort('best')
  const sorted = await readResults(page, 'cards', total)
  await checkPreview(page, '#cards .fit-open')
  assert.notDeepEqual(sorted, original)
  assert.deepEqual(sorted.toSorted(byName), original.toSorted(byName))
  const switchPosition = () => page.$eval('#layout-switch', el => [el.offsetLeft, el.offsetTop])
  const cardsPosition = await switchPosition()
  if (page.viewport().width === 390) {
    const countBottom = await page.$eval('#count', el => el.offsetTop + el.offsetHeight)
    const orderTop = await page.$eval('#screen-order', el => el.offsetTop)
    assert.ok(countBottom < orderTop)
    assert.equal(orderTop, cardsPosition[1])
  }
  assert.deepEqual(await readResults(page, 'table', total), sorted)
  assert.equal(await count(), resultCount)
  await checkPreview(page, 'tbody .fit-open')
  assert.ok(await page.$('th.fit-col[aria-sort="descending"]'))
  assert.ok(await page.$eval('#screen-order', select => select.checkVisibility()))
  assert.deepEqual(await switchPosition(), cardsPosition)
  await sort('default')
  assert.deepEqual(await readResults(page, 'table', total), original)
  await sort('best')

  await page.click('thead th:nth-child(3) .column-filter')
  await page.click('#clear')
  await page.click('#panel-close')
  assert.equal(await count(), '0館・0スクリーン')
  assert.ok(await page.$('#empty:not([hidden])'))
  assert.equal(await page.$eval('#filter-conditions span', el => el.textContent), '選択なし（0件）')
  assert.deepEqual(await readResults(page, 'cards', 0), [])
  await selectOnly(page, prefecture, '東京都')
  assert.deepEqual(await readResults(page, 'cards', total), sorted)
  await page.select('#compareFilm', '')
  assert.ok(await page.$(bestOption + ':disabled'))
  assert.equal(await page.$eval('#screen-order', select => select.value), 'default')
  await page.click(prefecture)
  await page.click('#remove-filter')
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

/**
 * ブラウザーの標準文字サイズを変更し、全件の長い劇場名や上映方式も確認する。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 */
export async function checkTypography (page) {
  const sizes = () => page.$$eval('body, #compareFilm, #cards article:first-child h2', items =>
    items.map(item => Number(globalThis.getComputedStyle(item).fontSize.replace('px', ''))))
  const initial = await sizes()
  const session = await page.createCDPSession()
  await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } })
  assert.deepEqual(await sizes(), initial.map(size => size * 2))
  await page.select('#compareFilm', '1.85')
  await readResults(page, 'cards', screens.length)

  const checkCards = async () => {
    assert.ok(await page.$eval('html', el => el.scrollWidth <= el.clientWidth))
    assert.ok(await page.$$eval('#cards article, #cards .cell-value, #cards button', items =>
      items.every(el => !el.clientWidth || el.scrollWidth <= el.clientWidth + 1)))
  }
  await checkCards()
  // 日本語の文節分割や自動スペーシングが使えない環境でも折り返す。
  await page.addStyleTag({ content: '.card-theater, #explain dd { word-break: normal; text-autospace: no-autospace }' })
  await checkCards()
  for (const [trigger, dialog] of [['.proof', '#proof-box'], ['.fit-open', '#fit-dialog'], ['.hint-key', '#glossary']]) {
    await page.click('#cards ' + trigger)
    await page.waitForSelector(dialog + '[open]')
    if (dialog === '#proof-box') {
      await page.$eval('#proofLinks .topic', el => { el.textContent = 'https://example.com/' + 'a'.repeat(120) })
    }
    assert.ok(await page.$eval(dialog, el => el.scrollWidth <= el.clientWidth), dialog)
    await page.keyboard.press('Escape')
    await page.waitForSelector(dialog, { hidden: true })
  }
}

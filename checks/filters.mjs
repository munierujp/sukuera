import assert from 'node:assert/strict'
import axe from 'axe-core'

/**
 * 開いている領域を検査し、失敗した操作と該当要素をCIログに残す。
 * @param {import('puppeteer-core').Page} page - 一覧のページ
 * @param {string} selector - 表示中のパネルまたはダイアログ
 * @param {string} steps - 再現手順
 */
async function checkAccessibility (page, selector, steps) {
  await page.waitForSelector(selector, { visible: true })
  const failures = await page.$eval(selector, async root => {
    const { violations } = await globalThis.axe.run(root)
    return violations.flatMap(rule => rule.nodes.map(node =>
      [rule.id, node.target.join(' '), node.failureSummary, rule.helpUrl].join(' ')))
  })
  assert.equal(failures.length, 0, [page.viewport().width + 'px ' + steps, ...failures].join('\n'))
}

/**
 * 都道府県とグループを組み合わせ、比率の一括選択と並べ替えを確認する。
 * @param {import('puppeteer-core').Page} page - 初期表示の一覧
 */
export async function checkCombinedFilters (page) {
  await page.addScriptTag({ content: axe.source })
  const isCards = page.viewport().width === 390
  if (isCards) await page.click('#field-toggle')
  const item = isCards ? '#cards article' : 'tbody tr'
  const field = (name, index) => isCards
    ? '#field-filters .filter:nth-child(' + index + ')'
    : 'thead .column-filter[aria-label^="' + name + 'で"]'
  const count = () => page.$eval('#count', el => el.textContent)
  const names = () => page.$$eval(item + ' :is(.theater, .card-theater)', links => links.map(link => link.textContent))
  const shinagawa = 'T・ジョイPRINCE品川'
  const ikebukuro = 'グランドシネマサンシャイン池袋'
  const yokohama = '横浜ブルク13'
  const initial = await count()
  await page.click(field('都道府県', 3))
  const regions = '#region-choices button'
  assert.deepEqual(await page.$$eval(regions, buttons => buttons.map(b => b.textContent)),
    ['北海道', '東北', '関東', '甲信越', '北陸', '東海', '近畿', '中国', '四国', '九州', '沖縄'])
  assert.ok(await page.$eval('#panel', panel => panel.scrollWidth <= panel.clientWidth))
  const pickRegion = name => page.click(regions + '::-p-text(' + name + ')')
  const selected = () => page.$$eval('#list input:checked', boxes => boxes.map(box => box.value))
  const available = await page.$$eval('#list input', boxes => boxes.map(box => box.value))
  for (const [name, prefs] of [
    ['甲信越', ['山梨県', '長野県', '新潟県']],
    ['北陸', ['富山県', '石川県', '福井県']],
    ['中国', ['鳥取県', '島根県', '岡山県', '広島県', '山口県']],
    ['四国', ['徳島県', '香川県', '愛媛県', '高知県']],
    ['九州', ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県']],
    ['沖縄', ['沖縄県']],
  ]) {
    await pickRegion(name)
    assert.deepEqual(await selected(), available.filter(pref => prefs.includes(pref)))
  }
  await page.type('#find', '東京')
  await pickRegion('東海')
  assert.equal(await page.$eval('#find', input => input.value), '')
  assert.deepEqual(await selected(), ['岐阜県', '静岡県', '愛知県', '三重県'])
  await pickRegion('関東')
  assert.match(await page.$eval('#selected', el => el.textContent), /^7 \/ /)
  assert.ok(await page.$eval('#list', list => {
    const first = list.querySelector('input:checked').getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    return first.top >= bounds.top && first.bottom <= bounds.bottom
  }))
  await page.click('#list input[value="群馬県"]')
  await page.click('#list input[value="新潟県"]')
  assert.deepEqual(await selected(), ['茨城県', '栃木県', '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県'])
  await checkAccessibility(page, '#panel', '都道府県 → 関東 → 群馬県を外して新潟県を追加')
  await page.click('#panel-close')
  assert.notEqual(await count(), initial)
  for (const [trigger, first, second] of [
    [field('都道府県', 3), '東京都', '神奈川県'],
    [field('グループ', 2), 'T・ジョイ', 'シネマサンシャイン'],
  ]) {
    await page.click(trigger)
    await page.click('#clear')
    await page.click('#list input[value="' + first + '"]')
    await page.click('#list input[value="' + second + '"]')
    await page.click('#panel-close')
  }
  await page.click('#views [data-view="imax"]')
  assert.equal(await count(), '3館・3スクリーン')
  assert.deepEqual(await names(), [shinagawa, ikebukuro, yokohama])
  await page.select('#screen-order', 'many')
  assert.deepEqual(await names(), [ikebukuro, yokohama, shinagawa])
  await page.select('#screen-order', 'few')
  assert.deepEqual(await names(), [shinagawa, yokohama, ikebukuro])
  await page.select('#compareFilm', '1.43')
  await page.select('#screen-order', 'best')
  assert.deepEqual(await names(), [ikebukuro, shinagawa, yokohama])
  assert.deepEqual(await page.$$eval(item + ' .compat-value', values => values.map(el => el.textContent)), ['100%', '75.3%', '75.3%'])

  const steps = '東京都・神奈川県 → T・ジョイ・シネマサンシャイン → IMAX → 作品1.43:1 → 相性が良い順 → '
  await page.click(item + ':nth-child(2) .fit-open')
  await page.waitForSelector('#fit-dialog[open] #preview-fitResult .bars')
  assert.equal(await page.$eval('#preview-fitResult .bars', el => el.textContent), '左右に黒帯 24.7%')
  assert.equal(await page.$eval('#preview-fillResult .cut', el => el.textContent), '上下をカット 24.7%')
  await checkAccessibility(page, '#fit-dialog[open]', steps + '品川の見え方')
  await page.keyboard.press('Escape')
  await page.click(item + ' .proof')
  await checkAccessibility(page, '#proof-box[open]', steps + '池袋の最初の出典')
  await page.keyboard.press('Escape')

  await page.click(field('正面スクリーン比率', 7))
  await page.click('[data-shape="2.39"]')
  assert.equal(await count(), '0館・0スクリーン')
  assert.ok(await page.$('#empty:not([hidden])'))
  await page.click('[data-shape="1.85"]')
  assert.deepEqual(await page.$$eval('#list input:checked', boxes => boxes.map(box => box.value).toSorted((a, b) => a.localeCompare(b))), ['1.43:1', '1.90:1'])
  assert.deepEqual(await names(), [ikebukuro, shinagawa, yokohama])
  await checkAccessibility(page, '#panel', steps + '正面スクリーン比率 → シネスコ作品向け → ビスタ作品向け')
  await page.click('#panel-close')
  await page.click('#views [data-view="base"]')
  await page.click('#reset-filters')
  assert.equal(await count(), initial)
  assert.ok(await page.$('#active-filters[hidden]'))
}

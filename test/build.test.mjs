import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import nodePath from 'node:path'
import test from 'node:test'
import { loadTheaters, screenRecord, headers } from '../src/theaters.mjs'
import { packageNotices } from '../scripts/licenses.mjs'
import { projectionStats } from '../src/ratios.js'
import { helpChapters } from '../scripts/help.mjs'
import { exportCsv } from '../scripts/export.mjs'
import { description, shortDescription } from '../src/metadata.mjs'
import { encodeCsv, host, parseCsv } from '../src/data.mjs'
import { escapeHtml, renderProofData, renderRow } from '../src/render.mjs'

test('ヘルプの目次は章ごとに小見出しをまとめ、h5 は含めない', () => {
  const chapter = '<h3 id="first">最初の章</h3>'
  const articles = chapter + '<h4 id="item">項目</h4><h5>補足</h5><h3 id="next">次の章</h3>'
  assert.equal(helpChapters(articles), [
    '<li><a href="#first">最初の章</a>',
    '<ul>',
    '<li><a href="#item">項目</a></li>',
    '</ul>',
    '</li>',
    '<li><a href="#next">次の章</a></li>',
  ].join('\n'))
  assert.throws(() => helpChapters(chapter + chapter), /重複/)
  assert.throws(() => helpChapters(chapter + '<h4>項目</h4>'), /ID/)
})

test('CSV の BOM、改行、引用符、空欄を保持する', () => {
  const csv = '\u{FEFF}劇場,備考,区分\r\n"A,B","一行目\r\n""二行目""",X\r\nC,,'
  assert.deepEqual(parseCsv(csv), [
    { 劇場: 'A,B', 備考: '一行目\r\n"二行目"', 区分: 'X' },
    { 劇場: 'C', 備考: '', 区分: '' },
  ])
  for (const invalid of ['a,a\nx,y', 'a,b\nx', 'a,b\n"x,y', 'a,b\n"x"z,y']) {
    assert.throws(() => parseCsv(invalid))
  }
})

/**
 * 各テストで独立した劇場データを読み込む。
 * @returns {object} つくばの劇場データ
 */
function fixture () {
  return JSON.parse(readFileSync(new URL('../data/theaters/08-ibaraki/us-cinemas-tsukuba.json', import.meta.url), 'utf8'))
}

test('公式確認は個別の出典と値が一致する場合だけ記録し、第三者の補足と区別する', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const source = screen.seats.sources[0]
  const personal = '施設レビュー・つくば'
  const officialCheck = { source, value: 341 }
  const record = (sources, check) => screenRecord(theater, {
    ...screen,
    seats: { value: 341, sources, checkedAt: '2026-12-27', method: '劇場公式', officialCheck: check },
  })
  const index = headers.indexOf('座席数')
  for (const sources of [[source], [personal], [personal, source]]) {
    assert.equal(record(sources).meta.verified?.[index], undefined)
  }
  for (const sources of [[source], [personal, source]]) {
    const { meta, row } = record(sources, officialCheck)
    const ref = meta.verified[index]
    assert.equal(meta.refs[ref][0], source)
    assert.match(renderRow(row, meta, 0, headers), new RegExp('<td data-verified="' + ref + '">341</td>'))
  }
  assert.throws(() => record([personal], officialCheck), /項目の出典/)
  assert.throws(() => record([source], { source, value: 340 }), /掲載値/)
  assert.throws(() => record([source, personal], { source: personal, value: 341 }), /公式資料/)
  theater.sources['共通演出案内'] = 'https://www.aeoncinema.com/4dx/'
  assert.throws(() => record(['共通演出案内'], { source: '共通演出案内', value: 341 }), /個別の公式資料/)
})

test('運営者確認は掲載値ごとに記録し、第三者の出典と公式確認を区別する', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const sideAngle = { value: '鈍角', sources: ['施設レビュー・つくば'], method: '鑑賞記', checkedAt: '2026-12-25' }
  const record = value => screenRecord(theater, { ...screen, sideAngle: { ...sideAngle, ownerCheck: { value } } })
  const index = headers.indexOf('側面スクリーン角度')
  const { row, meta, stamps, dates } = record('鈍角')
  assert.ok(renderRow(row, meta, 0, headers).includes('<td>鈍角</td>'))
  assert.deepEqual(stamps[index], ['checked', '2026-12-25', 'owner'])
  assert.equal(meta.verified?.[index], undefined)
  assert.equal(meta.refs[meta.citations[index][0]][0], '施設レビュー・つくば')
  assert.equal(dates.find(item => item.項目 === headers[index]).記録の種類, '運営者確認・鑑賞記')
  assert.throws(() => record('直角'), /運営者確認の値/)
  assert.throws(() => screenRecord(theater, {
    ...screen, sideType: { ...screen.sideType, ownerCheck: { value: '未確認' } },
  }), /確定した値/)
})

test('公式確認済みの寸法から算出した比率だけに寸法の出典を引き継ぐ', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const source = screen.seats.sources[0]
  const base = { sources: [source], checkedAt: '2026-12-29' }
  const record = (value, dimensions, changes = {}) => screenRecord(theater, {
    ...screen,
    ratio: { ...base, value, method: '公式寸法から算出', ...changes },
    size: { ...base, value: dimensions, method: '劇場公式', officialCheck: { source, value: dimensions } },
  })
  const index = headers.indexOf('正面スクリーン比率')
  for (const [value, dimensions] of [['シネスコ', '12×5'], ['ビスタ（FLAT）', '11.2×6.054'], ['2.10:1', '15.0×7.13']]) {
    const { row, meta } = record(value, dimensions)
    const ref = meta.verified[index]
    assert.equal(meta.refs[ref][0], source)
    assert.ok(renderRow(row, meta, 0, headers).includes(`data-verified="${ref}" data-from-size>${value}</td>`))
  }
  assert.equal(record('シネスコ', '9×5').meta.verified[index], undefined)
  assert.equal(record('シネスコ', '12×5', { method: '鑑賞記' }).meta.verified[index], undefined)
  assert.equal(record('シネスコ', '12×5', { sources: ['施設レビュー・つくば'] }).meta.verified[index], undefined)
  const size = { ...base, method: '劇場公式', value: '12×5' }
  const ratio = { ...base, method: '公式寸法から算出', value: 'シネスコ' }
  assert.equal(screenRecord(theater, { ...screen, size, ratio }).meta.verified?.[index], undefined)
})

test('未確認や資料相違、調査日だけの項目には公式確認を付けられない', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const source = screen.seats.sources[0]
  for (const value of ['未確認', 'シネスコ']) {
    const ratio = { value, sources: [source, '全国比較'], method: '照合', researchedAt: '2026-12-27', officialCheck: { source, value } }
    assert.throws(() => screenRecord(theater, { ...screen, ratio }), /確定した値と確認日/)
    if (value === '未確認')assert.throws(() => screenRecord(theater, { ...screen, ratio: { ...ratio, conflicting: true } }), /確定した値と確認日/)
  }
})

test('1項目を編集すると値・確認日・出典がそろって反映される', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const url = 'https://example.org/seats'
  theater.sources['座席の資料'] = url
  screen.seats = { value: 123, checkedAt: '2024-02-29', method: '公式案内', sources: ['座席の資料'] }
  const { row, meta, stamps, dates } = screenRecord(theater, screen)
  const i = headers.indexOf('座席数')
  assert.equal(row.座席数, '123')
  assert.deepEqual(stamps[i], ['checked', '2024-02-29'])
  assert.deepEqual(meta.refs[meta.citations[i][0]], ['座席の資料', url])
  assert.equal(dates.find(item => item.項目 === '座席数').掲載内容, '123')
})

test('現地報告による側面方式は一覧とCSVに分類名を表示し、出典と調査日を保持する', () => {
  const theater = fixture()
  theater.sources['現地報告A'] = 'https://example.org/a'
  theater.sources['現地報告B'] = 'https://example.org/b'
  const screen = theater.screens.find(item => item.sideType)
  const sources = ['現地報告A', '現地報告B']
  const fact = { sources, description: '2件の報告が一致', researchedAt: '2026-12-29', method: '鑑賞記' }
  const make = sideType => screenRecord(theater, { ...screen, sideType })
  for (const value of ['新型', '旧型']) {
    const { row, dates, meta } = make({ ...fact, value })
    assert.deepEqual(meta.citations[8].map(i => meta.refs[i][0]), sources)
    assert.equal(meta.descriptions[8], fact.description)
    assert.throws(() => make({ ...fact, value: value + '（推定）' }), /値が不正/)
    assert.equal(row.側面スクリーン方式, value)
    const date = dates.find(item => item.項目 === '側面スクリーン方式')
    assert.equal(date.掲載内容, value)
    assert.equal(date.最終調査日, fact.researchedAt)
    assert.equal(date.最終確認日, '')
    assert.throws(() => make({ ...fact, value, sources: [sources[0], sources[0]] }), /複数の出典/)
    assert.throws(() => make({ value, sources, method: fact.method, researchedAt: fact.researchedAt }), /理由/)
    assert.throws(() => make({ value, sources, method: fact.method, description: fact.description, recordedAt: fact.researchedAt }), /調査日/)
  }
})

test('無効な日付、存在しない出典、項目名の誤りを検出する', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const initial = { value: 100, sources: ['テスト資料'], checkedAt: '2024-02-29', method: '劇場公式' }
  theater.sources['テスト資料'] = 'https://example.org/test'
  const make = seats => screenRecord(theater, { ...screen, seats: { ...initial, ...seats } })
  assert.throws(() => make({ recordedAt: '2024-02-29' }), /日付/)
  assert.throws(() => make({ checkedAt: '2025-02-29' }), /日付/)
  assert.throws(() => make({ sources: ['存在しない資料'] }), /未定義/)
  assert.throws(() => make({ checkedOn: '2024-02-29' }), /項目名/)
  assert.throws(() => make({ value: 0 }), /正の整数/)
  assert.throws(() => screenRecord(theater, { ...screen, ratio: { ...initial, value: '未確認' } }), /調査日/)
})

test('CSV出力で引用符、改行、空欄を保持する', () => {
  const records = [{ name: '東京,大阪', notes: String.raw`座席"1"\n次の行`, other: '' }]
  assert.deepEqual(parseCsv(encodeCsv(records)), records)
})

test('出典の共通化後も全スクリーンの資料の順序・項目別の参照・日付を復元できる', () => {
  const entries = loadTheaters(nodePath.join(import.meta.dirname, '../data/theaters'))
  const { rows, refs, dates } = JSON.parse(renderProofData(entries))
  assert.equal(rows.length, entries.length)
  for (const [index, { meta, stamps }] of entries.entries()) {
    const row = rows[index]
    assert.deepEqual(row.refs.map(id => refs[id]), meta.refs)
    assert.deepEqual(Object.fromEntries(Object.entries(row.dates).map(([i, id]) => [i, dates[id]])), stamps)
    for (const key of ['common', 'citations', 'conflicts', 'descriptions', 'extra']) {
      assert.equal(JSON.stringify(row[key]), JSON.stringify(meta[key]))
    }
  }
})

test('出典の JSON と HTML の特殊文字を正しく扱う', () => {
  const value = { title: '例: "A,B"', url: 'https://example.org/a?b=c&d=e' }
  const ref = [value.title + '</template>', value.url]
  const entry = { meta: { refs: [ref] }, stamps: { 5: ['checked', '2026-12-25'] } }
  const json = renderProofData([entry, entry])
  assert.doesNotMatch(json, /[<&]/)
  const { refs, dates, rows } = JSON.parse(json)
  assert.deepEqual(refs, [ref])
  assert.deepEqual(dates, [entry.stamps[5]])
  assert.deepEqual(rows, [0, 1].map(() => ({ refs: [0], dates: { 5: 0 } })))
  assert.equal(escapeHtml('"<&>\''), '&quot;&lt;&amp;&gt;&#x27;')
  // eslint-disable-next-line unicorn/prefer-https -- HTTPを拒否するテスト
  assert.throws(() => host('http://example.org/'))
  assert.throws(() => host('https://user@example.org/'))
})

const render = (r, m) => renderRow(r, m, 0, headers.slice(0, 5))

test('USシネマは劇場を選び直せる出典を開き、専用の施設案内は直接開く', () => {
  const theater = fixture()
  const [admix, fourDx] = theater.screens.map(screen => screenRecord(theater, screen))
  assert.match(render(admix.row, admix.meta), /href="https:\/\/uscinemas\.jp\/admixscreenx\/"/)
  assert.equal(fourDx.meta.facility, theater.url)
  assert.match(render(fourDx.row, fourDx.meta), /劇場トップ.*「劇場案内」/)
  const [index] = fourDx.meta.citations[headers.indexOf('座席数')]
  assert.equal(fourDx.meta.refs[index][1], theater.url)
})

test('非公式の座席表や施設案内を拒否する', () => {
  const row = {
    グループ: 'イオンシネマ',
    公式サイト: 'https://www.aeoncinema.com/',
    劇場: 'テスト',
    都道府県: '東京都',
    上映方式: '4DX',
    スクリーン: '1',
    座席数: '96',
    座席表出典: '劇場公式',
    座席表URL: 'https://theater.aeoncinema.com/seat/',
  }
  const meta = { facility: row.公式サイト, eiga: 'https://eiga.com/', refs: [] }
  assert.match(render(row, meta), /class="seatmap"/)
  assert.throws(() => render({ ...row, 座席表URL: 'https://example.org/' }, meta), /公式座席表/)
  assert.throws(() => render(row, { ...meta, facility: 'https://example.org/' }), /施設案内/)
})

test('パッケージと README の説明がサイトの短文・長文と一致する', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  assert.equal(manifest.description, shortDescription)
  assert.ok(readme.includes(description))
})

test('CSVのみを出力し、全件を劇場データと照合する', t => {
  const dir = mkdtempSync(nodePath.join(tmpdir(), 'sukuera-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  exportCsv(dir)
  assert.deepEqual(new Set(readdirSync(dir)), new Set(['dates.csv', 'screens.csv']))
  const read = name => readFileSync(nodePath.join(dir, name))
  const entries = loadTheaters(nodePath.join(import.meta.dirname, '../data/theaters'))
  const screens = parseCsv(read('screens.csv').toString())
  assert.deepEqual(screens, entries.map(item => item.row))
  assert.deepEqual(parseCsv(read('dates.csv').toString()), entries.flatMap(item => item.dates))
})

test('ライセンス一覧や許諾文が欠けていると生成を中止する', () => {
  assert.throws(() => packageNotices([]), /一覧が空/)
  assert.throws(() => packageNotices([{ name: 'example', version: '1.0.0', text: ' ' }]), /example@1\.0\.0/)
})

test('正面の比率が複数あるとき、各比率の相性と見え方ボタンを表示する', () => {
  const html = projectionStats([1.85, 2.39], 1.85)
  assert.deepEqual(Array.from(html.matchAll(/class="compat-value">([^<]+)/g), match => match[1]), ['100%', '77.4%'])
  assert.deepEqual(Array.from(html.matchAll(/value="([\d.]+)"/g), match => match[1]), ['1.85', '2.39'])
})

test('正面の映写機を解像度・光源のどちらかだけでも登録し、両方不明なら日付を作らない', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  const read = value => screenRecord(theater, { ...screen, projection: { ...screen.seats, value } })
  const index = headers.indexOf('映像方式')
  const missing = screenRecord(theater, screen)
  assert.equal(missing.row.映像方式, '未確認')
  assert.equal(missing.stamps[index], undefined)
  assert.equal(read({ resolution: '2K' }).row.映像方式, '2K（光源未確認）')
  assert.equal(read({ lightSource: 'レーザー' }).row.映像方式, 'レーザー（解像度未確認）')
  const complete = read({ resolution: '4K', lightSource: 'RGBレーザー' })
  assert.equal(complete.row.映像方式, '4K RGBレーザー')
  assert.deepEqual(complete.meta.citations[index], complete.meta.citations[headers.indexOf('座席数')])
  assert.throws(() => read({ resolution: '8K' }), /解像度/)
  assert.throws(() => read({ lightSource: '不明' }), /光源/)
  assert.throws(() => read({}), /映像方式/)
})

test('サイズの概算と範囲は未確認として登録する', () => {
  const theater = fixture()
  const screen = theater.screens[0]
  for (const value of ['約12×5', '12〜13×5', '12×5〜6', '12以上×5']) {
    const size = { ...screen.size, value }
    assert.throws(() => screenRecord(theater, { ...screen, size }), /概算や範囲は未確認/)
  }
})

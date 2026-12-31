import assert from 'node:assert/strict'
import test from 'node:test'
import { classifySource, sourceInfo } from '../src/sources.js'

test('劇場・系列・メーカー・施設の公式資料をホスト名で識別する', () => {
  for (const [url, label, kind] of [
    ['https://www.109cinemas.net/tomiya/', '施設案内', '劇場公式'],
    ['https://www.aeoncinema.com/4dx/', '共通演出案内', '系列公式'],
    ['https://www.cj4dplex.com/4dx', '演出', 'メーカー公式'],
    ['https://www.parcocity.jp/', '案内', '施設公式'],
    ['https://theater.aeoncinema.com/uploads/theaters/seatmap/1060/03.gif', '座席図', '劇場公式']
  ]) {
    const source = classifySource(label, url)
    assert.equal(source.category, 'official')
    assert.equal(source.kind, kind)
    assert.ok(source.isOfficial)
  }
})

test('PR TIMES は発表ページの企業IDだけで配信企業を照合する', () => {
  const base = 'https://prtimes.jp/main/html/rd/p/'
  const release = classifySource('開業発表', base + '000000004.000038695.html?q=1')
  assert.equal(release.publisher, '佐々木興業 · PR TIMES')
  assert.equal(release.kind, '公式発表')
  assert.ok(release.isOfficial)
  for (const path of ['000038695.999999999.html', '000000004.000038695.html/extra', '000038695.html']) {
    const unknown = classifySource('公式導入資料', base + path)
    assert.equal(unknown.kind, 'プレスリリース')
    assert.equal(unknown.category, 'other')
    assert.ok(!unknown.isOfficial)
  }
})

test('Xとnoteではサービスをまたいでアカウントを照合しない', () => {
  for (const url of ['https://x.com/AC_Tokoname/status/123', 'https://note.com/shimotakacinema/n/n123']) {
    assert.ok(classifySource('お知らせ', url).isOfficial)
  }
  for (const url of ['https://note.com/ac_tokoname', 'https://x.com/shimotakacinema', 'https://x.com/ac_tokoname2',
    'https://109cinemas.net.example.org/', 'https://example.org/?q=www.dolby.com']) {
    const source = classifySource('公式', url)
    assert.equal(source.category, 'other')
    assert.ok(!source.isOfficial)
  }
})

test('同じ比較記事でも発信元を区別し、第三者の資料を公式に分類しない', () => {
  for (const [url, category, kind] of [
    ['https://cinema.ne.jp/article/detail/45576', 'media', '比較記事'],
    ['https://note.com/owlcat291/n/n1ae79dc816e8', 'personal', '比較記事'],
    ['https://x.com/pen_oomi/status/2102097779212669084', 'personal', '比較資料'],
    ['https://av.watch.impress.co.jp/', 'media', '取材記事'],
    ['https://ja.wikipedia.org/', 'other', '百科事典']
  ]) {
    const source = classifySource('比較', url)
    assert.equal(source.kind, kind)
    assert.equal(source.category, category)
    assert.ok(!source.isOfficial)
  }
})

test('出典の資料名に掲載元とPDFの種別を反映する', () => {
  assert.equal(sourceInfo(['座席', 'https://www.109cinemas.net/tomiya/']).topic, '施設案内・座席数')
  assert.equal(sourceInfo(['座席', 'https://funtadelei4dx.exblog.jp/']).topic, '座席・4DX設備の比較')
  assert.equal(sourceInfo(['公式', 'https://www.109cinemas.net/news/example.pdf']).topic, '公式発表・導入情報（PDF）')
  assert.equal(sourceInfo(['資料（PDF）', 'https://example.com/test.pdf']).topic, '資料（PDF）')
})

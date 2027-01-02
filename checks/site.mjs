import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import test from 'node:test'
import { once } from 'node:events'
import { launch } from 'puppeteer-core'
import serve from 'serve-handler'
import { sharedNotices } from '../scripts/licenses.mjs'
import { checkList } from './list.js'
import { checkCombinedFilters } from './filters.mjs'
import { checkHiddenFilters, checkResults, checkTypography, selectOnly } from './results.mjs'
import { PUBLIC_BASE, shareImage, description as siteDescription, helpIntroduction } from '../src/metadata.mjs'

const siteVersion = JSON.parse(readFileSync('package.json', 'utf8')).version

/**
 * @param {import('puppeteer-core').Page} page - 標準文字サイズのページ
 */
async function checkHeaderVersion (page) {
  assert.equal(await page.$eval('.site-header .site-version', el => el.textContent.trim()), 'v' + siteVersion)
  assert.ok(!await page.$('.site-brand a'))
  const boxes = await page.$$eval('.site-header :is(h1, .site-version, #help-button, #theme-toggle)', items =>
    items.map(item => item.getBoundingClientRect().toJSON()))
  assert.equal(boxes.length, 4)
  for (const [index, box] of boxes.entries()) {
    assert.ok(box.width > 0 && box.height > 0)
    assert.ok(index === 0 || boxes[index - 1].right <= box.left, 'ヘッダーの項目が左から順に並ぶ')
    assert.ok(box.top < boxes[0].bottom && box.bottom > boxes[0].top, 'サービス名と同じ行に収まる')
  }
}

/**
 * スクロール後も移動先の先頭が固定部分に隠れていないか確認する。
 * @param {import('puppeteer-core').Page} page - 操作中のページ
 * @param {string} selector - 移動先
 */
async function checkDestination (page, selector) {
  const { top, bottom, height } = await page.$eval(selector, target => {
    const bar = document.querySelector('.site-navigation').getBoundingClientRect()
    const toggle = document.querySelector('.help-toc-toggle')?.getBoundingClientRect()
    return {
      top: target.getBoundingClientRect().top,
      bottom: target.id === 'help-top' ? bar.bottom : Math.max(bar.bottom, toggle?.bottom ?? 0),
      height: globalThis.innerHeight,
    }
  })
  assert.ok(top >= bottom && top < height, selector + 'の上端 ' + top + ' が固定部分の下端 ' + bottom + ' から画面内に収まる')
}

test('公開用ライセンスにクライアントの各バージョンと許諾文、アイコンの表記が揃う', () => {
  for (const page of ['index.html', 'simulator/index.html', 'help/index.html']) {
    const html = readFileSync('.output/public/' + page, 'utf8')
    assert.ok(html.includes('<!-- ライセンス /comparison/LICENSE.txt -->'), page)
    assert.ok(!html.includes('href="/comparison/LICENSE.txt"'), page)
  }
  const text = readFileSync('.output/public/comparison/LICENSE.txt', 'utf8')
  assert.ok(text.includes(sharedNotices))
  for (const host of ['eiga.com', 'cinefav.com', 'about.x.com', 'brand.github.com']) {
    assert.ok(text.includes('https://' + host + '/'), host)
  }
  assert.ok(text.includes('Simple Icons v13'))
  for (const name of ['nuxt', '@nuxt/ui', '@vue/runtime-dom', 'tailwindcss']) {
    const dir = 'node_modules/' + name + '/'
    const { version } = JSON.parse(readFileSync(dir + 'package.json', 'utf8'))
    const license = readFileSync(dir + (name === '@nuxt/ui' ? 'LICENSE.md' : 'LICENSE'), 'utf8')
    assert.ok(text.includes(name + '@' + version), name)
    assert.ok(text.includes(license.trim()), name)
  }
  const icons = JSON.parse(readFileSync('node_modules/@iconify-json/lucide/package.json', 'utf8'))
  assert.ok(text.includes('@iconify-json/lucide@' + icons.version))
  assert.ok(text.includes('Lucide Icons and Contributors'))
  assert.ok(text.includes('Cole Bemis'))
  for (const file of ['LICENSE', 'licenses/Lucide.txt']) {
    assert.ok(text.includes(readFileSync(file, 'utf8').trim()))
  }
  assert.doesNotMatch(text, /eslint@|markuplint@|puppeteer-core@/)
})

test('共有画像の寸法と公開用マニフェストの起動先・アイコンを確認する', () => {
  const image = readFileSync('.output/public/' + shareImage)
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
  const manifest = JSON.parse(readFileSync('.output/public/site.webmanifest', 'utf8'))
  assert.equal(manifest.name, 'スクエラ')
  assert.equal(manifest.short_name, manifest.name)
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.background_color, '#260e18')
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512', '512x512'])
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'))
  for (const icon of manifest.icons) {
    const png = readFileSync('.output/public' + icon.src)
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes)
  }
})

test('一覧の初回 HTML で劇場データを含む JS を先読みせず、共通 CSS を外部から読み込む', () => {
  const html = readFileSync('.output/public/index.html', 'utf8')
  assert.match(html, /<link[^>]+rel="stylesheet"[^>]+href="\/_nuxt\/[^"]+\.css"/)
  for (const [, css] of html.matchAll(/<style[^>]*>(.*?)<\/style>/gs)) {
    assert.doesNotMatch(css, /#grid\b/)
  }
  // ファイル名のハッシュはビルドごとに変わるため、一覧の行に含まれる出典で識別する。
  assert.ok(html.includes('data-proof-row='))
  for (const file of readdirSync('.output/public/_nuxt')) {
    if (!file.endsWith('.js') || !html.includes('/_nuxt/' + file)) continue
    const script = readFileSync('.output/public/_nuxt/' + file, 'utf8')
    assert.ok(!script.includes('data-proof-row='), file)
  }
})

test('検索向けの案内に公開する3ページの正規URLだけを含める', () => {
  const robots = readFileSync('.output/public/robots.txt', 'utf8')
  assert.ok(robots.includes('Sitemap: ' + PUBLIC_BASE + 'sitemap.xml'))
  assert.doesNotMatch(robots, /^Disallow:[ \t]*\//im)
  const sitemap = readFileSync('.output/public/sitemap.xml', 'utf8')
  const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1])
  assert.equal(urls.length, 3)
  assert.ok(urls.includes(PUBLIC_BASE + 'help/'))
  assert.ok(urls.includes(PUBLIC_BASE))
  assert.ok(urls.includes(PUBLIC_BASE + 'simulator/'))
})

test('Nuxtの静的出力をChromeで操作する', async t => {
  const server = createServer((req, res) => serve(req, res, {
    public: '.output/public',
    // GitHub Pagesと同様にindex.htmlへのリクエストをそのまま返す。
    cleanUrls: !req.url.split('?', 1)[0].endsWith('/index.html'),
  }))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const browser = await launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' })
  t.after(() => browser.close())

  for (const mobile of [false, true]) {
    await t.test((mobile ? 'タッチ' : 'キーボード') + 'で深い階層の404ページから一覧へ戻れる', async context => {
      const page = await browser.newPage()
      context.after(() => page.close())
      await page.setViewport({ width: mobile ? 320 : 1280, height: 760, isMobile: mobile, hasTouch: mobile })
      const url = origin + '/old/theater/missing/'
      for (const navigate of [() => page.goto(url), () => page.reload()]) {
        const response = await navigate()
        assert.equal(response.status(), 404)
        assert.equal(page.url(), url)
        assert.match(await page.$eval('meta[name="robots"]', el => el.content), /\bnoindex\b/)
        await checkHeaderVersion(page)
        assert.ok(!await page.$('.page-tabs [aria-current="page"]'))
        assert.ok(await page.$('.site-footer'))
        assert.equal(await page.$eval('main [data-slot="statusCode"]', el => el.textContent.trim()), '404エラー')
        assert.equal(await page.$eval('main h2', el => el.textContent.trim()), 'ページが見つかりません')
        assert.equal(await page.$eval('main a', el => el.textContent.trim()), 'ホームに戻る')
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth))
      }
      if (!mobile) {
        await page.focus('.page-tabs a:last-child')
        await page.keyboard.press('Tab')
        assert.ok(await page.$('main a:focus'))
      }
      const [response] = await Promise.all([
        page.waitForNavigation(),
        mobile ? page.tap('main a') : page.keyboard.press('Enter'),
      ])
      assert.equal(response.status(), 200)
      assert.equal(page.url(), origin + '/')
      assert.ok(await page.$('#grid'))
    })
  }

  await t.test('初期表示でクエリとハッシュを保ってURLを正規化する', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    const errors = []
    page.on('pageerror', error => { errors.push(error.message) })
    page.on('console', message => {
      if (/hydration|mismatch/i.test(message.text())) errors.push(message.text())
    })
    const suffix = '?format=imax&test=a%2Fb#content'
    for (const path of ['/index.html', '/simulator', '/simulator/index.html']) {
      const target = path === '/index.html' ? '/' : '/simulator/'
      const requests = []
      const record = request => {
        if (request.isNavigationRequest()) requests.push(new URL(request.url()).pathname)
      }
      page.on('request', record)
      await page.goto(origin + path + suffix, { waitUntil: 'networkidle0' })
      page.off('request', record)
      // Vue Routerは %2F を / に戻すため、クエリは復号した値で比較する。
      const actual = new URL(page.url())
      const expected = new URL(target + suffix, origin)
      assert.equal(actual.origin + actual.pathname, origin + target, path)
      assert.deepEqual([...actual.searchParams], [...expected.searchParams], path)
      assert.equal(actual.hash, expected.hash, path)
      assert.equal(await page.$eval('.skip-link', link => link.hash), target === '/' ? '#grid' : '#ratios')
      assert.deepEqual(requests, [path])
      assert.ok(await page.$(target === '/' ? '#grid' : '#filmRatio option'))
      assert.deepEqual(errors, [])
    }
    await page.setJavaScriptEnabled(false)
    await page.goto(origin + '/index.html')
    assert.ok(await page.$('#grid'))
    await page.goto(origin + '/simulator/index.html')
    assert.ok(await page.$('#ratios'))
  })

  await t.test('一覧を直接開くときは HTML を使い、ヘルプから初めて移動するときだけ一覧を取得する', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    let requests = 0
    page.on('request', request => {
      if (request.url() === origin + '/comparison/list.json') requests++
    })
    await page.goto(origin, { waitUntil: 'networkidle2' })
    assert.equal(requests, 0)
    await page.goto(origin + '/help/', { waitUntil: 'networkidle2' })
    assert.equal(requests, 0)
    await page.click('.page-tabs a[href="/"]')
    await page.waitForSelector('tbody .proof')
    await page.$eval('tbody .proof', button => button.click())
    await page.waitForSelector('#proof-box[open] #proofLinks a')
    assert.equal(requests, 1)
  })

  await t.test('列の絞り込みボタンが横スクロールで固定列の裏に隠れたらパネルを閉じる', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    page.setDefaultTimeout(4000)
    await page.goto(origin, { waitUntil: 'networkidle2' })
    await page.click('#layout-switch [data-layout="table"]')
    await page.click('thead th:nth-child(2) .column-filter')
    await page.waitForSelector('#panel', { visible: true })
    await page.$eval('#grid', grid => { grid.scrollLeft = grid.scrollWidth })
    await page.waitForSelector('#panel[hidden]')
    await page.click('thead th:first-child .column-filter')
    await page.waitForSelector('#panel', { visible: true })
    await page.setViewport({ width: 640, height: 640 })
    await checkDestination(page, '#panel')
  })

  await t.test('スキップリンク、絞り込み、出典をキーボードで操作して元の位置に戻る', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    page.setDefaultTimeout(4000)
    const key = async (name, target) => {
      if (name === 'Shift+Tab') await page.keyboard.down('Shift')
      await page.keyboard.press(name === 'Shift+Tab' ? 'Tab' : name)
      if (name === 'Shift+Tab') await page.keyboard.up('Shift')
      await page.waitForSelector(target + ':focus')
    }
    await page.goto(origin, { waitUntil: 'networkidle2' })
    await key('Tab', '.skip-link')
    await key('Enter', '#grid')
    await checkDestination(page, '#grid')
    await page.click('#layout-switch [data-layout="table"]')
    const gridPosition = () => page.$eval('#grid', grid => [grid.scrollLeft, grid.scrollTop])
    await page.$eval('#grid', grid => grid.scrollTo(110, 300))
    assert.deepEqual(await gridPosition(), [110, 300])
    await page.click('#help-button')
    await page.waitForSelector('#help')
    await page.goBack()
    await page.waitForSelector('#grid tbody .proof')
    assert.equal(new URL(page.url()).hash, '#grid')
    assert.deepEqual(await gridPosition(), [110, 300])
    await page.$eval('#grid', grid => grid.scrollTo(0, 0))
    const trigger = 'thead th:first-child .column-filter'
    await page.focus(trigger)
    await key('Enter', '#find')
    await checkDestination(page, '#panel')
    await checkDestination(page, '#find')
    await key('Tab', '#all')
    await key('Shift+Tab', '#find')
    await key('Shift+Tab', '#panel-close')
    await key('Tab', '#find')
    await key('Escape', trigger)
    assert.ok(await page.$('#panel[hidden]'))
    await key('Enter', '#find')
    await key('Shift+Tab', '#panel-close')
    await key('Enter', trigger)

    const proof = '#grid tbody .proof.needs-info'
    await page.focus(proof)
    await key('Enter', '#proof-close')
    await key('Tab', '#proof-reports a')
    await key('Shift+Tab', '#proof-close')
    await key('Escape', proof)
    assert.ok(await page.$eval(proof, button => button === document.activeElement))

    await page.goto(origin + '/simulator/', { waitUntil: 'networkidle2' })
    await key('Tab', '.skip-link')
    await key('Enter', '#ratios')
    await checkDestination(page, '#ratios')
  })

  await t.test('一覧では作品比率を選んで比較図を表示するまで風景画像を読み込まない', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    const requests = []
    page.on('request', request => {
      if (request.url().includes('/comparison/landscape.')) requests.push(request.url())
    })
    await page.goto(origin, { waitUntil: 'networkidle2' })
    await page.click('#layout-switch [data-layout="table"]')
    await page.click('tbody .fit-open')
    await page.waitForSelector('#fit-film:focus')
    assert.deepEqual(requests, [])
    const url = origin + '/comparison/landscape.avif'
    const response = page.waitForResponse(res => res.url() === url, { timeout: 5000 })
    await page.select('#fit-film', '1.85')
    const image = await response
    assert.ok(image.ok())
    await page.select('#fit-film', '2.39')
    assert.deepEqual(requests, [url])
  })

  await t.test('行の詳細から出典と見え方を開き、元の行とスクロール位置に戻る', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    page.setDefaultTimeout(5000)
    await page.setViewport({ width: 1280, height: 760 })
    await page.goto(origin, { waitUntil: 'networkidle2' })
    await page.click('#layout-switch [data-layout="table"]')
    await page.click('#views [data-view="imax"]')
    await page.select('#screen-order', 'many')
    const row = 'tbody tr:nth-child(10)'
    const trigger = row + ' .open-details'
    const modal = '#screen-details[open]'
    const position = () => page.$eval('#grid', grid => [grid.scrollLeft, grid.scrollTop, globalThis.scrollY])
    await page.$eval(row + ' strong', el => el.scrollIntoView({ block: 'center', inline: 'center' }))
    await page.$eval('#grid', grid => { grid.scrollLeft = 180 })
    const before = await position()
    assert.ok(before[0] > 0 && before[1] > 0)
    const identity = selector => page.$eval(selector, el => [
      el.querySelector('.theater,.card-theater').textContent, el.querySelector('.room-name').textContent,
    ])
    const screen = await identity(row)
    await page.click(row + ' strong')
    assert.deepEqual(await identity(modal), screen)
    await page.waitForSelector('#details-close:focus')
    for (const [control, dialog] of [['.proof', '#proof-box'], ['.fit-open', '#fit-dialog']]) {
      await page.click(modal + ' ' + control)
      await page.waitForSelector(dialog + '[open]')
      await page.keyboard.press('Escape')
      await page.waitForSelector(modal + ' ' + control + ':focus')
    }
    await page.click('#details-close')
    await page.waitForSelector(trigger + ':focus')
    assert.deepEqual(await position(), before)
    await page.keyboard.press('Enter')
    assert.deepEqual(await identity(modal), screen)
    await page.keyboard.press('Escape')
    await page.waitForSelector(trigger + ':focus')
    await page.keyboard.press('Space')
    await page.waitForSelector(modal)
    await page.mouse.click(4, 4)
    await page.waitForSelector(trigger + ':focus')
    assert.deepEqual(await position(), before)
    assert.equal(await page.$eval('#screen-order', select => select.value), 'many')
    assert.ok(await page.$('#views [data-view="imax"][aria-pressed="true"]'))
    await page.click(row + ' .proof')
    assert.ok(await page.$('#proof-box[open]'))
    assert.ok(!await page.$(modal))
    await page.keyboard.press('Escape')
    await page.$eval(row + ' .theater', a => {
      a.addEventListener('click', event => event.preventDefault(), { once: true })
      a.click()
    })
    assert.ok(!await page.$(modal))
    await page.click('#layout-switch [data-layout="cards"]')
    assert.ok(await page.$('#card-list article'))
  })

  await t.test('白枠を固定して映像を上下・左右に移動できる', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.goto(origin + '/simulator/', { waitUntil: 'networkidle2' })
    await page.waitForSelector('#crop-film .still')
    await page.$eval('#crop-screen', frame => frame.scrollIntoView({ block: 'center' }))
    const box = async selector => {
      const element = await page.$(selector)
      return element.boundingBox()
    }
    const frameBox = () => box('#crop-screen')
    const filmBox = () => box('#crop-film .still')
    const resetStates = () => page.$$eval('.crop-controls button', buttons => buttons.map(button => button.disabled))
    assert.deepEqual(await resetStates(), [true, true])
    // タップによるリセットを、タッチドラッグとは独立して確認する。
    await page.focus('#ratios .ratio-stage[role="slider"]')
    await page.keyboard.press('ArrowDown')
    assert.deepEqual(await resetStates(), [false, false])
    await page.tap('#center-crop')
    await page.waitForSelector('#center-crop:disabled', { timeout: 3000 })
    assert.deepEqual(await resetStates(), [true, true])
    const frame = await frameBox()
    const film = await filmBox()
    const x = frame.x + frame.width / 2
    const y = frame.y + frame.height / 2
    const touch = await page.touchscreen.touchStart(x, y)
    await touch.move(x + 20, y + 80)
    await touch.end()
    await page.waitForFunction(() => document.getElementById('fillResult').textContent.includes('上 0%'))
    assert.deepEqual(await frameBox(), frame)
    const shifted = await filmBox()
    assert.ok(Math.abs(shifted.y - frame.y) < 0.1)
    for (const selector of ['#fillResult', '#sxFillText']) {
      assert.equal(await page.$eval(selector, el => el.textContent), '上下をカット 22.6%上 0%・下 22.6%')
    }
    assert.ok(Math.abs(await page.$eval('#sxFill .front svg', svg => Number(svg.getAttribute('y')))) < 0.001)
    assert.deepEqual(await resetStates(), [false, false])
    await page.click('#center-crop')
    assert.deepEqual(await resetStates(), [true, true])
    assert.deepEqual(await filmBox(), film)
    await page.$eval('#sxFill', el => el.scrollIntoView({ block: 'center' }))
    const panel = await box('#sxFill .front')
    const center = panel.x + panel.width / 2
    const drag = await page.touchscreen.touchStart(center, panel.y + panel.height / 2)
    await drag.move(center, panel.y - 30)
    await drag.end()
    assert.deepEqual(await box('#sxFill .front'), panel)
    assert.equal(await page.$eval('#fillResult small', el => el.textContent), '上 22.6%・下 0%')
    assert.deepEqual(await resetStates(), [false, false])
    await page.click('#sx-center-crop')
    assert.deepEqual(await resetStates(), [true, true])
    assert.equal(await page.$eval('#fillResult small', el => el.textContent), '上 11.3%・下 11.3%')
    await page.click('#swap-ratios')
    await page.$eval('#crop-screen', el => el.scrollIntoView({ block: 'center' }))
    const wide = await frameBox()
    await page.mouse.move(wide.x + wide.width / 2, wide.y + wide.height / 2)
    await page.mouse.down()
    const cursor = selector => page.$eval(selector, el => globalThis.getComputedStyle(el).cursor)
    assert.equal(await cursor('#crop-film'), 'grabbing')
    await page.mouse.move(wide.x, wide.y)
    await page.mouse.up()
    assert.deepEqual(await frameBox(), wide)
    assert.equal(await cursor('#crop-film'), 'ew-resize')
    const moved = await filmBox()
    assert.ok(Math.abs(moved.x + moved.width - wide.x - wide.width) < 0.1)
    assert.equal(await page.$eval('#sxFillText small', el => el.textContent), '左 22.6%・右 0%')
    await page.click('#sx-center-crop')
    await page.$eval('#sxFill', el => el.scrollIntoView({ block: 'center' }))
    const before = await box('#sxFill .front svg')
    const sx = await box('#sxFill .front')
    const mid = sx.x + sx.width / 2
    await page.mouse.move(mid, sx.y + sx.height / 2)
    await page.mouse.down()
    assert.equal(await cursor('#sxFill'), 'grabbing')
    await page.mouse.move(mid + 10, sx.y + sx.height / 2)
    await page.mouse.up()
    assert.equal(await cursor('#sxFill'), 'ew-resize')
    const after = await box('#sxFill .front svg')
    assert.ok(Math.abs(after.x - before.x - 10) < 0.1)
    await page.click('#sx-center-crop')
    await page.focus('#sxFill')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.$eval('#fillResult small', el => el.textContent), '左 11.1%・右 11.5%')
  })

  await t.test('320px幅で文字を200%にしてもカードとダイアログが収まり、移動先の見出しが隠れない', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    await page.setViewport({ width: 320, height: 760, isMobile: true, hasTouch: true })
    await page.goto(origin, { waitUntil: 'networkidle2' })
    await checkHeaderVersion(page)
    await checkTypography(page)
    await page.goto(origin + '/help/#screenx', { waitUntil: 'networkidle2' })
    assert.equal(await page.$eval('html', el => globalThis.getComputedStyle(el).fontSize), '32px')
    await checkDestination(page, '#screenx')
  })

  await t.test('タッチ端末のテーブルとカードで隣り合うリンクと出典を押し分けられる', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.goto(origin, { waitUntil: 'networkidle2' })
    const checkSize = async selector => {
      const sizes = await page.$$eval(selector, buttons => buttons
        .map(button => button.getBoundingClientRect())
        .filter(rect => rect.width && rect.height)
        .map(rect => Math.min(rect.width, rect.height)))
      assert.ok(sizes.length > 0 && Math.min(...sizes) >= 40, selector)
    }
    await checkSize('#field-toggle')
    assert.equal(await page.$eval('#field-toggle', item => item.textContent), 'フィルター')
    assert.ok(await page.$('#field-toggle .funnel[aria-hidden="true"]'))
    assert.ok(await page.$eval('#cards article', card => card.getBoundingClientRect().top < window.innerHeight), '初期表示で最初のカードが見える')
    assert.ok(await page.$('#quick-filters:not([open])'))
    assert.ok(!await page.$eval('#fx-filters .filter', item => item.checkVisibility()))
    for (const layout of ['table', 'cards']) {
      await page.tap('#layout-switch [data-layout="' + layout + '"]')
      if (layout === 'table') {
        await page.tap('tbody tr:first-child td:nth-child(2)')
        await page.waitForSelector('#screen-details[open]')
        await checkSize('#details-close')
        assert.ok(await page.$eval('#screen-details', dialog => dialog.scrollWidth <= dialog.clientWidth))
        await page.tap('#details-close')
      }
      const root = layout === 'table' ? '#grid table' : '#cards'
      for (const control of ['.venue-actions a', '.screen-link', '.seatmap', '.review-link', '.proof', '.hint-key', '.fit-open']) {
        await checkSize(root + ' ' + control)
      }
      for (const group of ['.venue-actions', '.room-links']) {
        const gaps = await page.$$eval(root + ' ' + group, groups => groups.flatMap(el => {
          const links = Array.from(el.querySelectorAll('a'), link => link.getBoundingClientRect()).filter(rect => rect.width)
          return links.slice(1).map((rect, i) => Math.max(rect.left - links[i].right, rect.top - links[i].bottom))
        }))
        assert.ok(gaps.length > 0 && Math.min(...gaps) >= 4, group)
      }
    }
    await page.tap('#cards .proof.needs-info')
    await checkSize('#proof-box[open] #proof-information')
    await checkSize('#proof-close')
    await page.tap('#proof-close')

    const resize = width => page.setViewport({ width, height: 812, isMobile: true, hasTouch: true })
    await resize(701)
    await page.waitForSelector('#quick-filters[open]', { visible: true })
    await resize(700)
    await page.waitForSelector('#quick-filters:not([open])')
    await page.tap('#field-toggle')
    await resize(701)
    await resize(375)
    assert.ok(await page.$('#quick-filters[open]'), '手動で開いたフィルターは画面幅を変えても維持')
    await page.tap('button[data-view="fx"]')
    await checkSize('#field-filters .filter')
    const filters = '#fx-filters .filter'
    await checkSize(filters)
    const positions = await page.$$eval(filters, items => items.map(item => item.offsetTop))
    assert.equal(positions.length, 12)
    assert.ok(new Set(positions).size < 6, '375px幅で4D演出の12項目を5行以内に収める')
    await page.tap('#fx-filters .filter:nth-child(10)')
    await page.tap('#list input')
    await page.tap('#panel-close')
    assert.ok(await page.$('#fx-filters .active .effect-icon'), '絞り込み後もアイコンを維持')
    assert.ok(await page.$$eval(filters, items => items.every(item => {
      const range = document.createRange()
      range.selectNodeContents(item.lastChild)
      const text = range.getBoundingClientRect()
      const icon = item.querySelector('.effect-icon').getBoundingClientRect()
      return icon.right < text.left && text.right < item.getBoundingClientRect().right && item.scrollWidth <= item.clientWidth
    })), '件数を含む項目名の左にアイコンを表示')
    await page.tap('#field-toggle')
    assert.ok(await page.$('#quick-filters:not([open])'))
    assert.ok(await page.$('#active-filters:not([hidden])'))
    await page.tap('#field-toggle')
    await page.tap('#fx-filters .active')
    await page.tap('#remove-filter')
    const effects = '#cards .effects-grid'
    await checkSize(effects + ' .proof')
    await checkSize(effects + ' .hint-key')
    const columns = await page.$eval(effects, grid => globalThis.getComputedStyle(grid).gridTemplateColumns)
    assert.equal(columns.split(' ').length, 2, '375px幅で4D演出を2列に表示')
    assert.ok(await page.$$eval(effects + ' .card-field', items => items.every(item => {
      const label = item.querySelector('.card-label').getBoundingClientRect()
      const value = item.querySelector('.card-value').getBoundingClientRect()
      return item.querySelector('.effect-icon') && label.right <= value.left
    })), 'カードの演出名と対応状況を横並びに表示')
    await page.tap('#layout-switch [data-layout="table"]')
    assert.ok(await page.$$eval('thead .effect-heading', items => items.length === 12 && items.every(item => {
      const range = document.createRange()
      range.selectNodeContents(item.lastChild)
      const icon = item.querySelector('.effect-icon').getBoundingClientRect()
      const hint = item.closest('th').querySelector('.hint-key').getBoundingClientRect()
      return icon.bottom <= range.getBoundingClientRect().top && icon.right < hint.left
    })), '列名の上にアイコンを配置し、説明ボタンと重ならない')
  })

  await t.test('3ページのヘッダーとタブを固定し、高さ480px未満で解除する', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    for (const path of ['/', '/simulator/', '/help/']) {
      for (const width of [390, 1440]) {
        // hasTouch の変更で再読み込みが起きるため、画面設定後に対象ページの初期化を待つ。
        await page.setViewport({ width, height: 760, hasTouch: width === 390 })
        await page.goto(origin + path, { waitUntil: 'networkidle2' })
        await page.evaluate(() => globalThis.scrollTo(0, 350))
        assert.ok(await page.evaluate(() => {
          const bar = document.querySelector('.site-navigation').getBoundingClientRect()
          const tabs = document.querySelector('.page-tabs').getBoundingClientRect()
          const toc = document.querySelector('#help-top')?.getBoundingClientRect()
          return globalThis.scrollY > 0 && bar.top === 0 && tabs.bottom === bar.bottom &&
            (!toc || (toc.top >= bar.bottom && toc.bottom <= globalThis.innerHeight))
        }), path + ' ' + width)
        await page.click('#theme-toggle')
        await page.waitForSelector('#theme-menu', { visible: true })
        assert.ok(await page.$eval('#theme-menu button', item => {
          const box = item.getBoundingClientRect()
          return item.contains(document.elementFromPoint(box.left + 8, box.top + 8))
        }))
        await page.keyboard.press('Escape')
      }
      await page.setViewport({ width: 760, height: 479 })
      await page.evaluate(() => globalThis.scrollTo(0, 400))
      assert.ok(await page.$$eval('.site-navigation, #help-top', items =>
        items.every(item => item.getBoundingClientRect().bottom <= 0)))
    }
  })

  await t.test('「目次に戻る」は目次が追従しないときだけ表示し、折りたたんだ目次も開く', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    page.setDefaultTimeout(5000)
    const resize = async (width, height, sticky) => {
      await page.setViewport({ width, height, hasTouch: true })
      const label = width + '×' + height
      assert.equal(await page.$eval('#help-top', el => globalThis.getComputedStyle(el).position === 'sticky'), sticky, label)
      const heights = await page.$$eval('.help-articles section', sections =>
        sections.map(section => section.querySelector('.help-back').offsetHeight))
      assert.ok(heights.length > 0 && heights.every(size => sticky ? size === 0 : size >= 44), label)
    }
    const back = '.help-articles section:last-child .help-back'
    await page.setViewport({ width: 390, height: 844, hasTouch: true })
    await page.goto(origin + '/help/', { waitUntil: 'networkidle2' })
    await resize(390, 844, true)
    await page.focus(back)
    assert.ok(!await page.$('.help-back:focus'))
    await resize(844, 390, false)
    await page.tap(back)
    await page.waitForSelector('#help-top:focus')
    assert.ok(await page.$('.help-toc-toggle[aria-expanded="true"]'))
    await page.keyboard.press('Escape')
    await resize(390, 844, true)
    for (const width of [849, 850, 1440]) {
      await resize(width, 479, false)
      await resize(width, 480, true)
    }

    await page.setJavaScriptEnabled(false)
    await page.reload()
    await resize(850, 480, true)
    await resize(849, 480, false)
    await page.tap(back)
    await page.waitForSelector('#help-top:focus')
    assert.ok(await page.$eval('#help-chapters', el => el.offsetHeight > 0))
  })

  await t.test('ヘルプの目次は本文の上でも左側でも1列に並ぶ', async context => {
    const page = await browser.newPage()
    context.after(() => page.close())
    await page.setViewport({ width: 390, height: 820, hasTouch: true })
    await page.goto(origin + '/help/', { waitUntil: 'networkidle2' })
    for (const width of [390, 768, 849, 850, 1440]) {
      await page.setViewport({ width, height: 820, hasTouch: true })
      const isCompact = width < 850
      assert.equal(await page.$eval('.help-toc-toggle', el => el.offsetHeight >= 44), isCompact)
      assert.equal(await page.$eval('#help-chapters', el => el.offsetHeight === 0), isCompact)
      if (isCompact) await page.tap('.help-toc-toggle')
      const columns = await page.$eval('.help-toc > ul', ul => globalThis.getComputedStyle(ul).gridTemplateColumns)
      assert.equal(columns.split(' ').length, 1, width + 'px幅で目次を1列に表示')
      assert.ok(await page.$$eval('.help-toc a', links => links.every(link => link.offsetHeight >= 44)))
      if (!isCompact) {
        continue
      }

      await page.keyboard.press('Tab')
      await page.keyboard.press('Escape')
      assert.ok(await page.$('.help-toc-toggle[aria-expanded="false"]:focus'))
    }
  })

  for (const width of [390, 1440]) {
    await t.test(width + 'pxでヘルプの見出しに直接移動し、目次から各章を開く', async context => {
      const page = await browser.newPage()
      context.after(() => page.close())
      await page.setViewport({ width, height: 820, hasTouch: width === 390 })
      page.setDefaultTimeout(5000)
      await page.goto(origin + '/help/#screenx', { waitUntil: 'networkidle2' })
      assert.deepEqual(await page.$$eval('.help-intro ~ p', paragraphs => paragraphs.map(p => p.textContent)), helpIntroduction)
      await page.waitForSelector('#screenx', { visible: true })
      await checkDestination(page, '#screenx')
      for (const theme of ['light', 'dark']) {
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }])
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth))
        assert.ok(await page.$$eval('.help-pair svg', icons => icons.length === 8 && icons.every(icon => icon.getBoundingClientRect().width > 0)))
      }
      if (width === 390) {
        await page.tap('.help-toc-toggle')
        const links = await page.$$('#help-chapters a')
        await links.at(-1).focus()
        await page.keyboard.press('Tab')
        await page.waitForSelector('.help-toc-toggle[aria-expanded="false"]')
        await checkDestination(page, '.help-articles a:focus')
      }
      const chapters = await page.$$eval('.help-articles section', sections => sections.map(section =>
        Array.from(section.querySelectorAll('h3, h4'), heading => [heading.id, heading.textContent.trim()])))
      const targets = await page.$$eval('.help-toc > ul > li', groups => groups.map(group =>
        Array.from(group.querySelectorAll('a'), link => [link.hash.slice(1), link.textContent])))
      assert.deepEqual(targets, chapters)
      const marks = await page.$$eval('#sources ~ p :is(.verified-mark,.owner-mark)', icons => icons.map(icon => [
        icon.getAttribute('class'), icon.parentElement.textContent.slice(0, 2), icon.getBoundingClientRect().width > 0,
      ]))
      assert.deepEqual(marks, [['verified-mark', '金色', true], ['owner-mark', '青色', true]])
      const labels = await page.$$eval('.source-examples .source-kind', items => items.map(item => item.textContent))
      assert.deepEqual(labels, ['公式', 'メディア', '個人', 'その他'])
      assert.ok(await page.$('.help-toc a[href="#changelog"]'))
      assert.equal(await page.$eval('#site-changelog ~ dl dt', el => el.firstChild.textContent), 'v' + siteVersion)
      assert.ok(!await page.$('#site-changelog ~ dl dt a'))
      const releases = await page.$$eval('#site-changelog ~ dl dt', rows => rows.map(row => {
        const link = row.nextElementSibling.querySelector('a')
        return [row.firstChild.textContent, link.href, link.target]
      }))
      assert.equal(releases.at(-1)[0], 'v1.0.0')
      for (const [version, href, target] of releases) {
        assert.doesNotMatch(version, /^v0\./)
        assert.equal(href, 'https://github.com/munierujp/sukuera/releases/tag/' + version)
        assert.equal(target, '_blank')
      }
      for (const [id] of targets.flat()) {
        const link = '.help-toc a[href="#' + id + '"]'
        if (width === 390) {
          await page.tap('.help-toc-toggle')
          await page.waitForSelector('.help-toc-toggle[aria-expanded="true"]')
          await page.tap(link)
        } else {
          await page.focus(link)
          await page.keyboard.press('Enter')
        }
        await page.waitForSelector('#' + id + ':focus')
        await checkDestination(page, '#' + id)
        assert.equal(await page.$eval('#help-chapters', el => el.offsetHeight === 0), width === 390)
        assert.equal(new URL(page.url()).hash, '#' + id)
      }
      await page.click('#help a[href="/simulator/"]')
      await page.waitForSelector('#ratios', { visible: true })
      assert.equal(page.url(), origin + '/simulator/')
      await page.click('#examples-link')
      await page.waitForFunction(() => {
        const heading = document.querySelector('#examples-title')
        return heading && heading.getBoundingClientRect().bottom <= globalThis.innerHeight
      })
      await checkDestination(page, '#examples-title')
      assert.equal(page.url(), origin + '/help/#examples-title')
    })

    await t.test(width + 'pxで一覧の絞り込み・4D演出・出典とヘルプの掲載数を照合する', async context => {
      const session = await browser.createBrowserContext()
      context.after(() => session.close())
      const page = await session.newPage()
      await page.setViewport({ width, height: 820 })
      await page.goto(origin + '/help/', { waitUntil: 'networkidle2' })
      const tables = await page.$$eval('.help-effects tbody', items => items.map(table =>
        Array.from(table.rows, row => Array.from(row.cells, cell => cell.textContent))))
      const icons = await page.$$eval('.help-effects tbody th', cells => cells.map(cell => {
        const icon = cell.querySelector('.effect-icon[aria-hidden="true"]')
        return [icon.dataset.effect, icon.querySelector('path').getAttribute('d')]
      }))
      assert.deepEqual(icons.map(([name]) => name), tables.flat().map(row => row[0]))
      assert.equal(new Set(icons.map(([, path]) => path)).size, 16)
      const summary = await page.$eval('.coverage-summary', el => el.textContent)
      assert.doesNotMatch(summary, /最終確認日/)
      assert.ok(await page.$('.coverage-summary a[href="#data-changelog"]'))
      const changes = JSON.parse(readFileSync('data/changes.json', 'utf8'))
      const latest = changes.map(change => change.date).toSorted((a, b) => b.localeCompare(a))[0]
      assert.equal(await page.$eval('.coverage-summary', el => el.querySelector('time')?.dateTime), latest)
      assert.equal(await page.$$eval('.data-changes li', items => items.length), changes.length)
      if (!latest) assert.ok(await page.$eval('#data-changelog ~ p', el => el.parentElement.textContent.includes('記録開始以降の更新はありません。')))
      const screens = await page.$$eval('.coverage dd', items => items.reduce((total, item) => total + Number(item.textContent), 0))
      await page.goto(origin, { waitUntil: 'networkidle2' })
      await page.waitForSelector('#count', { visible: true })
      const count = await page.$eval('#count', el => el.textContent)
      assert.ok(!await page.$eval('header', (header, text) => header.textContent.includes(text), count))
      assert.ok(summary.includes(count))
      assert.ok(count.endsWith('・' + screens + 'スクリーン'))
      const filters = await page.$$eval('#fx-filters .effect-icon', items => items.map(icon =>
        [icon.dataset.effect, icon.querySelector('path').getAttribute('d')]))
      assert.deepEqual(filters, icons.slice(0, 12), '一覧とヘルプに同じ演出アイコンを表示')
      await page.evaluate(checkList, tables)
    })

    await t.test(width + 'pxで複数条件と比率の一括選択、並べ替え、開いた画面のアクセシビリティを確認する', async context => {
      const session = await browser.createBrowserContext()
      context.after(() => session.close())
      const page = await session.newPage()
      await page.setViewport({ width, height: 820, hasTouch: width === 390 })
      await page.goto(origin, { waitUntil: 'networkidle2' })
      await checkCombinedFilters(page)
    })

    await t.test(width + 'pxでテーブル・カードの非表示の絞り込み条件を個別・一括解除する', async context => {
      const session = await browser.createBrowserContext()
      context.after(() => session.close())
      const page = await session.newPage()
      page.setDefaultTimeout(6000)
      await page.setViewport({ width, height: 820 })
      await page.goto(origin, { waitUntil: 'networkidle2' })
      await checkHiddenFilters(page)
    })

    await t.test(width + 'pxで全件の追加表示・再検索・相性順をテーブルとカードで照合する', async context => {
      const session = await browser.createBrowserContext()
      context.after(() => session.close())
      const page = await session.newPage()
      page.setDefaultTimeout(6000)
      await page.setViewport({ width, height: 820 })
      await page.goto(origin, { waitUntil: 'networkidle2' })
      const initial = await page.evaluate(() => ({
        cards: document.querySelectorAll('#cards article').length,
        rows: document.querySelectorAll('#grid tbody tr').length,
      }))
      assert.deepEqual(initial, width === 390 ? { cards: 8, rows: 0 } : { cards: 0, rows: 24 })
      const buttons = '#layout-switch button'
      assert.deepEqual(await page.$$eval(buttons, items => items.map(item => item.textContent.trim())), ['テーブル', 'カード'])
      assert.ok(await page.$$eval(buttons, items => items.every(item =>
        item.scrollWidth <= item.clientWidth && item.getBoundingClientRect().right <= window.innerWidth)))
      await checkResults(page)

      // 初期表示とは逆の形式を選び、再読み込み後の表示とボタンの状態を確認する。
      const selected = width === 390 ? 'table' : 'cards'
      await page.click('#layout-switch [data-layout="' + selected + '"]')
      await page.reload({ waitUntil: 'networkidle2' })
      assert.equal(await page.$eval('#grid', grid => grid.dataset.layout), selected)
      assert.deepEqual(await page.$$eval('#layout-switch [aria-pressed="true"]', items => items.map(item => item.dataset.layout)), [selected])
    })

    await t.test(width + 'px', async context => {
      const page = await browser.newPage()
      context.after(() => page.close())
      const errors = []
      page.on('pageerror', error => { errors.push(error.message) })
      page.on('console', message => {
        if (/hydration|mismatch/i.test(message.text())) errors.push(message.text())
      })
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.url())
      })
      await page.setViewport({ width, height: 820 })
      page.setDefaultTimeout(6000)
      await page.goto(origin, { waitUntil: 'networkidle2' })
      const checkUrl = async path => {
        assert.deepEqual(await page.$$eval('.page-tabs a', links => links.map(link => link.pathname)), ['/', '/simulator/'])
        assert.deepEqual(await page.$$eval('header a[aria-current="page"], .page-tabs [aria-current="page"]', links => links.map(link => link.pathname)), ['/' + path])
        assert.equal(new URL(page.url()).pathname, '/' + path)
        const expected = new URL(path, PUBLIC_BASE).href
        await page.waitForSelector(`link[rel="canonical"][href="${expected}"]`)
        assert.deepEqual(await page.$$eval('link[rel="canonical"]', links => links.map(el => el.href)), [expected])
        const title = await page.title()
        const description = await page.$eval('meta[name="description"]', el => el.content)
        const titles = { '': 'スクエラ', 'simulator/': '見え方シミュレーター｜スクエラ', 'help/': 'ヘルプ｜スクエラ' }
        assert.equal(title, titles[path])
        assert.equal(await page.$eval('header h1', el => el.textContent.trim()), 'スクエラ')
        await checkHeaderVersion(page)
        const descriptions = { '': /IMAX.*PLF/, 'simulator/': /黒帯/, 'help/': /絞り込み/ }
        assert.match(description, descriptions[path])
        const checkMeta = async (selector, value) => {
          assert.deepEqual(await page.$$eval(selector, els => els.map(el => el.content)), [value])
        }
        assert.ok(await page.$('link[rel="manifest"][href="/site.webmanifest"]'))
        assert.ok(await page.$eval('header h1 img', image => image.naturalWidth > 0 && image.alt === ''))
        const alt = '赤い客席の奥の黒いスクリーンに「映画館のスクリーン選びに」「スクエラ」「https://sukuera.munieru.app/」が白文字で映っている。'
        await checkMeta('meta[property="og:image:alt"]', alt)
        await checkMeta('meta[name="twitter:image:alt"]', alt)
        await checkMeta('meta[property="og:url"]', expected)
        await checkMeta('meta[property="og:site_name"]', 'スクエラ')
        await checkMeta('meta[property="og:title"]', title)
        await checkMeta('meta[name="twitter:title"]', title)
        await checkMeta('meta[property="og:description"]', description)
        await checkMeta('meta[name="twitter:description"]', description)
        await checkMeta('meta[name="author"]', 'ムニエル')
        await checkMeta('meta[name="twitter:site"]', '@munieru_jp')
        await checkMeta('meta[name="twitter:creator"]', '@munieru_jp')
        await checkMeta('meta[name="robots"]', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1')
        const schemas = await page.$$eval('script[type="application/ld+json"]', els => els.map(el => JSON.parse(el.textContent)))
        assert.equal(schemas.length, 1)
        const graph = schemas[0]['@graph']
        const site = graph.find(node => node['@type'] === 'WebSite')
        const current = graph.find(node => node['@type'] === 'WebPage')
        assert.equal(site.name, 'スクエラ')
        assert.equal(site.url, PUBLIC_BASE)
        assert.equal(site.description, siteDescription)
        assert.equal(current.name, title)
        assert.equal(current.description, description)
        assert.equal(current.url, expected)
        assert.equal(current.isPartOf['@id'], site['@id'])
      }
      await checkUrl('')
      assert.equal(await page.$eval('.site-footer a[href^="https://github.com/"]', el => el.href), 'https://github.com/munierujp/sukuera')
      assert.equal(await page.$eval('meta[name="twitter:image"]', el => el.content), PUBLIC_BASE + shareImage)
      assert.equal(await page.$eval('meta[property="og:image"]', el => el.content), PUBLIC_BASE + shareImage)
      const checkTheme = async color => {
        await page.waitForSelector(`meta[name="theme-color"][content="${color}"]`)
        const fill = color === '#151515' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)'
        const colors = await page.$$eval('.site-footer nav a svg path', paths => paths.map(path => globalThis.getComputedStyle(path).fill))
        assert.deepEqual(colors, [fill, fill])
      }
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
      await page.click('#theme-toggle')
      await page.click('#theme-menu button[value="system"]')
      await checkTheme('#f8f8f8')
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
      await checkTheme('#151515')
      await page.click('#theme-toggle')
      await page.click('#theme-menu button[value="light"]')
      await checkTheme('#f8f8f8')
      await page.click('#theme-toggle')
      await page.click('#theme-menu button[value="dark"]')
      await page.waitForSelector('html[data-theme="dark"]')
      await checkTheme('#151515')
      const reportUrl = async kind => new URL(await page.$eval('#report-' + kind, link => link.href))
      await page.click('#layout-switch [data-layout="table"]')
      await page.$eval('#grid', grid => grid.scrollTo(100, 180))
      await page.click('header a[href="/help/"]')
      await page.waitForSelector('#help #report-information')
      await checkUrl('help/')
      const blankInfo = await reportUrl('information')
      const blankCorrection = await reportUrl('correction')
      assert.equal(blankInfo.href, 'https://docs.google.com/forms/d/e/1FAIpQLSfp_zPQS3mape5NCdTwFqzhL86SXEn2PjX44R8wSpbNOzTpHg/viewform')
      assert.equal(blankCorrection.href, 'https://docs.google.com/forms/d/e/1FAIpQLSepqrGvpcRC1SGj3mfztzWD1DzBVmu3uHnLX_gSIjknoRxuiw/viewform')
      const bugReport = await reportUrl('bug')
      assert.equal(bugReport.href, 'https://docs.google.com/forms/d/e/1FAIpQLScX5puNfoSlEt_ayt93AHjQW8ysrpYBRibG74xHWah4QfjUBg/viewform')
      const linksFor = id => page.$$eval('#help #' + id + ' ~ ul a', links =>
        links.map(link => [link.href, link.target, link.relList.contains('noreferrer')]))
      const checkReportOptions = async () => {
        assert.deepEqual(await linksFor('report'), [[blankInfo.href, '_blank', true], [blankCorrection.href, '_blank', true]])
        assert.deepEqual(await linksFor('bug-report'), [[bugReport.href, '_blank', true]])
      }
      await checkReportOptions()
      await page.goBack()
      await page.waitForSelector('#grid tbody .proof')
      assert.equal(await page.$eval('#grid', grid => grid.scrollTop), 180)
      await page.$eval('#grid', grid => grid.scrollTo(0, 0))
      const checkProofIcons = async selector => {
        assert.ok(await page.$$eval(selector + ' .proof', buttons => {
          const icon = document.querySelector('#list-icons').content.querySelector('.source-icon')
          return buttons.some(button => button.classList.contains('needs-info')) &&
            buttons.every(button => icon.isEqualNode(button.querySelector('svg')))
        }))
      }
      await checkProofIcons('#grid tbody')
      await page.click('#grid tbody .proof.needs-info')
      const directReport = async kind => {
        return new URL(await page.$eval('#proof-' + kind + '[target="_blank"][rel~="noreferrer"]', link => link.href))
      }
      const infoLink = await directReport('information')
      assert.equal(infoLink.origin + infoLink.pathname, blankInfo.href)
      assert.equal(infoLink.searchParams.size, 5)
      for (const id of [1222615068, 70689976, 1930921636, 57076351]) {
        assert.ok(infoLink.searchParams.get('entry.' + id))
      }
      const missing = await page.$eval('#proofTitle', title => title.textContent.endsWith('未確認'))
      assert.equal(Boolean(await page.$('#proof-correction')), !missing)
      await page.click('#proof-close')
      await page.click('#layout-switch [data-layout="cards"]')
      await checkProofIcons('#cards')
      await page.click('button[data-view="sx"]')
      if (width <= 700) await page.click('#field-toggle')
      await selectOnly(page, '#field-filters .filter:first-child', 'USシネマつくば')
      await page.click('#layout-switch [data-layout="table"]')
      const rows = '#grid tbody tr:not([hidden])'
      assert.equal(await page.$$eval(rows, items => items.length), 1)
      assert.match(await page.$eval(rows, row => row.textContent), /ADMIX/)
      assert.equal(await page.$eval(rows + ' td:first-child .theater', link => link.textContent), 'USシネマつくば')
      assert.equal(await page.$eval(rows + ' td:nth-child(2)', cell => cell.textContent), 'USシネマ')
      await page.click(rows + ' td:nth-child(9) .proof')
      await page.waitForSelector('#proof-box[open] #proof-date time')
      await page.click('#proof-close')
      await page.click('#layout-switch [data-layout="cards"]')
      assert.match(await page.$eval('#cards article', card => card.textContent), /ADMIX/)
      assert.match(await page.$eval('#cards article .card-location', el => el.textContent), /USシネマ/)
      await page.click('#cards .proof[aria-label*="座席数"]')
      const correctionLink = await directReport('correction')
      assert.equal(correctionLink.origin + correctionLink.pathname, blankCorrection.href)
      assert.ok(!await page.$('#proof-information'))
      const correction = correctionLink.searchParams
      assert.equal(correction.get('entry.466080836'), 'USシネマつくば')
      assert.equal(correction.get('entry.1594034207'), 'ScreenX')
      assert.equal(correction.get('entry.1484164672'), '座席数')
      assert.match(correction.get('entry.192872499'), /^\d+席$/)
      await page.click('#proof-close')
      await page.click('header a[href="/help/"]')
      await page.waitForSelector('#help #report-information')
      await checkUrl('help/')
      await checkReportOptions()
      await page.click('.page-tabs a[href="/"]')
      await page.waitForSelector('#cards .card-theater')
      assert.equal(await page.$eval('#cards .card-theater', el => el.textContent), 'USシネマつくば')
      await page.select('#compareFilm', '2.08')
      await page.click('#compat-controls a')
      await page.waitForSelector('#film-ratio')
      assert.equal(page.url(), origin + '/help/#film-ratio')
      await page.goBack()
      await page.waitForSelector('#cards .card-theater')
      assert.equal(await page.$eval('#compareFilm', el => el.value), '2.08')
      assert.equal(await page.$eval('#cards .card-theater', el => el.textContent), 'USシネマつくば')
      await page.click('nav a[href="/simulator/"]')
      await page.waitForSelector('#filmRatio option')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1.85')
      await checkUrl('simulator/')
      assert.match(await page.$eval('#fitResult', el => el.textContent), /22\.6%/)
      assert.match(await page.$eval('#fillResult', el => el.textContent), /22\.6%/)
      const linkColor = await page.$eval('.film-info-icon', icon => globalThis.getComputedStyle(icon).color)
      for (const selector of ['#film-help a', '#examples-link']) {
        assert.equal(await page.$eval(selector, link => globalThis.getComputedStyle(link).color), linkColor)
      }
      await page.focus('#filmRatio')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'swap-ratios')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'screenRatio')
      assert.match(await page.$eval('#fitResult', el => el.textContent), /上下に黒帯/)
      assert.match(await page.$eval('#sxFillText', el => el.textContent), /左右をカット/)
      await page.click('#film-help a')
      await page.waitForSelector('#film-ratio')
      assert.equal(page.url(), origin + '/help/#film-ratio')
      await page.goBack()
      await page.waitForSelector('#filmRatio option')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '2.39')
      assert.equal(await page.$eval('#screenRatio', el => el.value), '1.85')
      await page.click('nav a[href="/"]')
      await page.waitForSelector('#cards .card-theater')
      await checkUrl('')
      assert.equal(await page.$eval('#cards .card-theater', el => el.textContent), 'USシネマつくば')
      assert.equal(await page.$eval('#compareFilm', el => el.value), '2.08')
      await page.click('nav a[href="/simulator/"]')
      await page.waitForSelector('#filmRatio option')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '2.39')
      assert.equal(await page.$eval('#screenRatio', el => el.value), '1.85')
      await page.goto(origin + '/simulator/', { waitUntil: 'networkidle2' })
      await page.waitForSelector('#sxLandscape[href$="/landscape.avif"]')
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 1)
      assert.equal(await page.$eval('#landscape-image', button => button.ariaPressed), 'true')
      assert.equal(await page.$eval('.sx-original svg', svg => svg.getAttribute('viewBox')), '-300 0 600 200')
      assert.equal(await page.$eval('.sx-original use', use => use.getAttribute('href')), '#sxLandscape')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1.85')
      assert.equal(await page.$eval('#screenRatio', el => el.value), '2.39')
      const [chooser] = await Promise.all([page.waitForFileChooser(), page.click('#choose-image')])
      await chooser.accept(['assets/cinefav.png'])
      await page.waitForSelector('#user-film[href^="data:image/jpeg"]')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1')
      await page.waitForSelector('#wings #wing-help', { visible: true })
      assert.equal(await page.$eval('#image-status', el => el.textContent), '')
      assert.equal(await page.$eval('#filmRatio', el => el.selectedOptions[0].text), '1.00:1（画像）')
      assert.equal(await page.$eval('.sx-original svg', svg => svg.getAttribute('viewBox')), '-100 0 200 200')
      assert.equal(await page.$eval('.sx-original use', use => use.getAttribute('href')), '#user-film')
      assert.equal(await page.$eval('#swap-ratios', el => el.disabled), true)
      await page.focus('#ratios .ratio-stage[role="slider"]')
      await page.keyboard.press('ArrowUp')
      assert.equal(await page.$eval('#sxFillText small', el => el.textContent), '上 29.7%・下 28.5%')
      await page.click('#examples-link')
      await page.waitForSelector('#help')
      await page.goBack()
      await page.waitForSelector('#user-film[href^="data:image/jpeg"]')
      assert.equal(await page.$eval('#fillResult small', el => el.textContent), '上 29.7%・下 28.5%')
      assert.equal(await page.$eval('#sxFillText small', el => el.textContent), '上 29.7%・下 28.5%')
      await page.focus('#ratios .ratio-stage[role="slider"]')
      await page.keyboard.press('ArrowDown')
      assert.equal(await page.$eval('#sxFillText small', el => el.textContent), '上 29.1%・下 29.1%')
      await page.keyboard.press('ArrowUp')
      await page.click('#center-crop')
      assert.equal(await page.$eval('#fillResult small', el => el.textContent), '上 29.1%・下 29.1%')
      const picker = await page.$('#image-file')
      const drop = await page.$eval('#choose-image', async button => {
        const canvas = document.createElement('canvas')
        canvas.width = 1600
        canvas.height = 900
        const file = await new Promise(resolve => canvas.toBlob(resolve))
        const transfer = new globalThis.DataTransfer()
        transfer.items.add(new File([file], 'wide.png', { type: 'image/png' }))
        const gallery = document.getElementById('film-images')
        const dispatch = type => button.dispatchEvent(new globalThis.DragEvent(type, {
          dataTransfer: transfer, bubbles: true, cancelable: true,
        }))
        const isAccepted = !dispatch('dragover')
        const highlighted = gallery.classList.contains('dragging')
        const isHandled = !dispatch('drop')
        return { isAccepted, highlighted, isHandled, cleared: !gallery.classList.contains('dragging') }
      })
      assert.deepEqual(drop, { isAccepted: true, highlighted: true, isHandled: true, cleared: true })
      await page.waitForFunction(() => document.getElementById('filmRatio').value === String(16 / 9))
      const source = await page.$eval('#user-film', image => image.getAttribute('href'))
      assert.equal(await page.evaluate(async url => {
        const image = document.createElement('img')
        image.src = url
        await image.decode()
        return image.naturalWidth / image.naturalHeight
      }, source), 16 / 9)
      assert.equal(await page.$eval('#originalFilm use', el => el.getAttribute('href')), '#user-film')
      assert.equal(await page.$$eval('#wings .front use[href="#user-film"]', items => items.length), 2)
      assert.deepEqual(await page.$$eval('#wings .wing:empty', items =>
        items.map(item => globalThis.getComputedStyle(item).backgroundColor)), Array.from({ length: 4 }, () => 'rgb(226, 229, 234)'))
      await page.select('#screenRatio', String(16 / 9))
      assert.equal(await page.$eval('#sxFillText', el => el.textContent), '黒帯・カットなし')
      assert.equal(await page.$eval('#fillResult', el => el.textContent), '黒帯・カットなし')
      assert.equal(await page.$eval('#fitResult', el => el.textContent), '黒帯・カットなし')
      await picker.uploadFile('README.md')
      await page.waitForFunction(() => document.getElementById('image-status').textContent.includes('読み込めません'))
      assert.equal(await page.$eval('#user-film', image => image.getAttribute('href')), source)
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 3)
      await page.click('#landscape-image')
      assert.equal(await page.$eval('#wing-help', el => el.hidden), true)
      assert.equal(await page.$eval('#originalFilm use', el => el.getAttribute('href')), '#sxLandscape')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1.85')
      assert.equal(await page.$eval('#screenRatio', el => el.value), String(16 / 9))
      assert.equal(await page.$$eval('#wings .wing use[href="#sxLandscape"]', items => items.length), 4)
      assert.equal(await page.$eval('.sx-original use', use => use.getAttribute('href')), '#sxLandscape')
      await page.click('#film-images div .film-thumb')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1')
      await page.click('.remove-image[aria-label="wide.pngを削除"]')
      assert.equal(await page.$eval('#remove-name', el => el.textContent), 'wide.png')
      assert.equal(await page.evaluate(() => document.activeElement.value), 'cancel')
      await page.click('#remove-dialog [value="cancel"]')
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 3)
      await page.click('.remove-image[aria-label="wide.pngを削除"]')
      await page.click('#confirm-remove')
      await page.waitForSelector('.remove-image[aria-label="wide.pngを削除"]', { hidden: true })
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1')
      await page.click('.remove-image')
      await page.click('#confirm-remove')
      await page.waitForSelector('.remove-image', { hidden: true })
      assert.equal(await page.$eval('#landscape-image', button => button.ariaPressed), 'true')
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1.85')
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 1)
      await picker.uploadFile('assets/cinefav.png', 'public/sukuera-ogp.png')
      await page.waitForSelector('.remove-image[aria-label="sukuera-ogp.pngを削除"]')
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 3)
      await page.click('#film-images div .film-thumb')
      await page.click('.remove-image')
      await page.keyboard.press('Escape')
      await page.waitForSelector('#remove-dialog', { hidden: true })
      await page.reload({ waitUntil: 'networkidle2' })
      await page.waitForSelector('#choose-image:enabled')
      assert.deepEqual(await page.$$eval('.film-thumb img', images => images.map(image => image.alt)), ['cinefav.png', 'sukuera-ogp.png'])
      assert.equal(await page.$eval('#filmRatio', el => el.value), '1')
      await page.click('.remove-image')
      await page.click('#confirm-remove')
      await page.waitForSelector('.remove-image[aria-label="cinefav.pngを削除"]', { hidden: true })
      await page.reload({ waitUntil: 'networkidle2' })
      await page.waitForSelector('#choose-image:enabled')
      assert.equal(await page.$eval('#landscape-image', button => button.ariaPressed), 'true')
      assert.equal(await page.$$eval('.film-thumb', items => items.length), 2)
      await page.click('.remove-image')
      await page.click('#confirm-remove')
      await page.waitForSelector('.remove-image', { hidden: true })
      await checkUrl('simulator/')
      await page.click('header a[href="/help/"]')
      await page.waitForSelector('#help #report-information')
      await checkUrl('help/')
      await checkReportOptions()
      assert.deepEqual(errors, [])
    })
  }
})

const get = selector => document.querySelector(selector)
const check = (condition, message) => {
  if (!condition) throw new Error(message)
}

const effectNames = dialog => Array.from(document.querySelectorAll(dialog + ' .effect-names:not([hidden]) dd'), el => el.textContent).join('・')
const checkEffectSources = button => {
  button.click()
  check(get('#proofLinks a') && get('#proof-date time'), '演出の出典と日付')
  const extra = get('#proof-extra')
  check(!extra.hidden && !extra.open, '比較列のない演出の出典は初期状態で折りたたむ')
  extra.querySelector('summary').click()
  const entries = Array.from(extra.querySelectorAll('section'))
  check(entries.map(el => el.querySelector('h3').textContent.split('\u{3000}', 1)[0]).join(' ') === '風 顔への風 座面への刺激 振動', '共通演出の4項目')
  check(entries.every(el => el.querySelector('a') && el.querySelector('time')), '共通演出ごとの出典と日付')
  get('#proof-close').click()
}

const checkEffectNames = columns => {
  const row = get('tbody tr:not([hidden])')
  for (const [effect, expected] of [['水', 'ミスト・ウォーターブラスト'], ['足元への刺激', 'レッグティックラー・レッグティクラー'], ['熱風', '熱風・該当なし']]) {
    const index = columns.indexOf(effect)
    get('thead tr').cells[index].querySelector('.hint-key').click()
    check(effectNames('#glossary') === expected, effect + 'の説明に方式別の呼び名を表示')
    get('#glossary form button').click()
    row.cells[index].querySelector('.proof').click()
    const field = '4D演出（' + effect + '）'
    const links = document.querySelectorAll('#proof-reports a')
    check(links.length > 0, '演出の報告先を表示')
    for (const link of links) {
      const key = link.id === 'proof-information' ? 'entry.57076351' : 'entry.1484164672'
      check(new URL(link.href).searchParams.get(key) === field, '演出の事前入力 ' + field)
    }
    check(effectNames('#proof-box') === expected, effect + 'の出典に方式別の呼び名を表示')
    get('#proof-close').click()
  }
  get('thead tr').cells[6].querySelector('.hint-key').click()
  check(!effectNames('#glossary'), '比率の説明に演出名を残さない')
  get('#glossary form button').click()
}

const checkProof = (row, columns) => {
  check(row.cells[columns.indexOf('備考')].textContent === '特記事項なし', '個別項目の補足を備考に表示しない')
  row.cells[columns.indexOf('正面スクリーンサイズ')].querySelector('.proof').click()
  check(get('#proofContext').textContent.includes('16.0×8.6 m'), '画型別の寸法はサイズの補足に表示')
  check(!get('#proofContext').textContent.includes('車いす'), '異なる項目の説明を表示しない')
  get('#proof-close').click()
  row.cells[columns.indexOf('側面スクリーン方式')].querySelector('.proof').click()
  check(get('#proof-box .effect-names').hidden, '側面の出典に演出名を残さない')
  check(!get('#proof-shape').hidden && get('#shape-links a') && get('#shape-date time'), '側面の方式に形状の調査資料を補足')
  get('#proof-close').click()
  row.cells[6].querySelector('.proof').click()
  check(get('#proof-extra').hidden, '演出以外では共通演出を表示しない')
  check(get('#proof-shape').hidden, '別の項目には側面の形状を表示しない')
  check(get('#proof-box').open && get('#proofLinks a') && get('#proof-date time'), '出典と日付')
  get('#proof-close').click()
}

const cellLeft = cell => cell.getBoundingClientRect().left

const checkFixedColumn = () => {
  const grid = get('#grid')
  const row = Array.from(get('tbody').rows).find(tr => tr.offsetWidth)
  const [venue, group] = row.cells
  const start = cellLeft(venue)
  const groupStart = cellLeft(group)
  grid.scrollLeft = 80
  check(grid.scrollLeft > 0 && cellLeft(venue) === start, '横スクロールしても劇場列を固定')
  check(cellLeft(group) < groupStart && cellLeft(group) === cellLeft(get('thead th:nth-child(2)')), 'グループ列は見出しと一緒にスクロール')
  grid.scrollLeft = 0
}

const reportParams = kind => new URL(get('#report-' + kind).href).searchParams
const checkReport = row => {
  const entries = new URL(get('#proof-correction').href).searchParams
  check(!get('#proof-information') && entries.get('entry.1484164672') === '座席数', '座席数は訂正フォームに直接案内')
  check(entries.get('entry.466080836') === 'USシネマつくば' && entries.get('entry.1312907020') === 'ADMIX' && entries.get('entry.1594034207') === 'ScreenX', '劇場とスクリーンの引き継ぎ')
  check(entries.get('entry.192872499') === row.cells[5].querySelector('.cell-value').textContent + '席', '訂正前の座席数')
  get('#proof-close').click()
  get('#help-button').click()
  check(reportParams('information').size === 0 && reportParams('correction').size === 0, '別の報告に項目を残さない')
  check(get('#guide #report-bug') && reportParams('bug').size === 0, 'ヘルプから不具合報告フォームに直接案内')
  get('#guide form button').click()
}

const checkCounts = () => {
  const total = get('#count')
  const coverage = get('#guide #coverage')
  const screens = Array.from(coverage.querySelectorAll('dd'), el => Number(el.textContent))
  check(!get('header').textContent.includes(total.textContent), 'ヘッダーに掲載件数を表示しない')
  check(total.offsetWidth > 0 && coverage.querySelector('.coverage-summary').textContent.includes(total.textContent), '一覧の初期件数とヘルプの合計が一致')
  check(screens.reduce((sum, n) => sum + n, 0) === get('tbody').rows.length, '上映方式別の内訳が掲載スクリーン数と一致')
  check(coverage.querySelector('time[datetime]').textContent.includes('最終確認日'), '内訳に最終確認日を表示')
}

const searchOptions = value => {
  const find = get('#find')
  find.value = value
  find.dispatchEvent(new Event('input'))
}

const selectTheater = name => {
  get('thead th:first-child .column-filter').click()
  searchOptions(name)
  get('#only').click()
  get('#panel-close').click()
}

const checkSearchSelection = (total, first) => {
  check(get('#only').hidden, '未入力では検索結果のみ選択を隠す')
  searchOptions('該当なし')
  check(get('#only').disabled && total.textContent === first, '候補がない場合は置き換え不可')
  searchOptions('神奈川')
  check(!get('#only').hidden && !get('#only').disabled && total.textContent === first, '検索だけでは一覧を変更しない')
  get('#all').click()
  check(total.textContent !== first && !get('#panel').hidden, '検索結果を追加してもパネルを維持')
  check(get('#panel-count').textContent === total.textContent, 'パネルに該当件数を表示')
  get('#clear').click()
  check(total.textContent === first, '検索結果のクリアで非表示の選択を維持')
  get('#only').click()
  const replaced = total.textContent
  searchOptions('')
  check(!get('#list input[value="東京都"]').checked && get('#list input[value="神奈川県"]').checked, '検索結果のみ選択で以前の選択を置き換える')
  check(replaced !== first && replaced === get('#panel-count').textContent, '置き換え後の件数を即時反映')
  document.body.click()
  check(get('#panel').hidden && total.textContent === replaced, '外側を押しても条件を維持')
  return replaced
}

const checkLiveFilters = layout => {
  const total = get('#count')
  const initial = total.textContent
  for (const display of ['cards', 'table']) {
    layout(display)
    const trigger = get(display === 'cards' ? '#field-filters .filter:nth-child(3)' : 'thead th:nth-child(3) .column-filter')
    trigger.click()
    get('#clear').click()
    check(!get('#empty').hidden && total.textContent === '0館・0スクリーン', 'クリア直後に該当なし')
    const tokyo = get('#list input[value="東京都"]')
    tokyo.focus()
    const top = get('#list').scrollTop
    tokyo.click()
    const first = total.textContent
    check(get('#empty').hidden && first !== initial, '個別選択を即時反映')
    check(document.activeElement === tokyo && get('#list').scrollTop === top, '候補のフォーカスと位置を維持')
    const replaced = checkSearchSelection(total, first)
    const format = get(display === 'cards' ? '#field-filters .filter:nth-child(4)' : 'thead th:nth-child(5) .column-filter')
    format.click()
    get('#clear').click()
    get('#panel-close').click()
    const active = display === 'cards' ? 'active' : 'is-filtered'
    check(trigger.classList.contains(active) && format.classList.contains(active), '両方の項目を絞り込み中として表示')
    format.click()
    get('#remove-filter').click()
    check(total.textContent === replaced && !format.classList.contains(active) && trigger.classList.contains(active), '上映方式だけ解除して都道府県を維持')
    trigger.click()
    get('#remove-filter').click()
    check(total.textContent === initial, '絞り込み解除で全件表示')
  }
}

const checkFormatHelp = (layout) => {
  for (const display of ['cards', 'table']) {
    layout(display)
    const top = get('#count').getBoundingClientRect().top
    for (const mode of ['sx', 'fx', 'imax', 'dolby']) {
      get(`button[data-view="${mode}"]`).click()
      check(get('#count').getBoundingClientRect().top === top, display + 'で該当件数の位置を維持 ' + mode)
    }
    const hint = get(display === 'cards' ? '#cards .card-top .hint-key' : 'thead th:nth-child(5) .hint-key')
    check(hint.getClientRects().length, '上映方式の説明ボタンを表示')
    hint.click()
    check(get('#explain').textContent.includes('Dolby Vision+Atmos'), 'Dolbyの2方式を説明')
    get('#glossary form button').click()
    get('button[data-view="base"]').click()
  }
}

const checkPreview = (statsFor, screen) => {
  statsFor('シネスコ').querySelector('button').click()
  check(get('#fit-description').textContent.includes('2.39:1'), '正面の比率を表示')
  check(get('#fit-film').value === '1.85', '一覧の選択を引き継ぐ')
  check(get('#preview-fitResult .bars').textContent === '左右に黒帯 22.6%', '左右に黒帯')
  check(get('#preview-fillResult .cut').textContent === '上下をカット 22.6%', '上下をカット')
  check(get('#preview-fitResult small').textContent === '左右各 11.3%', '片側の黒帯率')
  check(get('#preview-fillResult small').textContent === '上下各 11.3%', '片側のカット率')
  check(get('#preview-originalFilm use').getAttribute('href') === '#sxLandscape', 'シミュレーターと同じ元映像')
  check(get('#preview-crop-film .cutMask'), 'カット部分を表示')
  get('#fit-film').value = '2.39'
  get('#fit-film').dispatchEvent(new Event('change'))
  check(get('#fit-description').textContent.includes('100%'), 'ダイアログで相性を再計算')
  check(get('#compareFilm').value === '1.85', '一覧の選択を保つ')
  check(screen.value === '1.85' && get('#filmRatio').value === '2.39', '単体版のシミュレーターの選択を保つ')
  get('#fit-dialog button').click()
  get('tbody .exact .fit-open').click()
  check(get('#fit-film').value === '1.85', '開き直すと一覧の比率に戻る')
  check(get('#preview-fitResult').textContent.includes('黒帯・カットなし') && !document.querySelector('#preview-crop-film .cutMask'), '一致時はカット部分を消す')
  get('#fit-dialog button').click()
  for (const format of ['ScreenX', 'ULTRA 4DX']) {
    const row = Array.from(document.querySelectorAll('tbody tr')).find(tr => tr.querySelector('strong')?.textContent === format && tr.querySelector('.fit-open'))
    row.querySelector('.fit-open').click()
    check(!get('#fit-sides').hidden && document.querySelectorAll('#fit-sides .wing').length === 4, format + 'の左右の模式図')
    check(get('#preview-sxFitText').textContent === get('#preview-fitResult').textContent, '正面と側面図で黒帯の表示をそろえる')
    check(get('#preview-sxFillText').textContent === get('#preview-fillResult').textContent, '正面と側面図でカットの表示をそろえる')
    check(Boolean(get('#preview-sxFill .cutMask')) === Boolean(get('#preview-crop-film .cutMask')), '側面図でもカット部分に斜線を表示')
    get('#fit-dialog button').click()
  }
  check(get('tbody .compat-item.unknown').textContent === '未確認', '比率が不明なときは相性に未確認と表示')
  check(!get('tbody .compat-item.unknown button'), '未確認は選択できない')
  const cell = statsFor('シネスコ').parentElement
  const saved = [...cell.childNodes]
  cell.innerHTML = globalThis.projectionStats([1.85, 2.39], 1.85)
  cell.querySelector(':scope .compat-item:nth-child(2) button').click()
  check(get('#preview-fitResult .bars').textContent === '左右に黒帯 22.6%', '選択した2番目の比率で比較')
  get('#fit-dialog button').click()
  cell.replaceChildren(...saved)
}

const checkFooterIcons = color => {
  const paths = document.querySelectorAll('.site-footer nav a svg path')
  check(paths.length === 2 && Array.from(paths).every(path => globalThis.getComputedStyle(path).fill === color), 'XとGitHubのアイコンの色')
}

/** 作品と正面スクリーンの比率を入れ替え、元に戻せることを確認する。 */
function checkRatioSwap () {
  const screen = get('#screenRatio')
  const swap = get('#swap-ratios')
  swap.click()
  check(screen.value === '1.85' && get('#filmRatio').value === '2.39', '作品とスクリーンの比率を入れ替える')
  swap.click()
  check(screen.value === '2.39' && get('#filmRatio').value === '1.85', '再度入れ替えて元に戻す')
}

document.addEventListener('DOMContentLoaded', () => {
  try {
    const layout = value => get(`#layout-switch [data-layout="${value}"]`).click()
    check(!get('#q'), '全体検索を表示しない')
    checkCounts()
    checkLiveFilters(layout)
    checkFormatHelp(layout)
    get('#theme-toggle').click()
    check(!get('#theme-menu').hidden, 'テーマメニューを開く')
    get('#theme-menu button[value="dark"]').click()
    checkFooterIcons('rgb(255, 255, 255)')
    check(document.documentElement.dataset.theme === 'dark' && get('#theme-menu').hidden, 'ダークテーマ')
    get('#theme-toggle').click()
    get('#theme-menu button[value="light"]').click()
    checkFooterIcons('rgb(0, 0, 0)')
    check(document.documentElement.dataset.theme === 'light' && get('#theme-menu').hidden, 'ライトテーマ')
    const fit = get('#fitResult')
    const fill = get('#fillResult')
    check(fit.textContent.includes('左右') && fit.textContent.includes('22.6%'), '左右の余白率')
    check(fill.textContent.includes('上下') && fill.textContent.includes('22.6%'), '上下のカット率')
    const screen = get('#screenRatio')
    checkRatioSwap()
    screen.value = get('#filmRatio').value
    screen.dispatchEvent(new Event('change'))
    check(get('#swap-ratios').disabled, '同じ比率では入れ替えを無効にする')
    check([fit, fill].every(el => el.textContent.includes('黒帯・カットなし')), '同じ比率での比較')
    const compare = get('#compareFilm')
    compare.value = '2.39'
    compare.dispatchEvent(new Event('change'))
    check(get('#filmRatio').value === '1.85', '一覧の操作で比較図の作品比率は変わらない')
    compare.value = '2.08'
    compare.dispatchEvent(new Event('change'))
    const statsFor = ratio => Array.from(document.querySelectorAll('tbody .ratio-line')).find(line => line.textContent === ratio).closest('tr').querySelector(':scope .fit-col .compat-item')
    const stats = statsFor('1.43:1')
    stats.querySelector('button').click()
    check(get('#fit-dialog[open] #preview-fitResult').textContent.includes('上下各 15.6%'), '横長の作品は上下に黒帯')
    check(get('#preview-fillResult').textContent.includes('左右各 15.6%'), '横長の作品は左右をカット')
    check(get('#preview-fitResult .bars').textContent === '上下に黒帯 31.3%', '黒帯率を小数第1位に丸める')
    check(get('#fit-sides').hidden, 'IMAXでは側面を表示しない')
    get('#fit-dialog button').click()
    check(stats.querySelector('.compat-value').textContent === '68.7%', '丸めた黒帯率と相性の合計は100%')
    get('#filmRatio').value = '2.39'
    get('#filmRatio').dispatchEvent(new Event('change'))
    check(compare.value === '2.08', '比較図の操作で一覧の作品比率は変わらない')
    compare.value = '1.85'
    compare.dispatchEvent(new Event('change'))
    layout('table')
    check(statsFor('シネスコ').querySelector('.compat-value').textContent === '77.4%', 'ビスタ作品とシネスコの相性')
    check(get('tbody .exact .compat-value').textContent === '100%', '比率が一致する場合の相性')
    checkPreview(statsFor, screen)
    const footerBottom = get('.site-footer').getBoundingClientRect().bottom + globalThis.scrollY
    const bottomPadding = Number(globalThis.getComputedStyle(document.body).paddingBottom.replace('px', ''))
    check(document.documentElement.scrollHeight <= Math.ceil(footerBottom + bottomPadding), 'フッターの下に余分なスクロール領域がない')
    const hasColumn = name => Array.from(get('thead tr').cells).some(cell =>
      cell.textContent.includes(name) && cell.getClientRects().length > 0)
    check(hasColumn('備考') && !hasColumn('熱風'), 'すべての基本列')
    check(get('thead th:first-child').textContent === '劇場', '先頭列は劇場')
    get('thead th:nth-child(2) .column-filter').click()
    check(get('#list').textContent.includes('USシネマ'), 'グループ名を選択肢に表示')
    check(!get('#list img'), 'グループの選択肢に画像を表示しない')
    get('#panel-close').click()
    get('thead th:nth-child(7) .column-filter').click()
    const choices = Array.from(document.querySelectorAll('#list label'), label => label.textContent)
    check(choices.every((value, i) => !value.startsWith('未確認') || i === choices.length - 1), '未確認はフィルターの末尾')
    get('#panel-close').click()
    get('button[data-view="fx"]').click()
    checkFixedColumn()
    const effects = '雨 嵐 煙 雪 水 熱風 フラッシュ 香り バブル 耳・首元への風 足元への刺激 背中への刺激'
    const columns = Array.from(get('thead tr').cells, cell => cell.textContent)
    check(columns.slice(columns.indexOf('雨'), columns.indexOf('音響')).join(' ') === effects, '4D演出の12列')
    check(Array.from(get('#fx-filters').children, item => item.textContent).join(' ') === effects, '4D演出のフィルター')
    check(hasColumn('熱風') && hasColumn('背中への刺激'), '4D演出の列')
    checkEffectNames(columns)
    checkEffectSources(get('tbody tr:not([hidden])').cells[columns.indexOf('雨')].querySelector('.proof'))
    const partial = Array.from(document.querySelectorAll('tbody .proof.needs-info')).find(button => button.closest('td').textContent.includes('共通'))
    check(partial, '共通演出の出典を確認')
    partial.click()
    check(get('#proof-information') && get('#proof-correction'), '一部確認済みの項目は情報提供と訂正の両方を表示')
    check(new URL(get('#proof-correction').href).searchParams.get('entry.192872499') === '共通', '共通演出の訂正前の値')
    get('#proof-close').click()
    const [comparison, common] = document.querySelectorAll('#guide .help-effects tbody')
    const names = table => Array.from(table.rows, row => row.cells[0].textContent).join(' ')
    check(names(comparison) === effects, 'ヘルプの比較表と一覧の演出名が一致')
    check(names(common) === '風 顔への風 座面への刺激 振動', 'ヘルプに共通演出の4項目を表示')
    for (const row of comparison.rows) {
      const [name, cj, mx] = Array.from(row.cells, cell => cell.textContent)
      get('thead tr').cells[columns.indexOf(name)].querySelector('.hint-key').click()
      check(effectNames('#glossary').replace('該当なし', '-') === cj + '・' + mx, name + 'の方式別の呼び名がヘルプと一致')
      get('#glossary form button').click()
    }
    check(document.querySelectorAll('thead .seat-term br').length === 3, '座席演出の見出しは2行で表示')
    layout('cards')
    checkEffectSources(get('#cards .effects-grid .proof'))
    const seatTerms = Array.from(get('#cards .effects-grid').querySelectorAll('.seat-term'), term => term.textContent)
    check(seatTerms.join(' ') === '耳・首元への風 足元への刺激 背中への刺激', 'カードでも部位と刺激の種類を表示')
    layout('table')
    get('button[data-view="imax"]').click()
    check(hasColumn('映像方式'), 'IMAXの映像方式')
    get('button[data-view="sx"]').click()
    check(hasColumn('側面スクリーン方式') && hasColumn('側面スクリーン角度') && !columns.includes('側面スクリーン形状'), '側面の比較項目は方式と角度のみ')
    selectTheater('USシネマつくば')
    const rows = document.querySelectorAll('#grid tbody tr:not([hidden])')
    check(rows.length === 1 && rows[0].textContent.includes('ADMIX'), 'ScreenXでの劇場検索')
    check(get('#count').textContent === '1館・1スクリーン', '劇場検索後の件数')
    const room = rows[0].cells[3].querySelector('.screen-link')
    check(room.querySelector('.room-name').textContent === 'ADMIX' && room.textContent === room.title, '施設案内の表示名と読み上げ用の説明')
    checkProof(rows[0], columns)
    rows[0].cells[5].querySelector('.proof').click()
    check(get('#proofContext').textContent.includes('車いす'), '車いすスペースは座席数の補足に表示')
    checkReport(rows[0])
    layout('cards')
    check(document.querySelectorAll('#cards article').length === 1 && get('#cards').textContent.includes('ADMIX'), 'カードへの切り替え')
    check(get('#cards').querySelectorAll('.card-side').length === 2, '側面のカード項目は2つ')
    check(!get('#field-filters').textContent.includes('側面スクリーン形状'), 'フィルターから形状を除外')
    check(get('#cards .compat-value').textContent.endsWith('%'), 'カードに作品との相性をパーセントで表示')
    check(!get('#cards details'), '備考がないカードには備考欄を表示しない')
    get('#cards .proof[aria-label*="正面スクリーンサイズ"]').click()
    check(get('#proofContext').textContent.includes('16.0×8.6 m'), 'カードからも寸法の補足を表示')
    get('#proof-close').click()
    get('#help-button').click()
    check(get('#guide').open && get('#guide').textContent.includes('最終確認日'), 'ヘルプの本文')
    check(get('#guide').scrollWidth === get('#guide').clientWidth, 'ヘルプの横幅')
    get('#guide a[href="#screenx"]').click()
    check(document.activeElement === get('#screenx'), '目次からScreenXの説明へ移動')
    check(get('#guide').scrollTop > 0, 'ヘルプ内をスクロール')
    get('#guide a[href="#examples-title"]').click()
    check(get('#ratios').open, 'シミュレーターを展開')
    check(document.activeElement === get('#examples-title'), 'ヘルプから上映例を開く')
    get('#help-button').click()
    get('#guide a[href="#ratios"]').click()
    check(document.activeElement === get('#ratios summary'), 'ヘルプからシミュレーターを開く')
    check(!get('#guide').open && get('#cards .card-theater').textContent === 'USシネマつくば', '検索条件の維持')
    layout('table')
    get('button[data-view="fx"]').click()
    selectTheater('パルナ稲敷')
    const palna = get('tbody tr:not([hidden])')
    const guide = palna.querySelector('.screen-link')
    check(guide.href === 'https://uscinemas.jp/category/palnalnashiki/', '施設案内のリンク先は対象館のトップ')
    check(guide.title.includes('劇場案内'), '施設案内の開き方を表示')
    palna.cells[5].querySelector('.proof').click()
    check(get('#seat-access a').href === guide.href, '座席数の出典からも対象館のトップを開く')
    check(get('#seat-access a').textContent.includes('劇場案内'), '座席数の出典でも同じ手順を案内')
    get('#proof-close').click()
    document.title = 'PASS'
  } catch (error) {
    document.title = 'FAIL ' + error.message
  }
})

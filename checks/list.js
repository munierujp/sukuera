/**
 * 全件を描画した一覧で、相性と上映イメージを照合する。
 */
export function checkCompatibility () {
  const get = document.querySelector.bind(document)
  const width = globalThis.innerWidth
  const check = (condition, message) => {
    if (!condition) throw new Error(width + 'px: ' + message)
  }

  const checkPreview = statsFor => {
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
  }
  const compare = get('#compareFilm')
  compare.value = '2.08'
  compare.dispatchEvent(new Event('change'))
  const table = get('tbody')
  const statsFor = ratio => Array.from(table.querySelectorAll('.ratio-line')).find(line => line.textContent === ratio).closest('tr').querySelector(':scope .fit-col .compat-item')
  const stats = statsFor('1.43:1')
  stats.querySelector('button').click()
  check(get('#fit-dialog[open] #preview-fitResult').textContent.includes('上下各 15.6%'), '横長の作品は上下に黒帯')
  check(get('#preview-fillResult').textContent.includes('左右各 15.6%'), '横長の作品は左右をカット')
  check(get('#preview-fitResult .bars').textContent === '上下に黒帯 31.3%', '黒帯率を小数第1位に丸める')
  check(get('#fit-sides').hidden, 'IMAXでは側面を表示しない')
  get('#fit-dialog button').click()
  check(stats.querySelector('.compat-value').textContent === '68.7%', '丸めた黒帯率と相性の合計は100%')
  compare.value = '1.85'
  compare.dispatchEvent(new Event('change'))
  check(statsFor('シネスコ').querySelector('.compat-value').textContent === '77.4%', 'ビスタ作品とシネスコの相性')
  check(get('tbody .exact .compat-value').textContent === '100%', '比率が一致する場合の相性')
  checkPreview(statsFor)
  compare.value = ''
  compare.dispatchEvent(new Event('change'))
}

/**
 * 一覧のフィルター・方式別の表示・出典を検証し、ヘルプの演出名と照合する。
 * @param {string[][][]} tables - ヘルプに掲載された2つの演出表
 */
export function checkList (tables) {
  const get = document.querySelector.bind(document)
  const width = globalThis.innerWidth
  const check = (condition, message) => {
    if (!condition) throw new Error(width + 'px: ' + message)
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

  const checkEffectStatus = root => {
    const proof = (theater, name) => get(root + ' .proof[aria-label^="' + theater + '"][aria-label*="）' + name + 'の"]')
    const rain = proof('109シネマズ富谷', '雨')
    check(!get(root + ' .verified-mark'), '一覧に公式確認マークを表示しない')
    rain.click()
    check(get('#proof-date .verified-mark') && get('#proof-date .proof-confirmation').textContent === '公式資料で確認済み', '出典に公式確認マークと説明を表示')
    check(get('#proofLinks .topic').textContent.includes('掲載値を確認した資料') && get('#proof-date time'), '雨の根拠と確認日')
    get('#proof-close').click()
    for (const [effect, category, label] of [['雪', 'personal', '個人'], ['熱風', 'media', 'メディア']]) {
      const button = proof('109シネマズ富谷', effect)
      button.click()
      check(!get('#proof-date .proof-confirmation'), '未確認の出典に前のバッジを残さない')
      check(get('#proofTitle').textContent.includes('未確認'), '公式資料があっても未確認のまま')
      const official = get('#proofLinks [data-category="official"]')
      const outside = get('#proofLinks [data-category="' + category + '"]')
      check(official?.textContent === '公式' && outside?.textContent === label, '公式と第三者の資料に別々のラベルを表示')
      check(!get('#proofLinks .source-kind svg'), '出典ラベルにはマークを付けない')
      check(globalThis.getComputedStyle(official).backgroundColor !== globalThis.getComputedStyle(outside).backgroundColor, '発信元でラベルの背景色を分ける')
      get('#proof-close').click()
    }
    for (const [theater, name, raw, reason] of [
      ['シネプレックス旭川', '足元への刺激', '共通', '上映方式や系列'],
      ['USシネマつくば', '熱風', '休止情報', '再開'],
    ]) {
      const button = proof(theater, name)
      const value = button.closest('.fact').querySelector('.cell-value')
      check(value.querySelector('.status.neutral')?.textContent === '未確認' && button.classList.contains('needs-info'), name + 'を未確認として表示')
      check(document.getElementById(value.dataset.brief).textContent.includes('未確認'), name + 'のヒント')
      button.click()
      check(get('#proofTitle').textContent === name + '\u{3000}未確認' && get('#proofContext').textContent.includes(reason), name + 'の未確認の理由')
      check(get('#proofLinks a') && get('#proof-date time'), name + 'の出典と日付')
      check(get('#proof-information') && get('#proof-correction'), '情報提供と訂正の両方を表示')
      check(new URL(get('#proof-correction').href).searchParams.get('entry.192872499') === raw, '訂正前の調査値を保持')
      get('#proof-close').click()
    }
    for (const [theater, status] of [['シネプレックス旭川', '対応'], ['USシネマつくば', '非対応'], ['ムービーオンやまがた', '非対応']]) {
      const value = proof(theater, '嵐').closest('.fact').querySelector('.cell-value')
      const badge = value.querySelector(status === '対応' ? '.status.positive' : '.status.negative')
      check(badge?.textContent === status, theater + 'の嵐の文字バッジ')
      check(document.getElementById(value.dataset.brief).textContent.startsWith('嵐\u{3000}' + status + '。'), theater + 'の嵐のヒント')
    }
  }

  const checkEffectNames = columns => {
    const row = get('tbody tr')
    for (const [effect, expected] of [['水', 'ミスト・ウォーターブラスト'], ['足元への刺激', 'レッグティックラー・レッグティクラー'], ['熱風', '熱風・該当なし']]) {
      const index = columns.indexOf(effect)
      get('thead tr:last-child').cells[index].querySelector('.hint-key').click()
      check(Array.from(document.querySelectorAll('#explain dt .status'), el => el.textContent).join(' ') === '対応 非対応 未確認', '用語説明の3区分')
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
    get('thead tr:last-child').cells[columns.indexOf('正面スクリーン比率')].querySelector('.hint-key').click()
    check(!effectNames('#glossary'), '比率の説明に演出名を残さない')
    get('#glossary form button').click()
  }

  // フォームの事前入力値も含め、同じ項目の出典が表示形式で変わらないことを確認する。
  const readProof = button => {
    button.click()
    const box = get('#proof-box')
    check(box.open, button.ariaLabel)
    const links = Array.from(box.querySelectorAll('a'), a => a.href)
    const fields = Array.from(box.children).filter(el => !el.hidden).map(el => el.textContent)
    const result = JSON.stringify([fields, links])
    get('#proof-close').click()
    return result
  }

  const checkCardProofs = row => {
    const proofs = new Map(Array.from(row.querySelectorAll('.proof'), button => [button.ariaLabel, readProof(button)]))
    layout('cards')
    const cardProofs = document.querySelectorAll('#cards article .proof')
    check(cardProofs.length > 0, 'カードの出典ボタン')
    for (const button of cardProofs) {
      check(proofs.get(button.ariaLabel) === readProof(button), 'テーブルとカードの出典・日付・情報提供先が一致 ' + button.ariaLabel)
    }
  }

  const checkProof = (row, columns) => {
    check(row.cells[columns.indexOf('備考')].textContent === '特記事項なし', '個別項目の補足を備考に表示しない')
    row.cells[columns.indexOf('正面スクリーンサイズ')].querySelector('.proof').click()
    check(get('#proofContext').textContent.includes('16.0×8.6 m'), '画型別の寸法はサイズの補足に表示')
    check(!get('#proofContext').textContent.includes('車いす'), '異なる項目の説明を表示しない')
    get('#proof-close').click()
    row.cells[columns.indexOf('側面スクリーン方式')].querySelector('.proof').click()
    check(get('#proof-box .effect-names').hidden, '側面の出典に演出名を残さない')
    check(get('#proofLinks a') && get('#proof-date time') && !get('#proof-box').textContent.includes('投影面の形状'), '側面の方式の出典と日付を表示し、形状は表示しない')
    get('#proof-close').click()
    row.cells[columns.indexOf('正面スクリーン比率')].querySelector('.proof').click()
    check(get('#proof-date .verified-mark') && get('#proof-date .proof-confirmation').textContent.includes('寸法から比率を算出'), '算出した比率の確認方法を表示')
    check(get('#proof-extra').hidden, '演出以外では共通演出を表示しない')
    check(get('#proof-box').open && get('#proofLinks a') && get('#proof-date time'), '出典と日付')
    get('#proof-close').click()
  }

  const checkFixedColumn = () => {
    const grid = get('#grid')
    const row = Array.from(get('tbody').rows).find(tr => tr.offsetWidth)
    const [venue, group] = row.cells
    const start = venue.getBoundingClientRect().left
    const groupStart = group.getBoundingClientRect().left
    grid.scrollLeft = 80
    check(grid.scrollLeft > 0 && venue.getBoundingClientRect().left === start, '横スクロールしても劇場列を固定')
    check(group.getBoundingClientRect().left < groupStart && group.getBoundingClientRect().left === get('thead tr:last-child th:nth-child(2)').getBoundingClientRect().left, 'グループ列は見出しと一緒にスクロール')
    grid.scrollLeft = 0
  }

  const checkReport = row => {
    const entries = new URL(get('#proof-correction').href).searchParams
    check(!get('#proof-information') && entries.get('entry.1484164672') === '座席数', '座席数は訂正フォームに直接案内')
    check(entries.get('entry.466080836') === 'USシネマつくば' && entries.get('entry.1312907020') === 'ADMIX' && entries.get('entry.1594034207') === 'ScreenX', '劇場とスクリーンの引き継ぎ')
    check(entries.get('entry.192872499') === row.cells[4].querySelector('.cell-value').textContent + '席', '訂正前の座席数')
    get('#proof-close').click()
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
      if (display === 'cards' && !get('#quick-filters').open) get('#field-toggle').click()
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
      const format = get(display === 'cards' ? '#field-filters .filter:nth-child(4)' : 'thead th:nth-child(6) .column-filter')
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
      const hint = get(display === 'cards' ? '#cards .card-top .hint-key' : 'thead th:nth-child(6) .hint-key')
      check(hint.getClientRects().length, '上映方式の説明ボタンを表示')
      hint.click()
      check(get('#explain').textContent.includes('Dolby Vision+Atmos'), 'Dolbyの2方式を説明')
      get('#glossary form button').click()
      get('button[data-view="base"]').click()
    }
  }

  const layout = value => get(`#layout-switch [data-layout="${value}"]`).click()
  check(!get('#q'), '全体検索を表示しない')
  checkLiveFilters(layout)
  checkFormatHelp(layout)
  const compare = get('#compareFilm')
  compare.value = '1.85'
  compare.dispatchEvent(new Event('change'))
  layout('table')
  const hasColumn = name => Array.from(get('thead tr:last-child').cells).some(cell =>
    cell.textContent.includes(name) && cell.getClientRects().length > 0)
  const checkGroups = expected => {
    const groups = Array.from(get('thead .column-groups').cells)
    check(groups.map(cell => cell.textContent).join(' ') === expected, '列グループ ' + expected)
    const visible = Array.from(get('thead tr:last-child').cells).filter(cell => cell.getClientRects().length)
    const names = visible.map(cell => cell.textContent)
    check(groups[0].colSpan === 3 && names.slice(0, 3).join(' ') === '劇場 グループ 都道府県', '劇場情報の3列と列順')
    check(groups[1].colSpan === 5 && names.slice(3, 8).join(' ') === 'スクリーン 座席数 上映方式 映像方式 音響', 'スクリーン情報の5列と列順')
    check(groups[2].colSpan === 3, '正面スクリーンの3列を常に表示')
    check(groups.at(-1).colSpan === 1 && visible.at(-1).textContent === '備考', '補足情報の直下は備考のみ')
    const starts = visible.filter(cell => globalThis.getComputedStyle(cell).borderLeftWidth === '1px')
    check(starts.length === groups.length - 1 && starts.every((cell, i) =>
      cell.getBoundingClientRect().left === groups[i + 1].getBoundingClientRect().left), '上下のグループ境界が一致')
    check(groups.reduce((sum, cell) => sum + cell.colSpan, 0) === visible.length, 'グループの列数と表示列数が一致')
  }
  const checkProjection = () => {
    get('thead .column-filter[aria-label^="映像方式"]').click()
    for (const label of ['2K', '4K', 'レーザー']) {
      const shortcut = Array.from(get('#projection-choices').children).find(item => item.textContent === label)
      check(!shortcut.hidden, label + 'の一括選択')
      shortcut.click()
      const selected = Array.from(document.querySelectorAll('#list input:checked'), box => box.value)
      check(selected.length > 0 && selected.every(value => value.includes(label)), label + 'の絞り込み候補')
      const results = Array.from(document.querySelectorAll('#grid tbody tr'), row => row.cells[6].textContent)
      check(results.length > 0 && results.every(value => value.includes(label)), label + 'の一覧')
    }
    get('#remove-filter').click()
  }
  checkProjection()
  const allGroups = '劇場情報 スクリーン情報 正面スクリーン 側面スクリーン 4D演出 補足情報'
  checkGroups(allGroups)
  check(hasColumn('映像方式') && hasColumn('音響'), 'すべてで音響と映像方式を表示')
  check(hasColumn('備考') && hasColumn('熱風') && hasColumn('側面スクリーン方式'), 'すべてで側面と演出を初期表示')
  layout('cards')
  check(get('#cards .card-video + .card-audio').getClientRects().length, 'すべてのカードで対象スクリーンの映像方式を表示')
  const notes = get('#cards .card-notes')
  check(notes.querySelector('h3').textContent === '備考', '備考の見出しを表示')
  check(!notes.closest('details'), '備考は折り畳まない')
  const noteText = notes.querySelector('.cell-value')
  check(noteText.textContent.trim(), '備考に本文がある')
  check(noteText.getClientRects().length > 0, 'カードの初期表示で備考の本文を表示')
  notes.querySelector('.proof').click()
  check(get('#proofTitle').textContent.includes('備考'), '備考の出典を開ける')
  get('#proof-close').click()
  const videoFilter = get('#field-filters .filter:nth-child(5)')
  check(videoFilter.getClientRects().length > 0 && videoFilter.textContent === '映像方式' && get('#fx-filters .filter').getClientRects().length > 0, 'すべてで映像方式と演出を絞り込める')
  check(get('#cards .card-effects').getClientRects().length, 'すべてのカードで4D演出を表示')
  layout('table')
  check(get('thead tr:last-child th:first-child').textContent === '劇場', '先頭列は劇場')
  get('thead th:nth-child(2) .column-filter').click()
  check(get('#list').textContent.includes('USシネマ'), 'グループ名を選択肢に表示')
  check(!get('#list img'), 'グループの選択肢に画像を表示しない')
  get('#panel-close').click()
  get('thead th:nth-child(9) .column-filter').click()
  const choices = Array.from(document.querySelectorAll('#list label'), label => label.textContent)
  check(choices.every((value, i) => !value.startsWith('未確認') || i === choices.length - 1), '未確認はフィルターの末尾')
  get('#panel-close').click()
  get('button[data-view="fx"]').click()
  checkFixedColumn()
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 4D演出 補足情報')
  get('thead th:nth-child(6) .column-filter').click()
  get('#clear').click()
  get('#list input[value="MX4D"]').click()
  check(!hasColumn('雨'), 'MX4Dでは対象外の演出列を非表示')
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 4D演出 補足情報')
  get('#remove-filter').click()
  check(hasColumn('雨'), '絞り込み解除で演出列を再表示')
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 4D演出 補足情報')
  const effects = '雨 嵐 煙 雪 水 熱風 フラッシュ 香り バブル 耳・首元への風 足元への刺激 背中への刺激'
  const columns = Array.from(get('thead tr:last-child').cells, cell => cell.textContent)
  check(columns.slice(columns.indexOf('雨'), columns.indexOf('備考')).join(' ') === effects, '4D演出の12列')
  check(Array.from(get('#fx-filters').children, item => item.textContent).join(' ') === effects, '4D演出のフィルター')
  const paths = new Set()
  for (const filter of get('#fx-filters').children) {
    const name = filter.textContent
    const header = get('thead tr:last-child').cells[columns.indexOf(name)].querySelector('.column-filter')
    const icon = filter.querySelector('.effect-icon')
    const path = icon.querySelector('path').getAttribute('d')
    check(path.startsWith('M') && !paths.has(path), name + 'に固有の線画')
    paths.add(path)
    check(icon.getAttribute('aria-hidden') === 'true' && !icon.textContent, name + 'の装飾を読み上げない')
    check(icon.isEqualNode(header.querySelector('.effect-icon')), name + 'のフィルターと列のアイコンが一致')
    check(header.getAttribute('aria-label') === name + 'で絞り込み', name + 'の読み上げに重複がない')
  }
  check(hasColumn('熱風') && hasColumn('背中への刺激'), '4D演出の列')
  checkEffectNames(columns)
  checkEffectSources(get('tbody tr').cells[columns.indexOf('雨')].querySelector('.proof'))
  checkEffectStatus('tbody')
  const [comparison] = tables
  const [comparisonNames, commonNames] = tables.map(table => table.map(row => row[0]).join(' '))
  check(comparisonNames === effects, 'ヘルプの比較表と一覧の演出名が一致')
  check(commonNames === '風 顔への風 座面への刺激 振動', 'ヘルプに共通演出の4項目を表示')
  for (const [name, cj, mx] of comparison) {
    get('thead tr:last-child').cells[columns.indexOf(name)].querySelector('.hint-key').click()
    check(effectNames('#glossary').replace('該当なし', '-') === cj + '・' + mx, name + 'の方式別の呼び名がヘルプと一致')
    get('#glossary form button').click()
  }
  check(document.querySelectorAll('thead .seat-term br').length === 3, '座席演出の見出しは2行で表示')
  layout('cards')
  checkEffectSources(get('#cards .effects-grid .proof'))
  checkEffectStatus('#cards')
  const grid = get('#cards .effects-grid')
  const fields = Array.from(grid.children)
  check(fields.some(item => item.querySelector('.needs-info')), '未確認の演出を含むカードで確認')
  check(fields.every(item => item.offsetWidth === fields[0].offsetWidth && item.scrollWidth <= item.clientWidth), '未確認も含め全演出を同じ列幅に収める')
  const seatTerms = Array.from(get('#cards .effects-grid').querySelectorAll('.seat-term'), term => term.textContent)
  check(seatTerms.join(' ') === '耳・首元への風 足元への刺激 背中への刺激', 'カードでも部位と刺激の種類を表示')
  layout('table')
  get('button[data-view="dolby"]').click()
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 補足情報')
  layout('cards')
  for (const selector of ['.card-audio', '.card-video']) {
    check(get('#cards ' + selector).getClientRects().length, 'Dolbyのカードでも音響と映像方式を表示')
  }
  for (const label of ['音響', '映像方式']) {
    check(Array.from(get('#field-filters').children).some(item => item.textContent === label && item.getClientRects().length > 0), 'Dolbyでも' + label + 'で絞り込める')
  }
  layout('table')
  get('button[data-view="imax"]').click()
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 補足情報')
  check(hasColumn('音響') && hasColumn('映像方式'), 'IMAXの音響と映像方式')
  get('button[data-view="sx"]').click()
  checkGroups('劇場情報 スクリーン情報 正面スクリーン 側面スクリーン 補足情報')
  check(hasColumn('側面スクリーン方式') && hasColumn('スクリーン面数') && hasColumn('側面スクリーン角度') && !columns.includes('側面スクリーン形状'), '側面の比較項目は方式・面数・角度のみ')
  selectTheater('グランドシネマサンシャイン池袋')
  get('#grid .proof[aria-label*="スクリーン面数"]').click()
  check(get('#proof-date .owner-mark'), 'グランドシネマサンシャイン池袋の面数に運営者確認を表示')
  check(get('#proofContext').textContent.includes('非常口'), '面数の補足に非常口の切り欠きを表示')
  get('#proof-close').click()
  selectTheater('T・ジョイ蘇我')
  check(!get('#grid :is(.verified-mark, .owner-mark)'), '表に確認マークを表示しない')
  get('#grid .proof[aria-label^="T・ジョイ蘇我"][aria-label*="側面スクリーン角度"]').click()
  check(get('#proof-date .owner-mark'), '出典に運営者確認マークを表示')
  check(get('#proof-date .proof-confirmation').textContent === 'スクエラ運営者が確認済み', '運営者確認の説明を表示')
  get('#proof-close').click()
  layout('cards')
  check(!get('#cards :is(.verified-mark, .owner-mark)'), 'カードに確認マークを表示しない')
  layout('table')
  selectTheater('USシネマつくば')
  const rows = document.querySelectorAll('#grid tbody tr')
  check(rows.length === 1 && rows[0].textContent.includes('ADMIX'), 'ScreenXでの劇場検索')
  check(get('#count').textContent === '1館・1スクリーン', '劇場検索後の件数')
  const room = rows[0].cells[3].querySelector('.screen-link')
  check(room.querySelector('.room-name').textContent === 'ADMIX' && room.textContent === room.title, '施設案内の表示名と読み上げ用の説明')
  checkProof(rows[0], columns)
  rows[0].cells[4].querySelector('.proof').click()
  check(get('#proofContext').textContent.includes('車いす'), '車いすスペースは座席数の補足に表示')
  checkReport(rows[0])
  checkCardProofs(rows[0])
  check(document.querySelectorAll('#cards article').length === 1 && get('#cards').textContent.includes('ADMIX'), 'カードへの切り替え')
  check(get('#cards .card-sides h3').textContent === '側面スクリーン', 'カードの側面見出し')
  check(get('#cards').querySelectorAll('.card-side').length === 3, '側面のカード項目は3つ')
  check(!get('#field-filters').textContent.includes('側面スクリーン形状'), 'フィルターから形状を除外')
  check(get('#cards .compat-value').textContent.endsWith('%'), 'カードに作品との相性をパーセントで表示')
  check(!get('#cards .card-notes'), '備考がないカードには備考欄を表示しない')
  get('#cards .proof[aria-label*="正面スクリーンサイズ"]').click()
  check(get('#proofContext').textContent.includes('16.0×8.6 m'), 'カードからも寸法の補足を表示')
  get('#proof-close').click()
  layout('table')
  get('button[data-view="fx"]').click()
  selectTheater('パルナ稲敷')
  const palna = get('tbody tr')
  const guide = palna.querySelector('.screen-link')
  check(guide.href === 'https://uscinemas.jp/category/palnalnashiki/', '施設案内のリンク先は対象館のトップ')
  check(guide.title.includes('劇場案内'), '施設案内の開き方を表示')
  palna.cells[4].querySelector('.proof').click()
  check(get('#seat-access a').href === guide.href, '座席数の出典からも対象館のトップを開く')
  check(get('#seat-access a').textContent.includes('劇場案内'), '座席数の出典でも同じ手順を案内')
  get('#proof-close').click()
}

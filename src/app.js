import { classifySource } from './sources.js'
import { addRatioOptions, enableBackdropClose, drawRatios, ratioPercent, unusedArea } from './shared.js'

/**
 * 出典のラベルとURLから発信元と資料の種類を読み取る。
 * @param {string[]} source - 資料名とURLの組
 * @returns {object} 出典の表示情報
 */
function sourceInfo (source) {
  const [label, href] = source
  const info = classifySource(label, href)
  const { host, path, kind } = info
  let topic = label
  if (label === '公式') {
    const siteName = path.includes('screenx') ? '公式サイト・ScreenXの紹介' : '公式サイト・施設案内'
    topic = kind === '公式発表' ? '公式発表・導入情報' : siteName
  } else if (label === '資料')topic = host === 'cinema.ne.jp' ? '4DX全国一覧' : 'スクリーン情報'
  else if (label === '一覧' && host === 'ja.wikipedia.org')topic = '一覧・' + decodeURIComponent(path.split('/').pop())
  else if (label === '更新' || label === '更新情報')topic = label + '・熱風の対応状況'
  else if (label === '全国比較' || label === '関東比較')topic = label + '・ScreenX'
  else if (label === '館別設備・音響・公式寸法')topic = '館別設備・座席数・寸法・音響'
  else if (label === '公式施設案内・寸法')topic = '施設案内・座席数・寸法'
  else if (label === '座席・寸法')topic = label + '（4DX）'
  else if (label === '公式・音響')topic = kind === '公式発表' ? '音響設備の導入発表' : '施設案内・音響設備'
  else if (label === '座席' && kind === '劇場公式')topic = '施設案内・座席数'
  else if (label === '音響' && kind === '劇場公式')topic = '施設案内・音響設備'
  else if (label === '公式演出一覧')topic = '公式演出一覧・劇場ごとの違い'
  else if (label === '公式効果表')topic = '公式効果表・4DXの対応演出'
  if (label.startsWith('公式導入資料\u{3000}'))topic = label.replace('公式導入資料\u{3000}イオンエンターテイメント「4DX」導入発表', '公式導入資料・4DX')
  if (label.startsWith('公式・音響\u{3000}'))topic = '施設紹介・音響設備'
  if (label.startsWith('公式寸法・音響\u{3000}'))topic = '施設案内・スクリーン寸法と音響'
  if (label.startsWith('公式寸法\u{3000}'))topic = '施設案内・スクリーン寸法'
  if (label.startsWith('公式4DX機能\u{3000}'))topic = '公式4DX機能・対応演出'
  if (label.startsWith('座席\u{3000}'))topic = '座席数・施設案内'
  if (label.startsWith('共通演出案内\u{3000}'))topic = '共通演出案内・4DX'
  if (label === '座席' && host === 'funtadelei4dx.exblog.jp')topic = '座席・4DX設備の比較'
  if (path.endsWith('.pdf') && !topic.includes('PDF'))topic += '（PDF）'
  return { label, href, ...info, topic }
}

const sourceLabels = { official: '公式', media: 'メディア', personal: '個人', other: 'その他' }
const norm = x => x.normalize('NFKC').replaceAll('✅', '対応').replaceAll('❌', '非対応').toLowerCase().trim()
const hasSides = format => format === 'ScreenX' || format === 'ULTRA 4DX'
const is4D = format => ['4DX', 'ULTRA 4DX', 'MX4D'].includes(format)

/**
 * 幅をそろえてスクリーンの形を描く。
 * @param {number} ratio - スクリーンの比率
 * @returns {string} 輪郭を表すSVGパス
 */
function screenDiagram (ratio) {
  const width = 82; const height = width / ratio
  return 'M15 ' + (33 - height / 2) + 'h' + width + 'v' + height + 'H15Z'
}

/**
 * 正面スクリーンとの相性を比率別に示す。
 * @param {number[]} screen - 正面スクリーンの各比率
 * @param {number} film - 作品の比率
 * @returns {string} 相性欄のHTML
 */
export function projectionStats (screen, film) {
  if (screen.length === 0) return '<div class="compat-item unknown">未確認</div>'
  return screen.map(s => {
    const label = screen.length > 1 ? '<span class="ratio-name">' + s.toFixed(2) + ':1 の場合</span>' : ''
    const score = film
      ? `<span class="compat-score"><span class="fit-label">相性</span><span class="compat-value">${ratioPercent(unusedArea(s, film), true)}</span></span>`
      : '<span class="fit-label">上映イメージ</span>'
    const open = `<button type="button" class="fit-open" aria-haspopup="dialog" aria-controls="fit-dialog" value="${s}" aria-label="見え方（正面 ${s.toFixed(2)}:1）"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="15" rx="2"/><path d="M6 4v15M18 4v15"/></svg>見え方</button>`
    return '<div class="compat-item' + (film === s ? ' exact' : '') + '">' + label + score + open + '</div>'
  }).join('')
}

/**
 * 一覧を初期化する。
 * @returns {{dispose: () => void, resume: () => void}} ページの破棄と再表示の処理
 */
export function mountComparison () {
  const $ = id => document.getElementById(id); const panel = $('panel'); const find = $('find')
  const viewGrid = $('grid')
  const lifetime = new AbortController()
  // 相性列の挿入と列の並べ替え後も元のデータと同じ列番号で見出しとセルを参照する。
  const headerCells = Array.from(document.querySelector('thead tr').cells)
  const headers = headerCells.map(th => th.textContent)
  const venueIndex = headers.indexOf('劇場'); const prefIndex = headers.indexOf('都道府県')
  const formatIndex = headers.indexOf('上映方式')
  const formatBadges = new Map()
  const groupIndex = headers.indexOf('グループ')
  const notesIndex = headers.indexOf('備考')
  const audioIndex = headers.indexOf('音響'); const videoIndex = headers.indexOf('映像方式')
  const sideTypeIndex = headers.indexOf('側面スクリーン方式')
  const screenFacesIndex = headers.indexOf('スクリーン面数')
  const sideAngleIndex = headers.indexOf('側面スクリーン角度')
  const sideColumns = [sideTypeIndex, screenFacesIndex, sideAngleIndex]
  const layoutPaths = {
    '3面': { 直角: 'M24 55V11H88V55 M40 11A16 16 0 0 1 24 27 M72 11A16 16 0 0 0 88 27', 鈍角: 'M10 55L30 11H82L102 55 M46 11A16 16 0 0 1 23.38 25.57 M66 11A16 16 0 0 0 88.62 25.57' },
    '5面': { 直角: 'M12 55V30L32 11H80L100 30V55', 鈍角: 'M6 55L19 27L39 11H73L93 27L106 55' }
  }
  const firstEffect = headers.indexOf('雨')
  const isEffect = i => i >= firstEffect && i < audioIndex
  const effectColumns = headers.slice(firstEffect, audioIndex).map((name, k) => [firstEffect + k, name])
  const fields = [venueIndex, groupIndex, prefIndex, formatIndex, videoIndex, audioIndex, 6, ...sideColumns].map(i => [i, headers[i]]).concat(effectColumns)
  const mxNames = { 風: 'ウインド', 煙: 'フォグ', 水: 'ウォーターブラスト', フラッシュ: 'ストロボ', 香り: 'セント', 顔への風: 'エアーブラスト', 座面への刺激: 'シートポッパー', 振動: 'ランブラー', 耳・首元への風: 'ネックティクラー', 足元への刺激: 'レッグティクラー', 背中への刺激: 'バックポーカー' }
  // Keep format exclusions distinct from venue records, even though both filter as なし.
  const isExcludedByFormat = (format, i) => format === 'MX4D' && isEffect(i) && !Object.hasOwn(mxNames, headers[i])
  const seatEffects = {
    耳・首元への風: {
      name: 'サイドエアー（エアーショット）',
      description: '4DXでは頬や耳元を空気がかすめ、MX4Dでは首元に風が当たります。熱を伴う演出は「熱風」で比較できます。',
      cj: '頬や耳元を空気がかすめます。',
      mx: '首元に風を当てます。'
    },
    足元への刺激: {
      name: 'レッグティックラー',
      description: '脚の周りで何かが動いたり、触れたりする感覚です。',
      cj: '足元に刺激を与えます。',
      mx: '脚に何かが触れる感覚を作ります。'
    },
    背中への刺激: {
      name: 'バックシェイカー／バックティックラー',
      description: '4DXでは背もたれからの振動や打撃、MX4Dでは背中をつつく刺激を指します。',
      cj: '背もたれからの振動や打撃を含みます。',
      mx: '背中をつつきます。'
    }
  }
  const isSeatEffect = i => Object.hasOwn(seatEffects, headers[i])
  /**
   * 座席演出の見出しを部位と刺激の種類に分ける。
   * @param {string} label - 演出の共通名
   * @returns {globalThis.HTMLSpanElement} 見出し
   */
  function seatTerm (label) {
    const term = document.createElement('span')
    term.className = 'head-term seat-term'
    const split = label.indexOf('への')
    term.append(label.slice(0, split), document.createElement('br'), label.slice(split))
    return term
  }
  /**
   * 列とカードで演出名とアイコンをまとめ、説明ボタンとは別に配置する。
   * @param {number} i - 演出の列番号
   * @returns {globalThis.HTMLSpanElement} アイコン付きの見出し
   */
  function effectHeading (i) {
    const name = headers[i]
    const label = document.createElement('span')
    label.className = 'effect-heading'
    label.append(effectIcon(name), isSeatEffect(i) ? seatTerm(name) : name)
    return label
  }
  const glossary = $('glossary'); const tip = $('brief-tip')
  const definitions = {
    [formatIndex]: ['「Dolby Cinema」では、Dolby Visionの映像とDolby Atmosの立体音響を組み合わせた2つの上映方式を比較できます。', [
      ['Dolby Cinema', '客席や内装など、劇場の設計にもドルビーの仕様があります。'],
      ['Dolby Vision+Atmos', '劇場が独自に設計したシアターに両技術を導入します。三郷の「BESTIA」もこの方式です。']
    ]],
    6: ['正面スクリーンの幅と高さの比率です。IMAXは設備が対応する最大上映比率を示すため、スクリーンの実寸比とは異なる場合があります。長方形は横幅をそろえて形を比較したもので、実際の大きさは「正面スクリーンサイズ」で確認できます。', [
      ['ビスタ（FLAT）', '約1.85:1。シネスコより縦方向に余裕があります。', screenDiagram(1.85)],
      ['シネスコ', '約2.39:1。ビスタより横長です。', screenDiagram(2.39)],
      ['その他の比率', '数値は高さを1としたときの幅です。'],
      ['1.43:1', 'IMAXレーザー／GTテクノロジーで上映できる最大の画角です。対応作品では1.90:1より上下に映像が広がります。', screenDiagram(1.43)],
      ['1.90:1', 'IMAXレーザーとIMAXデジタルシアターで上映できる最大の画角です。GTでも上映できます。', screenDiagram(1.9)]
    ], '「作品の比率」を指定すると、作品全体を映した場合の映像を青、黒帯を黒で示します。'],
    7: ['正面のスクリーンを幅 × 高さの順にメートルで表示しています。左右の投影面は含みません。概算や範囲しか分からない場合は「未確認」と表示します。', [
      ['幅 × 高さ', '例えば 16.0×8.6 は幅16.0 m、高さ8.6 mです。作品によって実際に映像が出る範囲は変わります。']
    ]],
    [sideTypeIndex]: ['左右の投影面の素材で分けたスクエラ独自の分類です。投影機の世代や明るさは表しません。', [
      ['新型', '左右の投影面に専用のスクリーン素材を使う方式です。'],
      ['旧型', '左右の壁面に直接映像を投影する方式です。'],
      ['未確認', '側面の設備を特定できないか、資料によって判定が分かれています。']
    ], '導入年や「PLF」という名称だけでは判定できません。各館の出典アイコンから判定の根拠と投影面の形状を確認できます。'],
    [screenFacesIndex]: ['正面を含め、向きの異なる投影面を数えます。', [
      ['3面', '正面と左右各1面です。'],
      ['5面', '正面と左右各2面です。左右それぞれに斜めの面と客席に沿う面があります。'],
      ['未確認', '投影面の数を確認できません。']
    ], '左右が各1枚の素材でも、途中で向きが変わる場合は各2面と数えます。'],
    [sideAngleIndex]: ['正面と客席側の左右の面がつくる角度です。5面の場合は正面を延長した線を基準にします。', [
      ['直角', '約90°。左右の間隔は客席後方までほぼ一定です。'],
      ['鈍角', '90°より大きく、客席後方ほど左右の間隔が広がります。'],
      ['未確認', '客席側の左右の面の向きを確認できません。']
    ], '面数と角度の両方が分かるときは、角度の横に上から見た配置図を表示します。図の上が正面です。'],
    [videoIndex]: ['正面用の映写機の仕様です。実際の上映素材の解像度は作品や上映回によって異なります。', [
      ['2K・4K', '映写機の解像度です。4K対応の設備でも2Kの素材を上映することがあります。'],
      ['キセノン・レーザー・RGBレーザー', '映写機の光源です。RGBレーザーは赤・緑・青のレーザーを使います。'],
      ['IMAXレーザー／GTテクノロジー', '2台の4Kレーザー映写機を使い、最大1.43:1に対応します。'],
      ['IMAXレーザー', '4Kレーザー映写機を使い、最大1.90:1に対応します。'],
      ['IMAXデジタルシアター', '2Kのデジタル映写機を使い、最大1.90:1に対応します。'],
      ['Dolby Vision', '明るい部分と暗い部分の差や、豊かな色彩を表現する映像技術です。']]],
    [audioIndex]: ['各スクリーンに導入されている音響設備や対応方式です。作品・上映回によって、実際に使われる方式は変わります。', [
      ['5.1ch・7.1ch', '数字は音声のチャンネル構成です。「.1」は低音効果用です。6chは資料の表記をそのまま掲載しています。'],
      ['Dolby Atmos', '音の位置や移動を、頭上を含む立体的な空間で表現します。'],
      ['SAION・HDCS', '劇場独自の音響システム名です。'],
      ['SR・SRD・SRD-EX・DTS', '施設資料に記載された音声方式です。現在の上映チャンネル数はこの表記だけでは分かりません。']
    ]]
  }
  const effects = {
    ...Object.fromEntries(Object.entries(seatEffects).map(([name, seat]) => [name, seat.description])),
    雨: '上から水滴が降り、雨に打たれる感覚を再現します。',
    嵐: '強い風と水を組み合わせて、暴風雨を表現します。',
    煙: 'スクリーン付近などに煙を出し、霧や爆発を表現します。',
    雪: '雪のような粒が客席に舞い降ります。',
    水: '顔や体に水しぶきがかかります。上から降る水滴は「雨」で比較できます。',
    熱風: '温かい風で炎や爆発の熱を表現します。',
    フラッシュ: '強い光を瞬間的に点滅させ、雷や閃光を表現します。',
    香り: '場面に合わせて香りを放ちます。',
    バブル: '客席にシャボン玉を飛ばします。'
  }
  const effectStatuses = { あり: '対応', なし: '非対応', 未確認: '未確認', 共通: '未確認', 休止情報: '未確認' }
  const effectStyles = { 対応: 'positive', 非対応: 'negative', 未確認: 'neutral' }
  const effectReasons = {
    共通: '上映方式や系列の案内には記載がありますが、この劇場での対応は確認できていません。',
    休止情報: '過去に休止の報告があり、その後の再開を確認できていません。',
    未確認: 'この劇場での対応は確認できていません。',
  }
  const effectDefinitions = [
    ['対応', 'この劇場にある演出です。'],
    ['非対応', '上映方式自体にない演出も含みます。'],
    ['未確認', 'この劇場での対応を確認できていません。出典アイコンから理由を確認できます。'],
  ]
  for (let i = firstEffect; i < audioIndex; i++) {
    definitions[i] = [effects[headers[i]], effectDefinitions, '演出の有無や強さは作品や設備の稼働状況によって異なります。']
  }
  const icons = $('list-icons').content
  const effectIcons = new Map(Array.from(icons.querySelectorAll('.effect-icon'), icon => [icon.dataset.effect, icon]))
  const effectIcon = name => effectIcons.get(name).cloneNode(true)
  const hintIcon = icons.querySelector('.hint-icon')
  /**
   * 列の用語説明を開くボタンを作る。
   * @param {number} i - 列番号
   * @returns {globalThis.HTMLButtonElement} 説明ボタン
   */
  function hintKey (i) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hint-key'
    b.setAttribute('aria-label', headers[i] + 'の説明'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'glossary')
    b.append(hintIcon.cloneNode(true))
    b.addEventListener('click', () => openDefinition(i)); return b
  }
  /**
   * 正面の比率やスクリーン配置を表す図を作る。
   * @param {number} i - 列番号
   * @param {string} d - SVGのパス
   * @param {boolean} [isCompact] - 小さな図を使うか
   * @returns {string} SVGのマークアップ
   */
  function diagramSvg (i, d, isCompact = false) {
    const isPlan = i === sideAngleIndex
    const normalStroke = isPlan ? 3.2 : 2
    const compactStroke = isPlan ? 5 : 3
    const stroke = isCompact ? compactStroke : normalStroke
    let extra = ''
    if (isPlan)extra = '<path d="M56 49V26m-8 8 8-8 8 8" stroke-width="' + (isCompact ? 3.6 : 2) + '" fill="none"/>'
    return '<svg viewBox="0 0 112 66" aria-hidden="true" stroke="currentColor" stroke-width="' + stroke + '" stroke-linejoin="round" stroke-linecap="round"><path d="' + d + '" fill="currentColor" fill-opacity="' + (isPlan ? 0 : 0.2) + '"/>' + extra + '</svg>'
  }
  /**
   * 4Dの共通項目に対応する国内の劇場案内での呼び名を並べる。
   * @param {globalThis.HTMLDialogElement} dialog - 説明または出典ダイアログ
   * @param {number} i - 列番号
   */
  function showEffectNames (dialog, i) {
    const box = dialog.querySelector('.effect-names')
    box.hidden = !isEffect(i)
    if (box.hidden) return
    const name = headers[i]
    const [cj, mx] = box.querySelectorAll('dd')
    cj.textContent = seatEffects[name]?.name ?? (name === '水' ? 'ミスト' : name)
    mx.textContent = mxNames[name] ?? '該当なし'
  }
  /**
   * 列に対応する用語の一覧と図を表示する。
   * @param {number} i - 列番号
   */
  function openDefinition (i) {
    hideTip(); closePanel(false)
    const [lead, items, foot] = definitions[i]
    $('glossTitle').textContent = (isEffect(i) ? '4D演出\u{3000}' : '') + headers[i]
    const html = items.map(([name, desc, d]) => {
      const diagram = d ? diagramSvg(i, d) : ''
      const term = isEffect(i) ? statusLabel(i, name).outerHTML : '<span>' + name + '</span>'
      return '<div class="def' + (d ? ' illustrated' : '') + '"><dt>' + diagram + term + '</dt><dd>' + desc + '</dd></div>'
    }).join('')
    $('explain').innerHTML = '<p>' + lead + '</p><dl>' + html + '</dl>' + (foot ? '<p class="foot">' + foot + '</p>' : '')
    showEffectNames(glossary, i)
    glossary.showModal(); glossary.scrollTop = 0
  }
  enableBackdropClose(glossary)
  /**
   * セルの値に対応する短い説明を選ぶ。
   * @param {number} i - 列番号
   * @param {string} v - 候補の値
   * @returns {string} 読み上げとヒントに使う説明
   */
  function brief (i, v) {
    if (isEffect(i)) return headers[i] + '\u{3000}' + v + '。' + effects[headers[i]]
    if (v === '未確認') return headers[i] + 'は未確認です。情報アイコンから調査内容の確認や情報提供ができます。'
    if (i === audioIndex && v === 'SAION -SR EDITION-') return '109シネマズプレミアム新宿の音響システムです。'
    const term = i === videoIndex ? v.split('（', 1)[0] : v
    const def = definitions[i][1].find(([label]) => label === term || label.split('・').includes(term))
    if (def && (i === screenFacesIndex || i === sideAngleIndex)) return definitions[i][0] + ' ' + def[1]
    if (def) return def[1]
    if (i === 6) return definitions[6][1][2][1]
    if (i === 7) return definitions[7][0]
    if (i === audioIndex && v === '6ch') return 'チャンネル数が6と公表されています。音の配置は資料の表記だけでは分かりません。'
    if (i === audioIndex) return v.split('／').length > 1 ? '複数の対応方式を「／」で区切っています。上映回ごとの音響は劇場でご確認ください。' : definitions[audioIndex][0]
    return definitions[i][0]
  }
  const tips = new Map()
  /**
   * 同じ説明を共有する要素とボタンを関連付ける。
   * @param {globalThis.HTMLElement} btn - ヒントの対象
   * @param {number} i - 列番号
   * @param {string} v - 候補の値
   */
  function describe (btn, i, v) {
    if (!Object.hasOwn(definitions, i)) return
    btn.removeAttribute('title')
    const msg = brief(i, v)
    if (!tips.has(msg)) {
      const el = document.createElement('span'); el.id = 'definition-' + tips.size; el.hidden = true; el.textContent = msg; el.setAttribute('role', 'tooltip')
      tips.set(msg, el); viewGrid.after(el)
    }
    btn.dataset.brief = tips.get(msg).id; btn.setAttribute('aria-describedby', btn.dataset.brief)
  }
  let pointing; let delay
  /** 表示予約を解除し、ヒントを閉じる。 */
  function hideTip () { clearTimeout(delay); tip.hidden = true; pointing = undefined }
  /**
   * ボタンの位置を確認してヒントの表示を予約する。
   * @param {globalThis.HTMLElement} btn - ヒントの対象
   */
  function scheduleTip (btn) {
    if (pointing === btn && !tip.hidden) { clearTimeout(delay); return }
    hideTip(); pointing = btn
    delay = setTimeout(() => {
      if (!btn.isConnected || btn.getClientRects().length === 0 || document.querySelector('dialog[open]')) return hideTip()
      const r = btn.getBoundingClientRect()
      tip.textContent = $(btn.dataset.brief).textContent; tip.hidden = false
      tip.style.left = Math.max(6, Math.min(globalThis.innerWidth - tip.offsetWidth - 6, (r.left + r.right - tip.offsetWidth) / 2)) + 'px'
      tip.style.top = (r.top >= tip.offsetHeight + 9 ? r.top - tip.offsetHeight - 5 : r.bottom + 5) + 'px'
    }, 300)
  }
  /**
   * ボタンからヒントへの移動中は表示を維持する。
   * @param {Event} [e] - ポインターの移動イベント
   */
  function leaveTip (e) {
    if (pointing?.contains(e.relatedTarget) || tip.contains(e.relatedTarget)) return
    clearTimeout(delay); delay = setTimeout(hideTip, 140)
  }
  viewGrid.addEventListener('pointerover', e => { const b = e.target.closest('[data-brief]'); if (b && e.pointerType !== 'touch')scheduleTip(b) })
  viewGrid.addEventListener('pointerout', e => { if (e.target.closest('[data-brief]'))leaveTip(e) })
  viewGrid.addEventListener('focusin', e => { if (e.target.matches('[data-brief]:focus-visible'))scheduleTip(e.target) })
  viewGrid.addEventListener('focusout', hideTip)
  tip.addEventListener('pointerenter', () => clearTimeout(delay)); tip.addEventListener('pointerleave', leaveTip)
  document.addEventListener('keydown', e => { if (e.key === 'Escape')hideTip() }, { signal: lifetime.signal })
  document.addEventListener('scroll', hideTip, { capture: true, signal: lifetime.signal }); window.addEventListener('resize', hideTip, { signal: lifetime.signal })
  document.addEventListener('pointerdown', hideTip, { capture: true, signal: lifetime.signal })
  /** 用語説明のある列の見出しを整える。 */
  function addHeaderHints () {
    for (const [i, th] of headerCells.entries()) {
      if (!Object.hasOwn(definitions, i)) continue
      if (isEffect(i))th.replaceChildren(effectHeading(i))
      if (isExcludedByFormat('MX4D', i))th.dataset.excluded = ''
      th.append(hintKey(i))
    }
  }
  /**
   * @param {number} i - 列番号
   * @returns {string} グループ名と重なる部分を省いた見出し
   */
  function shortHeading (i) {
    return headers[i].replace(/^(?:正面|側面)?スクリーン/u, '')
  }
  for (const i of [6, 7, ...sideColumns]) {
    const prefix = document.createElement('span')
    prefix.className = 'visually-hidden'
    prefix.textContent = headers[i].slice(0, -shortHeading(i).length)
    headerCells[i].replaceChildren(prefix, shortHeading(i))
  }
  addHeaderHints()

  // 県旗や土地をイメージした配色。値は色相と背景の濃さの補正値。
  const prefColors = new Map([
    ['北海道', [195, 2]], // 雪と氷
    ['青森県', [356, 4]], ['岩手県', [168, 3]], ['宮城県', [148, 1]],
    ['秋田県', [44, 2]], ['山形県', [347, 4]], ['福島県', [327, 2]],
    ['茨城県', [229, 3]], ['栃木県', [98, 3]], ['群馬県', [275, 2]],
    ['埼玉県', [0, 3]], ['千葉県', [215, 3]], ['東京都', [136, 3]], ['神奈川県', [189, 2]],
    ['新潟県', [339, 1]], ['富山県', [202, 2]], ['石川県', [41, 4]],
    ['福井県', [218, 1]], ['山梨県', [285, 3]], ['長野県', [25, 2]],
    ['岐阜県', [172, 1]], ['静岡県', [88, 4]], ['愛知県', [46, 4]], // お茶・金のしゃちほこ
    ['三重県', [158, 2]], ['滋賀県', [205, 4]], ['京都府', [268, 4]],
    ['大阪府', [226, 4]], ['兵庫県', [191, 4]], ['奈良県', [21, 3]], ['和歌山県', [32, 1]],
    ['鳥取県', [48, 2]], ['島根県', [346, 2]], ['岡山県', [333, 2]],
    ['広島県', [357, 3]], ['山口県', [38, 3]],
    ['徳島県', [235, 4]], ['香川県', [62, 2]], ['愛媛県', [31, 4]], ['高知県', [198, 4]],
    ['福岡県', [344, 3]], ['佐賀県', [125, 2]], ['長崎県', [211, 2]], ['熊本県', [7, 4]],
    ['大分県', [84, 2]], ['宮崎県', [35, 4]], ['鹿児島県', [300, 2]], ['沖縄県', [177, 4]]
  ])
  /**
   * 都道府県に対応する配色を使う。
   * @param {string} name - 表示名
   * @returns {globalThis.Node} バッジまたは地名のテキスト
   */
  function prefectureBadge (name) {
    const palette = prefColors.get(name)
    if (!palette) return document.createTextNode(name)
    const badge = document.createElement('span')
    badge.className = 'pref-badge'
    badge.textContent = name
    badge.style.setProperty('--hue', palette[0])
    badge.style.setProperty('--tone', palette[1] + '%')
    return badge
  }
  /**
   * 項目に応じて比率図、バッジ、テキストを選ぶ。
   * @param {number} i - 列番号
   * @param {string} value - 項目の値
   * @param {string} [faces] - 配置図に使うスクリーン面数
   * @returns {globalThis.Node} 一覧とフィルターの表示要素
   */
  function statusLabel (i, value, faces) {
    if (i === 6) return ratioFigures(value)
    if (i === sideAngleIndex) {
      const path = layoutPaths[faces]?.[value]
      if (!path) return document.createTextNode(value)
      const label = document.createElement('span')
      label.className = 'side-diagram'
      label.innerHTML = diagramSvg(i, path, true)
      label.append(value)
      return label
    }
    if (i === formatIndex && formatBadges.has(value)) return formatBadges.get(value).cloneNode(true)
    if (i === prefIndex) return prefectureBadge(value)
    const key = value
    let style
    if (i === sideTypeIndex) style = ({ 新型: 'positive', 旧型: 'negative', 未確認: 'neutral' })[key]
    else if (isEffect(i)) style = effectStyles[key]
    if (i === videoIndex && value.includes('／GT')) {
      const label = document.createElement('span')
      label.style.textWrap = 'balance'; label.append('IMAXレーザー／', document.createElement('wbr'), value.split('／', 2)[1])
      return label
    }
    if (!style) return document.createTextNode(value)
    const tag = document.createElement('i'); tag.className = 'status ' + style; tag.textContent = value
    return tag
  }
  const visionFormat = 'Dolby Vision+Atmos'
  const isDolby = format => format === 'Dolby Cinema' || format === visionFormat
  const body = viewGrid.querySelector('tbody')
  const rowElements = [...body.rows, ...$('deferred-rows').content.querySelectorAll('tr')]
  const rows = rowElements.map(el => {
    const dataCells = Array.from(el.cells)
    const cells = dataCells.map((cell, i) => i === 3 ? cell.querySelector('.room-name').textContent : cell.dataset.value ?? cell.textContent)
    for (const [i] of effectColumns) {
      const cell = dataCells[i]
      if (cells[i] === '-') {
        if (!isExcludedByFormat(cells[formatIndex], i)) continue
        cell.classList.remove('na')
        cell.dataset.excluded = ''
        cells[i] = '非対応'
      } else {
        // 調査区分は出典と訂正フォームに残し、表示と絞り込みには同じ3区分を使う。
        cell.dataset.evidence = cells[i]
        cells[i] = effectStatuses[cells[i]]
      }
    }
    const format = cells[formatIndex]
    if (!formatBadges.has(format))formatBadges.set(format, el.cells[formatIndex].querySelector('strong'))
    if (isDolby(format))el.dataset.dolby = ''
    const screenId = el.cells[venueIndex].querySelector('.theater').href + '|' + cells[3]
    const descriptions = JSON.parse(el.dataset.descriptions || '{}')
    return { el, cells, dataCells, screenId, descriptions, seats: Number(cells[5]) }
  })
  // Googleフォームの事前入力用ID。質問を作り直した場合は対応するIDを更新する。
  const reportEntries = {
    information: { theater: 1222615068, screen: 70689976, format: 1930921636, field: 57076351 },
    correction: { theater: 466080836, screen: 1312907020, format: 1594034207, field: 1484164672, current: 192872499 },
  }

  /**
   * 選んだフォームの事前入力欄だけをURLに含める。
   * @param {string} kind - フォームの種類
   * @param {object} values - スクリーンの掲載情報
   * @returns {string} Googleフォームの回答用URL
   */
  function reportUrl (kind, values) {
    const url = new URL($('proof-reports').dataset[kind])
    url.search = 'usp=pp_url'
    const entries = Object.entries(reportEntries[kind])
    for (const [key, id] of entries) {
      url.searchParams.set('entry.' + id, values[key])
    }
    return url.href
  }

  const proof = $('proof-box')
  /**
   * 出典からは報告先を選び直さず、該当するフォームを直接開く。
   * @param {string[]} cells - スクリーンの掲載情報
   * @param {number} index - 列番号
   * @param {string} value - 訂正前の調査値
   */
  function showProofReports (cells, index, value) {
    let current = value
    if (index === 5)current += '席'
    if (index === 7 && value.includes('×'))current += ' m'
    const item = {
      theater: cells[venueIndex],
      screen: cells[3],
      format: cells[formatIndex],
      field: isEffect(index) ? '4D演出（' + headers[index] + '）' : headers[index],
      current,
    }
    const links = $('proof-reports')
    links.replaceChildren()
    const add = (kind, label) => {
      const link = document.createElement('a')
      link.id = 'proof-' + kind
      link.className = 'proof-report'
      link.href = reportUrl(kind, item)
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = label
      link.setAttribute('aria-label', label + '（Googleフォームを新しいタブで開く）')
      links.append(link)
    }
    if (cells[index] === '未確認' || isIncomplete(index, cells[index]))add('information', '情報提供')
    if (value !== '未確認')add('correction', '誤りを報告')
  }
  $('proof-close').addEventListener('click', () => proof.close())
  const details = $('screen-details')
  // closedby="any" に対応していないブラウザーでも背景クリックで閉じる。
  for (const dialog of [proof, details]) {
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)dialog.close()
    })
  }
  const dateLabels = { checked: '最終確認日', research: '最終調査日', record: '掲載記録日' }
  /**
   * 一覧と同じバッジに確認方法を添える。読み上げには説明文を使う。
   * @param {globalThis.HTMLElement} box - 確認方法の表示先
   * @param {string} selector - 一覧アイコンのセレクター
   * @param {string} label - 確認方法
   */
  function showConfirmation (box, selector, label) {
    const icon = icons.querySelector(selector).cloneNode(true)
    icon.setAttribute('aria-hidden', 'true')
    icon.querySelector('title')?.remove()
    part(box, 'span', 'proof-confirmation').append(icon, label)
  }
  /**
   * 出典ダイアログに確認日、調査日、記録日のいずれかを表示する。
   * @param {globalThis.HTMLElement} box - 日付の表示先
   * @param {string[]} stamp - 日付の種類、年月日、任意の運営者確認フラグ
   * @param {globalThis.DOMStringMap} [data] - 一覧セルの確認情報
   */
  function showFieldDate (box, stamp, data) {
    box.replaceChildren()
    if (!stamp) { box.textContent = '確認日未記録'; return }
    const [kind, iso, confirmation] = stamp; const [y, m, d] = iso.split('-').map(Number)
    const time = document.createElement('time')
    time.dateTime = iso; time.textContent = y + '年' + m + '月' + d + '日'
    const isOfficial = data?.verified !== undefined
    if (isOfficial) {
      const label = data.fromSize === undefined ? '公式資料で確認済み' : '公式確認済みの寸法から比率を算出'
      showConfirmation(box, '.verified-mark', label)
    }
    if (confirmation === 'owner')showConfirmation(box, '.owner-mark', 'スクエラ運営者が確認済み')
    box.append(confirmation === 'owner' && kind === 'checked' ? '資料の確認日' : dateLabels[kind], time)
    const hint = document.createElement('small')
    const pendingText = kind === 'research' ? '個別に調べた日の記録です。' : 'この項目の確認日は未記録です。'
    hint.textContent = kind === 'checked' ? '掲載内容を資料と照合' : pendingText
    if (!isOfficial && (confirmation !== 'owner' || kind !== 'checked'))box.append(hint)
  }
  /**
   * 資料の種類と発信元を示すリンクを作る。
   * @param {object} s - 資料の表示情報
   * @returns {globalThis.HTMLAnchorElement} 出典へのリンク
   */
  function sourceLink (s) {
    const a = document.createElement('a')
    a.dataset.label = s.label; a.href = s.href; a.target = '_blank'; a.rel = 'noopener noreferrer'
    a.title = s.publisher + '（' + s.host + '）'
    for (const [cls, text] of [['topic', s.topic], ['kind', sourceLabels[s.category]], ['publisher', s.publisher]]) {
      const span = document.createElement('span')
      span.className = cls
      span.textContent = text
      if (cls === 'kind') {
        span.classList.add('source-kind')
        span.dataset.category = s.category
      }
      a.append(span)
    }
    const arrow = document.createElement('span'); arrow.className = 'out'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗'
    a.append(arrow)
    return a
  }
  /**
   * スクリーンと座席数の項目で劇場公式の案内を表示する。
   * @param {object} r - 表示するスクリーンの行
   * @param {number} i - 列番号
   */
  function showSeatAccess (r, i) {
    const box = $('seat-access')
    box.replaceChildren()
    box.hidden = true
    if (i !== 3 && i !== 5) return
    const screen = r.el.cells[3].querySelector('a.screen-link')
    const seat = r.el.cells[3].querySelector('a.seatmap')
    const schedule = r.el.dataset.schedule
    /**
     * 公式案内を別タブで開くリンクを追加する。
     * @param {string} url - 公式ページのURL
     * @param {string} label - 表示名
     * @param {boolean} [isSecondary] - 補助リンクか
     */
    function addLink (url, label, isSecondary = false) {
      const link = document.createElement('a')
      link.href = url; link.textContent = label; link.target = '_blank'; link.rel = 'noopener noreferrer'
      if (isSecondary)link.className = 'secondary-map'
      box.append(link)
    }
    const isTheaterTop = r.cells[groupIndex] === 'USシネマ' && screen.href === r.el.querySelector('a.theater').href
    addLink(screen.href, isTheaterTop ? '劇場トップを開いて「劇場案内」を選択' : '劇場公式の施設案内を見る')
    if (seat)addLink(seat.href, '劇場公式の座席表を見る')
    if (schedule) {
      addLink(schedule, '公式の上映スケジュールを開く', true)
      if (!seat) {
        const hint = document.createElement('p')
        hint.textContent = '販売中の上映回を選ぶと、座席を確認できる場合があります。'
        if (r.cells[groupIndex] === 'USシネマ')hint.textContent += '座席選択の前に個人情報の入力が必要な場合があります。'
        box.append(hint)
      }
    }
    if (r.el.dataset.cinefav) {
      addLink(r.el.dataset.cinefav, 'シネファボの座席口コミページを開く', true)
      box.lastElementChild.classList.add('cinefavPage')
    }
    box.hidden = !box.childElementCount
  }
  /**
   * 側面の方式を開いたときだけ、投影面の形状とその調査資料を補足する。
   * @param {string | undefined} data - 形状の調査記録
   * @param {object[]} refs - スクリーンの出典一覧
   */
  function showShape (data, refs) {
    $('proof-shape').hidden = !data
    if (!data) return
    const shape = JSON.parse(data)
    $('shape-title').textContent = '投影面の形状\u{3000}' + shape.value
    $('shape-description').textContent = shape.description || ''
    showFieldDate($('shape-date'), shape.stamp)
    $('shape-links').replaceChildren(...shape.citations.map(index => sourceLink(refs[index])))
  }
  /**
   * 指定した親要素に子要素を追加する。
   * @param {globalThis.HTMLElement} parent - 追加先
   * @param {string} tag - タグ名
   * @param {string} [className] - CSSクラス
   * @param {string} [text] - 表示テキスト
   * @returns {globalThis.HTMLElement} 追加した要素
   */
  function part (parent, tag, className, text) {
    const node = document.createElement(tag)
    if (className)node.className = className
    if (text)node.textContent = text
    parent.append(node)
    return node
  }
  /**
   * 比較列のない4D演出にも、劇場ごとの判定と出典を表示する。
   * @param {string | undefined} data - 共通演出の調査記録
   * @param {object[]} refs - スクリーンの出典一覧
   */
  function showExtraEffects (data, refs) {
    const box = $('proof-extra')
    box.open = false
    box.hidden = !data
    const list = box.querySelector('div')
    list.replaceChildren()
    if (!data) return
    for (const effect of JSON.parse(data)) {
      const section = part(list, 'section')
      part(section, 'h3', '', effect.label + '\u{3000}' + effectStatuses[effect.value])
      const detail = effect.description || effectReasons[effect.value]
      if (detail) part(section, 'p', '', detail)
      showFieldDate(part(section, 'p', 'field-date'), effect.stamp)
      part(section, 'div', 'refs').append(...effect.citations.map(index => sourceLink(refs[index])))
    }
  }
  /**
   * 対象セルの資料と確認日、情報提供先を表示する。
   * @param {object} r - 表示するスクリーンの行
   * @param {number} i - 列番号
   */
  function showProof (r, i) {
    hideTip(); closePanel(false)
    const v = r.cells[i]; const col = i === 5 ? '座席数' : headers[i]
    const room = r.cells[3]; const place = r.cells[venueIndex] + ' ／ ' + (/^\d+$/.test(room) ? 'スクリーン' + room : room)
    const cell = r.dataCells[i]
    const evidence = cell.dataset.evidence ?? v
    const isMissing = evidence === '未確認'
    showProofReports(r.cells, i, evidence)
    $('proofPlace').textContent = place
    $('proofTitle').textContent = col + '\u{3000}' + v + (i === 7 && v.includes('×') ? ' m' : '')
    if (Object.hasOwn(cell.dataset, 'excluded')) $('proof-date').textContent = '上映方式による判定'
    else showFieldDate($('proof-date'), JSON.parse(r.el.dataset.dates || '{}')[i], cell.dataset)
    showEffectNames(proof, i)
    showSeatAccess(r, i)
    const description = r.descriptions[i]
    let context = i === 3 ? '座席数\u{3000}' + r.cells[5] : ''
    if (i === 6 && r.cells[7].includes('×')) {
      context = '正面スクリーンサイズ\u{3000}' + r.cells[7] + ' m'
      if (!description && ['4DX', 'MX4D'].includes(r.cells[4]))context += '。掲載寸法の幅と高さから比率を計算しています。'
    }
    if (i === 7)context = '正面スクリーン比率\u{3000}' + r.cells[6]
    if (i === videoIndex)context = brief(videoIndex, v)
    if (r.cells[4] === 'IMAX') {
      if (i === 6)context = r.cells[videoIndex] + 'で上映できる最大の画角です。スクリーンの実寸比とは異なる場合があります。実際の映像の比率は作品やシーンによって変わります。'
      else if (i === 7) {
        context = r.cells[6] === '1.43:1' ? '劇場の公表値です。幅 × 高さをメートルで示しています。' : '比較資料に基づく参考値です。改装などにより現状と異なる場合があります。'
      }
    }
    if (i === 6 && !isMissing && isDolby(r.cells[4]))context += r.cells[7] === '未確認' ? '劇場別の比較記事に基づく分類です。' : '。公式の寸法から比率を計算しています。'
    const isFromSize = Object.hasOwn(cell.dataset, 'fromSize')
    if (isFromSize)context = '公式資料の正面スクリーンサイズ（' + r.cells[7] + ' m）の幅を高さで割って比率を算出しました。'
    if (i === audioIndex)context = '設備の対応状況です。実際の音響は作品や上映回によって異なります。'
    if (Object.hasOwn(cell.dataset, 'excluded'))context = 'MX4Dの演出一覧に「' + headers[i] + '」がないため、非対応としています。'
    else if (isEffect(i)) {
      const seat = seatEffects[headers[i]]
      const detail = seat?.[r.cells[4] === 'MX4D' ? 'mx' : 'cj'] ?? effects[headers[i]]
      const reason = effectReasons[evidence] ?? (v === '非対応' ? 'この劇場では非対応です。' : '実際の演出は作品や設備の状態によって変わります。')
      context = detail + ' ' + reason
    } else if (v === '未確認')context = 'この項目は確認できていません。以下はスクリーン全体の参考資料です。'
    const conflict = JSON.parse(r.el.dataset.conflicts || '[]').includes(i)
    if (conflict)context = '資料によって判定が分かれています。'
    if (i === 4 && r.cells[4] === visionFormat)context = 'Dolby Cinemaでは劇場の設計にもドルビーの仕様があります。Dolby Vision+Atmosでは劇場側が設計したシアターに両技術を導入します。'
    if (description && context && !isMissing && (i === 6 || i === 7)) context += (context.endsWith('。') ? '' : '。') + description
    else if (description) context = description
    $('proofContext').textContent = context
    const refs = JSON.parse(r.el.dataset.refs).map(value => sourceInfo(value))
    if (Object.hasOwn(cell.dataset, 'verified')) {
      const source = refs[cell.dataset.verified]
      source.topic = (isFromSize ? '比率の算出に使った公式寸法｜' : '掲載値を確認した資料｜') + source.topic
    }
    const chosen = (JSON.parse(r.el.dataset.citations)[i] || []).map(index => refs[index])
    if (conflict && i === sideTypeIndex) {
      for (const source of chosen) {
        if (['全国比較', '関東比較'].includes(source.label))source.topic = source.label + '（' + (source.label === '全国比較' ? '新型' : '旧型') + 'と記載）'
      }
    }
    const official = refs.slice(0, Number(r.el.dataset.common)).filter(s => s.isOfficial)
    const rest = chosen.length > 0 ? official.filter(s => chosen.every(c => c.href !== s.href)) : []
    const isSurvey = i === screenFacesIndex || i === sideAngleIndex || ['Dolby Cinema', 'IMAX', 'MX4D'].includes(r.cells[4]) || isSeatEffect(i)
    let heading = col + 'の出典'
    if (conflict) heading = '調査した資料（判定の相違あり）'
    else if (isMissing && (isSurvey || chosen.length > 0)) heading = '調査した資料'
    else if (chosen.length === 0) heading = 'スクリーンの参考資料'
    else if (evidence === '共通') heading = '方式・系列の共通案内'
    $('proofHeading').textContent = heading
    $('proofLinks').replaceChildren(...(chosen.length > 0 ? chosen : official).map(value => sourceLink(value)))
    showShape(i === sideTypeIndex ? r.el.dataset.shape : undefined, refs)
    showExtraEffects(isEffect(i) ? r.el.dataset.extra : undefined, refs)
    $('proofMore').open = false; $('proofMore').hidden = rest.length === 0
    $('moreLinks').replaceChildren(...rest.map(value => sourceLink(value)))
    proof.showModal(); proof.scrollTop = 0
  }
  const requestStatuses = new Set(['未確認', 'デジタル（詳細不明）'])
  /**
   * 追加情報を募る項目か判定する。
   * @param {number} index - 列番号
   * @param {string} value - 項目の値
   * @returns {boolean} 情報提供の対象なら真
   */
  function isIncomplete (index, value) {
    return index === videoIndex ? value.includes('未確認') : index >= 6 && index <= audioIndex && requestStatuses.has(value)
  }
  details.addEventListener('close', () => {
    if (!details.open)details.querySelector('article')?.remove()
  })
  /**
   * 行内のリンクやボタンの操作を妨げず、同じカードを一覧と詳細で共有する。
   * @param {object} r - 表示するスクリーンの行
   */
  function addDetailsTrigger (r) {
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'open-details'
    trigger.textContent = '詳細'
    trigger.setAttribute('aria-label', r.cells[venueIndex] + '（' + r.cells[3] + '）の詳細')
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.setAttribute('aria-controls', details.id)
    r.el.cells[venueIndex].prepend(trigger)
    r.el.addEventListener('click', event => {
      if (event.target !== trigger && (event.target.closest('a,button') || !globalThis.getSelection().isCollapsed)) return
      hideTip()
      trigger.focus({ preventScroll: true })
      r.card ??= makeCard(r)
      details.append(r.card)
      details.showModal()
      details.scrollTop = 0
    })
  }
  const sourceIcon = icons.querySelector('.source-icon')
  /**
   * 出典や図形はその行を初めて表示するときに組み立てる。
   * @param {object} r - スクリーンの行
   */
  function prepareRow (r) {
    if (r.prepared) return
    r.prepared = true
    const { el, cells } = r
    addDetailsTrigger(r)
    el.cells[prefIndex].replaceChildren(prefectureBadge(cells[prefIndex]))
    for (let i = sideTypeIndex; i < audioIndex; i++)el.cells[i].replaceChildren(statusLabel(i, cells[i], cells[screenFacesIndex]))
    for (let i = 3; i < headers.length; i++) {
      const cell = r.el.cells[i]; const v = r.cells[i]
      if (i === formatIndex || v === '-' || (i === notesIndex && v === '—') || cell.querySelector('a')) continue
      const fact = document.createElement('span'); const value = document.createElement('span')
      fact.className = 'fact'; value.className = 'cell-value'
      value.append(...cell.childNodes)
      if (i === 7 && v.includes('×'))value.append(' m')
      if (i === 7 && v.includes('／')) {
        value.classList.add('dual-size')
        value.replaceChildren(...value.textContent.split('／').map((part, n) => {
          const size = document.createElement('span'); size.textContent = (n ? '／' : '') + part; return size
        }))
      }
      describe(value, i, v)
      addProofButton({ r, i, cell, value, fact, v })
    }
    r.fitCell = el.insertCell(7)
    r.fitCell.className = 'fit-col'
    renderCompatibility(r)
    const ratio = el.cells[6].querySelector('.cell-value')
    if (ratio)ratio.replaceChildren(ratioFigures(cells[6]))
    r.dataCells[5].after(r.dataCells[formatIndex], r.dataCells[videoIndex], r.dataCells[audioIndex])
    if (cells[3].length > 7)el.cells[3].querySelector('.screen-link').classList.add('long-room')
    if (!el.dataset.cinefav) return
    const a = document.createElement('a')
    a.href = el.dataset.cinefav; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'review-link'
    a.title = 'シネファボで' + cells[venueIndex] + '（' + cells[3] + '）の座席口コミページを開く（別タブ）'
    a.setAttribute('aria-label', a.title)
    const icon = icons.querySelector('.review-mark').cloneNode(true)
    icon.alt = 'シネファボ'
    a.append(icon)
    el.cells[3].querySelector('.room-links').append(a)
  }

  /**
   * 値と出典ボタンをひとまとまりにする。
   * @param {object} parts - 行、列番号と表示要素
   */
  function addProofButton (parts) {
    const { r, i, cell, value, fact, v } = parts
    const b = document.createElement('button'); const isPending = isIncomplete(i, v)
    b.type = 'button'; b.className = isPending ? 'proof needs-info' : 'proof'
    const info = Object.hasOwn(cell.dataset, 'excluded') ? '上映方式による判定と出典' : '出典・確認日'
    b.title = isPending ? '出典・確認日と情報提供' : info + 'を見る'
    b.setAttribute('aria-controls', 'proof-box'); b.setAttribute('aria-haspopup', 'dialog')
    b.setAttribute('aria-label', r.cells[venueIndex] + '（' + r.cells[3] + '）' + headers[i] + 'の' + info + (isPending ? '・情報提供' : ''))
    if (value.dataset.brief)b.setAttribute('aria-describedby', value.dataset.brief)
    b.append(sourceIcon.cloneNode(true))
    b.addEventListener('click', () => showProof(r, i))
    fact.append(value)
    if (Object.hasOwn(cell.dataset, 'verified'))fact.append(icons.querySelector('.verified-mark').cloneNode(true))
    else if (Object.hasOwn(cell.dataset, 'ownerChecked'))fact.append(icons.querySelector('.owner-mark').cloneNode(true))
    fact.append(b); cell.append(fact)
  }
  const compactScreen = globalThis.matchMedia('(max-width: 700px)')
  const quickFilters = $('quick-filters')
  let hasToggledFilters = false
  $('field-toggle').addEventListener('click', () => { hasToggledFilters = true })
  let savedLayout
  try { savedLayout = localStorage.getItem('screenx-layout') } catch {}
  if (!['table', 'cards'].includes(savedLayout))savedLayout = undefined
  /**
   * テーブルの値やリンクを利用してカードを組み立てる。
   * @param {object} r - 表示するスクリーンの行
   * @returns {globalThis.HTMLElement} 1スクリーンのカード
   */
  function makeCard (r) {
    const card = document.createElement('article')
    // Reuse the table's links, status symbols, and source information.
    /**
     * テーブルのリンクや出典ボタンをカードの項目に引き継ぐ。
     * @param {globalThis.HTMLElement} parent - 追加先
     * @param {number} i - 列番号
     * @param {string} label - 表示名
     * @param {string} [extra] - 追加するCSSクラス
     */
    function field (parent, i, label, extra = '') {
      const cell = r.dataCells[i]; const link = cell.querySelector('a.screen-link')
      const item = link ? link.cloneNode(false) : document.createElement('div')
      item.classList.add('card-field')
      if (extra)item.classList.add(extra)
      if (Object.hasOwn(cell.dataset, 'excluded'))item.classList.add('format-excluded')
      if (label) {
        if (Object.hasOwn(definitions, i)) {
          item.classList.add('with-key')
          const term = hintKey(i)
          term.classList.add('card-label')
          term.prepend(isEffect(i) ? effectHeading(i) : label)
          item.append(term)
        } else part(item, 'span', 'card-label', label)
      }
      const value = part(item, 'span', 'card-value'); const fact = cell.querySelector('.fact')
      if (fact) {
        const copy = fact.cloneNode(true)
        copy.querySelector('.proof').addEventListener('click', () => showProof(r, i))
        value.append(copy)
      } else {
        const { childNodes } = link || cell
        for (const child of childNodes) if (!child.classList?.contains('compat'))value.append(child.cloneNode(true))
      }
      if (i === formatIndex && isDolby(r.cells[i]))item.append(hintKey(i))
      parent.append(item)
    }
    const top = part(card, 'div', 'card-top')
    const location = part(top, 'span', 'card-location')
    location.append(r.cells[groupIndex], prefectureBadge(r.cells[prefIndex]))
    field(top, formatIndex)
    const venue = r.el.cells[venueIndex].querySelector('.venue-links').cloneNode(true)
    venue.querySelector('.theater').classList.replace('theater', 'card-theater')
    part(card, 'h2').append(venue)
    const meta = part(card, 'div', 'card-meta')
    const room = part(meta, 'div', 'room-links')
    field(room, 3, 'スクリーン')
    const roomLinks = r.el.cells[3].querySelectorAll('.seatmap,.review-link')
    for (const link of roomLinks)room.append(link.cloneNode(true))
    field(meta, 5, '座席数')
    field(card, videoIndex, headers[videoIndex], 'card-video')
    field(card, audioIndex, '音響', 'card-audio')
    const front = part(card, 'section', 'card-group')
    part(front, 'h3', '', '正面スクリーン')
    field(front, 6, '比率')
    front.append(r.fitCell.querySelector('.compat').cloneNode(true))
    field(front, 7, 'サイズ')
    if (r.cells[sideTypeIndex] !== '-') {
      const side = part(card, 'section', 'card-group card-sides')
      part(side, 'h3', '', '側面スクリーン')
      for (const i of sideColumns)field(side, i, shortHeading(i), 'card-side')
    }
    if (is4D(r.cells[4])) {
      const effects = part(card, 'section', 'card-group card-effects')
      part(effects, 'h3', '', r.cells[4] + 'の演出')
      const list = part(effects, 'div', 'effects-grid')
      for (const [i, name] of effectColumns) if (r.cells[i] !== '-')field(list, i, name)
    }
    if (!['-', '—', ''].includes(r.cells[notesIndex])) {
      const note = part(card, 'section', 'card-group card-notes')
      part(note, 'h3', '', '備考')
      field(note, notesIndex)
    }
    return card
  }
  const pageSize = Number(viewGrid.dataset.pageSize)
  const paging = { matches: [], limit: 0, observer: undefined }

  /** レイアウトに合わせて末尾を監視し、次のまとまりを表示する。 */
  function observeEnd () {
    const isCards = viewGrid.dataset.layout === 'cards'
    const last = (isCards ? $('card-list') : body).lastElementChild
    if (!last) return
    const next = new globalThis.IntersectionObserver(entries => {
      if (paging.observer !== next || entries.every(entry => !entry.isIntersecting)) return
      const start = paging.limit
      paging.limit += pageSize
      syncRows(start)
    }, { root: isCards ? undefined : viewGrid, rootMargin: '0px 0px 480px' })
    paging.observer = next
    next.observe(last)
  }
  lifetime.signal.addEventListener('abort', () => {
    paging.observer?.disconnect()
    hideTip()
    for (const el of tips.values())el.remove()
  })

  /**
   * 検索後も同じ並びで残る行やカードは、DOMから外さずに使い続ける。
   * @param {globalThis.Element} parent - 表本体またはカード一覧
   * @param {globalThis.Element[]} elements - 次に表示する順の要素
   */
  function reconcileRows (parent, elements) {
    const keep = new Set(elements)
    for (const child of parent.querySelectorAll(':scope > *')) {
      if (!keep.has(child))child.remove()
    }
    let next = parent.firstElementChild
    for (const element of elements) {
      if (next === element)next = next.nextElementSibling
      else if (next)next.before(element)
      else parent.append(element)
    }
  }

  /**
   * 絞り込み、並び順、表示形式を共通の検索結果から反映する。
   * @param {number} [start] - 既に描画している件数。追加時は新しい分だけを末尾に連結する。
   */
  function syncRows (start = 0) {
    paging.observer?.disconnect()
    paging.observer = undefined
    const isCards = viewGrid.dataset.layout === 'cards'
    // カードは1件が縦に長いため、最初の描画を少なくする。
    if (!start)paging.limit = isCards ? 8 : pageSize
    const visible = paging.matches.slice(start, paging.limit)
    for (const r of visible)prepareRow(r)

    const parent = isCards ? $('card-list') : body
    const elements = visible.map(r => {
      if (!isCards) return r.el
      r.card ??= makeCard(r)
      return r.card
    })
    if (start)parent.append(...elements)
    else reconcileRows(parent, elements)
    if (paging.matches.length > paging.limit)observeEnd()
  }
  /**
   * 画面幅とユーザーの選択からテーブルとカードを切り替える。
   * @param {boolean} [isInitial] - 初回表示か
   */
  function applyLayout (isInitial = false) {
    const layout = savedLayout || (compactScreen.matches ? 'cards' : 'table')
    if (!hasToggledFilters) {
      if (compactScreen.matches && quickFilters.open && !quickFilters.hidden)closePanel(false)
      quickFilters.open = !compactScreen.matches
    }
    if (!isInitial && viewGrid.dataset.layout === layout) return
    if (details.open)details.close()
    closePanel(false); viewGrid.dataset.layout = layout
    quickFilters.hidden = layout !== 'cards'
    viewGrid.tabIndex = layout === 'table' ? 0 : -1
    for (const b of document.querySelectorAll('#layout-switch button')) {
      const isOn = b.dataset.layout === layout
      b.classList.toggle('active', isOn); b.setAttribute('aria-pressed', String(isOn))
    }
    if (layout === 'table')$('card-list').replaceChildren()
    else body.replaceChildren()
    if (!isInitial)syncRows()
  }
  for (const b of document.querySelectorAll('#layout-switch button')) {
    b.addEventListener('click', () => {
      savedLayout = b.dataset.layout
      try { localStorage.setItem('screenx-layout', savedLayout) } catch {}
      applyLayout()
    })
  }
  compactScreen.addEventListener('change', () => { if (viewGrid.isConnected)applyLayout() }, { signal: lifetime.signal })
  const state = new Map(); const buttons = new Map(); const options = new Map()
  let current; let panelSelection; let panelOptions
  /**
   * フィルターを操作するボタンを作る。
   * @param {string} [text] - 表示テキスト
   * @param {(event: globalThis.MouseEvent) => void} run - クリック時の処理
   * @returns {globalThis.HTMLButtonElement} 操作ボタン
   */
  function button (text, run) { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', run); return b }
  /**
   * 音響のように複数選べる値を分割する。
   * @param {object} r - 表示するスクリーンの行
   * @param {number} i - 列番号
   * @returns {string[]} 行が持つ選択肢
   */
  function choices (r, i) { return i === audioIndex ? r.cells[i].split('／') : [r.cells[i]] }
  /**
   * 現在の上映方式の表示対象か調べる。
   * @param {object} r - 表示するスクリーンの行
   * @returns {boolean} 対象のスクリーンなら真
   */
  function isInMode (r) {
    const mode = viewGrid.dataset.mode; const format = r.cells[4]
    if (mode === 'sx') return hasSides(format)
    if (mode === 'fx') return is4D(format)
    if (mode === 'imax') return format === 'IMAX'
    if (mode === 'dolby') return isDolby(format)
    return true
  }
  /**
   * 上映方式と選択中のフィルターを照合する。
   * @param {object} r - 表示するスクリーンの行
   * @param {number} [exclude] - 集計から除く列番号
   * @returns {boolean} すべての条件に一致すれば真
   */
  function isMatch (r, exclude) {
    if (!isInMode(r)) return false
    for (const [i, selected] of state) {
      if (i !== exclude && choices(r, i).every(v => !selected.has(v))) return false
    }
    return true
  }
  const unknownRatio = $('unknown-ratio')
  unknownRatio.addEventListener('click', () => {
    const values = new Set(state.get(6))
    if (values.has('未確認'))values.delete('未確認'); else values.add('未確認')
    if (values.size === options.get(6).length)state.delete(6)
    else state.set(6, values)
    update()
    if (unknownRatio.hidden) {
      if (quickFilters.hidden)headerButtons.get(6).focus()
      else if (quickFilters.open) { buttons.get(6).focus() } else { $('field-toggle').focus() }
    }
  })
  /** 表示中の4D方式に合わせて演出の列を切り替える。 */
  function updateEffectColumns () {
    const selected = state.get(4)
    const mx = !selected || selected.has('MX4D')
    const cj = !selected || selected.has('4DX') || selected.has('ULTRA 4DX')
    const family = mx ? 'mx' : 'cj'
    viewGrid.dataset.family = mx === cj ? 'both' : family
    for (const [i, name] of effectColumns) {
      const active = (mx && Object.hasOwn(mxNames, name)) || cj
      buttons.get(i).hidden = !active && !state.has(i)
    }
  }
  /** 現在の条件に合う行を表示し、館数とスクリーン数を集計する。 */
  function updateResults () {
    const sites = new Set(); const screens = new Set()
    const matches = []
    for (const r of displayRows) {
      if (!isMatch(r)) continue
      matches.push(r)
      sites.add(r.cells[venueIndex]); screens.add(r.screenId)
    }
    const count = sites.size + '館・' + screens.size + 'スクリーン'
    if ($('count').textContent !== count)$('count').textContent = count
    $('empty').hidden = screens.size > 0
    // 同じ結果なら、スクロールで追加した分もそのまま残す。
    if (matches.length !== paging.matches.length || matches.some((r, i) => r !== paging.matches[i])) {
      viewGrid.scrollTop = 0
      paging.matches = matches
      syncRows()
    }
    const ratios = state.get(6)
    const unknownCount = ratios?.size ? rows.filter(r => r.cells[6] === '未確認' && isMatch(r, 6)).length : 0
    const included = ratios?.has('未確認')
    unknownRatio.hidden = !unknownCount || (included && ratios.size === 1)
    if (!unknownRatio.hidden)unknownRatio.textContent = '正面比率が未確認の' + unknownCount + '件' + (included ? 'を除く' : 'も表示')
  }
  const filterDetails = $('filter-details')
  const filterSummary = $('filter-summary')
  const conditions = document.createElement('ul')
  conditions.id = 'filter-conditions'
  filterDetails.append(conditions)

  /**
   * 一覧上部から項目を解除し、操作を続けられる位置にフォーカスを戻す。
   * @param {number} [index] - 解除する列番号。省略時は全項目を解除する。
   */
  function removeConditions (index) {
    closePanel(false)
    if (index === undefined)state.clear()
    else state.delete(index)
    update()
    const target = state.size > 0 ? filterSummary : document.querySelector('#views [aria-pressed="true"]')
    target.focus({ preventScroll: true })
  }
  $('reset-filters').addEventListener('click', () => removeConditions())

  /** 表示中の列にかかわらず、結果に適用している条件をすべて表示する。 */
  function updateConditions () {
    $('active-filters').hidden = state.size === 0
    conditions.replaceChildren()
    if (state.size === 0) {
      filterDetails.open = false
      return
    }
    filterSummary.textContent = '絞り込み条件（' + state.size + '項目）'
    for (const [i, selected] of state) {
      const item = part(conditions, 'li')
      const label = part(item, 'div')
      part(label, 'strong', '', headers[i])
      part(label, 'span', '', selected.size > 0 ? [...selected].join('、') : '選択なし（0件）')
      const remove = button('解除', () => removeConditions(i))
      remove.type = 'button'
      remove.setAttribute('aria-label', headers[i] + 'の絞り込みを解除')
      remove.setAttribute('aria-controls', 'grid')
      item.append(remove)
    }
  }

  /** フィルターや上映方式を変更したときに検索結果と操作部品を更新する。 */
  function update () {
    if (viewGrid.dataset.mode === 'fx')updateEffectColumns()
    updateColumnGroups()
    updateResults()
    updateConditions()
    for (const [i, name] of fields) {
      const b = buttons.get(i); const set = state.get(i)
      b.classList.toggle('active', !!set)
      b.lastChild.textContent = name + (set ? ' (' + set.size + ')' : '')
      const head = headerButtons.get(i)
      head.classList.toggle('is-filtered', !!set)
      const description = name + 'で絞り込み' + (set ? '（' + set.size + '件選択中）' : '')
      head.setAttribute('aria-label', description); head.title = description
    }
  }
  /**
   * 表示対象と選択済みの条件からフィルター候補を作る。
   * @param {number} i - 列番号
   * @returns {string[]} 表示する候補
   */
  function filterOptions (i) {
    if (i !== 6 && i !== videoIndex && viewGrid.dataset.mode === 'base') return options.get(i)
    const scope = rows.filter(r => isInMode(r) && ((i !== 6 && i !== videoIndex && !isEffect(i)) ||
    !state.get(4)?.size || state.get(4).has(r.cells[4])))
    const available = new Set(scope.flatMap(r => choices(r, i)))
    return options.get(i).filter(v => available.has(v) || state.get(i)?.has(v))
  }
  const vista = 'ビスタ（FLAT）'; const scopeLabel = 'シネスコ'
  let filmShape
  /**
   * 比率の名称または幅と高さの表記を数値に変換する。
   * @param {string} v - 候補の値
   * @returns {number|undefined} 幅を高さで割った値。判定できない場合は未定義
   */
  function screenRatio (v) {
    if (v === vista) return 1.85
    if (v === scopeLabel) return 2.39
    const parts = v.split(':').map(Number)
    return parts.length === 2 && parts.every(x => Number.isFinite(x) && x > 0) ? parts[0] / parts[1] : undefined
  }

  /**
   * 比率ごとにラベルと縮尺図を作る。
   * @param {string} value - 項目の値
   * @returns {globalThis.Node} 比率図または元のテキスト
   */
  function ratioFigures (value) {
    const parts = value.split('／')
    const ratios = parts.map(value => screenRatio(value))
    if (ratios.some(r => !r)) return document.createTextNode(value)
    const figures = document.createElement('span')
    figures.className = 'ratio-figures'
    parts.forEach((label, i) => {
      if (i) {
        const divider = document.createElement('span')
        divider.className = 'ratio-divider'; divider.textContent = '／'; figures.append(divider)
      }
      const line = document.createElement('span'); const shape = document.createElement('span')
      line.className = 'ratio-line'; shape.className = 'ratio-figure'
      shape.setAttribute('aria-hidden', 'true')
      shape.style.setProperty('--aspect', ratios[i])
      line.append(shape, label); figures.append(line)
    })
    return figures
  }
  const compareFilm = $('compareFilm'); const order = $('screen-order')
  const fitHead = document.createElement('th')
  fitHead.className = 'fit-col'
  fitHead.scope = 'col'
  fitHead.innerHTML = '<span class="fit-score-heading">相性</span><span class="fit-heading">見え方</span>'
  headerCells[6].after(fitHead)
  headerCells[5].after(headerCells[formatIndex], headerCells[videoIndex], headerCells[audioIndex])
  const groupRow = document.querySelector('thead').insertRow(0)
  groupRow.className = 'column-groups'
  /** 上映方式ごとに表示される列数に合わせて上段の見出しを作る。 */
  function updateColumnGroups () {
    const { mode, family } = viewGrid.dataset
    const groups = [['劇場情報', 3], ['スクリーン情報', 5], ['正面スクリーン', 3]]
    const starts = new Set([3, 6, notesIndex])
    if (mode === 'base' || mode === 'sx') {
      starts.add(sideTypeIndex)
      groups.push(['側面スクリーン', sideColumns.length])
    }
    if (mode === 'base' || mode === 'fx') {
      const effects = mode === 'base' ? effectColumns : effectColumns.filter(([i]) => family !== 'mx' || !isExcludedByFormat('MX4D', i))
      starts.add(effects[0][0])
      groups.push(['4D演出', effects.length])
    }
    groups.push(['補足情報', 1])
    for (const [i, cell] of headerCells.entries())cell.classList.toggle('group-start', starts.has(i))
    groupRow.replaceChildren()
    for (const [label, count] of groups) {
      const th = part(groupRow, 'th', '', label)
      th.scope = 'colgroup'
      th.colSpan = count
    }
  }
  const sortColumns = [
    [headerCells[5], 'many', 'few'],
    [fitHead, 'best'],
  ]
  /** 選択した並び順を読み上げ用の列見出しに反映する。 */
  function updateSortHeaders () {
    for (const [th, desc, asc] of sortColumns) {
      th.removeAttribute('aria-sort')
      if (order.value === desc || order.value === asc) {
        th.setAttribute('aria-sort', order.value === desc ? 'descending' : 'ascending')
      }
    }
  }
  const fitDialog = $('fit-dialog')
  const fitFilm = $('fit-film')
  addRatioOptions(fitFilm)
  enableBackdropClose(fitDialog)
  /** 一覧の選択は変更せず、開いているスクリーンの上映イメージだけを更新する。 */
  function renderPreview () {
    const screen = Number(fitDialog.dataset.screen)
    const film = Number(fitFilm.value)
    $('fit-preview').hidden = !film
    const label = '正面 ' + screen.toFixed(2) + ':1'
    $('fit-description').textContent = film ? label + ' ／ 相性 ' + ratioPercent(unusedArea(screen, film), true) : label
    if (!film) return
    // 初めて比較図を描くときにだけ、風景画像を含む SVG 定義を展開する。
    const definitions = $('fit-definitions')
    definitions?.replaceWith(definitions.content)
    drawRatios(film, screen, 'preview-', !$('fit-sides').hidden)
  }
  fitFilm.addEventListener('change', renderPreview)
  viewGrid.addEventListener('click', event => {
    const trigger = event.target.closest('.fit-open')
    if (!trigger) return
    const row = trigger.closest('tr,article')
    $('fit-title').textContent = row.querySelector('.theater,.card-theater').textContent + ' ／ ' + row.querySelector('.room-name').textContent
    const format = rows.find(r => r.el === row || r.card === row).cells[formatIndex]
    $('fit-sides').hidden = !hasSides(format)
    fitDialog.dataset.screen = trigger.value
    fitFilm.value = compareFilm.value
    renderPreview()
    trigger.focus({ preventScroll: true })
    fitDialog.showModal()
    fitDialog.scrollTop = 0
    if (!fitFilm.value)fitFilm.focus()
  })
  addRatioOptions(compareFilm)
  compareFilm.value = ''
  let displayRows = rows
  /**
   * 遅れて表示される行にも、現在選択中の作品比率を反映する。
   * @param {object} r - 比較結果を持つ行
   */
  function renderCompatibility (r) {
    const cell = r.fitCell
    let detail = cell.querySelector('.compat')
    if (!detail) { detail = document.createElement('div'); detail.className = 'compat'; cell.append(detail) }
    detail.innerHTML = r.compatibility
    if (r.card)r.card.querySelector('.compat').innerHTML = r.compatibility
  }

  /** 選択した作品との相性を計算し、テーブルとカードの順序を更新する。 */
  function updateCompatibility () {
    const f = Number(compareFilm.value)
    viewGrid.classList.toggle('show-film', !!f)
    if (f)viewGrid.style.setProperty('--film', f)
    else viewGrid.style.removeProperty('--film')
    if (!f && order.value === 'best')order.value = 'default'
    order.querySelector('[value="best"]').disabled = !f
    prepareCompatibility(f)
    applyOrder()
  }
  /**
   * 未選択時も正面比率が分かるスクリーンには見え方ボタンを用意する。
   * @param {number} f - 作品の比率。未選択は0
   */
  function prepareCompatibility (f) {
    const resultByRatio = new Map()
    for (const r of rows) {
      const key = r.cells[6]
      if (!resultByRatio.has(key)) {
        const ratios = key.split('／').map(value => screenRatio(value)).filter(Boolean)
        const markup = projectionStats(ratios, f)
        const diff = f && ratios.length > 0 ? Math.min(...ratios.map(s => unusedArea(s, f))) : Infinity
        resultByRatio.set(key, { markup, diff })
      }
      const result = resultByRatio.get(key)
      r.difference = result.diff
      r.compatibility = result.markup
      if (r.prepared)renderCompatibility(r)
    }
  }
  /**
   * 未確認を末尾に置くため、並べ替え方向にかかわらず小さい値を先にする。
   * @param {object} row - スクリーンの行
   * @returns {number} 並べ替え用の値
   */
  function sortValue (row) {
    if (order.value === 'best') return row.difference
    if (!row.seats) return Infinity
    return order.value === 'many' ? -row.seats : row.seats
  }
  /** 同率なら元の順序を保ち、絞り込み・ページ分割前の全行を並べ替える。 */
  function applyOrder () {
    updateSortHeaders()
    const sorted = order.value === 'default' ? rows : rows.toSorted((a, b) => sortValue(a) - sortValue(b))
    displayRows = sorted
    update()
    viewGrid.scrollTop = 0
  }
  compareFilm.addEventListener('change', updateCompatibility)
  order.addEventListener('change', applyOrder)
  // 一括選択の候補はビスタ（1.85）とシネスコ（2.39）の2種類。
  /**
   * ビスタとシネスコのうち余白が少ない側を判定し、同率なら両方に含める。
   * @param {string} v - 候補の値
   * @param {number} shape - 一括選択の基準となる比率
   * @returns {boolean} 一括選択に含める場合は真
   */
  function isFilmMatch (v, shape) {
    const ratio = screenRatio(v)
    if (!ratio) return false
    return unusedArea(ratio, shape) <= unusedArea(ratio, shape < 2 ? 2.39 : 1.85) + 1e-10
  }
  /**
   * 作品の比率に対して余白が生じる位置と割合を説明する。
   * @param {string} v - 候補の値
   * @returns {string} 比率の補足文
   */
  function ratioNote (v) {
    const ratio = screenRatio(v)
    if (!filmShape || !ratio || v === vista || v === scopeLabel) return ''
    if (ratio === filmShape) return '作品と同じ比率'
    return (ratio > filmShape ? '左右' : '上下') + 'に各約' + (50 * unusedArea(ratio, filmShape)).toFixed(1) + '％の余白'
  }
  /**
   * 作品の比率に合うフィルター候補を一括選択する。
   * @param {number} shape - 一括選択の基準となる比率
   */
  function pickFilm (shape) {
    filmShape = shape
    $('ratio-help').textContent = (shape < 2 ? 'ビスタ作品（1.85:1）' : 'シネスコ作品（2.39:1）') + 'の上映を想定。' + (panelOptions.some(v => v.includes(':')) ? '中間の比率は作品全体を映したときに余白が少ないほうに含めます。' : '') + '選択はすぐに反映されます。'
    replaceSelection(panelOptions.filter(v => isFilmMatch(v, shape)))
  }
  for (const b of $('film-choices').querySelectorAll('button'))b.addEventListener('click', () => pickFilm(Number(b.dataset.shape)))
  /** 選択数と候補の総数を表示する。 */
  function summary () { $('selected').textContent = panelSelection.size + ' / ' + panelOptions.length + ' 選択' }
  /** フィルター候補ごとに該当件数を数え、チェックボックスを描画する。 */
  function render () {
    const list = $('list'); list.replaceChildren(); const counts = new Map()
    for (const r of rows) {
      if (isMatch(r, current)) {
        for (const v of choices(r, current)) {
          if (!counts.has(v))counts.set(v, new Set())
          counts.get(v).add(r.screenId)
        }
      }
    }
    const keyword = norm(find.value)
    const matches = panelOptions.filter(value => keyword === '対応' && isEffect(current) ? value === keyword : norm(value).includes(keyword))
    $('only').hidden = !keyword
    $('only').disabled = matches.length === 0
    for (const v of matches) {
      const l = document.createElement('label'); const box = document.createElement('input'); const num = document.createElement('span')
      box.type = 'checkbox'
      box.value = v
      box.checked = panelSelection.has(v)
      box.addEventListener('change', () => {
        if (box.checked) panelSelection.add(v)
        else panelSelection.delete(v)
        reflectSelection()
      })
      num.textContent = (counts.get(v)?.size || 0) + 'スクリーン'
      l.append(box, statusLabel(current, v), num)
      if (current === 6 && ratioNote(v)) { const desc = document.createElement('small'); desc.textContent = ratioNote(v); l.append(desc) }
      list.append(l)
    }
    if (list.children.length === 0)list.textContent = '候補がありません'
    $('all').textContent = keyword ? '検索結果を全選択' : '全選択'; $('clear').textContent = keyword ? '検索結果をクリア' : 'クリア'; summary()
  }
  const headerButtons = new Map()
  let panelTrigger; let panelAbove
  const funnelIcon = icons.querySelector('.funnel')
  /**
   * 列見出しとカード用の両方に絞り込み操作を登録する。
   * @param {number} i - 列番号
   * @param {string} name - 表示名
   */
  function addFilters (i, name) {
    const toolbar = button(name, () => openPanel(i, name, toolbar))
    toolbar.className = 'filter'
    if (isEffect(i))toolbar.prepend(effectIcon(name))
    buttons.set(i, toolbar)
    if (isEffect(i))$('fx-filters').append(toolbar)
    else $('fx-filters').before(toolbar)
    const th = headerCells[i]; const hint = th.querySelector('.hint-key')
    th.scope = 'col'; th.classList.add('filterable')
    const group = document.createElement('span'); group.className = 'col-actions'
    const header = button('', () => openPanel(i, name, header))
    header.className = 'filter column-filter'
    if (hint)hint.remove()
    header.append(...th.childNodes)
    header.append(funnelIcon.cloneNode(true))
    headerButtons.set(i, header); group.append(header)
    if (hint)group.append(hint)
    th.append(group)
    for (const b of [header, toolbar]) {
      b.type = 'button'; b.setAttribute('aria-controls', 'panel'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false')
    }
  }
  /**
   * フィルターを閉じ、必要に応じて操作元にフォーカスを戻す。
   * @param {boolean} [shouldRestore] - 操作元にフォーカスを戻すか
   */
  function closePanel (shouldRestore = true) {
    if (current === undefined) return
    const trigger = panelTrigger
    trigger.setAttribute('aria-expanded', 'false')
    panel.hidden = true; current = undefined; panelTrigger = undefined; panelAbove = undefined
    if (shouldRestore)trigger.focus({ preventScroll: true })
  }
  // 固定ナビゲーションを除いた領域に絞り込みパネルを収める。
  const navigationInset = () => Number(globalThis.getComputedStyle(document.documentElement).scrollPaddingTop.replace(/px$/, '')) || 0
  /** ボタン周辺の空き領域に合わせてフィルターの位置と高さを決める。 */
  function position () {
    if (current === undefined) return
    const viewport = window.visualViewport
    const offset = viewport?.offsetTop || 0
    const top = Math.max(offset, navigationInset())
    const height = (viewport?.height || globalThis.innerHeight) + offset - top
    const left = viewport?.offsetLeft || 0
    const width = viewport?.width || document.documentElement.clientWidth
    const r = panelTrigger.getBoundingClientRect()
    const pad = 8; const gap = 6
    panel.style.maxWidth = Math.max(0, width - 2 * pad) + 'px'
    panel.style.maxHeight = ''
    const maxHeight = Math.min(Number(globalThis.getComputedStyle(panel).maxHeight.replace(/px$/, '')) || height, height - pad * 2)
    const below = top + height - r.bottom - gap - pad; const above = r.top - top - pad - gap
    if (panelAbove === undefined || (panelAbove ? above : below) < Math.min(260, panel.offsetHeight)) {
      panelAbove = below < Math.min(maxHeight, panel.offsetHeight) && above > below
    }
    const up = panelAbove
    const free = up ? above : below
    const minimum = current === 6 || current === prefIndex ? 355 : 268
    const available = free >= Math.min(panel.offsetHeight, minimum) ? Math.min(free, maxHeight) : maxHeight
    panel.style.maxHeight = available + 'px'
    let x = r.left
    if (x + panel.offsetWidth > left + width - pad)x = r.right - panel.offsetWidth
    panel.style.left = Math.max(left + pad, Math.min(x, left + width - panel.offsetWidth - pad)) + 'px'
    const y = up ? r.top - panel.offsetHeight - gap : r.bottom + gap
    panel.style.top = Math.max(top + pad, Math.min(y, top + height - panel.offsetHeight - pad)) + 'px'
  }
  /**
   * 現在の選択をコピーしてフィルターを開く。
   * @param {number} i - 列番号
   * @param {string} name - 表示名
   * @param {globalThis.HTMLElement} [trigger] - 操作元のボタン
   */
  function openPanel (i, name, trigger = buttons.get(i)) {
    const isSame = panelTrigger === trigger; closePanel(false); hideTip(); if (isSame) return
    current = i; panelTrigger = trigger; trigger.setAttribute('aria-expanded', 'true'); panelOptions = filterOptions(i)
    panelSelection = new Set(panelOptions.filter(v => !state.has(i) || state.get(i).has(v)))
    filmShape = undefined
    panel.classList.toggle('ratio-menu', i === 6)
    $('film-choices').hidden = i !== 6
    const regions = $('region-choices')
    regions.hidden = i !== prefIndex
    if (i === prefIndex) {
      regions.replaceChildren()
      for (const [name, prefectures] of Object.entries(regionPrefectures)) {
        const available = panelOptions.filter(value => prefectures.includes(value))
        if (available.length > 0)regions.append(button(name, () => replaceSelection(available)))
      }
    }
    $('projection-choices').hidden = i !== videoIndex
    if (i === videoIndex) {
      for (const item of $('projection-choices').children)item.hidden = panelOptions.every(v => !v.includes(item.textContent))
    }
    $('panel-count').textContent = $('count').textContent
    $('remove-filter').hidden = !state.has(i)
    $('ratio-help').textContent = '作品の比率に合わせて一括選択できます。' + (panelOptions.includes('2.10:1') ? '中間の比率は余白が少ないほうに含めます。未確認は手動で追加できます。' : 'ビスタは1.85:1、シネスコは2.39:1が目安です。')
    $('title').textContent = name; find.value = ''; panel.hidden = false; render(); panel.scrollTop = 0; $('list').scrollTop = 0; position();
    (globalThis.matchMedia('(pointer:coarse)').matches ? panel : find).focus({ preventScroll: true })
  }
  /** 列ごとの候補を並べ、絞り込みボタンを作る。 */
  function initializeFilters () {
    for (const [i, name] of fields) {
      const values = new Set(rows.flatMap(r => choices(r, i)))
      const hasUnknown = values.delete('未確認')
      const opts = isEffect(i) ? Object.keys(effectStyles).filter(v => values.has(v)) : [...values]
      if (i === venueIndex || i === groupIndex)opts.sort((a, b) => a.localeCompare(b, 'ja'))
      if (i === videoIndex) {
        opts.sort((a, b) => a.localeCompare(b, 'ja'))
      }
      if (hasUnknown)opts.push('未確認')
      options.set(i, opts); addFilters(i, name)
    }
  }
  initializeFilters()
  $('remove-filter').addEventListener('click', () => { state.delete(current); closePanel(); update() })
  viewGrid.addEventListener('scroll', () => {
    if (current === undefined || !panelTrigger.classList.contains('column-filter')) return
    const r = panelTrigger.getBoundingClientRect(); const box = viewGrid.getBoundingClientRect()
    const start = current > venueIndex ? headerCells[venueIndex].getBoundingClientRect().right : box.left
    if (r.right <= start || r.left >= box.right)closePanel(false); else position()
  }, { passive: true })
  window.addEventListener('scroll', () => {
    if (current === undefined) return
    const r = panelTrigger.getBoundingClientRect()
    if (r.bottom < navigationInset() || r.top > globalThis.innerHeight)closePanel(false); else position()
  }, { passive: true, signal: lifetime.signal })
  window.visualViewport?.addEventListener('resize', position, { signal: lifetime.signal })
  window.visualViewport?.addEventListener('scroll', position, { signal: lifetime.signal })
  /**
   * パネルを開いたまま一覧を更新する。全選択は条件なし、空集合は該当なし。
   */
  function reflectSelection () {
    if (panelSelection.size === panelOptions.length) state.delete(current)
    else state.set(current, new Set(panelSelection))
    update()
    summary()
    $('panel-count').textContent = $('count').textContent
    $('remove-filter').hidden = !state.has(current)
  }
  /**
   * 表示中の候補を一括操作し、一度だけ一覧を更新する。
   * @param {string} action - 表示中の候補だけを選び直す、追加する、または解除する
   */
  function selectVisible (action) {
    const boxes = $('list').querySelectorAll('input')
    if (boxes.length === 0) return
    if (action === 'only')panelSelection.clear()
    const isChecked = action !== 'clear'
    for (const box of boxes) {
      box.checked = isChecked
      if (isChecked) panelSelection.add(box.value)
      else panelSelection.delete(box.value)
    }
    reflectSelection()
  }
  for (const action of ['only', 'all', 'clear'])$(action).addEventListener('click', () => selectVisible(action))
  const regionPrefectures = {
    北海道: ['北海道'],
    東北: ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'],
    関東: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'],
    甲信越: ['新潟県', '長野県', '山梨県'],
    北陸: ['富山県', '石川県', '福井県'],
    東海: ['愛知県', '岐阜県', '三重県', '静岡県'],
    近畿: ['大阪府', '兵庫県', '京都府', '滋賀県', '奈良県', '和歌山県'],
    中国: ['広島県', '岡山県', '鳥取県', '島根県', '山口県'],
    四国: ['香川県', '徳島県', '愛媛県', '高知県'],
    九州: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県'],
    沖縄: ['沖縄県']
  }
  /**
   * 候補検索を解除し、指定した候補だけを選択する。
   * @param {string[]} values - 選択する候補
   */
  function replaceSelection (values) {
    find.value = ''
    panelSelection = new Set(values)
    render(); reflectSelection(); position()
    const list = $('list')
    const first = current === prefIndex && list.querySelector('input:checked')?.closest('label')
    list.scrollTop = first ? first.offsetTop - list.firstElementChild.offsetTop : 0
  }
  for (const item of $('projection-choices').children) {
    item.addEventListener('click', () => replaceSelection(panelOptions.filter(v => v.includes(item.textContent))))
  }
  $('panel-close').addEventListener('click', () => closePanel())
  /**
   * 上映方式に合わせて表示する列とフィルターを切り替える。
   * @param {string} mode - 表示する上映方式の区分
   */
  function setView (mode) {
    closePanel(false); viewGrid.dataset.mode = mode
    $('fx-filters').hidden = mode !== 'base' && mode !== 'fx'
    if (mode === 'base') {
      for (const [i] of effectColumns)buttons.get(i).hidden = false
    }
    for (const btn of document.querySelectorAll('[data-view]')) {
      const isOn = btn.dataset.view === mode; btn.classList.toggle('active', isOn); btn.setAttribute('aria-pressed', String(isOn))
    }

    for (const i of sideColumns)buttons.get(i).hidden = mode !== 'base' && mode !== 'sx'
    viewGrid.scrollLeft = 0; viewGrid.scrollTop = 0; update()
    if (state.size > 0 && !$('empty').hidden)filterDetails.open = true
  }
  document.querySelectorAll('[data-view]').forEach(b => { b.addEventListener('click', () => setView(b.dataset.view)) })
  find.addEventListener('input', () => { render(); $('list').scrollTop = 0; position() })
  document.addEventListener('keydown', e => {
    if (current === undefined || e.key !== 'Escape' || e.isComposing) {
      return
    }

    e.preventDefault(); closePanel()
  }, { signal: lifetime.signal })
  // パネルは一覧の後ろにあるため、先頭から逆方向に移動すると最後の劇場へ飛んでしまう。
  panel.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return
    const first = panel.querySelector(':scope > :is(#region-choices,#projection-choices,#film-choices):not([hidden]) button:not([hidden])') || find
    const last = $('panel-close')
    if (e.shiftKey ? (e.target !== first && e.target !== panel) : e.target !== last) return
    e.preventDefault()
    const next = e.shiftKey ? last : first
    next.focus()
  })
  panel.addEventListener('focusout', e => {
    if (current !== undefined && e.relatedTarget && !panel.contains(e.relatedTarget) && !e.relatedTarget.closest('.filter'))closePanel(false)
  })
  document.addEventListener('click', e => { if (!panel.contains(e.target) && !e.target.closest('.filter'))closePanel(false) }, { signal: lifetime.signal })
  window.addEventListener('resize', position, { signal: lifetime.signal })
  order.value = 'default'
  prepareCompatibility(0)
  applyLayout(true); setView('base')
  return {
    dispose: () => lifetime.abort(),
    resume: () => applyLayout()
  }
}

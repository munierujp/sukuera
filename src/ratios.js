/**
 * 正面の比率差から余白率またはカット率を計算する。
 * @param {number} screen - 正面スクリーンの比率
 * @param {number} film - 作品の比率
 * @returns {number} 面積に占める割合
 */
export function unusedArea (screen, film) { return 1 - Math.min(film / screen, screen / film) }
/**
 * 割合を小数第1位までのパーセントで表示する。
 * @param {number} x - 0から1までの割合
 * @param {boolean} [isComplement] - 丸めた値を100%から引いて相性を表示する
 * @returns {string} 末尾のゼロを省いた表示
 */
export function ratioPercent (x, isComplement = false) {
  const tenths = Math.round(x * 1000)
  return (isComplement ? 1000 - tenths : tenths) / 10 + '%'
}

/**
 * 幅をそろえてスクリーンの形を描く。
 * @param {number} ratio - スクリーンの比率
 * @returns {string} 輪郭を表すSVGパス
 */
export function screenDiagram (ratio) {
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

const vista = 'ビスタ（FLAT）'; const scopeLabel = 'シネスコ'
/**
 * 比率の名称または幅と高さの表記を数値に変換する。
 * @param {string} v - 候補の値
 * @returns {number|undefined} 幅を高さで割った値。判定できない場合は未定義
 */
export function screenRatio (v) {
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
export function ratioFigures (value) {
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
    shape.style.setProperty('--aspect', String(ratios[i]))
    line.append(shape, label); figures.append(line)
  })
  return figures
}
// 一括選択の候補はビスタ（1.85）とシネスコ（2.39）の2種類。
/**
 * ビスタとシネスコのうち余白が少ない側を判定し、同率なら両方に含める。
 * @param {string} v - 候補の値
 * @param {number} shape - 一括選択の基準となる比率
 * @returns {boolean} 一括選択に含める場合は真
 */
export function isFilmMatch (v, shape) {
  const ratio = screenRatio(v)
  if (!ratio) return false
  return unusedArea(ratio, shape) <= unusedArea(ratio, shape < 2 ? 2.39 : 1.85) + 1e-10
}
/**
 * 作品の比率に対して余白が生じる位置と割合を説明する。
 * @param {string} v - 候補の値
 * @param {number|undefined} filmShape - 一括選択した作品の比率
 * @returns {string} 比率の補足文
 */
export function ratioNote (v, filmShape) {
  const ratio = screenRatio(v)
  if (!filmShape || !ratio || v === vista || v === scopeLabel) return ''
  if (ratio === filmShape) return '作品と同じ比率'
  return (ratio > filmShape ? '左右' : '上下') + 'に各約' + (50 * unusedArea(ratio, filmShape)).toFixed(1) + '％の余白'
}

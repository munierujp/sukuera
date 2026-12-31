/**
 * 寸法と比率の出典を、上映方式と算出方法に応じて説明する。
 * @param {object} options - スクリーンの掲載情報
 * @param {string} options.format - 上映方式
 * @param {string} options.video - 映像方式
 * @param {string} options.size - スクリーンサイズ
 * @param {string} options.ratio - 正面の比率
 * @param {boolean} options.isSize - 寸法欄の場合は真
 * @param {boolean} options.isFromSize - 公式寸法から算出した場合は真
 * @param {boolean} options.isDolby - ドルビー方式の場合は真
 * @param {boolean} options.isMissing - 根拠が未確認の場合は真
 * @param {string} [options.description] - 劇場固有の補足
 * @returns {string} 出典の説明
 */
export function screenContext ({ format, video, size, ratio, isSize, isFromSize, isDolby, isMissing, description }) {
  if (isFromSize) return '公式資料の正面スクリーンサイズ（' + size + ' m）の幅を高さで割って比率を算出しました。'
  if (format === 'IMAX') {
    if (!isSize) return video + 'で上映できる最大の画角です。スクリーンの実寸比とは異なる場合があります。実際の映像の比率は作品やシーンによって変わります。'
    return ratio === '1.43:1' ? '劇場の公表値です。幅 × 高さをメートルで示しています。' : '比較資料に基づく参考値です。改装などにより現状と異なる場合があります。'
  }
  if (isSize) return '正面スクリーン比率\u{3000}' + ratio
  let context = size.includes('×') ? '正面スクリーンサイズ\u{3000}' + size + ' m' : ''
  if (context && !description && ['4DX', 'MX4D'].includes(format))context += '。掲載寸法の幅と高さから比率を計算しています。'
  if (isDolby && !isMissing)context += size === '未確認' ? '劇場別の比較記事に基づく分類です。' : '。公式の寸法から比率を計算しています。'
  return context
}

/**
 * 参考資料と個別の出典を区別し、判定が分かれる場合は明示する。
 * @param {object} options - 資料の状態
 * @param {string} options.column - 項目名
 * @param {string} options.evidence - 判定の根拠
 * @param {boolean} options.conflict - 判定の相違
 * @param {boolean} options.isSurvey - 個別の調査対象か
 * @param {boolean} options.hasCitations - 個別の資料があるか
 * @returns {string} 資料一覧の見出し
 */
export function proofHeading ({ column, evidence, conflict, isSurvey, hasCitations }) {
  if (conflict) return '調査した資料（判定の相違あり）'
  if (evidence === '未確認' && (isSurvey || hasCitations)) return '調査した資料'
  if (!hasCitations) return 'スクリーンの参考資料'
  if (evidence === '共通') return '方式・系列の共通案内'
  return column + 'の出典'
}

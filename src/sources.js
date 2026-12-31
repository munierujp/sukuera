/** @type {Record<string, string>} */
const sourceSites = {
  'cj4dplex.com': 'CJ 4DPLEX',
  'movieon.jp': 'ムービーオンやまがた',
  'humax-cinema.co.jp': 'HUMAXシネマズ',
  'furec.jp': 'フューレック',
  'imax.furec.jp': '福山エーガル8シネマズ',
  'smt-cinema.com': '松竹マルチプレックスシアターズ',
  'midland-sq-cinema.jp': 'ミッドランドスクエア シネマ',
  'tohocinemas.co.jp': 'TOHOシネマズ',
  'dolby.com': 'Dolby',
  '109cinemas.net': '109シネマズ',
  'help.tjoy.jp': 'T・ジョイ',
  'hlo.tohotheater.jp': 'TOHOシネマズ',
  'tjoy.jp': 'T・ジョイ',
  'tjoy.co.jp': 'T・ジョイ',
  'earthcinemas.co.jp': 'アースシネマズ',
  'unitedcinemas.jp': 'ユナイテッド・シネマ',
  'img.unitedcinemas.jp': 'ユナイテッド・シネマ',
  'theater.aeoncinema.com': 'イオンシネマ',
  'aeoncinema.com': 'イオンシネマ',
  'aeonentertainment.jp': 'イオンエンターテイメント',
  'cinema.korona.co.jp': 'コロナシネマワールド',
  'cinemasunshine.co.jp': 'シネマサンシャイン',
  'uscinemas.jp': 'USシネマ',
  'forum-movie.net': 'フォーラム',
  'image.forum-movie.net': 'フォーラム',
  'tohotheater.jp': 'TOHOシネマズ'
}
/** @type {Record<string, string[]>} */
const outsideSites = {
  'eiga.com': ['personal', '個人投稿', '映画.com · 菊千代'],
  'cinebad.net': ['personal', '比較記事', 'cinebad.net'],
  'hirofun.com': ['personal', '比較資料', 'hirofun.com'],
  'idomizu.dev': ['personal', '比較記事', 'idomizu.dev'],
  's-style.machico.mu': ['media', '取材記事', 'S-style Web'],
  'snr.co.jp': ['media', '取材記事', 'サンライズ社'],
  'filmarks.com': ['personal', '鑑賞記', 'Filmarks'],
  'av.watch.impress.co.jp': ['media', '取材記事', 'AV Watch'],
  'meieki.keizai.biz': ['media', '報道写真', '名駅経済新聞'],
  'cinra.net': ['media', '取材記事', 'CINRA'],
  'gigazine.net': ['media', '取材記事', 'GIGAZINE'],
  'higacythm.com': ['personal', '鑑賞記', 'ヒガシィズム'],
  'phileweb.com': ['media', '取材記事', 'PHILE WEB'],
  'ride-on-movie.com': ['personal', '鑑賞記', '映画館紹介'],
  'buminchan.net': ['personal', '鑑賞記'],
  'fukuoka-times.jp': ['media', '取材記事'],
  'tanamon.hatenablog.jp': ['personal', '鑑賞記'],
  'movie.jorudan.co.jp': ['media', '施設情報', '映画の時間'],
  'livewalker.com': ['media', '施設情報', 'LiveWalker'],
  'cinefav.com': ['personal', '座席評', 'シネファボ'],
  'ja.wikipedia.org': ['other', '百科事典', 'Wikipedia'],
  'detail.chiebukuro.yahoo.co.jp': ['other', 'Q&A', 'Yahoo!知恵袋'],
  'cinema.eiga.com': ['media', '報道記事', '映画.com'],
  'cinema.ne.jp': ['media', '比較記事', 'cinema.ne.jp'],
  'mart-magazine.com': ['media', '体験記事', 'Mart'],
  'cinemadeamo.com': ['media', '施設情報', 'シネマ・デ・アモ'],
  'iko-yo.net': ['media', '施設情報', 'いこーよ'],
  'asoview.com': ['media', '施設情報', 'アソビュー！'],
  'lmaga.jp': ['media', '取材記事', 'Lmaga.jp'],
  'narakko.jp': ['media', '取材記事', 'Narakko'],
  'chikushino.aeonmall.jp': ['official', '施設公式', 'イオンモール筑紫野'],
  'parcocity.jp': ['official', '施設公式', 'PARCO CITY'],
  'zest-system.com': ['personal', '鑑賞記', 'ゼストシステム'],
  'freetherock.com': ['media', '施設情報'],
  'donohako.com': ['media', '施設情報'],
  'art-filmfest.com': ['media', '施設情報'],
  'asd-ykmr.online': ['personal', '比較資料'],
  'kozutsumi.net': ['personal', '比較資料'],
  'ne.jp': ['other', '比較資料'],
  'nire.com': ['personal', '現地記録'],
  'trga.psumega.net': ['personal', '鑑賞記'],
  'weekend-cinema.com': ['media', '報道記事', 'WEEKEND CINEMA'],
  'weekend-kanazawa.com': ['media', '取材記事', '週末、金沢。'],
  'lp.p.pia.jp': ['media', '取材記事', 'ぴあ映画'],
  'kisspress.jp': ['media', '報道記事', 'Kiss PRESS'],
  'tabetainjya.com': ['media', '取材記事'],
  's-imanani.com': ['media', '取材記事'],
  'tohto.ne.jp': ['media', '体験記事'],
  'tokujin.jp': ['media', '体験記事'],
  'nobuneko.com': ['personal', '鑑賞記'],
  'kanimiso.blog.jp': ['personal', '鑑賞記'],
  'nandakke.hatenadiary.com': ['personal', '鑑賞記'],
  'ryukyu.link': ['media', '劇場紹介'],
  'localtomiya.com': ['media', '劇場紹介'],
  'kagoshima-sunday.com': ['media', '劇場紹介'],
  'ehimedia.jp': ['media', '劇場紹介'],
  'cinematograph.jp': ['media', '劇場紹介']
}

// PR TIMES の発表ページに記載された配信企業。記事番号とは別の9桁の企業IDで照合する。
/** @type {Record<string, string>} */
const pressCompanies = {
  '000023468': 'CJ 4DPLEX',
  '000001956': '東急レクリエーション',
  '000043178': 'ユナイテッド・シネマ',
  '000034304': 'ローソンエンタテインメント',
  '000024925': '佐々木興業',
  '000006849': '佐々木興業',
  '000038695': '佐々木興業'
}

// 掲載先とアカウントを組にする。劇場やサービスの公式案内で確認したものだけを登録する。
const officialAccounts = new Map([
  // https://www.aeoncinema.com/cinema/tokoname/
  ['x.com/ac_tokoname', 'イオンシネマ常滑'],
  // https://note.com/note_entertain/n/nee55fcf91ccc
  ['note.com/shimotakacinema', '下高井戸シネマ']
])

// 未分類のアカウントを一律に個人投稿としない。
const personalAccounts = {
  'x.com': new Set(['aikfbsiktowyfn1', 'pen_oomi', 'spe_cpk']),
  'note.com': new Set(['aksara', 'brooksilk', 'hutyakusita', 'kachi2_namako', 'kaito_tabirou', 'leach_mrs',
    'lucid_iris4308', 'lul2pipi', 'owlcat291', 'royal_hyssop2951', 'sakurakee'])
}

/**
 * @param {string} host - 公式サイトのホスト名
 * @param {string} path - 資料のパス
 * @param {string} label - 資料名
 * @returns {string} 公式資料の種別
 */
function officialKind (host, path, label) {
  if (host === 'dolby.com' || host === 'cj4dplex.com') return 'メーカー公式'
  if (host === 'aeonentertainment.jp' || path.startsWith('/news/') || path.includes('/release/') || /公式導入資料|ScreenXの導入発表/.test(label)) return '公式発表'
  if (/共通演出案内|公式演出一覧/.test(label)) return '系列公式'
  return '劇場公式'
}

/**
 * @param {'x.com'|'note.com'} host - X または note のホスト名
 * @param {string} path - 投稿のパス
 * @param {string} label - 資料名
 * @returns {string[]} 発信元の分類、資料の種別、表示名
 */
function socialSource (host, path, label) {
  const isX = host === 'x.com'
  const account = path.split('/', 2)[1]
  const name = (isX ? 'X' : 'note') + ' · @' + account
  const key = isX ? account.toLowerCase() : account
  const publisher = officialAccounts.get(host + '/' + key)
  if (publisher) return ['official', '劇場公式', publisher + ' · ' + name]
  if (!personalAccounts[host].has(key)) return ['other', '投稿', name]
  if (isX) return ['personal', /比較|ビスタ6館/.test(label) ? '比較資料' : '個人投稿', name]
  return ['personal', /比較|OwlCat|体感評価|池袋と豊洲/.test(label) ? '比較記事' : '鑑賞記', name]
}

/**
 * @param {string} host - 掲載先のホスト名
 * @param {string} path - 資料のパス
 * @param {string} label - 資料名
 * @returns {string[]} 発信元の分類、資料の種別、表示名
 */
function publisherInfo (host, path, label) {
  if (Object.hasOwn(sourceSites, host)) return ['official', officialKind(host, path, label), sourceSites[host]]
  if (Object.hasOwn(outsideSites, host)) return outsideSites[host]
  if (host === 'prtimes.jp') {
    const id = /^\/main\/html\/rd\/p\/\d{9}\.(\d{9})\.html$/.exec(path)?.[1]
    const company = id && pressCompanies[id]
    return company ? ['official', '公式発表', company + ' · PR TIMES'] : ['other', 'プレスリリース', 'PR TIMES']
  }
  if (host === 'x.com' || host === 'note.com') return socialSource(host, path, label)
  if (host === 'funtadelei4dx.exblog.jp') return ['personal', label.includes('鑑賞記') ? '鑑賞記' : '比較資料']
  if (host === 'ameblo.jp') return ['personal', label.includes('取材') ? '体験記事' : '鑑賞記', 'Amebaブログ · ' + path.split('/', 2)[1]]
  return ['other', '参考資料']
}

/**
 * 項目の確認状態とは独立して、資料ごとの発信元を分類する。
 * @param {string} label - 資料名
 * @param {string} href - 資料のURL
 * @returns {{host: string, path: string, category: string, kind: string, publisher: string, isOfficial: boolean}} 出典ラベルと発信元の表示情報
 */
export function classifySource (label, href) {
  const url = new URL(href)
  const host = url.hostname.replace(/^www\./, '')
  const path = url.pathname
  const [category, kind, publisher = host] = publisherInfo(host, path, label)
  return { host, path, category, kind, publisher, isOfficial: category === 'official' }
}

/** @type {Map<string, string>} */
const topics = new Map([
  ['更新', '更新・熱風の対応状況'],
  ['更新情報', '更新情報・熱風の対応状況'],
  ['全国比較', '全国比較・ScreenX'],
  ['関東比較', '関東比較・ScreenX'],
  ['館別設備・音響・公式寸法', '館別設備・座席数・寸法・音響'],
  ['公式施設案内・寸法', '施設案内・座席数・寸法'],
  ['座席・寸法', '座席・寸法（4DX）'],
  ['公式演出一覧', '公式演出一覧・劇場ごとの違い'],
  ['公式効果表', '公式効果表・4DXの対応演出']
])

const topicPrefixes = new Map([
  ['公式・音響', '施設紹介・音響設備'],
  ['公式寸法・音響', '施設案内・スクリーン寸法と音響'],
  ['公式寸法', '施設案内・スクリーン寸法'],
  ['公式4DX機能', '公式4DX機能・対応演出'],
  ['座席', '座席数・施設案内'],
  ['共通演出案内', '共通演出案内・4DX']
])

const theaterTopics = new Map([
  ['座席', '施設案内・座席数'],
  ['音響', '施設案内・音響設備']
])

/**
 * 資料名を掲載元に合わせて補足する。
 * @param {string} label - 資料名
 * @param {ReturnType<typeof classifySource>} info - 発信元の分類
 * @returns {string} 出典に表示する資料名
 */
function sourceTopic (label, { host, path, kind }) {
  if (label === '公式' && kind === '公式発表') return '公式発表・導入情報'
  if (label === '座席' && host === 'funtadelei4dx.exblog.jp') return '座席・4DX設備の比較'
  switch (label) {
    case '公式':
      return path.includes('screenx') ? '公式サイト・ScreenXの紹介' : '公式サイト・施設案内'
    case '資料':
      return host === 'cinema.ne.jp' ? '4DX全国一覧' : 'スクリーン情報'
    case '一覧':
      return host === 'ja.wikipedia.org' ? '一覧・' + decodeURIComponent(path.slice(path.lastIndexOf('/') + 1)) : label
    case '公式・音響':
      return kind === '公式発表' ? '音響設備の導入発表' : '施設案内・音響設備'
    default:
      return topics.get(label) ?? (kind === '劇場公式' ? theaterTopics.get(label) : undefined) ?? label
  }
}

/**
 * 出典のラベルとURLから発信元と資料の種類を読み取る。
 * @param {[string, string]} source - 資料名とURLの組
 * @returns {ReturnType<typeof classifySource> & {label: string, href: string, topic: string}} 出典の表示情報
 */
export function sourceInfo (source) {
  const [label, href] = source
  const info = classifySource(label, href)
  let topic = sourceTopic(label, info)
  for (const [prefix, text] of topicPrefixes) {
    if (label.startsWith(prefix + '\u{3000}'))topic = text
  }
  if (label.startsWith('公式導入資料\u{3000}'))topic = label.replace('公式導入資料\u{3000}イオンエンターテイメント「4DX」導入発表', '公式導入資料・4DX')
  if (info.path.endsWith('.pdf') && !topic.includes('PDF'))topic += '（PDF）'
  return { label, href, ...info, topic }
}

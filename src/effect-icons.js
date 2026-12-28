// 24×24の線画。演出名は隣のテキストで伝え、対応状況の記号とは分ける。
const paths = {
  雨: 'M5 14a4 4 0 0 1 .8-7.9A6.5 6.5 0 0 1 18 8a3.1 3.1 0 0 1 0 6H5ZM7 17l-1 3m6-3-1.5 4.5M17 17l-1 3',
  嵐: 'M6 13H5a3.5 3.5 0 0 1 .8-7A6.5 6.5 0 0 1 18 7a3 3 0 1 1 0 6h-1M12 9l-5 7h5l-2 6 7-9h-5l2-4Z',
  煙: 'M5 21c4-6-6-8 0-15m7 14c5-7-7-10 0-18m6 19c5-6-5-8 1-15',
  雪: 'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 11l4.2-1.5L7 5.3m10 13.4-.7-4.2 4.2-1.5M3.5 13l4.2 1.5L7 18.7M17 5.3l-.7 4.2 4.2 1.5',
  水: 'M12 2C10 6 4.5 10.8 4.5 14a7.5 7.5 0 0 0 15 0C19.5 10.8 14 6 12 2ZM8.5 14a3.5 3.5 0 0 0 3.5 3.5',
  熱風: 'M16 2c1 4-1 5-2 7l-2-2c0 4-3 5-3 8a6.5 6.5 0 0 0 13 0c0-5-3-9-6-13ZM2 8h6M1 13h5m-3 5h3',
  フラッシュ: 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4ZM4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  香り: 'M9 7a3.5 3.5 0 1 1 6 0 3.5 3.5 0 1 1 3 5 3.5 3.5 0 1 1-3 5 3.5 3.5 0 1 1-6 0 3.5 3.5 0 1 1-3-5 3.5 3.5 0 1 1 3-5ZM14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  バブル: 'M14 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM5.5 14A3 3 0 0 1 8 12M20 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm2 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  耳・首元への風: 'M11 8a5.5 5.5 0 0 1 11 0c0 5-4 5-4 10a3.5 3.5 0 0 1-7 0M14 9a2.5 2.5 0 1 1 5 0c0 2-3 3-3 5M2 8h5m-6 4h10m-8 4h4',
  足元への刺激: 'M5 3v8l-2 5v2h18v-2c0-2-5-2-7-4l-3-3V3M3 21h18m-5-13 2-3m1 6 3-1',
  背中への刺激: 'M9 3v3L3 9v5m12-11v3l6 3v5M7 12l1 9m9-9-1 9M12 10v2m0 3v1m0 3v1M2 18h3m14 0h3',
}

/**
 * 各表示形式で同じ演出のアイコンを使う。
 * @param {string} name - 演出名
 * @returns {globalThis.SVGSVGElement} 装飾用アイコン
 */
export function effectIcon (name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'effect-icon')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}

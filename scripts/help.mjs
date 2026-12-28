import assert from 'node:assert/strict'

/**
 * 本文の h3 を章、h4 を章内の項目として、テキストだけの見出しから目次を作る。
 * @param {string} articles - ヘルプの本文
 * @returns {string} 目次のリスト項目
 */
export function helpChapters (articles) {
  const chapters = []
  const ids = new Set()
  for (const [, level, attributes, title] of articles.matchAll(/<h([34])\b([^>]*)>(.*?)<\/h\1>/gs)) {
    const id = /\sid="([\w-]+)"/.exec(attributes)?.[1]
    assert.ok(id && !ids.has(id), `ヘルプの見出しのIDが不正または重複しています: ${title}`)
    assert.ok(title.trim() && !title.includes('<'), `ヘルプの見出しには文字だけを指定してください: ${id}`)
    ids.add(id)
    if (level === '3') chapters.push([])
    assert.ok(chapters.length, 'ヘルプの章見出しがありません')
    chapters.at(-1).push(`<a href="#${id}">${title.trim()}</a>`)
  }
  assert.ok(chapters.length, 'ヘルプの本文に章がありません')
  return chapters.map(([chapter, ...items]) => {
    const links = items.map(link => `<li>${link}</li>`).join('\n')
    return links ? `<li>${chapter}\n<ul>\n${links}\n</ul>\n</li>` : `<li>${chapter}</li>`
  }).join('\n')
}

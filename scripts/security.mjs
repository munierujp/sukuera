import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'

const pages = globSync('.output/public/**/*.html')
if (pages.length === 0) throw new Error('公開用 HTML が見つかりません')

// Nuxt が出力した import map、テーマ初期化、ランタイム設定を許可する。
const hashes = new Set()
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!code || /\btype="application\/(?:ld\+)?json"/i.test(attrs)) continue
    const digest = createHash('sha256').update(code.replaceAll(/\r\n?/g, '\n')).digest('base64')
    hashes.add(`'sha256-${digest}'`)
  }
}

const policy = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' " + [...hashes].join(' '),
].join('; ')
const referrer = 'strict-origin-when-cross-origin'
const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="${referrer}">`
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  const start = '<head><meta charset="utf-8">'
  if (!html.includes(start)) throw new Error('head の先頭を確認してください: ' + page)
  writeFileSync(page, html.replace(start, () => start + meta))
}

// GitHub Pages の配信対象外にプレビュー用の設定を置く。
const headers = [
  { key: 'Content-Security-Policy', value: policy + "; frame-ancestors 'none'" },
  { key: 'Referrer-Policy', value: referrer },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
]
writeFileSync('.output/serve.json', JSON.stringify({ headers: [{ source: '**', headers }] }))

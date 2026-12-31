import { readFile, writeFile } from 'node:fs/promises'
import { Renderer } from '@takumi-rs/core'
import { PUBLIC_BASE, shareImage, siteName, tagline } from '../src/metadata.mjs'

const root = new URL('../', import.meta.url)
const renderer = new Renderer()
const fontFamily = 'OGP Hiragino'
for (const weight of [3, 6, 9]) {
  const data = await readFile(`/System/Library/Fonts/ヒラギノ角ゴシック W${weight}.ttc`)
  await renderer.registerFont({ name: fontFamily, weight: weight * 100, style: 'normal', data })
}

const width = 1200
const height = 630
const template = await readFile(new URL('assets/ogp.svg', root), 'utf8')
// 手前の列を半席ずらし、スクリーンの下辺に合わせて両端を下げる。
const seats = []
for (const [pitch, top, shift] of [[78, 523, 0], [108, 572, 0.5]]) {
  for (let i = -10; i <= 10; i++) {
    const x = width / 2 + (i + shift) * pitch
    const y = top + ((x - width / 2) / 120) ** 2 * 1.4
    seats.push(`<use href="#chair" transform="translate(${x} ${y}) scale(${pitch / 100})"/>`)
  }
}
const src = '/ogp.svg'
const images = [{ src, data: Buffer.from(template.replace('<!-- seats -->', () => seats.join(''))) }]
const lines = [
  { text: tagline, left: 297, top: 109, fontSize: 49, fontWeight: 600, letterSpacing: 2 },
  { text: siteName, left: 279, top: 178, fontSize: 178, fontWeight: 900, letterSpacing: -4 },
  { text: PUBLIC_BASE, left: 279, top: 388, fontSize: 44, fontWeight: 300, letterSpacing: 0 }
]
const png = await renderer.render({
  type: 'container',
  style: { display: 'flex', position: 'relative', width, height, fontFamily, color: '#fff' },
  children: [
    { type: 'image', src, width, height, style: { width, height } },
    ...lines.map(({ text, ...style }) => ({
      type: 'text',
      text,
      style: { display: 'flex', position: 'absolute', lineHeight: 1, whiteSpace: 'nowrap', ...style }
    }))
  ]
}, { width, height, format: 'png', images })
await writeFile(new URL('public/' + shareImage, root), png)

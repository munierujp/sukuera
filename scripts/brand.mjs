import { readFileSync, writeFileSync } from 'node:fs'
import { launch } from 'puppeteer-core'

const output = new URL('../public/', import.meta.url)
const source = readFileSync(new URL('favicon.svg', output), 'utf8')

/**
 * PNGをサイズ順に収録したICOを作る。
 * @param {Buffer[]} images - 各サイズのPNG
 * @returns {Buffer} ICOの内容
 */
function ico (images) {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  for (const [index, png] of images.entries()) {
    const start = 6 + 16 * index
    header[start] = png.readUInt32BE(16)
    header[start + 1] = png.readUInt32BE(20)
    header.writeUInt16LE(1, start + 4)
    header.writeUInt16LE(32, start + 6)
    header.writeUInt32LE(png.length, start + 8)
    header.writeUInt32LE(offset, start + 12)
    offset += png.length
  }
  return Buffer.concat([header, ...images])
}

const chrome = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }
const browser = await launch({ ...chrome, args: ['--disable-gpu', '--force-color-profile=srgb'] })
try {
  const page = await browser.newPage()
  const save = (name, data) => writeFileSync(new URL(name, output), data)
  const icon = async (size, padding = 0) => {
    const background = size >= 180 ? '#260e18' : 'transparent'
    await page.setViewport({ width: size, height: size })
    await page.setContent(`<style>body{margin:0;background:${background};padding:${padding}px}svg{display:block;width:100%;height:auto}</style>` + source)
    return Buffer.from(await page.screenshot({ omitBackground: true }))
  }
  const small = await icon(32)
  save('favicon.ico', ico([await icon(16), small, await icon(48)]))
  save('icon-32.png', small)
  save('apple-touch-icon.png', await icon(180))
  save('icon-192.png', await icon(192))
  save('icon-512.png', await icon(512))
  save('icon-maskable.png', await icon(512, 72))
} finally {
  await browser.close()
}

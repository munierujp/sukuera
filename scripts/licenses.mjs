import assert from 'node:assert/strict'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import nodePath from 'node:path'

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8').trim()

// 単体HTMLは npm ci を実行していない環境でも生成できるようにする。
export const sharedNotices = [
  'スクエラ',
  read('LICENSE'),
  '第三者の画像・商標等の権利は、それぞれの権利者に帰属します。',
  'スクエラの MIT ライセンスは、以下の外部サービスのアイコンの利用を許諾するものではありません。',
  '映画.com（上映予定）：https://eiga.com/info/kiyaku/',
  'シネファボ（座席の口コミ）：https://cinefav.com/terms',
  'X（プロフィール）：https://about.x.com/en/who-we-are/brand-toolkit',
  'GitHub（リポジトリ）：https://brand.github.com/foundations/logo',
  'X・GitHub の SVG：Simple Icons v13（CC0 1.0）\nhttps://github.com/simple-icons/simple-icons/tree/13.21.0',
].join('\n\n')

/**
 * Vite がクライアントのチャンクから収集したパッケージに、同じ許諾文をまとめて付ける。
 * @param {Array<{name: string, version: string, text?: string}>} entries - Vite のライセンス一覧
 * @returns {string} パッケージ名、バージョン、ライセンス全文
 */
export function packageNotices (entries) {
  assert.ok(entries.length, 'クライアントのライセンス一覧が空です')
  const groups = new Map()
  for (const { name, version, text } of entries) {
    const label = name + '@' + version
    assert.ok(text?.trim(), label + ' のライセンス本文がありません')
    if (!groups.has(text)) groups.set(text, [])
    groups.get(text).push(label)
  }
  return Array.from(groups, ([text, names]) => names.join(', ') + '\n\n' + text).join('\n\n')
}

/**
 * 公開用ファイルをコピーした後、生成済みアイコンの表記を補って配布用の本文に変換する。
 * @param {string} publicDir - Nitro の公開先
 */
export function writeSiteLicenses (publicDir) {
  const manifest = nodePath.join(publicDir, '_nuxt/licenses.json')
  const entries = JSON.parse(readFileSync(manifest, 'utf8'))
  const icons = JSON.parse(read('node_modules/@iconify-json/lucide/package.json'))
  const notices = [
    sharedNotices,
    'Lucide / Feather（' + icons.name + '@' + icons.version + '）',
    read('licenses/Lucide.txt'),
    'JavaScript / CSS',
    packageNotices(entries),
  ]
  writeFileSync(nodePath.join(publicDir, 'comparison/LICENSE.txt'), notices.join('\n\n') + '\n')
  unlinkSync(manifest)
}

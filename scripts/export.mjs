import { mkdirSync, writeFileSync } from 'node:fs'
import nodePath from 'node:path'
import { encodeCsv } from '../src/data.mjs'
import { csvColumns, loadTheaters } from '../src/theaters.mjs'

const root = nodePath.resolve(import.meta.dirname, '..')

/**
 * 公開サイトとは独立して、スクリーン一覧と項目別の日付を出力する。
 * @param {string} [output] - CSVの出力先
 */
export function exportCsv (output = nodePath.join(root, 'build')) {
  const entries = loadTheaters(nodePath.join(root, 'data/theaters'))
  mkdirSync(output, { recursive: true })
  writeFileSync(nodePath.join(output, 'screens.csv'), encodeCsv(entries.map(entry => entry.row), csvColumns))
  writeFileSync(nodePath.join(output, 'dates.csv'), encodeCsv(entries.flatMap(entry => entry.dates)))
}

if (import.meta.main) exportCsv()

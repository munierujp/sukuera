import assert from 'node:assert/strict'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import nodePath from 'node:path'
import config from '../.lighthouserc.json' with { type: 'json' }

const device = process.argv[2]
assert.ok(device === 'mobile' || device === 'desktop')
const directory = nodePath.join('build', 'lighthouse-' + device)
const reports = JSON.parse(readFileSync(nodePath.join(directory, 'manifest.json'), 'utf8'))
const { numberOfRuns } = config.ci.collect
assert.equal(reports.length, numberOfRuns)
assert.equal(new Set(reports.map(report => report.htmlPath)).size, numberOfRuns)
assert.equal(new Set(reports.map(report => report.jsonPath)).size, numberOfRuns)

// Lighthouse CI は代表レポートを最後に書き出すため、日時順に並べ直す。
reports.sort((a, b) => a.htmlPath.localeCompare(b.htmlPath))
const categories = ['performance', 'accessibility', 'best-practices', 'seo']
const scores = reports.map(({ summary }) => categories.map(category => {
  const value = summary[category]
  assert.ok(Number.isFinite(value), category + ' のスコアがありません')
  return Math.round(value * 100)
}))
const medians = categories.map((_, index) => {
  const sorted = scores.map(row => row[index]).toSorted((a, b) => a - b)
  return sorted[Math.floor(numberOfRuns / 2)]
})
const markdown = [
  '### Lighthouse (' + device + ')',
  '',
  '| レポート | パフォーマンス | アクセシビリティ | ベストプラクティス | SEO |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...reports.map((report, index) => '| ' + nodePath.basename(report.htmlPath) + ' | ' + scores[index].join(' | ') + ' |'),
  '| **中央値** | ' + medians.join(' | ') + ' |',
  ''
].join('\n')

writeFileSync(nodePath.join(directory, 'summary.md'), markdown)
process.stdout.write(markdown)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)

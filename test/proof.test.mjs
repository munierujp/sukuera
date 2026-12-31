import assert from 'node:assert/strict'
import test from 'node:test'
import { proofHeading, screenContext } from '../src/proof.js'

test('判定の相違は個別出典や調査状況よりも優先して見出しに表示する', () => {
  const field = { column: '側面スクリーン方式', evidence: '未確認', isSurvey: false, hasCitations: false, conflict: false }
  assert.equal(proofHeading(field), 'スクリーンの参考資料')
  assert.equal(proofHeading({ ...field, isSurvey: true }), '調査した資料')
  assert.equal(proofHeading({ ...field, hasCitations: true }), '調査した資料')
  assert.equal(proofHeading({ ...field, hasCitations: true, conflict: true }), '調査した資料（判定の相違あり）')
})

test('IMAXの最大画角と公表寸法、公式寸法から算出した比率を区別する', () => {
  const screen = {
    format: 'IMAX',
    video: 'IMAXレーザー／GTテクノロジー',
    size: '20×14',
    ratio: '1.43:1',
    isSize: false,
    isFromSize: false,
    isDolby: false,
    isMissing: false,
  }
  assert.match(screenContext(screen), /最大の画角/)
  assert.match(screenContext({ ...screen, isSize: true }), /劇場の公表値/)
  assert.match(screenContext({ ...screen, format: '4DX', isFromSize: true }), /20×14 m.*比率を算出/)
})

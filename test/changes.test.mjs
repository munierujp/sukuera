import assert from 'node:assert/strict'
import test from 'node:test'
import { renderChanges } from '../scripts/changes.mjs'

const entry = { date: '2026-12-01', type: 'addition', theater: '劇場A', description: '新規掲載' }

test('劇場データの更新記録がないときは更新日を表示しない', () => {
  assert.deepEqual(renderChanges([]), { summary: '', history: '<p>記録開始以降の更新はありません。</p>' })
})

test('更新日が新しい順に5日分を表示し、同日の記録はまとめる', () => {
  const entries = Array.from({ length: 5 }, (_, i) => ({ ...entry, date: '2026-12-0' + (i + 1) }))
  entries.push({ ...entry, date: '2026-12-05', type: 'correction', screen: '3', format: 'ScreenX', description: '旧型→新型' })
  const { summary, history } = renderChanges(entries)
  assert.match(summary, /データ更新日.*2026年12月5日/)
  assert.doesNotMatch(history, /older-changes/)
  assert.equal(history.match(/<details class="change-day"/g).length, 5)
  assert.match(history, /12月5日.*追加 1件.*訂正 1件.*劇場A ／ 3 ／ ScreenX.*旧型→新型.*12月4日/)
  const updated = renderChanges([...entries, { ...entry, date: '2026-12-06', type: 'removal' }])
  assert.match(updated.summary, /2026年12月6日/)
  assert.match(updated.history, /12月6日.*終了.*12月2日.*<details class="older-changes"><summary>さらに表示（過去1日分）.*12月1日.*<\/details>/)
})

test('最新日が5件以下ならその日だけ開き、6件以上なら全日を閉じる', () => {
  const latest = { ...entry, date: '2026-12-02' }
  const changes = [entry, latest, latest, latest, latest, latest]
  const { history } = renderChanges(changes)
  assert.match(history, /^<details class="change-day" open><summary>.*12月2日.*追加 5件/)
  assert.equal(history.match(/ open>/g).length, 1)
  const many = renderChanges([...changes, { ...latest, type: 'removal' }])
  assert.doesNotMatch(many.history, / open>/)
  assert.match(many.history, /追加 5件.*終了 1件<\/span><\/summary>/)
})

test('劇場全体の変更はスクリーンを省略でき、名称と説明は文字として表示する', () => {
  const { history } = renderChanges([{ ...entry, type: 'change', theater: 'A&B', description: '<改装>' }])
  assert.match(history, /変更.*A&amp;B<\/b>.*&lt;改装&gt;/)
})

test('更新記録の存在しない日付、未知の種別、必須項目の欠落や誤記を拒否する', () => {
  for (const invalid of [{ date: '2026-02-29' }, { date: '2026-1-2' }, { type: 'other' }, { theater: ' ' },
    { description: undefined }, { screen: 3 }, { format: '' }, { typo: true }]) {
    assert.throws(() => renderChanges([{ ...entry, ...invalid }]), /changes.json/)
  }
})

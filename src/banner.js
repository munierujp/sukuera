// 一覧の描画前に閉じたバナーを隠し、読み込み後のレイアウトのずれを防ぐ。
try {
  if (localStorage.getItem('screenx-contribute-hidden') === '1')document.documentElement.toggleAttribute('data-contribute-hidden', true)
} catch {}

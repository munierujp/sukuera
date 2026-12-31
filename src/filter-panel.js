import { autoUpdate } from '@floating-ui/dom'

/**
 * パネルを開いている間だけ、操作元の移動や表示領域の変化に追従する。
 * @param {object} options - 配置の条件
 * @param {globalThis.HTMLElement} options.panel - 絞り込みパネル
 * @param {globalThis.HTMLElement} options.trigger - 操作元のボタン
 * @param {globalThis.HTMLElement} options.grid - 一覧のスクロール領域
 * @param {globalThis.HTMLElement} [options.frozen] - 手前に固定された劇場列
 * @param {number} options.minimum - 操作に必要な高さ
 * @param {() => void} options.onExit - ボタンが見えなくなったときの処理
 * @returns {() => void} 監視の解除
 */
export function watchFilterPanel ({ panel, trigger, grid, frozen, minimum, onExit }) {
  /** @type {boolean|undefined} */
  let panelAbove
  let wasVisible = false
  return autoUpdate(trigger, panel, () => {
    const r = trigger.getBoundingClientRect()
    const inset = Number(globalThis.getComputedStyle(document.documentElement).scrollPaddingTop.replace(/px$/, '')) || 0
    // キーボード操作などで開いた直後は、操作元へのスクロールが終わっていない場合がある。
    let isVisible = r.bottom >= inset && r.top <= globalThis.innerHeight
    if (isVisible && trigger.classList.contains('column-filter')) {
      const box = grid.getBoundingClientRect()
      const start = frozen?.getBoundingClientRect().right ?? box.left
      isVisible = r.right > start && r.left < box.right
    }
    if (wasVisible && !isVisible) return onExit()
    wasVisible = isVisible
    const viewport = window.visualViewport
    const offset = viewport?.offsetTop || 0
    const top = Math.max(offset, inset)
    const height = (viewport?.height || globalThis.innerHeight) + offset - top
    const left = viewport?.offsetLeft || 0
    const width = viewport?.width || document.documentElement.clientWidth
    const pad = 8; const gap = 6
    panel.style.maxWidth = Math.max(0, width - 2 * pad) + 'px'
    panel.style.maxHeight = ''
    const maxHeight = Math.min(Number(globalThis.getComputedStyle(panel).maxHeight.replace(/px$/, '')) || height, height - pad * 2)
    const below = top + height - r.bottom - gap - pad; const above = r.top - top - pad - gap
    if (panelAbove === undefined || (panelAbove ? above : below) < Math.min(260, panel.offsetHeight)) {
      panelAbove = below < Math.min(maxHeight, panel.offsetHeight) && above > below
    }
    const up = panelAbove
    const free = up ? above : below
    const available = free >= Math.min(panel.offsetHeight, minimum) ? Math.min(free, maxHeight) : maxHeight
    panel.style.maxHeight = available + 'px'
    let x = r.left
    if (x + panel.offsetWidth > left + width - pad)x = r.right - panel.offsetWidth
    panel.style.left = Math.max(left + pad, Math.min(x, left + width - panel.offsetWidth - pad)) + 'px'
    const y = up ? r.top - panel.offsetHeight - gap : r.bottom + gap
    panel.style.top = Math.max(top + pad, Math.min(y, top + height - panel.offsetHeight - pad)) + 'px'
  })
}

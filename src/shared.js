const el = id => document.getElementById(id)
// Each wing pivots around its shared edge with the front screen.
const screenPanel = (cls, start, width, content) =>
    `<svg class="${cls}" viewBox="${start} 0 ${width} 200" preserveAspectRatio="none">${content}</svg>`
/**
 * 正面の比率差から余白率またはカット率を計算する。
 * @param {number} screen - 正面スクリーンの比率
 * @param {number} film - 作品の比率
 * @returns {number} 面積に占める割合
 */
function unusedArea (screen, film) { return 1 - Math.min(film / screen, screen / film) }
/**
 * 割合を小数第1位までのパーセントで表示する。
 * @param {number} x - 0から1までの割合
 * @param {boolean} [isComplement] - 丸めた値を100%から引いて相性を表示する
 * @returns {string} 末尾のゼロを省いた表示
 */
function ratioPercent (x, isComplement = false) {
  const tenths = Math.round(x * 1000)
  return (isComplement ? 1000 - tenths : tenths) / 10 + '%'
}

/**
 * 図と一覧で同じ比率を選べるようにする。
 * @param {globalThis.HTMLSelectElement} select - 比率の選択欄
 */
function addRatioOptions (select) {
  const ratios = [[3 / 4, '3:4'], [4 / 3, '4:3'], [1.43, '1.43:1\u{3000}IMAX GT'], [1.66, '1.66:1'], [16 / 9, '16:9'], [1.85, '1.85:1\u{3000}ビスタ（FLAT）'], [1.9, '1.90:1\u{3000}IMAX'], [2, '2:1'], [2.08, '2.08:1'], [2.1, '2.10:1'], [2.12, '2.12:1'], [2.13, '2.13:1'], [2.2, '2.20:1'], [2.35, '2.35:1'], [2.39, '2.39:1\u{3000}シネスコ'], [2.4, '2.40:1'], [2.59, '2.59:1']]
  for (const [v, name] of ratios)select.add(new globalThis.Option(name, v))
}

/**
 * 元の寸法を保持し、画像全体を表示用に縮小する。
 * @param {globalThis.File} file - 端末で選んだ画像
 * @returns {Promise<{width: number, height: number, url: string}>} 元の寸法と表示用の画像URL
 */
async function readFilmImage (file) {
  const bitmap = await globalThis.createImageBitmap(file)
  try {
    const { width, height } = bitmap
    const scale = Math.min(1, 1920 / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return { width, height, url: canvas.toDataURL('image/jpeg', 0.92) }
  } finally {
    bitmap.close()
  }
}

/**
 * 画像の読み書きが確定してから結果を返し、接続を閉じる。
 * @template T
 * @param {globalThis.IDBTransactionMode} mode - アクセス方法
 * @param {(store: globalThis.IDBObjectStore) => globalThis.IDBRequest<T>} run - 画像に対する操作
 * @returns {Promise<T>} 操作の結果
 */
function imageTransaction (mode, run) {
  return new Promise((resolve, reject) => {
    const open = globalThis.indexedDB.open('sukuera-simulator', 1)
    open.addEventListener('upgradeneeded', () => {
      open.result.createObjectStore('images', { keyPath: 'id', autoIncrement: true })
    })
    open.addEventListener('error', () => reject(open.error))
    open.addEventListener('success', () => {
      const db = open.result
      try {
        const transaction = db.transaction('images', mode)
        const request = run(transaction.objectStore('images'))
        transaction.addEventListener('complete', () => resolve(request.result))
        transaction.addEventListener('abort', () => reject(transaction.error))
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    })
  })
}

/**
 * 削除対象の画像を示し、明示的に削除が選ばれた場合だけ許可する。
 * @param {globalThis.HTMLImageElement} thumbnail - 削除する画像
 * @returns {Promise<boolean>} 削除を確定したか
 */
function confirmImageRemoval (thumbnail) {
  const dialog = el('remove-dialog')
  const preview = el('remove-preview')
  preview.replaceChildren(thumbnail.cloneNode())
  el('remove-name').textContent = thumbnail.alt
  dialog.returnValue = ''
  dialog.showModal()
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      preview.replaceChildren()
      el('remove-name').textContent = ''
      resolve(dialog.returnValue === 'delete')
    }, { once: true })
  })
}

/**
 * 端末の画像全体を正面の映像として使う。
 * @param {globalThis.HTMLSelectElement} film - 作品の比率
 * @param {(imageId: number | 'sample' | undefined, isRestoring: boolean) => void} update - 比較図を更新する処理
 */
function mountImagePicker (film, update) {
  const image = el('user-film')
  const custom = new globalThis.Option()
  const picker = el('image-file')
  const status = el('image-status')
  const landscape = el('landscape-image')
  enableBackdropClose(el('remove-dialog'))
  const add = el('choose-image')
  const selectionKey = 'sukuera-film-image'
  let active = landscape

  /**
   * 選択した画像と作品比率を比較図に反映する。
   * @param {globalThis.HTMLButtonElement} button - 選んだサムネイル
   * @param {{width: number, height: number, url: string, id?: number}} [photo] - 端末から追加した画像
   * @param {boolean} [isRestoring] - 前回の選択を復元しているか
   */
  function select (button, photo, isRestoring = false) {
    if (active === button) return
    active.setAttribute('aria-pressed', 'false')
    active = button
    active.setAttribute('aria-pressed', 'true')
    custom.remove()
    film.disabled = Boolean(photo)
    if (photo) {
      film.dataset.previousFilm ??= film.value
      const ratio = photo.width / photo.height
      const value = String(ratio)
      if ([...film.options].every(option => option.value !== value)) {
        custom.value = value
        custom.text = ratio.toFixed(2) + ':1（画像）'
        film.add(custom)
      }
      film.value = value
      image.setAttribute('x', -100 * ratio)
      image.setAttribute('width', 200 * ratio)
      image.setAttribute('href', photo.url)
    } else {
      image.removeAttribute('href')
      film.value = film.dataset.previousFilm
      delete film.dataset.previousFilm
    }
    status.textContent = ''
    try {
      if (photo?.id) localStorage.setItem(selectionKey, String(photo.id))
      else localStorage.removeItem(selectionKey)
    } catch {}
    el('film-source').hidden = !photo
    el('wing-help').hidden = !photo
    update(photo ? photo.id : 'sample', isRestoring)
  }

  /**
   * 画像を選択するボタンと個別の削除ボタンを並べる。
   * @param {string} name - ファイル名
   * @param {{width: number, height: number, url: string, id?: number}} photo - 追加した画像
   * @returns {globalThis.HTMLButtonElement} 追加した選択ボタン
   */
  function appendImage (name, photo) {
    const item = document.createElement('div')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'film-thumb'
    button.setAttribute('aria-pressed', 'false')
    const thumbnail = document.createElement('img')
    thumbnail.draggable = false
    thumbnail.alt = name
    thumbnail.src = photo.url
    button.append(thumbnail)
    button.addEventListener('click', () => select(button, photo))
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'remove-image'
    remove.setAttribute('aria-haspopup', 'dialog')
    remove.textContent = '×'
    remove.setAttribute('aria-label', name + 'を削除')
    remove.addEventListener('click', async () => {
      if (!await confirmImageRemoval(thumbnail)) return
      if (photo.id) {
        remove.disabled = true
        try {
          await imageTransaction('readwrite', store => store.delete(photo.id))
        } catch {
          remove.disabled = false
          status.textContent = '保存した画像を削除できませんでした。もう一度お試しください。'
          return
        }
      }
      if (active === button) select(landscape)
      item.remove()
      active.focus()
    })
    item.append(button, remove)
    add.before(item)
    return button
  }

  /** 追加順にサムネイルを復元し、前回選んだ画像があれば表示する。 */
  async function restoreImages () {
    add.disabled = true
    try {
      const photos = await imageTransaction('readonly', store => store.getAll())
      if (!add.isConnected) return
      let selected
      try { selected = localStorage.getItem(selectionKey) } catch {}
      for (const photo of photos) {
        const button = appendImage(photo.name, photo)
        if (String(photo.id) === selected) select(button, photo, true)
      }
    } catch {
      status.textContent = 'このブラウザでは保存した画像を読み込めません。'
    } finally {
      add.disabled = false
    }
  }

  restoreImages()

  landscape.addEventListener('click', () => select(landscape))
  add.addEventListener('click', () => picker.click())
  picker.addEventListener('change', () => {
    addImages([...picker.files])
    picker.value = ''
  })

  const gallery = el('film-images')
  gallery.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = add.disabled ? 'none' : 'copy'
    gallery.classList.toggle('dragging', !add.disabled)
  })
  gallery.addEventListener('dragleave', event => {
    if (!gallery.contains(event.relatedTarget)) gallery.classList.remove('dragging')
  })
  gallery.addEventListener('drop', event => {
    gallery.classList.remove('dragging')
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    addImages([...event.dataTransfer.files])
  })

  /**
   * ファイル選択とドロップで受け取った画像を順に追加する。
   * @param {globalThis.File[]} files - 追加するファイル
   */
  async function addImages (files) {
    if (add.disabled || files.length === 0) return
    add.disabled = true
    let hasFailures = false
    let hasUnsaved = false
    status.textContent = '画像を読み込んでいます…'
    for (const file of files) {
      try {
        // 大きな画像を同時に展開しないように順番に読み込む。
        const photo = await readFilmImage(file)
        try {
          photo.id = await imageTransaction('readwrite', store => store.add({ ...photo, name: file.name }))
        } catch {
          hasUnsaved = true
        }
        if (!add.isConnected) return
        select(appendImage(file.name, photo), photo)
      } catch {
        hasFailures = true
      }
    }
    add.disabled = false
    status.textContent = (hasFailures ? '一部の画像を読み込めませんでした。' : '') +
      (hasUnsaved ? '保存できなかった画像は、このページを開いている間だけ使えます。' : '')
  }
}

/**
 * 映像の座標系で白枠の外側を斜線にする。
 * @param {number} fw - 映像の半幅
 * @param {number} cw - 枠の半幅
 * @param {number} ch - 枠の半高
 * @param {number} x - 映像の横移動量
 * @param {number} y - 映像の縦移動量
 * @returns {string} 外周と白枠のパス
 */
function cutPath (fw, cw, ch, x, y) {
  return `M${-fw} 0H${fw}V200H${-fw}Z M${-cw - x} ${100 - ch - y}H${cw - x}V${100 + ch - y}H${-cw - x}Z`
}

/**
 * 白枠を固定し、正面図と側面付きの図で同じ位置を切り出す。
 * @param {number} f - 作品の比率
 * @param {number} s - 正面スクリーンの比率
 * @param {globalThis.AbortSignal} signal - 図の再描画時に操作を解除するシグナル
 * @param {{position: number}} crop - 画面を移動しても維持する切り出し位置
 */
function setupCrop (f, s, signal, crop) {
  const film = el('crop-film')
  const stages = [film.parentElement, el('sxFill')]
  const isHorizontal = f > s
  const axis = isHorizontal ? '左右' : '上下'
  for (const prefix of ['', 'sx-']) {
    el(prefix + 'crop-controls').hidden = f === s
    el(prefix + 'crop-help').textContent = `白枠内の映像を${axis}にドラッグして、切り出し位置を調整できます。`
  }
  if (f === s) return
  const fw = 100 * f
  const zoom = Math.max(1, s / f)
  const cw = Math.min(fw, 100 * s)
  const ch = 100 / zoom
  const difference = unusedArea(s, f)
  const total = Math.round(difference * 1000)
  const front = el('sxFill').querySelector(':scope .front svg')
  const still = film.querySelector('.still')
  const masks = document.querySelectorAll('#crop-film .cutMask, #sxFill .cutMask')
  const wings = el('sxFill').querySelectorAll(':scope .wing use')
  const resets = [el('center-crop'), el('sx-center-crop')]
  const move = value => {
    const position = Math.max(-1, Math.min(1, value))
    crop.position = position
    for (const reset of resets) reset.disabled = Math.abs(position) < 1e-12
    const x = (fw - cw) * position
    const y = (100 - ch) * position
    still.style.translate = `${50 * x / fw}% ${y / 2}%`
    for (const mask of masks) mask.setAttribute('d', cutPath(fw, cw, ch, x, y))
    front.setAttribute('x', (x - fw) * zoom)
    const top = 100 + (y - 100) * zoom
    front.setAttribute('y', top)
    for (const wing of wings) wing.setAttribute('transform', `translate(0 ${top}) scale(${zoom})`)
    // 表示値の和が常に合計と一致するよう、後半は差し引いて求める。
    const first = Math.round(total * (1 - position) / 2)
    const text = `${axis[0]} ${first / 10}%・${axis[1]} ${(total - first) / 10}%`
    for (const stage of stages) {
      stage.setAttribute('aria-valuenow', Math.round(50 + (isHorizontal ? position : -position) * 50))
      stage.setAttribute('aria-valuetext', text)
    }
    el('fillResult').querySelector('small').textContent = text
    el('sxFillText').querySelector('small').textContent = text
  }
  const bindCrop = stage => {
    const isSideView = stage === el('sxFill')
    const target = isSideView ? stage : film
    const frame = isSideView ? stage.querySelector('.front') : el('crop-screen')
    stage.removeAttribute('aria-hidden')
    stage.tabIndex = 0
    stage.setAttribute('role', 'slider')
    stage.setAttribute('aria-label', isSideView ? 'ScreenX・ULTRA 4DXの映像の切り出し位置' : '映像の切り出し位置')
    stage.setAttribute('aria-orientation', isHorizontal ? 'horizontal' : 'vertical')
    target.dataset.axis = isHorizontal ? 'x' : 'y'
    signal.addEventListener('abort', () => {
      delete target.dataset.axis
      stage.setAttribute('aria-hidden', 'true')
      for (const name of ['tabindex', 'role', 'aria-label', 'aria-orientation', 'aria-valuenow', 'aria-valuetext']) stage.removeAttribute(name)
    })
    const keys = isHorizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
    stage.addEventListener('keydown', event => {
      const step = keys.indexOf(event.key)
      if (step === -1) return
      event.preventDefault()
      move(crop.position + (step === 0 ? -0.02 : 0.02))
    }, { signal })
    const coordinate = event => isHorizontal ? event.clientX : event.clientY
    let start = 0
    let limit = 0
    target.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return
      const rect = frame.getBoundingClientRect()
      // 白枠の寸法から、各図の縮尺に応じた片側のはみ出し量を求める。
      limit = (isHorizontal ? rect.width : rect.height) * difference / (1 - difference) / 2
      start = coordinate(event) - crop.position * limit
      target.setPointerCapture(event.pointerId)
    }, { signal })
    target.addEventListener('pointermove', event => {
      if (target.hasPointerCapture(event.pointerId)) move((coordinate(event) - start) / limit)
    }, { signal })
  }
  for (const reset of resets) reset.addEventListener('click', () => move(0), { signal })
  for (const stage of stages) bindCrop(stage)
  move(crop.position)
}

/**
 * 正面と側面の比較図を初期化する。
 * @param {string} [initialFilm] - 作品の比率
 * @param {string} [initialScreen] - スクリーンの比率
 * @param {(film: string, screen: string) => void} [onChange] - 選択した比率を保存する処理
 * @param {{imageId: number | 'sample' | undefined, position: number}} [crop] - 選択画像と切り出し位置
 */
function mountRatios (initialFilm = '1.85', initialScreen = '2.39', onChange, crop) {
  crop ??= { imageId: 'sample', position: 0 }
  const film = el('filmRatio'); const screen = el('screenRatio')
  const swap = el('swap-ratios')
  addRatioOptions(film)
  addRatioOptions(screen)
  film.value = initialFilm; screen.value = initialScreen
  let cropEvents
  /** 作品と正面スクリーンの選択に合わせて比較図を描き直す。 */
  function draw () {
    const f = Number(film.value); const s = Number(screen.value)
    swap.disabled = film.disabled || f === s
    const source = film.disabled ? 'user-film' : 'sxLandscape'
    const original = el('wings').querySelector(':scope .sx-original svg')
    const halfWidth = film.disabled ? 100 * f : 300
    original.setAttribute('viewBox', `${-halfWidth} 0 ${2 * halfWidth} 200`)
    original.querySelector('use').setAttribute('href', '#' + source)
    drawRatios(f, s, '', true, source)
    cropEvents?.abort()
    cropEvents = new AbortController()
    setupCrop(f, s, cropEvents.signal, crop)
  }
  const updateRatios = () => {
    crop.position = 0
    draw()
    onChange?.(film.dataset.previousFilm ?? film.value, screen.value)
  }
  // 保存画像を非同期に読み込む間は、サンプル画像にその位置を適用しない。
  const saved = { ...crop }
  if (saved.imageId !== 'sample') crop.position = 0
  crop.imageId = 'sample'
  mountImagePicker(film, (imageId, isRestoring) => {
    crop.imageId = imageId
    if (isRestoring && imageId === saved.imageId) {
      crop.position = saved.position
      draw()
    } else {
      updateRatios()
    }
  })
  film.addEventListener('change', updateRatios)
  screen.addEventListener('change', updateRatios)
  swap.addEventListener('click', () => {
    const previousFilm = film.value
    film.value = screen.value
    screen.value = previousFilm
    updateRatios()
  })
  draw()
}

/**
 * 見え方シミュレーターと一覧のダイアログに同じ縮尺で映像を描く。
 * @param {number} f - 作品の比率
 * @param {number} s - 正面スクリーンの比率
 * @param {string} [prefix] - 図のIDの接頭辞
 * @param {boolean} [shouldShowSides] - 側面の模式図も描くか
 * @param {string} [source] - 正面の映像に使うSVG画像のID
 */
function drawRatios (f, s, prefix = '', shouldShowSides = true, source = 'sxLandscape') {
  const target = id => el(prefix + id)
  const pct = ratioPercent
  /**
   * 比較図の枠の寸法を親要素に対する割合で指定する。
   * @param {string} id - 要素のID
   * @param {number} w - 幅の割合
   * @param {number} h - 高さの割合
   */
  function box (id, w, h) {
    const style = target(id).style
    style.width = w * 100 + '%'; style.height = h * 100 + '%'
  }
  box('originalFilm', Math.min(1, f / 2), Math.min(1, 2 / f))
  // Keep the screen at the same scale in both projections, including overscan.
  const h = Math.min(1, 2 / Math.max(f, s), f / s); const w = h * s / 2
  box('fit-screen', w, h); box('fitFilm', Math.min(1, f / s), Math.min(1, s / f))
  box('crop-film', w * Math.max(1, f / s), h * Math.max(1, s / f))
  box('crop-screen', Math.min(1, s / f), Math.min(1, f / s))
  const fw = 100 * f; const cw = Math.min(fw, 100 * s); const ch = Math.min(100, 100 * f / s)
  const mask = `<path class="cutMask" fill="url(#cutStripes)" fill-rule="evenodd" d="${cutPath(fw, cw, ch, 0, 0)}"/>`
  const frame = marked => `<use href="#${source}"/>${marked && f !== s ? mask : ''}`
  const still = marked => `<svg class="still" viewBox="${-fw} 0 ${2 * fw} 200">${frame(marked)}</svg>`
  target('originalFilm').innerHTML = target('fitFilm').innerHTML = still(false)
  target('crop-film').querySelector('svg')?.remove()
  target('crop-film').insertAdjacentHTML('afterbegin', still(true))

  const difference = unusedArea(s, f); const half = pct(difference / 2)
  const resultFor = isFill => {
    if (f === s) return '黒帯・カットなし'
    const isHorizontal = isFill ? f > s : f < s
    const axis = isHorizontal ? '左右' : '上下'
    const label = axis + (isFill ? 'をカット' : 'に黒帯')
    const marker = isFill ? 'cut' : 'bars'
    return `<span class="${marker}">${label} ${pct(difference)}</span><small>${axis}各 ${half}</small>`
  }
  for (const mode of ['Fit', 'Fill']) {
    const isFill = mode === 'Fill'
    const result = resultFor(isFill)
    target(isFill ? 'fillResult' : 'fitResult').innerHTML = result
    if (!shouldShowSides) continue
    target('sx' + mode + 'Text').innerHTML = result
    const zoom = isFill ? Math.max(1, s / f) : Math.min(1, s / f)
    const edge = 100 * s; const band = edge * 0.8
    const sideZoom = Math.max(1, zoom); const sideWidth = source === 'sxLandscape' ? (300 - fw) * sideZoom : 1
    const side = source === 'sxLandscape' ? `<use href="#sxLandscape" transform="translate(0 ${100 * (1 - sideZoom)}) scale(${sideZoom})"/>` : ''
    const height = Math.max(300, 200 * s / f)
    // 正面の元映像だけを切り出し、通常の比較図と同じ斜線を重ねてから拡大する。
    const front = `<svg x="${-fw * zoom}" y="${100 * (1 - zoom)}" width="${2 * fw * zoom}" height="${200 * zoom}" viewBox="${-fw} 0 ${2 * fw} 200" overflow="hidden">${frame(isFill)}</svg>`
    target('sx' + mode).innerHTML = `<div class="sx-scene" style="aspect-ratio:${2 * (edge + band)} / ${height};--panel-height:${20000 / height}%">
  ${screenPanel('wing left', -300 * sideZoom, sideWidth, side)}
  ${screenPanel('front', -edge, 2 * edge, front)}
  ${screenPanel('wing right', fw * sideZoom, sideWidth, side)}
  </div>`
  }
}

/**
 * closedby に未対応のブラウザーでも背景クリックで閉じる。
 * @param {globalThis.HTMLDialogElement} dialog - 対象のダイアログ
 */
function enableBackdropClose (dialog) {
  if ('closedBy' in dialog) return
  dialog.addEventListener('click', e => {
    const b = dialog.getBoundingClientRect()
    if (e.target === dialog && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom))dialog.close()
  })
}

/** 目次を先に閉じ、移動先の位置が確定してからブラウザにリンクを処理させる。 */
function mountHelpToc () {
  const toc = el('help-top')
  const toggle = toc.querySelector('.help-toc-toggle')
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true'
  for (const link of document.querySelectorAll('.help-back')) {
    link.addEventListener('click', () => toggle.setAttribute('aria-expanded', 'true'))
  }
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!isOpen())))
  toc.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (event.target.closest('a[href^="#"]')) toggle.setAttribute('aria-expanded', 'false')
  })
  // Tabで目次を離れたら、移動先のリンクを覆わないように閉じる。
  toc.addEventListener('focusout', event => {
    if (event.relatedTarget && !toc.contains(event.relatedTarget)) toggle.setAttribute('aria-expanded', 'false')
  })
  toc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen() || !toggle.offsetWidth) return
    event.preventDefault()
    toggle.setAttribute('aria-expanded', 'false')
    toggle.focus()
  })
}

export { addRatioOptions, enableBackdropClose, mountHelpToc, mountRatios, drawRatios, ratioPercent, unusedArea }

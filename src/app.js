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
  const ratios = [[4 / 3, '4:3'], [1.43, '1.43:1\u{3000}IMAX GT'], [1.66, '1.66:1'], [16 / 9, '16:9'], [1.85, '1.85:1\u{3000}ビスタ（FLAT）'], [1.9, '1.90:1\u{3000}IMAX'], [2, '2:1'], [2.08, '2.08:1'], [2.1, '2.10:1'], [2.12, '2.12:1'], [2.13, '2.13:1'], [2.2, '2.20:1'], [2.35, '2.35:1'], [2.39, '2.39:1\u{3000}シネスコ'], [2.4, '2.40:1'], [2.59, '2.59:1']]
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
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!isOpen())))
  toc.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (event.target.closest('a[href^="#"]')) toggle.setAttribute('aria-expanded', 'false')
  })
  toc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen() || !toggle.offsetWidth) return
    event.preventDefault()
    toggle.setAttribute('aria-expanded', 'false')
    toggle.focus()
  })
}

/** 単体版ではページを移動せずにヘルプを開く。 */
function mountGuide () {
  mountHelpToc()
  const guide = el('guide')
  enableBackdropClose(guide)
  guide.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]')
    if (!link) return
    event.preventDefault()
    // 単体版のシミュレーターと上映例はヘルプの外にある。
    if (link.hash === '#ratios' || link.hash === '#examples-title') {
      guide.close()
      const ratios = el('ratios')
      ratios.open = true
      const target = link.hash === '#ratios' ? ratios.querySelector('summary') : el('examples-title')
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
      return
    }
    const heading = guide.querySelector(link.hash)
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start' })
  })
  el('help-button').addEventListener('click', () => {
    guide.showModal()
    guide.scrollTop = 0
  })
}

mountRatios()
mountGuide()

const $ = id => document.getElementById(id); const panel = $('panel'); const find = $('find')
const norm = x => x.normalize('NFKC').replaceAll('✅', 'あり').replaceAll('❌', 'なし').toLowerCase().trim()
const viewGrid = $('grid')
const lifetime = new AbortController()
// 相性列を挿入しても元のデータと同じ列番号で見出しとセルを参照する。
const headerCells = Array.from(document.querySelector('thead tr').cells)
const headers = headerCells.map(th => th.textContent)
const venueIndex = headers.indexOf('劇場'); const prefIndex = headers.indexOf('都道府県')
const formatIndex = headers.indexOf('上映方式')
const formatBadges = new Map()
const groupIndex = headers.indexOf('グループ')
const notesIndex = headers.indexOf('備考')
const audioIndex = headers.indexOf('音響'); const videoIndex = headers.indexOf('映像方式')
const sideTypeIndex = headers.indexOf('側面スクリーン方式')
const sideAngleIndex = headers.indexOf('側面スクリーン角度')
const sideColumns = [sideTypeIndex, sideAngleIndex]
const firstEffect = headers.indexOf('雨')
const isEffect = i => i >= firstEffect && i < audioIndex
const effectColumns = headers.slice(firstEffect, audioIndex).map((name, k) => [firstEffect + k, name])
const fields = [venueIndex, groupIndex, prefIndex, 4, 6, ...sideColumns, audioIndex, videoIndex].map(i => [i, headers[i]]).concat(effectColumns)
const hasSides = format => format === 'ScreenX' || format === 'ULTRA 4DX'
const is4D = format => ['4DX', 'ULTRA 4DX', 'MX4D'].includes(format)
const mxNames = { 風: 'ウインド', 煙: 'フォグ', 水: 'ウォーターブラスト', フラッシュ: 'ストロボ', 香り: 'セント', 顔への風: 'エアーブラスト', 座面への刺激: 'シートポッパー', 振動: 'ランブラー', 耳・首元への風: 'ネックティクラー', 足元への刺激: 'レッグティクラー', 背中への刺激: 'バックポーカー' }
// Keep format exclusions distinct from venue records, even though both filter as なし.
const isExcludedByFormat = (format, i) => format === 'MX4D' && isEffect(i) && !Object.hasOwn(mxNames, headers[i])
const seatEffects = {
  耳・首元への風: {
    name: 'サイドエアー（エアーショット）',
    description: '4DXでは頬や耳元を空気がかすめ、MX4Dでは首元に風が当たります。熱を伴う演出は「熱風」で比較できます。',
    cj: '頬や耳元を空気がかすめます。',
    mx: '首元に風を当てます。'
  },
  足元への刺激: {
    name: 'レッグティックラー',
    description: '脚の周りで何かが動いたり、触れたりする感覚です。',
    cj: '足元に刺激を与えます。',
    mx: '脚に何かが触れる感覚を作ります。'
  },
  背中への刺激: {
    name: 'バックシェイカー／バックティックラー',
    description: '4DXでは背もたれからの振動や打撃、MX4Dでは背中をつつく刺激を指します。',
    cj: '背もたれからの振動や打撃を含みます。',
    mx: '背中をつつきます。'
  }
}
const isSeatEffect = i => Object.hasOwn(seatEffects, headers[i])
/**
 * 座席演出の見出しを部位と刺激の種類に分ける。
 * @param {string} label - 演出の共通名
 * @returns {globalThis.HTMLSpanElement} 見出し
 */
function seatTerm (label) {
  const term = document.createElement('span')
  term.className = 'head-term seat-term'
  const split = label.indexOf('への')
  term.append(label.slice(0, split), document.createElement('br'), label.slice(split))
  return term
}
const glossary = $('glossary'); const tip = $('brief-tip')
/**
 * 幅をそろえてスクリーンの形を描く。
 * @param {number} ratio - スクリーンの比率
 * @returns {string} 輪郭を表すSVGパス
 */
function screenDiagram (ratio) {
  const width = 82; const height = width / ratio
  return 'M15 ' + (33 - height / 2) + 'h' + width + 'v' + height + 'H15Z'
}
const definitions = {
  [formatIndex]: ['「Dolby Cinema」では、Dolby Visionの映像とDolby Atmosの立体音響を組み合わせた2つの上映方式を比較できます。', [
    ['Dolby Cinema', '客席や内装など、劇場の設計にもドルビーの仕様があります。'],
    ['Dolby Vision+Atmos', '劇場が独自に設計したシアターに両技術を導入します。三郷の「BESTIA」もこの方式です。']
  ]],
  6: ['正面スクリーンの幅と高さの比率です。IMAXは設備が対応する最大上映比率を示すため、スクリーンの実寸比とは異なる場合があります。長方形は横幅をそろえて形を比較したもので、実際の大きさは「正面スクリーンサイズ」で確認できます。', [
    ['ビスタ（FLAT）', '約1.85:1。シネスコより縦方向に余裕があります。', screenDiagram(1.85)],
    ['シネスコ', '約2.39:1。ビスタより横長です。', screenDiagram(2.39)],
    ['その他の比率', '数値は高さを1としたときの幅です。'],
    ['1.43:1', 'IMAXレーザー／GTテクノロジーで上映できる最大の画角です。対応作品では1.90:1より上下に映像が広がります。', screenDiagram(1.43)],
    ['1.90:1', 'IMAXレーザーとIMAXデジタルシアターで上映できる最大の画角です。GTでも上映できます。', screenDiagram(1.9)]
  ], '「作品の比率」を指定すると、作品全体を映した場合の映像を青、黒帯を黒で示します。'],
  7: ['正面のスクリーンを幅 × 高さの順にメートルで表示しています。左右の投影面は含みません。「約」は概算です。', [
    ['幅 × 高さ', '例えば 16.0×8.6 は幅16.0 m、高さ8.6 mです。作品によって実際に映像が出る範囲は変わります。']
  ]],
  [sideTypeIndex]: ['韓国の「ScreenX PLF」と109シネマズ箕面の「最新スペック版」を参考に、側面の素材と投影機で分けたスクエラ独自の分類です。', [
    ['新型', '左右の壁面にも正面と同様のスクリーン素材を使い、側面用の投影機も改良した方式です。'],
    ['旧型', '左右の壁面に直接映像を投影する方式です。'],
    ['未確認', '仕様が公表されていないか、資料によって判定が分かれています。']
  ], '導入年だけでは判定できません。投影面の形状については、各館の方式の情報アイコンから確認できます。'],
  [sideAngleIndex]: ['正面と側面のスクリーンが客席側につくる角度の目安です。劇場を上から見た図で、上が正面、円弧が角度を示します。', [
    ['直角', '約90°。左右のスクリーンの間隔は客席後方までほぼ一定です。', 'M24 55V11H88V55 M40 11A16 16 0 0 1 24 27 M72 11A16 16 0 0 0 88 27'],
    ['鈍角', '90°より大きく、客席後方ほど左右のスクリーンの間隔が広がります。', 'M10 55L30 11H82L102 55 M46 11A16 16 0 0 1 23.38 25.57 M66 11A16 16 0 0 0 88.62 25.57'],
    ['未確認', '公開資料から正面と側面の角度を判別できません。']
  ], '公式座席図や鑑賞記をもとに分類しています。「270度」は視界の広がりを示す表現で、設置角度の実測値ではありません。'],
  [videoIndex]: ['IMAXとDolbyの映像方式を示します。', [
    ['IMAXレーザー／GTテクノロジー', '2台の4Kレーザー映写機を使い、最大1.43:1に対応します。'],
    ['IMAXレーザー', '4Kレーザー映写機を使い、最大1.90:1に対応します。CoLaとXTをまとめています。'],
    ['IMAXデジタルシアター', '2Kのデジタル映写機を使い、最大1.90:1に対応します。'],
    ['Dolby Vision', '明るい部分と暗い部分の差や、豊かな色彩を表現する映像技術です。']]],
  [audioIndex]: ['各スクリーンに導入されている音響設備や対応方式です。作品・上映回によって、実際に使われる方式は変わります。', [
    ['5.1ch・7.1ch', '数字は音声のチャンネル構成です。「.1」は低音効果用です。6chは資料の表記をそのまま掲載しています。'],
    ['Dolby Atmos', '音の位置や移動を、頭上を含む立体的な空間で表現します。'],
    ['SAION・HDCS', '劇場独自の音響システム名です。'],
    ['SR・SRD・SRD-EX・DTS', '施設資料に記載された音声方式です。現在の上映チャンネル数はこの表記だけでは分かりません。']
  ]]
}
const effects = {
  ...Object.fromEntries(Object.entries(seatEffects).map(([name, seat]) => [name, seat.description])),
  雨: '上から水滴が降り、雨に打たれる感覚を再現します。',
  嵐: '強い風と水を組み合わせて、暴風雨を表現します。',
  煙: 'スクリーン付近などに煙を出し、霧や爆発を表現します。',
  雪: '雪のような粒が客席に舞い降ります。',
  水: '顔や体に水しぶきがかかります。上から降る水滴は「雨」で比較できます。',
  熱風: '温かい風で炎や爆発の熱を表現します。',
  フラッシュ: '強い光を瞬間的に点滅させ、雷や閃光を表現します。',
  香り: '場面に合わせて香りを放ちます。',
  バブル: '客席にシャボン玉を飛ばします。'
}
const meanings = { あり: '対応', なし: '非対応', 未確認: 'この館での対応は未確認です。', 休止情報: '休止の報告があり、再開を確認できていません。', 共通: '方式または系列の案内に掲載されていますが、館別の対応は未確認です。' }
for (let i = firstEffect; i < audioIndex; i++) {
  definitions[i] = [effects[headers[i]], [['✅ あり ／ ❌ なし', '❌ には上映方式自体が対応していない場合も含みます。'], ['共通', meanings['共通']], ['休止情報', meanings['休止情報']], ['未確認', meanings['未確認']]], '演出の有無や強さは作品や設備の稼働状況によって異なります。']
}
const icons = $('list-icons').content
const hintIcon = icons.querySelector('.hint-icon')
/**
 * 列の用語説明を開くボタンを作る。
 * @param {number} i - 列番号
 * @returns {globalThis.HTMLButtonElement} 説明ボタン
 */
function hintKey (i) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hint-key'
  b.setAttribute('aria-label', headers[i] + 'の説明'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'glossary')
  b.append(hintIcon.cloneNode(true))
  b.addEventListener('click', () => openDefinition(i)); return b
}
/**
 * 正面の比率や側面の角度を表す図を作る。
 * @param {number} i - 列番号
 * @param {string} d - SVGのパス
 * @param {boolean} [isCompact] - 小さな図を使うか
 * @returns {string} SVGのマークアップ
 */
function diagramSvg (i, d, isCompact = false) {
  const isPlan = i === sideAngleIndex
  const normalStroke = isPlan ? 3.2 : 2
  const compactStroke = isPlan ? 5 : 3
  const stroke = isCompact ? compactStroke : normalStroke
  let extra = ''
  if (isPlan)extra = '<path d="M56 49V26m-8 8 8-8 8 8" stroke-width="' + (isCompact ? 3.6 : 2) + '" fill="none"/>'
  return '<svg viewBox="0 0 112 66" aria-hidden="true" stroke="currentColor" stroke-width="' + stroke + '" stroke-linejoin="round" stroke-linecap="round"><path d="' + d + '" fill="currentColor" fill-opacity="' + (isPlan ? 0 : 0.2) + '"/>' + extra + '</svg>'
}
/**
 * 4Dの共通項目に対応する国内の劇場案内での呼び名を並べる。
 * @param {globalThis.HTMLDialogElement} dialog - 説明または出典ダイアログ
 * @param {number} i - 列番号
 */
function showEffectNames (dialog, i) {
  const box = dialog.querySelector('.effect-names')
  box.hidden = !isEffect(i)
  if (box.hidden) return
  const name = headers[i]
  const [cj, mx] = box.querySelectorAll('dd')
  cj.textContent = seatEffects[name]?.name ?? (name === '水' ? 'ミスト' : name)
  mx.textContent = mxNames[name] ?? '該当なし'
}
/**
 * 列に対応する用語の一覧と図を表示する。
 * @param {number} i - 列番号
 */
function openDefinition (i) {
  hideTip(); closePanel(false)
  const [lead, items, foot] = definitions[i]
  $('glossTitle').textContent = (isEffect(i) ? '4D演出\u{3000}' : '') + headers[i]
  const html = items.map(([name, desc, d]) => {
    const diagram = d ? diagramSvg(i, d) : ''
    return '<div class="def' + (d ? ' illustrated' : '') + '"><dt>' + diagram + '<span>' + name + '</span></dt><dd>' + desc + '</dd></div>'
  }).join('')
  $('explain').innerHTML = '<p>' + lead + '</p><dl>' + html + '</dl>' + (foot ? '<p class="foot">' + foot + '</p>' : '')
  showEffectNames(glossary, i)
  glossary.showModal(); glossary.scrollTop = 0
}
enableBackdropClose(glossary)
/**
 * セルの値に対応する短い説明を選ぶ。
 * @param {number} i - 列番号
 * @param {string} v - 候補の値
 * @returns {string} 読み上げとヒントに使う説明
 */
function brief (i, v) {
  if (isEffect(i)) return headers[i] + '\u{3000}' + (['あり', 'なし'].includes(v) ? meanings[v] + '。' : meanings[v] || v) + ' ' + effects[headers[i]]
  if (v === '未確認') return headers[i] + 'は未確認です。情報アイコンから調査内容の確認や情報提供ができます。'
  if (i === audioIndex && v === 'SAION -SR EDITION-') return '109シネマズプレミアム新宿の音響システムです。'
  const def = definitions[i][1].find(([label]) => label === v || label.split('・').includes(v))
  if (def && i === sideAngleIndex) return definitions[i][0] + ' ' + def[1]
  if (def) return def[1]
  if (i === 6) return definitions[6][1][2][1]
  if (i === 7) return definitions[7][0]
  if (i === audioIndex && v === '6ch') return 'チャンネル数が6と公表されています。音の配置は資料の表記だけでは分かりません。'
  if (i === audioIndex) return v.split('／').length > 1 ? '複数の対応方式を「／」で区切っています。上映回ごとの音響は劇場でご確認ください。' : definitions[audioIndex][0]
  return definitions[i][0]
}
const tips = new Map()
/**
 * 同じ説明を共有する要素とボタンを関連付ける。
 * @param {globalThis.HTMLElement} btn - ヒントの対象
 * @param {number} i - 列番号
 * @param {string} v - 候補の値
 */
function describe (btn, i, v) {
  if (!Object.hasOwn(definitions, i)) return
  btn.removeAttribute('title'); btn.querySelectorAll('.symbol[title]').forEach(el => el.removeAttribute('title'))
  const msg = brief(i, v)
  if (!tips.has(msg)) {
    const el = document.createElement('span'); el.id = 'definition-' + tips.size; el.hidden = true; el.textContent = msg; el.setAttribute('role', 'tooltip')
    tips.set(msg, el); viewGrid.after(el)
  }
  btn.dataset.brief = tips.get(msg).id; btn.setAttribute('aria-describedby', btn.dataset.brief)
}
let pointing; let delay
/** 表示予約を解除し、ヒントを閉じる。 */
function hideTip () { clearTimeout(delay); tip.hidden = true; pointing = undefined }
/**
 * ボタンの位置を確認してヒントの表示を予約する。
 * @param {globalThis.HTMLElement} btn - ヒントの対象
 */
function scheduleTip (btn) {
  if (pointing === btn && !tip.hidden) { clearTimeout(delay); return }
  hideTip(); pointing = btn
  delay = setTimeout(() => {
    if (!btn.isConnected || btn.getClientRects().length === 0 || document.querySelector('dialog[open]')) return hideTip()
    const r = btn.getBoundingClientRect()
    tip.textContent = $(btn.dataset.brief).textContent; tip.hidden = false
    tip.style.left = Math.max(6, Math.min(globalThis.innerWidth - tip.offsetWidth - 6, (r.left + r.right - tip.offsetWidth) / 2)) + 'px'
    tip.style.top = (r.top >= tip.offsetHeight + 9 ? r.top - tip.offsetHeight - 5 : r.bottom + 5) + 'px'
  }, 300)
}
/**
 * ボタンからヒントへの移動中は表示を維持する。
 * @param {Event} [e] - ポインターの移動イベント
 */
function leaveTip (e) {
  if (pointing?.contains(e.relatedTarget) || tip.contains(e.relatedTarget)) return
  clearTimeout(delay); delay = setTimeout(hideTip, 140)
}
viewGrid.addEventListener('pointerover', e => { const b = e.target.closest('[data-brief]'); if (b && e.pointerType !== 'touch')scheduleTip(b) })
viewGrid.addEventListener('pointerout', e => { if (e.target.closest('[data-brief]'))leaveTip(e) })
viewGrid.addEventListener('focusin', e => { if (e.target.matches('[data-brief]:focus-visible'))scheduleTip(e.target) })
viewGrid.addEventListener('focusout', hideTip)
tip.addEventListener('pointerenter', () => clearTimeout(delay)); tip.addEventListener('pointerleave', leaveTip)
document.addEventListener('keydown', e => { if (e.key === 'Escape')hideTip() }, { signal: lifetime.signal })
document.addEventListener('scroll', hideTip, { capture: true, signal: lifetime.signal }); window.addEventListener('resize', hideTip, { signal: lifetime.signal })
document.addEventListener('pointerdown', hideTip, { capture: true, signal: lifetime.signal })
for (const [i, th] of headerCells.entries()) {
  if (!Object.hasOwn(definitions, i)) continue
  if (sideColumns.includes(i))th.innerHTML = '<span class="head-term"><span class="prefix">側面スクリーン</span>' + headers[i].slice(7) + '</span>'
  if (isSeatEffect(i))th.replaceChildren(seatTerm(headers[i]))
  if (isExcludedByFormat('MX4D', i))th.dataset.excluded = ''
  th.append(hintKey(i))
}

/**
 * 4D演出の対応状況を記号に変換する。
 * @param {number} i - 列番号
 * @param {string} v - 候補の値
 * @returns {string} 表示する記号または元の値
 */
function effectLabel (i, v) {
  if (!isEffect(i)) return v
  if (v === 'あり') return '✅'
  return v === 'なし' ? '❌' : v
}
// 県旗や土地をイメージした配色。値は色相と背景の濃さの補正値。
const prefColors = new Map([
  ['北海道', [195, 2]], // 雪と氷
  ['青森県', [356, 4]], ['岩手県', [168, 3]], ['宮城県', [148, 1]],
  ['秋田県', [44, 2]], ['山形県', [347, 4]], ['福島県', [327, 2]],
  ['茨城県', [229, 3]], ['栃木県', [98, 3]], ['群馬県', [275, 2]],
  ['埼玉県', [0, 3]], ['千葉県', [215, 3]], ['東京都', [136, 3]], ['神奈川県', [189, 2]],
  ['新潟県', [339, 1]], ['富山県', [202, 2]], ['石川県', [41, 4]],
  ['福井県', [218, 1]], ['山梨県', [285, 3]], ['長野県', [25, 2]],
  ['岐阜県', [172, 1]], ['静岡県', [88, 4]], ['愛知県', [46, 4]], // お茶・金のしゃちほこ
  ['三重県', [158, 2]], ['滋賀県', [205, 4]], ['京都府', [268, 4]],
  ['大阪府', [226, 4]], ['兵庫県', [191, 4]], ['奈良県', [21, 3]], ['和歌山県', [32, 1]],
  ['鳥取県', [48, 2]], ['島根県', [346, 2]], ['岡山県', [333, 2]],
  ['広島県', [357, 3]], ['山口県', [38, 3]],
  ['徳島県', [235, 4]], ['香川県', [62, 2]], ['愛媛県', [31, 4]], ['高知県', [198, 4]],
  ['福岡県', [344, 3]], ['佐賀県', [125, 2]], ['長崎県', [211, 2]], ['熊本県', [7, 4]],
  ['大分県', [84, 2]], ['宮崎県', [35, 4]], ['鹿児島県', [300, 2]], ['沖縄県', [177, 4]]
])
/**
 * 都道府県に対応する配色を使う。
 * @param {string} name - 表示名
 * @returns {globalThis.Node} バッジまたは地名のテキスト
 */
function prefectureBadge (name) {
  const palette = prefColors.get(name)
  if (!palette) return document.createTextNode(name)
  const badge = document.createElement('span')
  badge.className = 'pref-badge'
  badge.textContent = name
  badge.style.setProperty('--hue', palette[0])
  badge.style.setProperty('--tone', palette[1] + '%')
  return badge
}
/**
 * 項目に応じて比率図、バッジ、テキストを選ぶ。
 * @param {number} i - 列番号
 * @param {string} value - 項目の値
 * @returns {globalThis.Node} 一覧とフィルターの表示要素
 */
function statusLabel (i, value) {
  if (i === 6) return ratioFigures(value)
  if (i === sideAngleIndex) {
    const path = definitions[i][1].find(([label]) => label === value)?.[2]
    if (!path) return document.createTextNode(value)
    const label = document.createElement('span')
    label.className = 'side-diagram'
    label.innerHTML = diagramSvg(i, path, true)
    label.append(value)
    return label
  }
  if (i === formatIndex && formatBadges.has(value)) return formatBadges.get(value).cloneNode(true)
  if (i === prefIndex) return prefectureBadge(value)
  const key = value
  let style
  if (i === sideTypeIndex) style = ({ 新型: 'positive', 旧型: 'negative', 未確認: 'neutral' })[key]
  else if (isEffect(i)) style = ({ 共通: 'neutral', あり: 'positive', なし: 'negative', 休止情報: 'caution', 終了報告: 'negative', 未確認: 'neutral' })[key]
  if (i === videoIndex && value.includes('／GT')) {
    const label = document.createElement('span')
    label.style.textWrap = 'balance'; label.append('IMAXレーザー／', document.createElement('wbr'), 'GTテクノロジー')
    return label
  }
  if (!style) return document.createTextNode(value)
  const tag = document.createElement('i'); tag.className = 'status ' + style; tag.textContent = effectLabel(i, value)
  if (tag.textContent !== value) {
    tag.classList.add('symbol'); tag.title = value; tag.setAttribute('role', 'img'); tag.setAttribute('aria-label', value)
  }
  return tag
}
const visionFormat = 'Dolby Vision+Atmos'
const isDolby = format => format === 'Dolby Cinema' || format === visionFormat
const body = viewGrid.querySelector('tbody')
const deferred = $('deferred-rows')
const rowElements = [...body.rows, ...(deferred?.content.querySelectorAll('tr') ?? [])]
const rows = rowElements.map(el => {
  const dataCells = Array.from(el.cells)
  const cells = dataCells.map((cell, i) => i === 3 ? cell.querySelector('.room-name').textContent : cell.dataset.value ?? cell.textContent)
  for (const [i] of effectColumns) {
    if (cells[i] !== '-' || !isExcludedByFormat(cells[4], i)) continue
    cells[i] = 'なし'
    el.cells[i].classList.remove('na')
    el.cells[i].dataset.excluded = ''
  }
  const format = cells[formatIndex]
  if (!formatBadges.has(format))formatBadges.set(format, el.cells[formatIndex].querySelector('strong'))
  if (isDolby(format))el.dataset.dolby = ''
  const screenId = el.cells[venueIndex].querySelector('.theater').href + '|' + cells[3]
  const descriptions = JSON.parse(el.dataset.descriptions || '{}')
  return { el, cells, dataCells, screenId, descriptions, seats: Number(cells[5]) }
})
// Googleフォームの事前入力用ID。質問を作り直した場合は対応するIDを更新する。
const reportEntries = {
  information: { theater: 1222615068, screen: 70689976, format: 1930921636, field: 57076351 },
  correction: { theater: 466080836, screen: 1312907020, format: 1594034207, field: 1484164672, current: 192872499 },
}

/**
 * 選んだフォームの事前入力欄だけをURLに含める。
 * @param {string} kind - フォームの種類
 * @param {object} values - スクリーンの掲載情報
 * @returns {string} Googleフォームの回答用URL
 */
function reportUrl (kind, values) {
  const url = new URL($('proof-reports').dataset[kind])
  url.search = 'usp=pp_url'
  const entries = Object.entries(reportEntries[kind])
  for (const [key, id] of entries) {
    url.searchParams.set('entry.' + id, values[key])
  }
  return url.href
}

const proof = $('proof-box')
/**
 * 出典からは報告先を選び直さず、該当するフォームを直接開く。
 * @param {string[]} cells - スクリーンの掲載情報
 * @param {number} index - 列番号
 */
function showProofReports (cells, index) {
  const value = cells[index]
  let current = value
  if (index === 5)current += '席'
  if (index === 7 && value.includes('×'))current += ' m'
  const item = {
    theater: cells[venueIndex],
    screen: cells[3],
    format: cells[formatIndex],
    field: isEffect(index) ? '4D演出（' + headers[index] + '）' : headers[index],
    current,
  }
  const links = $('proof-reports')
  links.replaceChildren()
  const add = (kind, label) => {
    const link = document.createElement('a')
    link.id = 'proof-' + kind
    link.className = 'proof-report'
    link.href = reportUrl(kind, item)
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = label
    link.setAttribute('aria-label', label + '（Googleフォームを新しいタブで開く）')
    links.append(link)
  }
  if (value === '未確認' || isIncomplete(index, value))add('information', '情報提供')
  if (value !== '未確認')add('correction', '誤りを報告')
}
$('proof-close').addEventListener('click', () => proof.close())
proof.addEventListener('click', e => {
  const r = proof.getBoundingClientRect()
  if (e.target === proof && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))proof.close()
})
const dateLabels = { checked: '最終確認日', research: '最終調査日', record: '掲載記録日' }
/**
 * 出典ダイアログに確認日、調査日、記録日のいずれかを表示する。
 * @param {globalThis.HTMLElement} box - 日付の表示先
 * @param {string[]} stamp - 日付の種類と年月日
 */
function showFieldDate (box, stamp) {
  box.replaceChildren()
  if (!stamp) { box.textContent = '確認日未記録'; return }
  const [kind, iso] = stamp; const [y, m, d] = iso.split('-').map(Number)
  const time = document.createElement('time')
  time.dateTime = iso; time.textContent = y + '年' + m + '月' + d + '日'
  box.append(dateLabels[kind], time)
  const hint = document.createElement('small')
  const pendingText = kind === 'research' ? '個別に調べた日の記録です。' : 'この項目の確認日は未記録です。'
  hint.textContent = kind === 'checked' ? '掲載内容を資料と照合' : pendingText
  box.append(hint)
}
// Identify the specific publisher or contributor, including on posting platforms.
const sourceSites = {
  'cj4dplex.com': 'CJ 4DPLEX',
  'movieon.jp': 'ムービーオンやまがた',
  'humax-cinema.co.jp': 'HUMAXシネマズ',
  'furec.jp': 'フューレック',
  'imax.furec.jp': '福山エーガル8シネマズ',
  'smt-cinema.com': '松竹マルチプレックスシアターズ',
  'midland-sq-cinema.jp': 'ミッドランドスクエア シネマ',
  'tohocinemas.co.jp': 'TOHOシネマズ',
  'dolby.com': 'Dolby',
  '109cinemas.net': '109シネマズ',
  'tjoy.jp': 'T・ジョイ',
  'earthcinemas.co.jp': 'アースシネマズ',
  'unitedcinemas.jp': 'ユナイテッド・シネマ',
  'img.unitedcinemas.jp': 'ユナイテッド・シネマ',
  'aeoncinema.com': 'イオンシネマ',
  'aeonentertainment.jp': 'イオンエンターテイメント',
  'cinema.korona.co.jp': 'コロナシネマワールド',
  'cinemasunshine.co.jp': 'シネマサンシャイン',
  'uscinemas.jp': 'USシネマ',
  'forum-movie.net': 'フォーラム',
  'image.forum-movie.net': 'フォーラム',
  'tohotheater.jp': 'TOHOシネマズ'
}
const outsideSites = {
  'eiga.com': ['個人投稿', '映画.com · 菊千代'],
  'cinebad.net': ['比較記事', 'cinebad.net'],
  'hirofun.com': ['比較資料', 'hirofun.com'],
  'idomizu.dev': ['比較記事', 'idomizu.dev'],
  's-style.machico.mu': ['取材記事', 'S-style Web'],
  'snr.co.jp': ['取材記事', 'サンライズ社'],
  'filmarks.com': ['鑑賞記', 'Filmarks'],
  'av.watch.impress.co.jp': ['取材記事', 'AV Watch'],
  'meieki.keizai.biz': ['報道写真', '名駅経済新聞'],
  'cinra.net': ['取材記事', 'CINRA'],
  'gigazine.net': ['取材記事', 'GIGAZINE'],
  'higacythm.com': ['鑑賞記', 'ヒガシィズム'],
  'phileweb.com': ['取材記事', 'PHILE WEB'],
  'ride-on-movie.com': ['鑑賞記', '映画館紹介'],
  'buminchan.net': ['鑑賞記'],
  'fukuoka-times.jp': ['取材記事'],
  'tanamon.hatenablog.jp': ['鑑賞記'],
  'movie.jorudan.co.jp': ['施設情報', '映画の時間'],
  'livewalker.com': ['施設情報', 'LiveWalker'],
  'cinefav.com': ['座席評', 'シネファボ'],
  'ja.wikipedia.org': ['百科事典', 'Wikipedia'],
  'detail.chiebukuro.yahoo.co.jp': ['Q&A', 'Yahoo!知恵袋'],
  'cinema.eiga.com': ['報道記事', '映画.com'],
  'cinema.ne.jp': ['比較記事', 'cinema.ne.jp'],
  'mart-magazine.com': ['体験記事', 'Mart'],
  'cinemadeamo.com': ['施設情報', 'シネマ・デ・アモ'],
  'iko-yo.net': ['施設情報', 'いこーよ'],
  'asoview.com': ['施設情報', 'アソビュー！'],
  'lmaga.jp': ['取材記事', 'Lmaga.jp'],
  'narakko.jp': ['取材記事', 'Narakko'],
  'chikushino.aeonmall.jp': ['施設公式', 'イオンモール筑紫野'],
  'parcocity.jp': ['施設公式', 'PARCO CITY'],
  'zest-system.com': ['鑑賞記', 'ゼストシステム'],
  'freetherock.com': ['施設情報'],
  'donohako.com': ['施設情報'],
  'art-filmfest.com': ['施設情報'],
  'asd-ykmr.online': ['比較資料'],
  'kozutsumi.net': ['比較資料'],
  'ne.jp': ['比較資料'],
  'nire.com': ['現地記録'],
  'trga.psumega.net': ['鑑賞記'],
  'emifulunlun.blogspot.com': ['ブログ'],
  'tabetainjya.com': ['取材記事'],
  's-imanani.com': ['取材記事'],
  'tohto.ne.jp': ['体験記事'],
  'tokujin.jp': ['体験記事'],
  'nobuneko.com': ['鑑賞記'],
  'kanimiso.blog.jp': ['鑑賞記'],
  'nandakke.hatenadiary.com': ['鑑賞記'],
  'ryukyu.link': ['劇場紹介'],
  'localtomiya.com': ['劇場紹介'],
  'kagoshima-sunday.com': ['劇場紹介'],
  'ehimedia.jp': ['劇場紹介'],
  'cinematograph.jp': ['劇場紹介']
}
/**
 * 出典のラベルとURLから発信元と資料の種類を読み取る。
 * @param {string[]} source - 資料名とURLの組
 * @returns {object} 出典の表示情報
 */
function sourceInfo (source) {
  const [label, href] = source
  const url = new URL(href); const host = url.hostname.replace(/^www\./, ''); const path = url.pathname
  const account = path.split('/', 2)[1]
  const official = sourceSites[host]
  let [kind, publisher = host] = outsideSites[host] || ['参考資料']
  if (official) {
    publisher = official
    if (host === 'dolby.com' || host === 'cj4dplex.com')kind = 'メーカー公式'
    else if (host === 'aeonentertainment.jp' || path.startsWith('/news/') || path.includes('/release/') || /公式導入資料/.test(label))kind = '公式発表'
    else if (/共通演出案内|公式演出一覧/.test(label))kind = '系列公式'
    else kind = '劇場公式'
  } else {
    switch (host) {
      case 'prtimes.jp': {
        kind = '公式発表'
        const company = { '000023468': 'CJ 4DPLEX', '000001956': '109シネマズ', '000034304': 'ユナイテッド・シネマ', '000024925': 'シネマサンシャイン', '000006849': 'シネマサンシャイン' }[path.split('.').at(-2)]
        publisher = company ? company + ' · PR TIMES' : 'PR TIMES'

        break
      }
      case 'x.com':
      case 'note.com':
        publisher = (host === 'x.com' ? 'X' : 'note') + ' · @' + account
        if (host === 'x.com') kind = /比較|ビスタ6館/.test(label) ? '比較資料' : '個人投稿'
        else kind = /比較|OwlCat|体感評価|池袋と豊洲/.test(label) ? '比較記事' : '鑑賞記'

        break
      case 'funtadelei4dx.exblog.jp':
        kind = label.includes('鑑賞記') ? '鑑賞記' : '比較資料'

        break
      case 'ameblo.jp':
        kind = label.includes('取材') ? '体験記事' : '鑑賞記'; publisher = 'Amebaブログ · ' + account

        break
 // No default
    }
  }
  let topic = label
  if (label === '公式') {
    const siteName = path.includes('screenx') ? '公式サイト・ScreenXの紹介' : '公式サイト・施設案内'
    topic = kind === '公式発表' ? '公式発表・導入情報' : siteName
  } else if (label === '資料')topic = host === 'cinema.ne.jp' ? '4DX全国一覧' : 'スクリーン情報'
  else if (label === '一覧' && host === 'ja.wikipedia.org')topic = '一覧・' + decodeURIComponent(path.split('/').pop())
  else if (label === '更新' || label === '更新情報')topic = label + '・熱風の対応状況'
  else if (label === '全国比較' || label === '関東比較')topic = label + '・ScreenX'
  else if (label === '館別設備・音響・公式寸法')topic = '館別設備・座席数・寸法・音響'
  else if (label === '公式施設案内・寸法')topic = '施設案内・座席数・寸法'
  else if (label === '座席・寸法')topic = label + '（4DX）'
  else if (label === '公式・音響')topic = kind === '公式発表' ? '音響設備の導入発表' : '施設案内・音響設備'
  else if (label === '座席' && kind === '劇場公式')topic = '施設案内・座席数'
  else if (label === '音響' && kind === '劇場公式')topic = '施設案内・音響設備'
  else if (label === '公式演出一覧')topic = '公式演出一覧・劇場ごとの違い'
  else if (label === '公式効果表')topic = '公式効果表・4DXの対応演出'
  if (label.startsWith('公式導入資料\u{3000}'))topic = label.replace('公式導入資料\u{3000}イオンエンターテイメント「4DX」導入発表', '公式導入資料・4DX')
  if (label.startsWith('公式・音響\u{3000}'))topic = '施設紹介・音響設備'
  if (label.startsWith('公式寸法・音響\u{3000}'))topic = '施設案内・スクリーン寸法と音響'
  if (label.startsWith('公式寸法\u{3000}'))topic = '施設案内・スクリーン寸法'
  if (label.startsWith('公式4DX機能\u{3000}'))topic = '公式4DX機能・対応演出'
  if (label.startsWith('座席\u{3000}'))topic = '座席数・施設案内'
  if (label.startsWith('共通演出案内\u{3000}'))topic = '共通演出案内・4DX'
  if (label === '座席' && host === 'funtadelei4dx.exblog.jp')topic = '座席・4DX設備の比較'
  if (path.endsWith('.pdf') && !topic.includes('PDF'))topic += '（PDF）'
  return { label, href, host, path, kind, publisher, topic }
}
/**
 * 資料の種類と発信元を示すリンクを作る。
 * @param {object} s - 資料の表示情報
 * @returns {globalThis.HTMLAnchorElement} 出典へのリンク
 */
function sourceLink (s) {
  const a = document.createElement('a')
  a.dataset.label = s.label; a.href = s.href; a.target = '_blank'; a.rel = 'noopener noreferrer'
  a.title = s.publisher + '（' + s.host + '）'
  for (const [cls, text] of [['topic', s.topic], ['kind', s.kind], ['publisher', s.publisher]]) {
    const span = document.createElement('span')
    span.className = cls; span.textContent = text; a.append(span)
  }
  const arrow = document.createElement('span'); arrow.className = 'out'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗'
  a.append(arrow)
  return a
}
/**
 * スクリーンと座席数の項目で劇場公式の案内を表示する。
 * @param {object} r - 表示するスクリーンの行
 * @param {number} i - 列番号
 */
function showSeatAccess (r, i) {
  const box = $('seat-access')
  box.replaceChildren()
  box.hidden = true
  if (i !== 3 && i !== 5) return
  const screen = r.el.cells[3].querySelector('a.screen-link')
  const seat = r.el.cells[3].querySelector('a.seatmap')
  const schedule = r.el.dataset.schedule
  /**
   * 公式案内を別タブで開くリンクを追加する。
   * @param {string} url - 公式ページのURL
   * @param {string} label - 表示名
   * @param {boolean} [isSecondary] - 補助リンクか
   */
  function addLink (url, label, isSecondary = false) {
    const link = document.createElement('a')
    link.href = url; link.textContent = label; link.target = '_blank'; link.rel = 'noopener noreferrer'
    if (isSecondary)link.className = 'secondary-map'
    box.append(link)
  }
  const isTheaterTop = r.cells[groupIndex] === 'USシネマ' && screen.href === r.el.querySelector('a.theater').href
  addLink(screen.href, isTheaterTop ? '劇場トップを開いて「劇場案内」を選択' : '劇場公式の施設案内を見る')
  if (seat)addLink(seat.href, '劇場公式の座席表を見る')
  if (schedule) {
    addLink(schedule, '公式の上映スケジュールを開く', true)
    if (!seat) {
      const hint = document.createElement('p')
      hint.textContent = '販売中の上映回を選ぶと、座席を確認できる場合があります。'
      if (r.cells[groupIndex] === 'USシネマ')hint.textContent += '座席選択の前に個人情報の入力が必要な場合があります。'
      box.append(hint)
    }
  }
  if (r.el.dataset.cinefav) {
    addLink(r.el.dataset.cinefav, 'シネファボの座席口コミページを開く', true)
    box.lastElementChild.classList.add('cinefavPage')
  }
  box.hidden = !box.childElementCount
}
/**
 * 側面の方式を開いたときだけ、投影面の形状とその調査資料を補足する。
 * @param {string | undefined} data - 形状の調査記録
 * @param {object[]} refs - スクリーンの出典一覧
 */
function showShape (data, refs) {
  $('proof-shape').hidden = !data
  if (!data) return
  const shape = JSON.parse(data)
  $('shape-title').textContent = '投影面の形状\u{3000}' + shape.value
  $('shape-description').textContent = shape.description || ''
  showFieldDate($('shape-date'), shape.stamp)
  $('shape-links').replaceChildren(...shape.citations.map(index => sourceLink(refs[index])))
}
/**
 * 指定した親要素に子要素を追加する。
 * @param {globalThis.HTMLElement} parent - 追加先
 * @param {string} tag - タグ名
 * @param {string} [className] - CSSクラス
 * @param {string} [text] - 表示テキスト
 * @returns {globalThis.HTMLElement} 追加した要素
 */
function part (parent, tag, className, text) {
  const node = document.createElement(tag)
  if (className)node.className = className
  if (text)node.textContent = text
  parent.append(node)
  return node
}
/**
 * 比較列のない4D演出にも、劇場ごとの判定と出典を表示する。
 * @param {string | undefined} data - 共通演出の調査記録
 * @param {object[]} refs - スクリーンの出典一覧
 */
function showExtraEffects (data, refs) {
  const box = $('proof-extra')
  box.open = false
  box.hidden = !data
  const list = box.querySelector('div')
  list.replaceChildren()
  if (!data) return
  for (const effect of JSON.parse(data)) {
    const section = part(list, 'section')
    part(section, 'h3', '', effect.label + '\u{3000}' + effect.value)
    if (effect.description) part(section, 'p', '', effect.description)
    showFieldDate(part(section, 'p', 'field-date'), effect.stamp)
    part(section, 'div', 'refs').append(...effect.citations.map(index => sourceLink(refs[index])))
  }
}
/**
 * 対象セルの資料と確認日、情報提供先を表示する。
 * @param {object} r - 表示するスクリーンの行
 * @param {number} i - 列番号
 */
function showProof (r, i) {
  hideTip(); closePanel(false)
  const v = r.cells[i]; const col = i === 5 ? '座席数' : headers[i]
  const room = r.cells[3]; const place = r.cells[venueIndex] + ' ／ ' + (/^\d+$/.test(room) ? 'スクリーン' + room : room)
  const cell = r.dataCells[i]
  const isMissing = v === '未確認'
  showProofReports(r.cells, i)
  $('proofPlace').textContent = place
  $('proofTitle').textContent = col + '\u{3000}' + v + (i === 7 && v.includes('×') ? ' m' : '')
  if (Object.hasOwn(cell.dataset, 'excluded')) $('proof-date').textContent = '上映方式による判定'
  else showFieldDate($('proof-date'), JSON.parse(r.el.dataset.dates || '{}')[i])
  showEffectNames(proof, i)
  showSeatAccess(r, i)
  const description = r.descriptions[i]
  let context = i === 3 ? '座席数\u{3000}' + r.cells[5] : ''
  if (i === 6 && r.cells[7].includes('×')) {
    context = '正面スクリーンサイズ\u{3000}' + r.cells[7] + ' m'
    if (!description && ['4DX', 'MX4D'].includes(r.cells[4]))context += '。掲載寸法の幅と高さから比率を計算しています。'
  }
  if (i === 7)context = '正面スクリーン比率\u{3000}' + r.cells[6]
  if (i === videoIndex)context = brief(videoIndex, v)
  if (r.cells[4] === 'IMAX') {
    if (i === 6)context = r.cells[videoIndex] + 'で上映できる最大の画角です。スクリーンの実寸比とは異なる場合があります。実際の映像の比率は作品やシーンによって変わります。'
    else if (i === 7) {
      if (r.el.dataset.refs.includes('別資料')) context = '資料によって寸法が異なるため、目安を掲載しています。各資料の数値は下のリンクで確認できます。'
      else if (v.startsWith('約')) context = '座席の配置や場内写真などから比較記事の筆者が推定した概算です。幅 × 高さをメートルで示しています。'
      else context = r.cells[6] === '1.43:1' ? '劇場の公表値です。幅 × 高さをメートルで示しています。' : '比較資料に基づく参考値です。改装などにより現状と異なる場合があります。'
    }
  }
  if (i === 6 && !isMissing && isDolby(r.cells[4]))context += r.cells[7] === '未確認' ? '劇場別の比較記事に基づく分類です。' : '。公式の寸法から比率を計算しています。'
  if (i === audioIndex)context = '設備の対応状況です。実際の音響は作品や上映回によって異なります。'
  if (isEffect(i))context = v === '共通' ? '方式または系列の共通案内に記載があります。この館での対応は未確認です。' : '実際の演出は作品や設備の状態によって変わります。'
  if (Object.hasOwn(cell.dataset, 'excluded'))context = 'MX4Dの演出一覧に「' + headers[i] + '」は含まれていないため、この表では「なし」としています。'
  else if (isSeatEffect(i)) {
    const seat = seatEffects[headers[i]]
    const desc = r.cells[4] === 'MX4D' ? seat.mx : seat.cj
    const stateText = ({ なし: 'この館では非対応との報告があります。', 未確認: 'この館の対応を確認できませんでした。', 共通: meanings['共通'] })[v] ?? 'この館での対応を示す資料があります。実際の演出は作品や上映回によって異なります。'
    context = desc + ' ' + stateText
  } else if (r.cells[4] === 'MX4D' && isEffect(i))context = effects[headers[i]] + ' 実際に使われる演出は作品や設備の状態で変わります。'
  else if (v === '未確認')context = 'この項目は確認できていません。以下はスクリーン全体の参考資料です。'
  const conflict = JSON.parse(r.el.dataset.conflicts || '[]').includes(i)
  if (conflict)context = '資料によって判定が分かれています。'
  if (i === 4 && r.cells[4] === visionFormat)context = 'Dolby Cinemaでは劇場の設計にもドルビーの仕様があります。Dolby Vision+Atmosでは劇場側が設計したシアターに両技術を導入します。'
  if (description && context && !isMissing && (i === 6 || i === 7)) context += '。' + description
  else if (description) context = description
  $('proofContext').textContent = context
  const refs = JSON.parse(r.el.dataset.refs).map(value => sourceInfo(value))
  const chosen = (JSON.parse(r.el.dataset.citations)[i] || []).map(index => refs[index])
  if (conflict && i === sideTypeIndex) {
    for (const source of chosen) {
      if (['全国比較', '関東比較'].includes(source.label))source.topic = source.label + '（' + (source.label === '全国比較' ? '新型' : '旧型') + 'と記載）'
    }
  }
  const official = refs.slice(0, Number(r.el.dataset.common)).filter(s => ['劇場公式', '系列公式', '公式発表', '施設公式'].includes(s.kind))
  const rest = chosen.length > 0 ? official.filter(s => chosen.every(c => c.href !== s.href)) : []
  const isSurvey = i === sideAngleIndex || ['Dolby Cinema', 'IMAX', 'MX4D'].includes(r.cells[4]) || isSeatEffect(i)
  let heading = col + 'の出典'
  if (conflict) heading = '記載が異なる資料'
  else if (isMissing && (isSurvey || chosen.length > 0)) heading = '調査した資料'
  else if (chosen.length === 0) heading = 'スクリーンの参考資料'
  else if (v === '共通') heading = '方式・系列の共通案内'
  $('proofHeading').textContent = heading
  $('proofLinks').replaceChildren(...(chosen.length > 0 ? chosen : official).map(value => sourceLink(value)))
  showShape(i === sideTypeIndex ? r.el.dataset.shape : undefined, refs)
  showExtraEffects(isEffect(i) ? r.el.dataset.extra : undefined, refs)
  $('proofMore').open = false; $('proofMore').hidden = rest.length === 0
  $('moreLinks').replaceChildren(...rest.map(value => sourceLink(value)))
  proof.showModal(); proof.scrollTop = 0
}
const requestStatuses = new Set(['未確認', '共通', '休止情報', 'デジタル（詳細不明）'])
/**
 * 追加情報を募る項目か判定する。
 * @param {number} index - 列番号
 * @param {string} value - 項目の値
 * @returns {boolean} 情報提供の対象なら真
 */
function isIncomplete (index, value) {
  return index >= 6 && index <= audioIndex && requestStatuses.has(value)
}
const sourceIcon = icons.querySelector('.source-icon')
/**
 * 出典や図形はその行を初めて表示するときに組み立てる。
 * @param {object} r - スクリーンの行
 */
function prepareRow (r) {
  if (r.prepared) return
  r.prepared = true
  const { el, cells } = r
  el.cells[prefIndex].replaceChildren(prefectureBadge(cells[prefIndex]))
  for (let i = sideTypeIndex; i < audioIndex; i++)el.cells[i].replaceChildren(statusLabel(i, cells[i]))
  for (let i = 3; i < headers.length; i++) {
    const cell = r.el.cells[i]; const v = r.cells[i]
    if (i === formatIndex || v === '-' || (i === notesIndex && v === '—') || cell.querySelector('a')) continue
    const fact = document.createElement('span'); const value = document.createElement('span')
    fact.className = 'fact'; value.className = 'cell-value'
    value.append(...cell.childNodes)
    if (i === 7 && v.includes('／')) {
      value.classList.add('dual-size')
      value.replaceChildren(...v.split('／').map((part, n) => {
        const size = document.createElement('span'); size.textContent = (n ? '／' : '') + part; return size
      }))
    }
    describe(value, i, v)
    addProofButton({ r, i, cell, value, fact, v })
  }
  r.fitCell = el.insertCell(7)
  r.fitCell.className = 'fit-col'
  renderCompatibility(r)
  const ratio = el.cells[6].querySelector('.cell-value')
  if (ratio)ratio.replaceChildren(ratioFigures(cells[6]))
  if (cells[3].length > 7)el.cells[3].querySelector('.screen-link').classList.add('long-room')
  if (!el.dataset.cinefav) return
  const a = document.createElement('a')
  a.href = el.dataset.cinefav; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'review-link'
  a.title = 'シネファボで' + cells[venueIndex] + '（' + cells[3] + '）の座席口コミページを開く（別タブ）'
  a.setAttribute('aria-label', a.title)
  const icon = icons.querySelector('.review-mark').cloneNode(true)
  icon.alt = 'シネファボ'
  a.append(icon)
  el.cells[3].querySelector('.room-links').append(a)
}

/**
 * 値と出典ボタンをひとまとまりにする。
 * @param {object} parts - 行、列番号と表示要素
 */
function addProofButton (parts) {
  const { r, i, cell, value, fact, v } = parts
  const b = document.createElement('button'); const isPending = isIncomplete(i, v)
  b.type = 'button'; b.className = isPending ? 'proof needs-info' : 'proof'
  const info = Object.hasOwn(cell.dataset, 'excluded') ? '上映方式による判定と出典' : '出典・確認日'
  b.title = isPending ? '出典・確認日と情報提供' : info + 'を見る'
  b.setAttribute('aria-controls', 'proof-box'); b.setAttribute('aria-haspopup', 'dialog')
  b.setAttribute('aria-label', r.cells[venueIndex] + '（' + r.cells[3] + '）' + headers[i] + 'の' + info + (isPending ? '・情報提供' : ''))
  if (value.dataset.brief)b.setAttribute('aria-describedby', value.dataset.brief)
  b.append(sourceIcon.cloneNode(true))
  b.addEventListener('click', () => showProof(r, i))
  fact.append(value, b); cell.append(fact)
}
const compactScreen = globalThis.matchMedia('(max-width: 700px)')
let savedLayout
try { savedLayout = localStorage.getItem('screenx-layout') } catch {}
if (!['table', 'cards'].includes(savedLayout))savedLayout = undefined
/**
 * リストの値やリンクを利用してカードを組み立てる。
 * @param {object} r - 表示するスクリーンの行
 * @returns {globalThis.HTMLElement} 1スクリーンのカード
 */
function makeCard (r) {
  const card = document.createElement('article')
  // Reuse the table's links, status symbols, and source information.
  /**
   * リストのリンクや出典ボタンをカードの項目に引き継ぐ。
   * @param {globalThis.HTMLElement} parent - 追加先
   * @param {number} i - 列番号
   * @param {string} label - 表示名
   * @param {string} [extra] - 追加するCSSクラス
   */
  function field (parent, i, label, extra = '') {
    const cell = r.dataCells[i]; const link = cell.querySelector('a.screen-link')
    const item = link ? link.cloneNode(false) : document.createElement('div')
    item.classList.add('card-field')
    if (extra)item.classList.add(extra)
    if (Object.hasOwn(cell.dataset, 'excluded'))item.classList.add('format-excluded')
    if (label) {
      if (Object.hasOwn(definitions, i)) {
        item.classList.add('with-key')
        const term = hintKey(i)
        term.classList.add('card-label')
        term.prepend(isSeatEffect(i) ? seatTerm(label) : label)
        item.append(term)
      } else part(item, 'span', 'card-label', label)
    }
    const value = part(item, 'span', 'card-value'); const fact = cell.querySelector('.fact')
    if (fact) {
      const copy = fact.cloneNode(true)
      copy.querySelector('.proof').addEventListener('click', () => showProof(r, i))
      if (i === 7 && r.cells[i].includes('×'))copy.querySelector('.cell-value').textContent = r.cells[i] + ' m'
      value.append(copy)
    } else {
      const { childNodes } = link || cell
      for (const child of childNodes) if (!child.classList?.contains('compat'))value.append(child.cloneNode(true))
    }
    if (i === formatIndex && isDolby(r.cells[i]))item.append(hintKey(i))
    parent.append(item)
  }
  const top = part(card, 'div', 'card-top')
  const location = part(top, 'span', 'card-location')
  location.append(r.cells[groupIndex], prefectureBadge(r.cells[prefIndex]))
  field(top, formatIndex)
  const venue = r.el.cells[venueIndex].querySelector('.venue-links').cloneNode(true)
  venue.querySelector('.theater').classList.replace('theater', 'card-theater')
  part(card, 'h2').append(venue)
  const meta = part(card, 'div', 'card-meta')
  const room = part(meta, 'div', 'room-links')
  field(room, 3, 'スクリーン')
  const roomLinks = r.el.cells[3].querySelectorAll('.seatmap,.review-link')
  for (const link of roomLinks)room.append(link.cloneNode(true))
  field(meta, 5, '座席数')
  field(card, 6, '正面スクリーン比率')
  card.append(r.fitCell.querySelector('.compat').cloneNode(true))
  field(card, 7, '正面スクリーンサイズ')
  if (r.cells[sideTypeIndex] !== '-') for (const i of sideColumns)field(card, i, headers[i], 'card-side')
  field(card, audioIndex, '音響')
  if (isDolby(r.cells[4]) || r.cells[4] === 'IMAX')field(card, videoIndex, headers[videoIndex], 'card-dolby')
  if (is4D(r.cells[4])) {
    const effects = part(card, 'div', 'card-effects')
    part(effects, 'h3', '', r.cells[4] + 'の演出')
    const list = part(effects, 'div', 'effects-grid')
    for (const [i, name] of effectColumns) if (r.cells[i] !== '-')field(list, i, name)
  }
  if (!['-', '—', ''].includes(r.cells[notesIndex])) {
    const note = part(card, 'details')
    part(note, 'summary', '', '備考')
    field(note, notesIndex)
  }
  return card
}
// 単体版は全行を維持し、Nuxt版だけ表示件数を段階的に増やす。
const pageSize = Number(viewGrid.dataset.pageSize) || Infinity
const paging = { matches: [], limit: 0, observer: undefined }

/** レイアウトに合わせて末尾を監視し、次のまとまりを表示する。 */
function observeEnd () {
  const isCards = viewGrid.dataset.layout === 'cards'
  const last = (isCards ? $('cards') : body).lastElementChild
  if (!last || last.hidden) return
  const next = new globalThis.IntersectionObserver(entries => {
    if (paging.observer !== next || entries.every(entry => !entry.isIntersecting)) return
    const start = paging.limit
    paging.limit += pageSize
    syncRows(start)
  }, { root: isCards ? undefined : viewGrid, rootMargin: '0px 0px 480px' })
  paging.observer = next
  next.observe(last)
}
lifetime.signal.addEventListener('abort', () => {
  paging.observer?.disconnect()
  hideTip()
  for (const el of tips.values())el.remove()
})

/**
 * 検索後も同じ並びで残る行やカードは、DOMから外さずに使い続ける。
 * @param {globalThis.Element} parent - 表本体またはカード一覧
 * @param {globalThis.Element[]} elements - 次に表示する順の要素
 */
function reconcileRows (parent, elements) {
  const keep = new Set(elements)
  for (const child of parent.querySelectorAll(':scope > *')) {
    if (!keep.has(child))child.remove()
  }
  let next = parent.firstElementChild
  for (const element of elements) {
    if (next === element)next = next.nextElementSibling
    else if (next)next.before(element)
    else parent.append(element)
  }
}

/**
 * 絞り込み、並び順、表示形式を共通の検索結果から反映する。
 * @param {number} [start] - 既に描画している件数。追加時は新しい分だけを末尾に連結する。
 */
function syncRows (start = 0) {
  paging.observer?.disconnect()
  paging.observer = undefined
  const isCards = viewGrid.dataset.layout === 'cards'
  // カードは1件が縦に長いため、最初の描画を少なくする。
  if (!start)paging.limit = deferred && isCards ? 8 : pageSize
  const visible = paging.matches.slice(start, paging.limit)
  for (const r of visible)prepareRow(r)
  if (!isCards && !deferred) return

  const parent = isCards ? $('cards') : body
  const elements = visible.map(r => {
    if (!isCards) return r.el
    r.card ??= makeCard(r)
    return r.card
  })
  if (start)parent.append(...elements)
  else reconcileRows(parent, elements)
  if (paging.matches.length > paging.limit)observeEnd()
}
/**
 * 画面幅とユーザーの選択からリストとカードを切り替える。
 * @param {boolean} [isInitial] - 初回表示か
 */
function applyLayout (isInitial = false) {
  const layout = savedLayout || (compactScreen.matches ? 'cards' : 'table')
  if (!isInitial && viewGrid.dataset.layout === layout) return
  closePanel(false); viewGrid.dataset.layout = layout
  $('quick-filters').hidden = layout !== 'cards'
  viewGrid.tabIndex = layout === 'table' ? 0 : -1
  for (const b of document.querySelectorAll('#layout-switch button')) {
    const isOn = b.dataset.layout === layout
    b.classList.toggle('active', isOn); b.setAttribute('aria-pressed', String(isOn))
  }
  if (layout === 'table')$('cards').replaceChildren()
  else if (deferred)body.replaceChildren()
  if (!isInitial)syncRows()
}
for (const b of document.querySelectorAll('#layout-switch button')) {
  b.addEventListener('click', () => {
    savedLayout = b.dataset.layout
    try { localStorage.setItem('screenx-layout', savedLayout) } catch {}
    applyLayout()
  })
}
compactScreen.addEventListener('change', () => { if (!savedLayout && viewGrid.isConnected)applyLayout() }, { signal: lifetime.signal })
const state = new Map(); const buttons = new Map(); const options = new Map()
let current; let panelSelection; let panelOptions
/**
 * フィルターを操作するボタンを作る。
 * @param {string} [text] - 表示テキスト
 * @param {(event: globalThis.MouseEvent) => void} run - クリック時の処理
 * @returns {globalThis.HTMLButtonElement} 操作ボタン
 */
function button (text, run) { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', run); return b }
/**
 * 音響のように複数選べる値を分割する。
 * @param {object} r - 表示するスクリーンの行
 * @param {number} i - 列番号
 * @returns {string[]} 行が持つ選択肢
 */
function choices (r, i) { return i === audioIndex ? r.cells[i].split('／') : [r.cells[i]] }
/**
 * 現在の上映方式の表示対象か調べる。
 * @param {object} r - 表示するスクリーンの行
 * @returns {boolean} 対象のスクリーンなら真
 */
function isInMode (r) {
  const mode = viewGrid.dataset.mode; const format = r.cells[4]
  if (mode === 'sx') return hasSides(format)
  if (mode === 'fx') return is4D(format)
  if (mode === 'imax') return format === 'IMAX'
  if (mode === 'dolby') return isDolby(format)
  return true
}
/**
 * 上映方式と選択中のフィルターを照合する。
 * @param {object} r - 表示するスクリーンの行
 * @param {number} [exclude] - 集計から除く列番号
 * @returns {boolean} すべての条件に一致すれば真
 */
function isMatch (r, exclude) {
  if (!isInMode(r)) return false
  for (const [i, selected] of state) {
    if (i !== exclude && choices(r, i).every(v => !selected.has(v))) return false
  }
  return true
}
const unknownRatio = $('unknown-ratio')
unknownRatio.addEventListener('click', () => {
  const values = new Set(state.get(6))
  if (values.has('未確認'))values.delete('未確認'); else values.add('未確認')
  if (values.size === options.get(6).length)state.delete(6)
  else state.set(6, values)
  update()
  if (unknownRatio.hidden)($('quick-filters').hidden ? headerButtons : buttons).get(6).focus()
})
/** 表示中の4D方式に合わせて演出の列を切り替える。 */
function updateEffectColumns () {
  const selected = state.get(4)
  const mx = !selected || selected.has('MX4D')
  const cj = !selected || selected.has('4DX') || selected.has('ULTRA 4DX')
  const family = mx ? 'mx' : 'cj'
  viewGrid.dataset.family = mx === cj ? 'both' : family
  for (const [i, name] of effectColumns) {
    const active = (mx && Object.hasOwn(mxNames, name)) || cj
    buttons.get(i).hidden = !active && !state.has(i)
  }
}
/** 現在の条件に合う行を表示し、館数とスクリーン数を集計する。 */
function updateResults () {
  const sites = new Set(); const screens = new Set()
  const matches = []
  for (const r of displayRows) {
    const isHidden = !isMatch(r)
    if (!deferred && r.el.hidden !== isHidden)r.el.hidden = isHidden
    if (isHidden) continue
    matches.push(r)
    sites.add(r.cells[venueIndex]); screens.add(r.screenId)
  }
  const count = sites.size + '館・' + screens.size + 'スクリーン'
  if ($('count').textContent !== count)$('count').textContent = count
  $('empty').hidden = screens.size > 0
  // 同じ結果なら、スクロールで追加した分もそのまま残す。
  if (matches.length !== paging.matches.length || matches.some((r, i) => r !== paging.matches[i])) {
    if (deferred)viewGrid.scrollTop = 0
    paging.matches = matches
    syncRows()
  }
  const ratios = state.get(6)
  const unknownCount = ratios?.size ? rows.filter(r => r.cells[6] === '未確認' && isMatch(r, 6)).length : 0
  const included = ratios?.has('未確認')
  unknownRatio.hidden = !unknownCount || (included && ratios.size === 1)
  if (!unknownRatio.hidden)unknownRatio.textContent = '正面比率が未確認の' + unknownCount + '件' + (included ? 'を除く' : 'も表示')
}
/** フィルターや上映方式を変更したときに検索結果と操作部品を更新する。 */
function update () {
  if (viewGrid.dataset.mode === 'fx')updateEffectColumns()
  updateResults()
  for (const [i, name] of fields) {
    const b = buttons.get(i); const set = state.get(i); b.classList.toggle('active', !!set); b.textContent = name + (set ? ' (' + set.size + ')' : '')
    const head = headerButtons.get(i)
    head.classList.toggle('is-filtered', !!set)
    const description = name + 'で絞り込み' + (set ? '（' + set.size + '件選択中）' : '')
    head.setAttribute('aria-label', description); head.title = description
  }
}
/**
 * 表示対象と選択済みの条件からフィルター候補を作る。
 * @param {number} i - 列番号
 * @returns {string[]} 表示する候補
 */
function filterOptions (i) {
  if (i !== 6 && i !== videoIndex && viewGrid.dataset.mode === 'base') return options.get(i)
  const scope = rows.filter(r => isInMode(r) && ((i !== 6 && i !== videoIndex && !isEffect(i)) ||
  !state.get(4)?.size || state.get(4).has(r.cells[4])))
  const available = new Set(scope.flatMap(r => choices(r, i)))
  return options.get(i).filter(v => available.has(v) || state.get(i)?.has(v))
}
const vista = 'ビスタ（FLAT）'; const scopeLabel = 'シネスコ'
let filmShape
/**
 * 比率の名称または幅と高さの表記を数値に変換する。
 * @param {string} v - 候補の値
 * @returns {number|undefined} 幅を高さで割った値。判定できない場合は未定義
 */
function screenRatio (v) {
  if (v === vista) return 1.85
  if (v === scopeLabel) return 2.39
  const parts = v.split(':').map(Number)
  return parts.length === 2 && parts.every(x => Number.isFinite(x) && x > 0) ? parts[0] / parts[1] : undefined
}

/**
 * 比率ごとにラベルと縮尺図を作る。
 * @param {string} value - 項目の値
 * @returns {globalThis.Node} 比率図または元のテキスト
 */
function ratioFigures (value) {
  const parts = value.split('／')
  const ratios = parts.map(value => screenRatio(value))
  if (ratios.some(r => !r)) return document.createTextNode(value)
  const figures = document.createElement('span')
  figures.className = 'ratio-figures'
  parts.forEach((label, i) => {
    if (i) {
      const divider = document.createElement('span')
      divider.className = 'ratio-divider'; divider.textContent = '／'; figures.append(divider)
    }
    const line = document.createElement('span'); const shape = document.createElement('span')
    line.className = 'ratio-line'; shape.className = 'ratio-figure'
    shape.setAttribute('aria-hidden', 'true')
    shape.style.setProperty('--aspect', ratios[i])
    line.append(shape, label); figures.append(line)
  })
  return figures
}
const compareFilm = $('compareFilm'); const order = $('screen-order')
const fitHead = document.createElement('th')
fitHead.className = 'fit-col'
fitHead.scope = 'col'
fitHead.innerHTML = '<span class="fit-score-heading">相性</span><span class="fit-heading">見え方</span>'
headerCells[6].after(fitHead)
const sortColumns = [
  [headerCells[5], 'many', 'few'],
  [fitHead, 'best'],
]
/** 選択した並び順を読み上げ用の列見出しに反映する。 */
function updateSortHeaders () {
  for (const [th, desc, asc] of sortColumns) {
    th.removeAttribute('aria-sort')
    if (order.value === desc || order.value === asc) {
      th.setAttribute('aria-sort', order.value === desc ? 'descending' : 'ascending')
    }
  }
}
const fitDialog = $('fit-dialog')
const fitFilm = $('fit-film')
addRatioOptions(fitFilm)
enableBackdropClose(fitDialog)
/** 一覧の選択は変更せず、開いているスクリーンの上映イメージだけを更新する。 */
function renderPreview () {
  const screen = Number(fitDialog.dataset.screen)
  const film = Number(fitFilm.value)
  $('fit-preview').hidden = !film
  const label = '正面 ' + screen.toFixed(2) + ':1'
  $('fit-description').textContent = film ? label + ' ／ 相性 ' + ratioPercent(unusedArea(screen, film), true) : label
  if (film)drawRatios(film, screen, 'preview-', !$('fit-sides').hidden)
}
fitFilm.addEventListener('change', renderPreview)
viewGrid.addEventListener('click', event => {
  const trigger = event.target.closest('.fit-open')
  if (!trigger) return
  const row = trigger.closest('tr,article')
  $('fit-title').textContent = row.querySelector('.theater,.card-theater').textContent + ' ／ ' + row.querySelector('.room-name').textContent
  const format = rows.find(r => r.el === row || r.card === row).cells[formatIndex]
  $('fit-sides').hidden = !hasSides(format)
  fitDialog.dataset.screen = trigger.value
  fitFilm.value = compareFilm.value
  renderPreview()
  trigger.focus({ preventScroll: true })
  fitDialog.showModal()
  fitDialog.scrollTop = 0
  if (!fitFilm.value)fitFilm.focus()
})
addRatioOptions(compareFilm)
compareFilm.value = ''
let displayRows = rows
/**
 * 正面スクリーンとの相性を比率別に示す。
 * @param {number[]} screen - 正面スクリーンの各比率
 * @param {number} film - 作品の比率
 * @returns {string} 相性欄のHTML
 */
function projectionStats (screen, film) {
  if (screen.length === 0) return '<div class="compat-item unknown">未確認</div>'
  return screen.map(s => {
    const label = screen.length > 1 ? '<span class="ratio-name">' + s.toFixed(2) + ':1 の場合</span>' : ''
    const score = film
      ? `<span class="compat-score"><span class="fit-label">相性</span><span class="compat-value">${ratioPercent(unusedArea(s, film), true)}</span></span>`
      : '<span class="fit-label">上映イメージ</span>'
    const open = `<button type="button" class="fit-open" aria-haspopup="dialog" aria-controls="fit-dialog" value="${s}" aria-label="見え方（正面 ${s.toFixed(2)}:1）"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="15" rx="2"/><path d="M6 4v15M18 4v15"/></svg>見え方</button>`
    return '<div class="compat-item' + (film === s ? ' exact' : '') + '">' + label + score + open + '</div>'
  }).join('')
}
/**
 * 遅れて表示される行にも、現在選択中の作品比率を反映する。
 * @param {object} r - 比較結果を持つ行
 */
function renderCompatibility (r) {
  const cell = r.fitCell
  let detail = cell.querySelector('.compat')
  if (!detail) { detail = document.createElement('div'); detail.className = 'compat'; cell.append(detail) }
  detail.innerHTML = r.compatibility
  if (r.card)r.card.querySelector('.compat').innerHTML = r.compatibility
}

/** 選択した作品との相性を計算し、一覧とカードの順序を更新する。 */
function updateCompatibility () {
  const f = Number(compareFilm.value)
  viewGrid.classList.toggle('show-film', !!f)
  if (f)viewGrid.style.setProperty('--film', f)
  else viewGrid.style.removeProperty('--film')
  if (!f && order.value === 'best')order.value = 'default'
  order.querySelector('[value="best"]').disabled = !f
  prepareCompatibility(f)
  applyOrder()
}
/**
 * 未選択時も正面比率が分かるスクリーンには見え方ボタンを用意する。
 * @param {number} f - 作品の比率。未選択は0
 */
function prepareCompatibility (f) {
  const resultByRatio = new Map()
  for (const r of rows) {
    const key = r.cells[6]
    if (!resultByRatio.has(key)) {
      const ratios = key.split('／').map(value => screenRatio(value)).filter(Boolean)
      const markup = projectionStats(ratios, f)
      const diff = f && ratios.length > 0 ? Math.min(...ratios.map(s => unusedArea(s, f))) : Infinity
      resultByRatio.set(key, { markup, diff })
    }
    const result = resultByRatio.get(key)
    r.difference = result.diff
    r.compatibility = result.markup
    if (r.prepared)renderCompatibility(r)
  }
}
/**
 * 未確認を末尾に置くため、並べ替え方向にかかわらず小さい値を先にする。
 * @param {object} row - スクリーンの行
 * @returns {number} 並べ替え用の値
 */
function sortValue (row) {
  if (order.value === 'best') return row.difference
  if (!row.seats) return Infinity
  return order.value === 'many' ? -row.seats : row.seats
}
/** 同率なら元の順序を保ち、絞り込み・ページ分割前の全行を並べ替える。 */
function applyOrder () {
  updateSortHeaders()
  const sorted = order.value === 'default' ? rows : rows.toSorted((a, b) => sortValue(a) - sortValue(b))
  if (!deferred && sorted.some((r, i) => displayRows[i] !== r))viewGrid.querySelector('tbody').replaceChildren(...sorted.map(r => r.el))
  displayRows = sorted
  update()
  viewGrid.scrollTop = 0
}
compareFilm.addEventListener('change', updateCompatibility)
order.addEventListener('change', applyOrder)
// 一括選択の候補はビスタ（1.85）とシネスコ（2.39）の2種類。
/**
 * ビスタとシネスコのうち余白が少ない側を判定し、同率なら両方に含める。
 * @param {string} v - 候補の値
 * @param {number} shape - 一括選択の基準となる比率
 * @returns {boolean} 一括選択に含める場合は真
 */
function isFilmMatch (v, shape) {
  const ratio = screenRatio(v)
  if (!ratio) return false
  return unusedArea(ratio, shape) <= unusedArea(ratio, shape < 2 ? 2.39 : 1.85) + 1e-10
}
/**
 * 作品の比率に対して余白が生じる位置と割合を説明する。
 * @param {string} v - 候補の値
 * @returns {string} 比率の補足文
 */
function ratioNote (v) {
  const ratio = screenRatio(v)
  if (!filmShape || !ratio || v === vista || v === scopeLabel) return ''
  if (ratio === filmShape) return '作品と同じ比率'
  return (ratio > filmShape ? '左右' : '上下') + 'に各約' + (50 * unusedArea(ratio, filmShape)).toFixed(1) + '％の余白'
}
/**
 * 作品の比率に合うフィルター候補を一括選択する。
 * @param {number} shape - 一括選択の基準となる比率
 */
function pickFilm (shape) {
  filmShape = shape
  panelSelection = new Set(panelOptions.filter(v => isFilmMatch(v, shape)))
  find.value = ''
  $('ratio-help').textContent = (shape < 2 ? 'ビスタ作品（1.85:1）' : 'シネスコ作品（2.39:1）') + 'の上映を想定。' + (panelOptions.some(v => v.includes(':')) ? '中間の比率は作品全体を映したときに余白が少ないほうに含めます。' : '') + '選択はすぐに反映されます。'
  render(); reflectSelection(); $('list').scrollTop = 0; position()
}
for (const b of $('film-choices').querySelectorAll('button'))b.addEventListener('click', () => pickFilm(Number(b.dataset.shape)))
/** 選択数と候補の総数を表示する。 */
function summary () { $('selected').textContent = panelSelection.size + ' / ' + panelOptions.length + ' 選択' }
/** フィルター候補ごとに該当件数を数え、チェックボックスを描画する。 */
function render () {
  const list = $('list'); list.replaceChildren(); const counts = new Map()
  for (const r of rows) {
    if (isMatch(r, current)) {
      for (const v of choices(r, current)) {
        if (!counts.has(v))counts.set(v, new Set())
        counts.get(v).add(r.screenId)
      }
    }
  }
  const keyword = norm(find.value)
  const matches = panelOptions.filter(value => norm(value).includes(keyword))
  $('only').hidden = !keyword
  $('only').disabled = matches.length === 0
  for (const v of matches) {
    const l = document.createElement('label'); const box = document.createElement('input'); const num = document.createElement('span')
    box.type = 'checkbox'
    box.value = v
    box.checked = panelSelection.has(v)
    box.addEventListener('change', () => {
      if (box.checked) panelSelection.add(v)
      else panelSelection.delete(v)
      reflectSelection()
    })
    num.textContent = (counts.get(v)?.size || 0) + 'スクリーン'; l.append(box, statusLabel(current, v), num)
    if (current === 6 && ratioNote(v)) { const desc = document.createElement('small'); desc.textContent = ratioNote(v); l.append(desc) }
    list.append(l)
  }
  if (list.children.length === 0)list.textContent = '候補がありません'
  $('all').textContent = keyword ? '検索結果を全選択' : '全選択'; $('clear').textContent = keyword ? '検索結果をクリア' : 'クリア'; summary()
}
const headerButtons = new Map()
let panelTrigger; let panelAbove
const funnelIcon = icons.querySelector('.funnel')
/**
 * 列見出しとカード用の両方に絞り込み操作を登録する。
 * @param {number} i - 列番号
 * @param {string} name - 表示名
 */
function addFilters (i, name) {
  const toolbar = button(name, () => openPanel(i, name, toolbar))
  toolbar.className = 'filter'
  buttons.set(i, toolbar)
  $(isEffect(i) ? 'fx-filters' : 'field-filters').append(toolbar)
  const th = headerCells[i]; const hint = th.querySelector('.hint-key')
  th.scope = 'col'; th.classList.add('filterable')
  const group = document.createElement('span'); group.className = 'col-actions'
  const header = button('', () => openPanel(i, name, header))
  header.className = 'filter column-filter'
  if (hint)hint.remove()
  header.append(...th.childNodes)
  header.append(funnelIcon.cloneNode(true))
  headerButtons.set(i, header); group.append(header)
  if (hint)group.append(hint)
  th.append(group)
  for (const b of [header, toolbar]) {
    b.type = 'button'; b.setAttribute('aria-controls', 'panel'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false')
  }
}
/**
 * フィルターを閉じ、必要に応じて操作元にフォーカスを戻す。
 * @param {boolean} [shouldRestore] - 操作元にフォーカスを戻すか
 */
function closePanel (shouldRestore = true) {
  if (current === undefined) return
  const trigger = panelTrigger
  trigger.setAttribute('aria-expanded', 'false')
  panel.hidden = true; current = undefined; panelTrigger = undefined; panelAbove = undefined
  if (shouldRestore)trigger.focus({ preventScroll: true })
}
/** ボタン周辺の空き領域に合わせてフィルターの位置と高さを決める。 */
function position () {
  if (current === undefined) return
  const viewport = window.visualViewport; const top = viewport?.offsetTop || 0; const left = viewport?.offsetLeft || 0
  const width = viewport?.width || document.documentElement.clientWidth; const height = viewport?.height || globalThis.innerHeight
  const r = panelTrigger.getBoundingClientRect()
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
  const minimum = current === 6 ? 355 : 268
  const available = free >= Math.min(panel.offsetHeight, minimum) ? Math.min(free, maxHeight) : maxHeight
  panel.style.maxHeight = available + 'px'
  let x = r.left
  if (x + panel.offsetWidth > left + width - pad)x = r.right - panel.offsetWidth
  panel.style.left = Math.max(left + pad, Math.min(x, left + width - panel.offsetWidth - pad)) + 'px'
  const y = up ? r.top - panel.offsetHeight - gap : r.bottom + gap
  panel.style.top = Math.max(top + pad, Math.min(y, top + height - panel.offsetHeight - pad)) + 'px'
}
/**
 * 現在の選択をコピーしてフィルターを開く。
 * @param {number} i - 列番号
 * @param {string} name - 表示名
 * @param {globalThis.HTMLElement} [trigger] - 操作元のボタン
 */
function openPanel (i, name, trigger = buttons.get(i)) {
  const isSame = panelTrigger === trigger; closePanel(false); hideTip(); if (isSame) return
  current = i; panelTrigger = trigger; trigger.setAttribute('aria-expanded', 'true'); panelOptions = filterOptions(i)
  panelSelection = new Set(panelOptions.filter(v => !state.has(i) || state.get(i).has(v)))
  filmShape = undefined
  panel.classList.toggle('ratio-menu', i === 6)
  $('film-choices').hidden = i !== 6
  $('panel-count').textContent = $('count').textContent
  $('remove-filter').hidden = !state.has(i)
  $('ratio-help').textContent = '作品の比率に合わせて一括選択できます。' + (panelOptions.includes('2.10:1') ? '中間の比率は余白が少ないほうに含めます。未確認は手動で追加できます。' : 'ビスタは1.85:1、シネスコは2.39:1が目安です。')
  $('title').textContent = name; find.value = ''; panel.hidden = false; render(); panel.scrollTop = 0; $('list').scrollTop = 0; position();
  (globalThis.matchMedia('(pointer:coarse)').matches ? panel : find).focus({ preventScroll: true })
}
for (const [i, name] of fields) {
  const values = new Set(rows.flatMap(r => choices(r, i)))
  const hasUnknown = values.delete('未確認')
  if (isEffect(i) && values.delete('-'))values.add('-')
  const opts = [...values]
  if (i === venueIndex || i === groupIndex)opts.sort((a, b) => a.localeCompare(b, 'ja'))
  if (i === videoIndex) {
    const order = definitions[videoIndex][1].map(([label]) => label).concat('-')
    opts.sort((a, b) => order.indexOf(a) - order.indexOf(b))
  }
  if (hasUnknown)opts.push('未確認')
  options.set(i, opts); addFilters(i, name)
}
$('remove-filter').addEventListener('click', () => { state.delete(current); closePanel(); update() })
viewGrid.addEventListener('scroll', () => {
  if (current === undefined || !panelTrigger.classList.contains('column-filter')) return
  const r = panelTrigger.getBoundingClientRect(); const box = viewGrid.getBoundingClientRect()
  const start = current > venueIndex ? document.querySelector('thead tr').cells[venueIndex].getBoundingClientRect().right : box.left
  if (r.right <= start || r.left >= box.right)closePanel(false); else position()
}, { passive: true })
window.addEventListener('scroll', () => {
  if (current === undefined) return
  const r = panelTrigger.getBoundingClientRect()
  if (r.bottom < 0 || r.top > globalThis.innerHeight)closePanel(false); else position()
}, { passive: true, signal: lifetime.signal })
window.visualViewport?.addEventListener('resize', position, { signal: lifetime.signal })
window.visualViewport?.addEventListener('scroll', position, { signal: lifetime.signal })
/**
 * パネルを開いたまま一覧を更新する。全選択は条件なし、空集合は該当なし。
 */
function reflectSelection () {
  if (panelSelection.size === panelOptions.length) state.delete(current)
  else state.set(current, new Set(panelSelection))
  update()
  summary()
  $('panel-count').textContent = $('count').textContent
  $('remove-filter').hidden = !state.has(current)
}
/**
 * 表示中の候補を一括操作し、一度だけ一覧を更新する。
 * @param {string} action - 表示中の候補だけを選び直す、追加する、または解除する
 */
function selectVisible (action) {
  const boxes = $('list').querySelectorAll('input')
  if (boxes.length === 0) return
  if (action === 'only')panelSelection.clear()
  const isChecked = action !== 'clear'
  for (const box of boxes) {
    box.checked = isChecked
    if (isChecked) panelSelection.add(box.value)
    else panelSelection.delete(box.value)
  }
  reflectSelection()
}
for (const action of ['only', 'all', 'clear'])$(action).addEventListener('click', () => selectVisible(action))
$('panel-close').addEventListener('click', () => closePanel())
/**
 * 上映方式に合わせて表示する列とフィルターを切り替える。
 * @param {string} mode - 表示する上映方式の区分
 */
function setView (mode) {
  closePanel(false); viewGrid.dataset.mode = mode
  buttons.get(videoIndex).hidden = mode !== 'imax'
  $('fx-filters').hidden = mode !== 'fx'
  for (const btn of document.querySelectorAll('[data-view]')) {
    const isOn = btn.dataset.view === mode; btn.classList.toggle('active', isOn); btn.setAttribute('aria-pressed', String(isOn))
  }

  buttons.get(audioIndex).hidden = mode === 'dolby'
  for (const i of sideColumns)buttons.get(i).hidden = mode !== 'sx'
  viewGrid.scrollLeft = 0; viewGrid.scrollTop = 0; update()
}
document.querySelectorAll('[data-view]').forEach(b => { b.addEventListener('click', () => setView(b.dataset.view)) })
find.addEventListener('input', () => { render(); $('list').scrollTop = 0; position() })
document.addEventListener('keydown', e => {
  if (current === undefined || e.key !== 'Escape' || e.isComposing) {
    return
  }

  e.preventDefault(); closePanel()
}, { signal: lifetime.signal })
// パネルは一覧の後ろにあるため、先頭から逆方向に移動すると最後の劇場へ飛んでしまう。
panel.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return
  const first = $('film-choices').hidden ? find : $('film-choices').querySelector('button')
  const last = $('panel-close')
  if (e.shiftKey ? (e.target !== first && e.target !== panel) : e.target !== last) return
  e.preventDefault()
  const next = e.shiftKey ? last : first
  next.focus()
})
panel.addEventListener('focusout', e => {
  if (current !== undefined && e.relatedTarget && !panel.contains(e.relatedTarget) && !e.relatedTarget.closest('.filter'))closePanel(false)
})
document.addEventListener('click', e => { if (!panel.contains(e.target) && !e.target.closest('.filter'))closePanel(false) }, { signal: lifetime.signal })
window.addEventListener('resize', position, { signal: lifetime.signal })
order.value = 'default'
prepareCompatibility(0)
applyLayout(true); setView('base')

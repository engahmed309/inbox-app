// رسم الغلاف في المتصفح: اللقطة + تظليل + العنوان بالعربي (المتصفح بيوصّل الحروف صح)
const FONT = 'Cairo'
export const ACCENTS = { yellow: '#FFD60A', white: '#FFFFFF', teal: '#2DD4BF', red: '#E5372C' }
export const POSITIONS = ['top', 'middle', 'bottom']

let fontReady = null
export function loadCoverFont() {
  if (!fontReady) {
    fontReady = new Promise((done) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@700;900&display=swap'
      link.onload = done
      link.onerror = done                          // من غير نت للخط: بنكمل بخط الجهاز
      document.head.appendChild(link)
    }).then(() => Promise.all([document.fonts.load(`900 100px ${FONT}`, 'عنوان'), document.fonts.load(`700 60px ${FONT}`, 'عنوان')]).catch(() => {}))
  }
  return fontReady
}

export const loadFrame = (base64) => new Promise((done, fail) => {
  const image = new Image()
  image.onload = () => done(image)
  image.onerror = () => fail(new Error('read'))
  image.src = `data:image/jpeg;base64,${base64}`
})

// تقسيم الكلام لسطور بعرض أقصى
function wrap(context, text, width) {
  const lines = []
  let line = ''
  for (const word of String(text).trim().split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && context.measureText(next).width > width) { lines.push(line); line = word }
    else line = next
  }
  if (line) lines.push(line)
  return lines
}

// أكبر خط يخلّي الكلام في العدد المسموح من السطور
export function fit(context, text, { weight, size, min, width, maxLines }) {
  for (let current = size; ; current -= 4) {
    context.font = `${weight} ${current}px ${FONT}, system-ui, sans-serif`
    const lines = wrap(context, text, width)
    if (current <= min || (lines.length <= maxLines && lines.every(l => context.measureText(l).width <= width))) return { lines: lines.slice(0, maxLines + 1), size: current }
  }
}

export function drawCover(canvas, image, { headline, sub, position, accent }) {
  const vertical = image.naturalHeight >= image.naturalWidth
  const [W, H] = vertical ? [1080, 1920] : [1920, 1080]
  canvas.width = W; canvas.height = H
  const context = canvas.getContext('2d')
  const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight)
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale
  context.drawImage(image, (W - w) / 2, (H - h) / 2, w, h)

  const width = W * 0.84
  const unit = Math.min(W, H) / 1080
  context.direction = 'rtl'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const title = fit(context, headline, { weight: 900, size: Math.round(122 * unit), min: Math.round(64 * unit), width, maxLines: 3 })
  const small = sub?.trim() ? fit(context, sub, { weight: 700, size: Math.round(58 * unit), min: Math.round(36 * unit), width, maxLines: 2 }) : null
  if (!title.lines.length && !small) return
  const titleLine = title.size * 1.4, smallLine = small ? small.size * 1.55 : 0
  const block = title.lines.length * titleLine + (small ? small.lines.length * smallLine + 16 * unit : 0)
  // بعيد عن الأطراف: شبكة البروفايل بتقص من فوق ومن تحت
  const start = position === 'top' ? H * 0.15 : position === 'middle' ? (H - block) / 2 : H * 0.84 - block

  const from = Math.max(0, start - 140 * unit), to = Math.min(H, start + block + 140 * unit)
  const shade = context.createLinearGradient(0, from, 0, to)
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(0.25, 'rgba(0,0,0,0.55)'); shade.addColorStop(0.75, 'rgba(0,0,0,0.55)'); shade.addColorStop(1, 'rgba(0,0,0,0)')
  context.fillStyle = shade
  context.fillRect(0, from, W, to - from)

  context.lineJoin = 'round'
  const write = (text, y, size, color) => {
    context.lineWidth = size * 0.14
    context.strokeStyle = 'rgba(0,0,0,0.85)'
    context.strokeText(text, W / 2, y)
    context.fillStyle = color
    context.fillText(text, W / 2, y)
  }
  let y = start + titleLine / 2
  context.font = `900 ${title.size}px ${FONT}, system-ui, sans-serif`
  for (const line of title.lines) {
    if (accent === 'red') {                        // الأحمر بيتقري أحسن كخلفية والكلام أبيض
      const box = context.measureText(line).width + 56 * unit
      context.fillStyle = ACCENTS.red
      context.fillRect((W - box) / 2, y - titleLine / 2 + 6 * unit, box, titleLine - 12 * unit)
      context.fillStyle = '#fff'
      context.fillText(line, W / 2, y)
    } else write(line, y, title.size, ACCENTS[accent] || ACCENTS.white)
    y += titleLine
  }
  if (small) {
    context.font = `700 ${small.size}px ${FONT}, system-ui, sans-serif`
    y += 16 * unit - titleLine / 2 + smallLine / 2
    for (const line of small.lines) { write(line, y, small.size, '#fff'); y += smallLine }
  }
}

export const canvasFile = (canvas) => new Promise((done, fail) => canvas.toBlob(blob => (blob ? done(new File([blob], 'cover.jpg', { type: 'image/jpeg' })) : fail(new Error('read'))), 'image/jpeg', 0.92))

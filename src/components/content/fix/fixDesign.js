// المصلّح: حساب المواعيد بعد القص، ورسم الكتابة. نفس الرسمة بتتعرض في المعاينة وبتتبعت للسيرفر صورة شفافة
import { fit, loadCoverFont } from '../coverDesign'

export { loadCoverFont as loadFixFont }

const round = (n) => Math.round(n * 100) / 100

// نفس حساب السيرفر (contentFixer.js)
export function outputSize(width, height) {
  const scale = Math.min(1, 1920 / Math.max(width, height))
  const even = (n) => Math.max(2, Math.round((n * scale) / 2) * 2)
  return { width: even(width), height: even(height) }
}

// القصّات المتختارة: متنضفة ومترتبة، والمتداخلين بيتدمجوا
export function activeCuts(cuts, duration) {
  const list = cuts.filter(c => c.on)
    .map(c => [round(Math.max(0, Number(c.from) || 0)), round(Math.min(duration, Number(c.to) || 0))])
    .filter(([a, b]) => b - a >= 0.1)
    .sort((a, b) => a[0] - b[0])
  const out = []
  for (const [a, b] of list) {
    const last = out[out.length - 1]
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

export function keptParts(cuts, duration) {
  const parts = []
  let at = 0
  for (const [from, to] of cuts) {
    if (from - at > 0.05) parts.push([round(at), round(from)])
    at = Math.max(at, to)
  }
  if (duration - at > 0.05) parts.push([round(at), round(duration)])
  return parts
}
export const lengthOf = (parts) => round(parts.reduce((sum, [a, b]) => sum + (b - a), 0))

// ثانية من الأصل ← مكانها في النسخة الجديدة (اللي جوه قص بتروح لأول الجزء اللي بعده)
export function toOutput(time, parts) {
  let passed = 0
  for (const [a, b] of parts) {
    if (time < a) return round(passed)
    if (time <= b) return round(passed + (time - a))
    passed += b - a
  }
  return round(passed)
}

const NAME_SECONDS = 4

// كل العناصر بمواعيدها في النسخة الجديدة
export function timeline(state, parts) {
  const length = lengthOf(parts)
  const card = state.endCard.on && (state.endCard.line1.trim() || state.endCard.line2.trim()) ? state.endCard.seconds : 0
  const items = []
  const add = (kind, from, to, data) => { if (to - from >= 0.1) items.push({ kind, from: round(from), to: round(to), data }) }
  const hook = state.hook
  if (hook.on && hook.text.trim()) add('hook', 0, hook.seconds ? Math.min(length, hook.seconds) : length, { text: hook.text.trim(), position: hook.position })
  for (const tag of state.names) {
    if (!tag.on || !tag.name.trim()) continue
    const from = toOutput(Number(tag.at) || 0, parts)
    add('name', from, Math.min(length, from + NAME_SECONDS), { name: tag.name.trim(), role: tag.role.trim() })
  }
  const note = state.disclaimer
  if (note.on && note.text.trim()) {
    // مدته: طول الفيديو، أو أول/آخر ٥ ثواني
    const [from, to] = note.when === 'start' ? [0, Math.min(length, 5)] : note.when === 'end' ? [Math.max(0, length - 5), length] : [0, length]
    add('note', from, to, { text: note.text.trim(), position: note.position })
  }
  if (state.captions.on) {
    for (const line of state.captions.lines) {
      if (!line.text.trim()) continue
      add('caption', toOutput(line.from, parts), toOutput(line.to, parts), { text: line.text.trim() })
    }
  }
  if (card) add('card', length, length + card, { line1: state.endCard.line1.trim(), line2: state.endCard.line2.trim() })
  return { items, length, card, total: round(length + card) }
}

export const itemsAt = (items, time) => items.filter(i => time >= i.from - 0.001 && time < i.to - 0.001)
export const keyOf = (items) => JSON.stringify(items.map(i => [i.kind, i.data]))

// ─── الرسم ─────
function rounded(context, x, y, w, h, r) {
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + w, y, x + w, y + h, r)
  context.arcTo(x + w, y + h, x, y + h, r)
  context.arcTo(x, y + h, x, y, r)
  context.arcTo(x, y, x + w, y, r)
  context.closePath()
}
const font = (context, weight, size) => { context.font = `${weight} ${size}px Cairo, system-ui, sans-serif` }

// أكبر خط يكفي، وبعدها سطور متقاربة في الطول (من غير كلمة لوحدها في آخر سطر)
function balanced(context, text, options) {
  let best = fit(context, text, options)
  if (best.lines.length < 2) return best
  for (let width = options.width - 24; width > options.width * 0.45; width -= 24) {
    const next = fit(context, text, { ...options, size: best.size, min: best.size, width })
    if (next.lines.length > best.lines.length || next.lines.some(line => context.measureText(line).width > width)) break
    best = next
  }
  return best
}

// سطور في النص، كل سطر على خلفية بعرضه
function block(context, W, centerY, lines, size, { weight, color, background, padX, radius, lineHeight = 1.5 }) {
  const step = size * lineHeight
  let y = centerY - (lines.length * step) / 2 + step / 2
  font(context, weight, size)
  for (const line of lines) {
    const width = context.measureText(line).width + padX * 2
    if (background) {
      context.fillStyle = background
      rounded(context, (W - width) / 2, y - step / 2 + 2, width, step - 4, radius)
      context.fill()
    }
    context.fillStyle = color
    context.fillText(line, W / 2, y)
    y += step
  }
}

const DRAW = {
  hook(context, W, H, u, { text, position }) {
    const t = balanced(context, text, { weight: 900, size: Math.round(76 * u), min: Math.round(46 * u), width: W * 0.8, maxLines: 3 })
    block(context, W, H * (position === 'middle' ? 0.46 : 0.18), t.lines, t.size, { weight: 900, color: '#0B0B0F', background: '#FFFFFF', padX: 28 * u, radius: 18 * u })
  },
  name(context, W, H, u, { name, role }) {
    font(context, 900, Math.round(46 * u))
    let width = context.measureText(name).width
    if (role) { font(context, 700, Math.round(32 * u)); width = Math.max(width, context.measureText(role).width) }
    width = Math.min(W * 0.84, width + 72 * u)
    const height = (role ? 140 : 92) * u, x = W * 0.92 - width, y = H * 0.69 - height / 2
    context.fillStyle = 'rgba(10,10,16,0.82)'
    rounded(context, x, y, width, height, 16 * u); context.fill()
    context.fillStyle = '#2DD4BF'
    context.fillRect(x + width - 10 * u, y + 14 * u, 10 * u, height - 28 * u)
    context.textAlign = 'right'
    context.fillStyle = '#FFFFFF'
    font(context, 900, Math.round(46 * u))
    context.fillText(name, x + width - 32 * u, y + (role ? 48 : 46) * u, width - 56 * u)
    if (role) {
      context.fillStyle = '#C9F5EE'
      font(context, 700, Math.round(32 * u))
      context.fillText(role, x + width - 32 * u, y + 104 * u, width - 56 * u)
    }
    context.textAlign = 'center'
  },
  note(context, W, H, u, { text, position }) {
    const t = balanced(context, text, { weight: 700, size: Math.round(30 * u), min: Math.round(22 * u), width: W * 0.78, maxLines: 2 })
    block(context, W, H * (position === 'top' ? 0.11 : 0.755), t.lines, t.size, { weight: 700, color: '#FFFFFF', background: 'rgba(0,0,0,0.62)', padX: 18 * u, radius: 12 * u })
  },
  caption(context, W, H, u, { text }) {
    const t = balanced(context, text, { weight: 900, size: Math.round(58 * u), min: Math.round(40 * u), width: W * 0.82, maxLines: 2 })
    block(context, W, H * 0.64, t.lines, t.size, { weight: 900, color: '#FFFFFF', background: 'rgba(0,0,0,0.68)', padX: 20 * u, radius: 14 * u })
  },
  card(context, W, H, u, { line1, line2 }) {
    context.fillStyle = 'rgba(8,8,14,0.86)'
    context.fillRect(0, 0, W, H)
    if (line1) {
      const t = balanced(context, line1, { weight: 900, size: Math.round(78 * u), min: Math.round(48 * u), width: W * 0.82, maxLines: 3 })
      block(context, W, H * 0.40, t.lines, t.size, { weight: 900, color: '#FFFFFF', padX: 0, radius: 0 })
    }
    if (line2) {
      const t = balanced(context, line2, { weight: 900, size: Math.round(52 * u), min: Math.round(36 * u), width: W * 0.76, maxLines: 3 })
      block(context, W, H * 0.58, t.lines, t.size, { weight: 900, color: '#06231F', background: '#2DD4BF', padX: 30 * u, radius: 22 * u })
    }
  }
}

// الترتيب: الكارت لوحده فوق كل حاجة
const ORDER = ['note', 'caption', 'name', 'hook', 'card']

export function drawOverlay(canvas, items) {
  const context = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  context.clearRect(0, 0, W, H)
  const u = Math.min(W, H) / 1080
  context.direction = 'rtl'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  for (const kind of ORDER) for (const item of items) if (item.kind === kind) DRAW[kind](context, W, H, u, item.data)
}

// الطبقات اللي بتتبعت: فترة لكل شكل مختلف على الشاشة
export function buildLayers(state, parts, size) {
  const plan = timeline(state, parts)
  const points = [...new Set(plan.items.flatMap(i => [i.from, i.to]))].sort((a, b) => a - b)
  const spans = []
  for (let n = 0; n < points.length - 1; n++) {
    const from = points[n], to = points[n + 1]
    const items = itemsAt(plan.items, from)
    if (!items.length) continue
    const key = keyOf(items), last = spans[spans.length - 1]
    if (last && last.key === key && Math.abs(last.to - from) < 0.02) last.to = to
    else spans.push({ from, to, items, key })
  }
  const canvas = document.createElement('canvas')
  canvas.width = size.width; canvas.height = size.height
  drawOverlay(canvas, [])
  const blank = canvas.toDataURL('image/png')
  const images = new Map()
  const layers = spans.map(span => {
    if (!images.has(span.key)) { drawOverlay(canvas, span.items); images.set(span.key, canvas.toDataURL('image/png')) }
    return { from: span.from, to: span.to, image: images.get(span.key) }
  })
  // كل كلام هيتكتب على الفيديو: السيرفر بيطبق عليه قاعدة العيادة الطبية
  const texts = [...new Set(plan.items.flatMap(i => Object.entries(i.data).filter(([k]) => k !== 'position').map(([, v]) => v)).filter(Boolean))]
  return { layers, blank, card_sec: plan.card, texts, total: plan.total }
}

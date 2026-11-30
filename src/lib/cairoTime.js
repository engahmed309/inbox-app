// مواعيد النشر بتتكتب وتتعرض بتوقيت القاهرة مهما كان توقيت جهاز المستخدم (وبتتخزن UTC)
const TZ = 'Africa/Cairo'

function wallParts(ts) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts))
  return Object.fromEntries(parts.map(p => [p.type, p.value]))
}

// فرق القاهرة عن UTC عند لحظة معينة (بيتغير مع التوقيت الصيفي)
function offsetMs(ts) {
  const p = wallParts(ts)
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ts / 60000) * 60000
}

// قيمة input[type=datetime-local] (بتوقيت القاهرة) ← ISO UTC
export function cairoInputToIso(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || '')
  if (!m) return null
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  const first = wall - offsetMs(wall)
  return new Date(wall - offsetMs(first)).toISOString()
}

export function isoToCairoInput(iso) {
  const p = wallParts(new Date(iso).getTime())
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

export function formatCairo(iso, language) {
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'ar-EG', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
}

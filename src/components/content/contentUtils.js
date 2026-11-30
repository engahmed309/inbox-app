// أدوات مشتركة لشاشة نشر المحتوى. كل الأيام والمواعيد بتوقيت القاهرة
import { isoToCairoInput, cairoInputToIso } from '../../lib/cairoTime'

const TZ = 'Africa/Cairo'
const localeOf = (language) => (language === 'en' ? 'en-GB' : 'ar-EG')

export const STATUS = {
  scheduled: { pill: 'bg-brand/15 text-brand', dot: 'bg-brand', chip: 'bg-brand/10 text-brand border-brand/30' },
  uploading: { pill: 'bg-warning/15 text-warning', dot: 'bg-warning', chip: 'bg-warning/10 text-warning border-warning/40' },
  uploaded: { pill: 'bg-sky-500/15 text-sky-500', dot: 'bg-sky-500', chip: 'bg-sky-500/10 text-sky-500 border-sky-500/30' },
  published: { pill: 'bg-success/15 text-success', dot: 'bg-success', chip: 'bg-success/10 text-success border-success/30' },
  failed: { pill: 'bg-danger/15 text-danger', dot: 'bg-danger', chip: 'bg-danger/10 text-danger border-danger/40' },
  cancelled: { pill: 'bg-surface-3 text-fg-muted', dot: 'bg-fg-subtle', chip: 'bg-surface-3/60 text-fg-subtle border-transparent line-through' }
}

export const dayKey = (iso) => isoToCairoInput(iso).slice(0, 10)
export const todayKey = (now) => dayKey(new Date(now).toISOString())

// حساب التقويم نفسه أرقام بس (UTC) عشان مايتأثرش بتوقيت جهاز المستخدم
const keyOf = (date) => date.toISOString().slice(0, 10)
const dateOfKey = (key) => new Date(`${key}T12:00:00Z`)

// أسابيع الشهر، والأسبوع بيبدأ السبت
export function monthGrid(month) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1, 12))
  const start = new Date(first.getTime() - ((first.getUTCDay() + 1) % 7) * 86400000)
  const days = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getTime() + i * 86400000)
    days.push({ key: keyOf(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === m - 1 })
  }
  return days.slice(35).some(d => d.inMonth) ? days : days.slice(0, 35)
}

export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number)
  return keyOf(new Date(Date.UTC(y, m - 1 + delta, 1, 12))).slice(0, 7)
}

export const weekdayNames = (language, style = 'short') =>
  // 2026-01-03 كان يوم سبت
  Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(localeOf(language), { weekday: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 3 + i, 12))))

export const monthTitle = (month, language) => new Intl.DateTimeFormat(localeOf(language), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dateOfKey(`${month}-01`))
export const dayTitle = (key, language) => new Intl.DateTimeFormat(localeOf(language), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dateOfKey(key))
export const timeCairo = (iso, language) => new Intl.DateTimeFormat(localeOf(language), { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
export const num = (n, language) => new Intl.NumberFormat(localeOf(language)).format(n)
export const percent = (n, language) => new Intl.NumberFormat(localeOf(language), { style: 'percent', maximumFractionDigits: 0 }).format((n || 0) / 100)

// "٣ ساعات و١٢ دقيقة" — الـIntl بيظبط الجمع العربي لوحده
export function duration(ms, language) {
  const total = Math.max(1, Math.round(ms / 60000))
  const days = Math.floor(total / 1440), hours = Math.floor((total % 1440) / 60), mins = total % 60
  const unit = (n, name) => new Intl.NumberFormat(localeOf(language), { style: 'unit', unit: name, unitDisplay: 'long' }).format(n)
  const parts = days ? [unit(days, 'day'), hours ? unit(hours, 'hour') : null] : [hours ? unit(hours, 'hour') : null, mins ? unit(mins, 'minute') : null]
  return parts.filter(Boolean).join(language === 'en' ? ' ' : ' و')
}

export const videoLength = (sec) => (sec == null ? '—' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
export const megabytes = (bytes) => (bytes >= 1073741824 ? `${(bytes / 1073741824).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1048576))} MB`)
export const thumbnailOf = (post) => post.cover_url || (post.platform === 'youtube' && post.platform_post_id ? `https://i.ytimg.com/vi/${post.platform_post_id}/mqdefault.jpg` : null)

// الرفع الشغال دلوقتي (لو فيه): السيرفر بيبعت live = { phase, percent }
export function currentTransfer(posts) {
  const post = posts.find(p => p.status === 'uploading')
  if (!post) return null
  // percent = null يعني مرحلة من غير نسبة (إنستجرام بيجهز أو بينشر)
  return { post, phase: post.live?.phase || (post.progress > 0 ? 'upload' : 'download'), percent: post.live ? post.live.percent : post.progress ?? 0 }
}

// أقرب فيديو لسه ميعاده ماجاش
export const nextUp = (posts, now) => posts
  .filter(p => ['scheduled', 'uploaded'].includes(p.status) && new Date(p.scheduled_at).getTime() > now - 60000)
  .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0] || null

// ─── السجل والملخصات ─────────────────────────────────────────
export const dateTime = (iso, language) => `${new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(iso))} · ${timeCairo(iso, language)}`

// المنشورات القديمة (قبل ما السجل يتضاف) بنبني لها سجل بسيط من الحقول المحفوظة
export function historyOf(post) {
  if (post.history?.length) return post.history
  const events = post.created_at ? [{ type: 'created', at: post.created_at, by_name: post.created_by_name }] : []
  if (post.published_at) events.push({ type: 'published', at: post.published_at })
  if (['cancelled', 'failed'].includes(post.status) && post.updated_at) events.push({ type: post.status, at: post.updated_at, note: post.status === 'failed' ? post.last_error : undefined })
  return events
}

// كل اللي حصل (لكل المنشورات)، الأحدث الأول
export const allEvents = (posts) => posts
  .flatMap(post => historyOf(post).map((event, i) => ({ ...event, post, key: `${post.id}-${i}` })))
  .sort((a, b) => b.at.localeCompare(a.at))

export function summarize(list) {
  const count = (statuses) => list.filter(p => statuses.includes(p.status)).length
  return { total: list.filter(p => p.status !== 'cancelled').length, published: count(['published']), waiting: count(['scheduled', 'uploading', 'uploaded']), failed: count(['failed']), cancelled: count(['cancelled']) }
}

// يوتيوب العام بيبدأ الرفع قبل الميعاد: ساعة، وساعتين فوق ١ جيجا، و٣ ساعات فوق ٣ جيجا (نفس حساب السيرفر)
export const youtubeLeadMs = (size) => (size > 3 * 1073741824 ? 180 : size > 1073741824 ? 120 : 60) * 60000

// ─── التعديل والسحب ──────────────────────────────────────────
// اللي بيتبعت دلوقتي أو نزل خلاص مايتعدلش من هنا (السيرفر بيتأكد برضه)
export const canEdit = (post) => ['scheduled', 'uploaded'].includes(post.status) || (post.status === 'failed' && !post.platform_post_id)
// نفس الساعة بتوقيت القاهرة في يوم تاني
export const movedTo = (post, day) => cairoInputToIso(`${day}T${isoToCairoInput(post.scheduled_at).slice(11)}`)

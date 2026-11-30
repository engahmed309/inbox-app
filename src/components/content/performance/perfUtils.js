// تنسيق أرقام لوحة الأداء. الحساب كله في السيرفر (contentReport.js)
const localeOf = (language) => (language === 'en' ? 'en-US' : 'ar-EG')

export const PERF_PLATFORMS = ['instagram', 'facebook', 'tiktok', 'youtube']
export const PERIODS = [7, 28, 90, 0]
const RATES = ['skip_rate', 'completion_rate']

export const compact = (value, language) => (value === null || value === undefined ? '—'
  : new Intl.NumberFormat(localeOf(language), { notation: Math.abs(value) >= 10000 ? 'compact' : 'standard', maximumFractionDigits: Math.abs(value) >= 100 ? (Math.abs(value) >= 10000 ? 1 : 0) : 1 }).format(value))

export function metricValue(key, value, language, t) {
  if (value === null || value === undefined) return '—'
  if (RATES.includes(key)) return new Intl.NumberFormat(localeOf(language), { style: 'percent', maximumFractionDigits: 0 }).format(value)
  if (key === 'avg_watch_sec') {
    const long = value >= 120                                      // الفيديوهات الطويلة بالدقايق
    return t(long ? 'content.perf.inMinutes' : 'content.perf.seconds', { value: new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 1 }).format(long ? value / 60 : value) })
  }
  return compact(value, language)
}

// التغيير عن الفترة اللي قبلها. فرق أقل من ٣٪ بنعتبره ثابت
export function change(current, previous, better) {
  if (current === null || previous === null || previous === undefined || !previous) return null
  const ratio = (current - previous) / Math.abs(previous)
  const flat = Math.abs(ratio) < 0.03
  const good = flat || !better ? null : better === 'low' ? ratio < 0 : ratio > 0
  return { ratio, flat, up: ratio > 0, good }
}

export const shortDate = (iso, language) => new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'short', timeZone: 'Africa/Cairo' }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso))

// البحث: كلمة من الكابشن، أو لينك متلزق (بناخد منه رقم المنشور)
const normalize = (text) => String(text || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
export function linkId(text) {
  const raw = String(text || '').trim()
  if (!/^https?:\/\//i.test(raw)) return null
  try {
    const url = new URL(raw)
    return url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop() || null
  } catch { return null }
}
export function matches(post, query) {
  const id = linkId(query)
  if (id) return String(post.permalink || '').includes(id)
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const text = normalize(post.caption)
  return words.every(word => text.includes(word))
}

export const signedPercent = (ratio, language) => new Intl.NumberFormat(localeOf(language), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(ratio)

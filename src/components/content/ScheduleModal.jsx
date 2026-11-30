// نافذة الجدولة: الفيديو ← المنصة ← الميعاد (بتوقيت القاهرة) ← ملخص هيحصل إيه وإمتى
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ExternalLink, Film, Check, Globe, Link2, Lock, CalendarPlus } from 'lucide-react'
import { cairoInputToIso, isoToCairoInput } from '../../lib/cairoTime'
import { PLATFORMS } from './platforms'
import { videoLength, megabytes, todayKey, dayKey, dayTitle, timeCairo } from './contentUtils'

const PRIVACY_ICON = { public: Globe, unlisted: Link2, private: Lock }
const LEAD_MS = 60 * 60 * 1000

// لو المستخدم اختار يوم من التقويم بنبدأ بيه الساعة ٨ مساءً، ولو النهارده يبقى بعد ساعتين من دلوقتي
function initialWhen(day, now) {
  const soon = isoToCairoInput(new Date(now + 2 * 3600000).toISOString())
  return day && day > todayKey(now) ? `${day}T20:00` : soon
}

export default function ScheduleModal({ posts, videos, videosError, language, now, day, onClose, onSubmit }) {
  const { t } = useTranslation()
  const [selected, setSelected] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState('public')
  const [when, setWhen] = useState(() => initialWhen(day, now))
  const [saving, setSaving] = useState(false)
  const [date, time] = when.split('T')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const used = new Map(posts.filter(p => !['cancelled', 'failed'].includes(p.status)).map(p => [p.drive_file_id, p.status]))
  const pick = (v) => {
    const auto = !title.trim() || (selected && title === cleanName(selected.name))
    setSelected(v)
    if (auto) setTitle(cleanName(v.name))
  }
  const at = cairoInputToIso(when)
  const past = !at || new Date(at).getTime() < now
  const ready = selected && title.trim() && !past && !saving

  const save = async () => {
    if (!ready) return
    setSaving(true)
    const ok = await onSubmit({ drive_file_id: selected.id, platform: 'youtube', title: title.trim(), description, privacy, scheduled_at: at })
    if (!ok) setSaving(false)
  }

  const quick = [[0, '20:00', 'tonight'], [1, '12:00', 'tomorrowNoon'], [1, '20:00', 'tomorrowNight']]
    .map(([days, clock, key]) => ({ key, value: `${todayKey(now + days * 86400000)}T${clock}` }))
    .filter(q => new Date(cairoInputToIso(q.value)).getTime() > now)

  const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'
  const label = 'mb-1.5 block text-[11px] font-bold text-fg-muted'
  const moment = (iso) => `${dayTitle(dayKey(iso), language)} ${timeCairo(iso, language)}`
  const uploadAt = at && (privacy === 'public' ? new Date(Math.max(now, new Date(at).getTime() - LEAD_MS)).toISOString() : at)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.schedule')} onClick={e => e.stopPropagation()}
        className="slide-in flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-w-4xl lg:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <CalendarPlus size={18} className="text-brand" />
          <h2 className="flex-1 text-sm font-bold">{t('content.schedule')}</h2>
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:grid lg:grid-cols-[0.9fr_1.1fr] lg:gap-5">
          <div className="mb-4 lg:mb-0">
            <span className={label}>{t('content.pickVideo')}</span>
            {!videos && !videosError && <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="relative h-16 overflow-hidden rounded-xl bg-surface-3"><div className="loading-bar h-full w-1/4 bg-surface/60" /></div>)}<p className="text-xs text-fg-subtle">{t('content.loadingVideos')}</p></div>}
            {videosError && <p className="text-xs text-danger">{videosError}</p>}
            {videos && videos.length === 0 && <p className="rounded-xl border border-dashed border-surface-3 p-4 text-center text-xs text-fg-subtle">{t('content.noVideos')}</p>}
            <div className="max-h-56 space-y-2 overflow-y-auto lg:max-h-[420px]">
              {(videos || []).map(v => {
                const on = selected?.id === v.id
                return (
                  <button key={v.id} onClick={() => pick(v)} aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2 text-start transition-colors ${on ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-surface-3 bg-surface hover:border-brand/50'}`}>
                    <span className={`relative flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand/30 to-surface-3 ${v.height > v.width ? 'h-16 w-11' : 'h-11 w-16'}`}>
                      <Film size={16} className="text-brand" />
                      <span className="absolute bottom-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">{videoLength(v.duration_seconds)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold" dir="auto">{v.name}</span>
                      <span className="block text-[11px] text-fg-subtle">{v.folder ? `${v.folder} · ` : ''}{megabytes(v.size)}{v.width ? ` · ${v.height > v.width ? t('content.vertical') : t('content.horizontal')}` : ''}</span>
                      {used.has(v.id) && <span className="text-[10px] font-bold text-warning">{t(`content.status.${used.get(v.id)}`)}</span>}
                    </span>
                    {on && <Check size={17} className="shrink-0 text-brand" />}
                  </button>
                )
              })}
            </div>
            {selected?.view_url && <a href={selected.view_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"><ExternalLink size={12} /> {t('content.preview')}</a>}
          </div>

          <div className="space-y-3.5">
            <div>
              <span className={label}>{t('content.platform')}</span>
              <div className="grid grid-cols-4 gap-2">
                {PLATFORMS.map(p => (
                  <div key={p.key} className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${p.available ? 'border-brand bg-brand/10' : 'border-dashed border-surface-3 opacity-45'}`}>
                    <p.Icon size={18} style={{ color: p.color }} />
                    <span className="text-[10px] font-bold">{p.name}</span>
                    {!p.available && <span className="text-[9px] text-fg-muted">{t('content.net.soon')}</span>}
                  </div>
                ))}
              </div>
            </div>
            <label className="block">
              <span className={`${label} flex justify-between`}><span>{t('content.videoTitle')}</span><span>{title.length}/100</span></span>
              <input value={title} onChange={e => setTitle(e.target.value.slice(0, 100))} dir="auto" className={field} />
            </label>
            <label className="block">
              <span className={label}>{t('content.description')}</span>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} dir="auto" className={`${field} resize-y`} />
            </label>
            <div>
              <span className={label}>{t('content.when')}</span>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={date} min={todayKey(now)} onChange={e => e.target.value && setWhen(`${e.target.value}T${time}`)} dir="ltr" className={field} />
                <input type="time" value={time} onChange={e => e.target.value && setWhen(`${date}T${e.target.value}`)} dir="ltr" className={field} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quick.map(q => <button key={q.key} onClick={() => setWhen(q.value)} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${when === q.value ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>{t(`content.quick.${q.key}`)}</button>)}
              </div>
            </div>
            <div>
              <span className={label}>{t('content.visibility')}</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
                {Object.entries(PRIVACY_ICON).map(([key, Icon]) => (
                  <button key={key} onClick={() => setPrivacy(key)} aria-pressed={privacy === key}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${privacy === key ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                    <Icon size={13} /> {t(`content.privacy.${key}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <footer className="border-t border-surface-3 p-3 lg:flex lg:items-center lg:gap-4">
          <p className={`mb-2 flex-1 text-[11px] leading-relaxed lg:mb-0 ${past ? 'font-bold text-danger' : 'text-fg-muted'}`}>
            {past ? t('content.pastTime') : privacy === 'public'
              ? t('content.summaryPublic', { upload: moment(uploadAt), publish: moment(at) })
              : t('content.summaryOther', { publish: moment(at) })}
          </p>
          <button onClick={save} disabled={!ready} className="w-full shrink-0 rounded-xl bg-brand px-8 py-3 text-sm font-bold text-white disabled:opacity-40 lg:w-auto">
            {saving ? t('content.saving') : t('content.save')}
          </button>
        </footer>
      </div>
    </div>
  )
}

const cleanName = (name) => String(name).replace(/\.(mp4|mov|m4v|webm|mkv|avi)\b.*$/i, '').slice(0, 100).trim()

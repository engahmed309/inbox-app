// نافذة الجدولة: الفيديو ← المنصات ← نص كل منصة ← الميعاد (بتوقيت القاهرة) ← ملخص هيحصل إيه وإمتى
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ExternalLink, Check, Globe, Link2, Lock, CalendarPlus, Unplug } from 'lucide-react'
import { cairoInputToIso, isoToCairoInput } from '../../lib/cairoTime'
import { PLATFORMS, platformOf, MAX_CAPTION } from './platforms'
import { formatFor, platformProblem, shapeOf, takesCover } from './publishFormats'
import { coverForPlatform } from './coverImage'
import CoverPicker from './CoverPicker'
import PublishAs from './PublishAs'
import DriveBrowser from './DriveBrowser'
import { todayKey, dayKey, dayTitle, timeCairo, youtubeLeadMs, videoLength } from './contentUtils'

const PRIVACY_ICON = { public: Globe, unlisted: Link2, private: Lock }
const IG_LEAD_MS = 30 * 60 * 1000       // إنستجرام: التجهيز قبل الميعاد بنص ساعة

// لو المستخدم اختار يوم من التقويم بنبدأ بيه الساعة ٨ مساءً، ولو النهارده يبقى بعد ساعتين من دلوقتي
function initialWhen(day, now) {
  const soon = isoToCairoInput(new Date(now + 2 * 3600000).toISOString())
  return day && day > todayKey(now) ? `${day}T20:00` : soon
}

export default function ScheduleModal({ posts, browse, health, language, now, day, onClose, onSubmit, onUploadCover }) {
  const { t } = useTranslation()
  const [selected, setSelected] = useState(null)
  const [chosen, setChosen] = useState(['youtube'])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [caption, setCaption] = useState('')
  const [sameText, setSameText] = useState(true)
  const [privacy, setPrivacy] = useState('public')
  const [ttDraft, setTtDraft] = useState(false)
  const [fbDraft, setFbDraft] = useState(false)
  const [formats, setFormats] = useState({})              // اختيار المستخدم لشكل النشر (من غيره: المقترح)
  const [cover, setCover] = useState(null)                // الغلاف المشترك
  const [ownCovers, setOwnCovers] = useState({})          // غلاف خاص بمنصة
  const [coverError, setCoverError] = useState(null)
  const [when, setWhen] = useState(() => initialWhen(day, now))
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)      // خطوة التأكيد قبل أي نشر للناس
  const [date, time] = when.split('T')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const active = posts.filter(p => !['cancelled', 'failed'].includes(p.status))
  const used = new Map(active.map(p => [p.drive_file_id, p.status]))
  const pick = (v) => {
    const auto = !title.trim() || (selected && title === cleanName(selected.name))
    setSelected(v)
    if (auto) setTitle(cleanName(v.name))
  }

  // سبب إن المنصة ماتنفعش للفيديو المختار (أو null)
  const blocked = (key) => {
    if (!selected) return null
    if (active.some(p => p.drive_file_id === selected.id && p.platform === key && p.status !== 'published')) return 'queued'
    return platformProblem(key, selected)
  }
  const targets = chosen.filter(key => !blocked(key))
  const toYoutube = targets.includes('youtube'), toInstagram = targets.includes('instagram'), toTiktok = targets.includes('tiktok'), toFacebook = targets.includes('facebook')
  const shapes = Object.fromEntries(targets.map(k => [k, formatFor(k, selected, formats[k])]))
  const isStory = (k) => shapes[k] === 'story'
  const drafts = { tiktok: ttDraft, facebook: fbDraft && !isStory('facebook') }
  const setDraft = (k, value) => (k === 'tiktok' ? setTtDraft(value) : setFbDraft(value))
  const coverOf = (k) => (takesCover(k, shapes[k], drafts[k]) ? ownCovers[k] || cover : null)
  const anyCover = targets.some(k => takesCover(k, shapes[k], drafts[k]))
  // إنستجرام وتيك توك وفيسبوك ليهم كابشن واحد. مسودة تيك توك والستوري مابياخدوش كابشن
  const captioned = targets.filter(k => k !== 'youtube' && !isStory(k) && !(k === 'tiktok' && ttDraft))
  const toSocial = captioned.length > 0
  const socialNames = captioned.map(k => platformOf(k).name).join(' + ')
  const toggle = (key) => setChosen(list => (list.includes(key) ? list.filter(x => x !== key) : [...list, key]))

  const shared = toYoutube && sameText
  const socialText = shared ? description : caption
  const tooManyTags = toInstagram && (socialText.match(/#[^\s#]+/g) || []).length > 30
  const captionBad = toSocial && (socialText.length > MAX_CAPTION || tooManyTags)
  const youtubeBad = toYoutube && /[<>]/.test(title + description)

  const at = cairoInputToIso(when)
  const past = !at || new Date(at).getTime() < now
  const ready = selected && title.trim() && targets.length > 0 && !past && !captionBad && !youtubeBad && !saving
  // اللي هيشوفه الناس (غير المسودات وغير المدرج والخاص)
  const publicTargets = targets.filter(k => (k === 'youtube' ? privacy === 'public' : !drafts[k]))
  const downTargets = targets.filter(k => health?.items?.[k] && !health.items[k].ok)

  const save = async (confirmed) => {
    if (!ready) return
    if (publicTargets.length && confirmed !== true) return setConfirming(true)
    setConfirming(false)
    setSaving(true)
    const common = { drive_file_id: selected.id, title: title.trim(), scheduled_at: at }
    setCoverError(null)
    const covers = {}
    try {
      const uploaded = new Map()                  // نفس الصورة لكذا منصة بتترفع مرة واحدة
      for (const platform of targets) {
        const chosenCover = coverOf(platform)
        if (!chosenCover) continue
        const image = await coverForPlatform(chosenCover, platform)
        if (!uploaded.has(image.blob)) uploaded.set(image.blob, await onUploadCover(image.blob))
        covers[platform] = uploaded.get(image.blob)
      }
    } catch (err) { setCoverError(err.message); setSaving(false); return }
    const ok = await onSubmit(targets.map(platform => ({
      ...common, platform, format: shapes[platform], cover: covers[platform],
      ...(platform === 'youtube' ? { description, privacy } : { description: isStory(platform) ? '' : socialText, privacy: drafts[platform] ? 'private' : 'public' })
    })))
    if (!ok) setSaving(false)
  }

  const quick = [[0, '20:00', 'tonight'], [1, '12:00', 'tomorrowNoon'], [1, '20:00', 'tomorrowNight']]
    .map(([days, clock, key]) => ({ key, value: `${todayKey(now + days * 86400000)}T${clock}` }))
    .filter(q => new Date(cairoInputToIso(q.value)).getTime() > now)

  const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'
  const label = 'mb-1.5 block text-[11px] font-bold text-fg-muted'
  const moment = (iso) => `${dayTitle(dayKey(iso), language)} ${timeCairo(iso, language)}`
  const before = (lead) => new Date(Math.max(now, new Date(at).getTime() - lead)).toISOString()
  const startsNow = (lead) => new Date(at).getTime() - lead <= now

  const summary = () => {
    const lines = []
    if (toYoutube) {
      const lead = youtubeLeadMs(selected?.size)
      if (privacy !== 'public') lines.push(t(privacy === 'unlisted' ? 'content.summaryUnlisted' : 'content.summaryPrivate', { publish: moment(at) }))
      else lines.push(startsNow(lead) ? t('content.summaryPublicNow', { publish: moment(at) }) : t('content.summaryPublic', { upload: moment(before(lead)), publish: moment(at) }))
    }
    const named = (k) => t(`content.format.${shapes[k]}`)
    if (toInstagram) lines.push(startsNow(IG_LEAD_MS) ? t('content.summaryInstagramNow', { format: named('instagram'), publish: moment(at) }) : t('content.summaryInstagram', { format: named('instagram'), prepare: moment(before(IG_LEAD_MS)), publish: moment(at) }))
    if (toTiktok) lines.push(t(ttDraft ? 'content.summaryTiktokDraft' : 'content.summaryTiktok', { publish: moment(at) }))
    if (toFacebook) lines.push(t(drafts.facebook ? 'content.summaryFacebookDraft' : shapes.facebook === 'video' ? 'content.summaryFacebookVideo' : 'content.summaryFacebook', { format: named('facebook'), publish: moment(at) }))
    return lines
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.schedule')} onClick={e => e.stopPropagation()}
        className="slide-in relative flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-w-4xl lg:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <CalendarPlus size={18} className="text-brand" />
          <h2 className="flex-1 text-sm font-bold">{t('content.schedule')}</h2>
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-5">
          <div className="mb-4 flex min-h-0 min-w-0 flex-col lg:mb-0">
            <span className={label}>{t('content.pickVideo')}</span>
            <DriveBrowser browse={browse} selected={selected} onSelect={pick} used={used} language={language} />
            {selected && (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/10 px-3 py-2">
                <Check size={15} className="shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold text-brand">{t('content.drive.selected')}</span>
                  <span className="line-clamp-2 text-xs font-semibold [overflow-wrap:anywhere]" dir="auto" title={selected.name}>{selected.name}</span>
                  <span className="mt-0.5 block text-[10px] text-fg-muted">
                    {shapeOf(selected) ? <><bdi dir="ltr">{selected.width}×{selected.height}</bdi> · {t(`content.${shapeOf(selected)}`)}</> : t('content.drive.noMeta')}
                    {selected.duration_seconds != null && <> · <bdi dir="ltr">{videoLength(selected.duration_seconds)}</bdi></>}
                  </span>
                </span>
                {selected.view_url && <a href={selected.view_url} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline"><ExternalLink size={12} /> {t('content.preview')}</a>}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-3.5">
            <div>
              <span className={label}>{t('content.platformPick')}</span>
              <div className="grid grid-cols-4 gap-2">
                {PLATFORMS.map(p => {
                  const why = p.available ? blocked(p.key) : null
                  const on = targets.includes(p.key)
                  return (
                    <button key={p.key} type="button" onClick={() => toggle(p.key)} disabled={!p.available || !!why} aria-pressed={on}
                      className={`relative flex flex-col items-center gap-1 rounded-xl border py-2 disabled:opacity-45 ${on ? 'border-brand bg-brand/10 ring-1 ring-brand' : p.available ? 'border-surface-3 bg-surface hover:border-brand/50' : 'border-dashed border-surface-3'}`}>
                      {on && <Check size={12} className="absolute end-1 top-1 text-brand" />}
                      <p.Icon size={18} style={{ color: p.color }} />
                      <span className="text-[10px] font-bold">{p.name}</span>
                      {!p.available && <span className="text-[9px] text-fg-muted">{t('content.net.soon')}</span>}
                    </button>
                  )
                })}
              </div>
              {PLATFORMS.filter(p => p.available && blocked(p.key)).map(p => (
                <p key={p.key} className="mt-1.5 text-[11px] font-semibold text-warning">{p.name}: {t(`content.blocked.${blocked(p.key)}`)}</p>
              ))}
              {selected && targets.length === 0 && <p className="mt-1.5 text-[11px] font-semibold text-danger">{t('content.pickPlatform')}</p>}
              {downTargets.map(k => <p key={k} className="mt-1.5 flex gap-1.5 text-[11px] font-semibold text-danger"><Unplug size={13} className="mt-0.5 shrink-0" /><span>{t('content.health.pickWarning', { platform: platformOf(k).name })} <bdi>{health.items[k].error}</bdi></span></p>)}
            </div>

            <label className="block">
              <span className={`${label} flex justify-between`}><span>{toYoutube ? t('content.videoTitle') : t('content.postName')}</span><span>{title.length}/100</span></span>
              <input value={title} onChange={e => setTitle(e.target.value.slice(0, 100))} dir="auto" className={field} />
            </label>

            {toYoutube && (
              <label className="block">
                <span className={label}>{t('content.descriptionYoutube')}</span>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} dir="auto" className={`${field} resize-y`} />
              </label>
            )}
            {youtubeBad && <p className="text-[11px] font-semibold text-danger">{t('content.noAngleBrackets')}</p>}

            {toSocial && (
              <div>
                <span className={`${label} flex justify-between`}><span>{t('content.caption', { platform: socialNames })}</span><span className={captionBad ? 'text-danger' : ''}>{socialText.length}/{MAX_CAPTION}</span></span>
                {toYoutube && (
                  <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-fg-muted">
                    <input type="checkbox" checked={sameText} onChange={e => { setSameText(e.target.checked); if (!e.target.checked && !caption) setCaption(description) }} className="accent-[rgb(var(--color-brand))]" />
                    {t('content.sameAsYoutube')}
                  </label>
                )}
                {!shared && <textarea value={caption} onChange={e => setCaption(e.target.value)} rows={3} dir="auto" aria-label={t('content.caption', { platform: socialNames })} className={`${field} resize-y`} />}
                {tooManyTags && <p className="mt-1 text-[11px] font-semibold text-danger">{t('content.tooManyTags')}</p>}
              </div>
            )}

            {selected && targets.length > 0 && (
              <div>
                <span className={label}>{t('content.publishAs')}</span>
                {anyCover && (
                  <div className="mb-2 rounded-2xl border border-surface-3 bg-surface p-2.5">
                    <p className="mb-1.5 text-[11px] font-bold">{t('content.cover.label')}</p>
                    <CoverPicker cover={cover} onChange={setCover} pickText={t('content.cover.pick')} removeText={t('content.cover.remove')} />
                    <p className="mt-1 text-[10px] text-fg-subtle">{t('content.cover.hint')}</p>
                  </div>
                )}
                <PublishAs targets={targets} video={selected} formats={shapes} onFormat={(k, value) => setFormats(all => ({ ...all, [k]: value }))}
                  drafts={drafts} onDraft={setDraft} sharedCover={cover} ownCovers={ownCovers} onOwnCover={(k, value) => setOwnCovers(all => ({ ...all, [k]: value }))} />
              </div>
            )}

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

            {toYoutube && (
              <div>
                <span className={label}>{toInstagram ? t('content.visibilityYoutube') : t('content.visibility')}</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
                  {Object.entries(PRIVACY_ICON).map(([key, Icon]) => (
                    <button key={key} onClick={() => setPrivacy(key)} aria-pressed={privacy === key}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${privacy === key ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                      <Icon size={13} /> {t(`content.privacy.${key}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {toInstagram && (
              <p className="flex items-center gap-1.5 rounded-xl bg-warning/10 px-3 py-2 text-[11px] font-semibold text-warning"><Globe size={13} className="shrink-0" /> {t('content.alwaysPublic')}</p>
            )}
          </div>
        </div>

        <footer className="border-t border-surface-3 p-3 lg:flex lg:items-center lg:gap-4">
          <div className={`mb-2 max-h-24 flex-1 overflow-y-auto text-xs leading-relaxed lg:mb-0 lg:max-h-32 ${past ? 'font-bold text-danger' : 'text-fg-muted'}`}>
            {past ? <p>{t('content.pastTime')}</p> : summary().map(line => <p key={line}>{line}</p>)}
            {coverError && <p role="alert" className="font-bold text-danger">{t('content.cover.uploadFailed')} <bdi>{coverError}</bdi></p>}
          </div>
          <button onClick={() => save()} disabled={!ready} className="w-full shrink-0 rounded-xl bg-brand px-8 py-3 text-sm font-bold text-white disabled:opacity-40 lg:w-auto">
            {saving ? t('content.saving') : t('content.save')}
          </button>
        </footer>

        {confirming && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 p-4">
            <div role="alertdialog" aria-modal="true" aria-label={t('content.confirm.title')} className="slide-in w-full max-w-md space-y-3 rounded-2xl bg-surface-2 p-4 shadow-2xl">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><Globe size={17} className="text-warning" />{t('content.confirm.title')}</h3>
              <p className="line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere]" dir="auto">{title}</p>
              <p className="line-clamp-1 text-[11px] text-fg-subtle [overflow-wrap:anywhere]" dir="auto">{selected.name}</p>
              <ul className="space-y-1.5">
                {publicTargets.map(k => { const item = platformOf(k); return <li key={k} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-xs font-bold"><item.Icon size={15} style={{ color: item.color }} /><span className="flex-1">{item.name}</span>{shapes[k] && <span className="text-[11px] text-fg-muted">{t(`content.format.${shapes[k]}`)}</span>}{coverOf(k) && <img src={coverOf(k).url} alt={t('content.cover.alt')} className="h-8 max-w-[48px] rounded object-cover" />}</li> })}
              </ul>
              <p className="rounded-xl bg-warning/10 px-3 py-2 text-xs font-bold text-warning">{t('content.confirm.when', { time: moment(at) })}</p>
              <div className="flex gap-2">
                <button onClick={() => save(true)} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white">{t('content.confirm.yes')}</button>
                <button onClick={() => setConfirming(false)} className="rounded-xl bg-surface-3 px-5 py-2.5 text-sm font-semibold text-fg-muted">{t('content.confirm.back')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const cleanName = (name) => String(name).replace(/\.(mp4|mov|m4v|webm|mkv|avi)\b.*$/i, '').slice(0, 100).trim()

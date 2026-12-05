// نافذة الجدولة: الفيديو ← المنصات والنص ← الغلاف وشكل النشر ← المواعيد (بتوقيت القاهرة)، ومعاها معاينة حية
// كل "خانة" (slot) = منشور واحد هيتعمل: منصة ببوستها، ومعاها ستوري لو اتطلب. وكل خانة ليها ميعادها
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ExternalLink, Check, Globe, Link2, Lock, CalendarPlus, Unplug, Eye, ShieldAlert, ImageOff } from 'lucide-react'
import { cairoInputToIso, isoToCairoInput } from '../../lib/cairoTime'
import { PLATFORMS, platformOf, MAX_CAPTION } from './platforms'
import { formatFor, formatProblem, platformProblem, takenSlots, shapeOf, takesCover, coverFrame, youtubeKind } from './publishFormats'
import { coverForPlatform } from './coverImage'
import CollaboratorsField, { parseCollaborators, collaboratorsProblem } from './CollaboratorsField'
import CoverStudio from './CoverStudio'
import PublishAs from './PublishAs'
import PostPreview, { PreviewSheet, useThumbnail } from './PostPreview'
import ScheduleTimes from './ScheduleTimes'
import DriveBrowser from './DriveBrowser'
import { HookHint, SlotWarnings } from './ScheduleHints'
import { CoverDesigner } from './CoverDesigns'
import HashtagBox from './HashtagBox'
import { tagsFor, captionWith, freshTags, tagCount } from './hashtags'
import { todayKey, dayKey, dayTitle, timeCairo, youtubeLeadMs, videoLength } from './contentUtils'
import Help from './help/Help'

const PRIVACY_ICON = { public: Globe, unlisted: Link2, private: Lock }
const IG_LEAD_MS = 30 * 60 * 1000       // إنستجرام: التجهيز قبل الميعاد بنص ساعة

// لو المستخدم اختار يوم من التقويم بنبدأ بيه الساعة ٨ مساءً، ولو النهارده يبقى بعد ساعتين من دلوقتي
function initialWhen(day, now) {
  const soon = isoToCairoInput(new Date(now + 2 * 3600000).toISOString())
  return day && day > todayKey(now) ? `${day}T20:00` : soon
}

export default function ScheduleModal({ posts, browse, health, language, now, day, onClose, onSubmit, onUploadCover, accounts, loadThumbnail, reviewer, growth, team, hashtags }) {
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
  const [alsoStory, setAlsoStory] = useState({})          // "وكمان ستوري" لإنستجرام وفيسبوك
  const [cover, setCover] = useState(null)                // الغلاف المشترك
  const [ownCovers, setOwnCovers] = useState({})          // غلاف خاص بمنصة
  const [coverError, setCoverError] = useState(null)
  const [collabs, setCollabs] = useState('')                // يوزرات الكولاب (إنستجرام: ريلز/بوست)
  const [when, setWhen] = useState(() => initialWhen(day, now))
  const [split, setSplit] = useState(false)               // ميعاد لكل منشور
  const [times, setTimes] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)      // خطوة التأكيد قبل أي نشر للناس
  const [previewing, setPreviewing] = useState(false)
  const [lastReview, setLastReview] = useState(null)      // آخر مراجعة للفيديو المختار (من HookHint)
  const [tagPick, setTagPick] = useState({})               // تشغيل/إطفاء مجموعة هاشتاجات للمنشور ده (من غيره: زي ما هي "تلقائي")
  const frame = useThumbnail(selected?.id, loadThumbnail)
  // أكتر من حساب تيك توك: الأساسي هو المختار، والقايمة بتظهر بس وقتها
  const ttAccounts = accounts?.tiktok_accounts || []
  const multiTiktok = ttAccounts.length > 1
  const [ttPick, setTtPick] = useState(null)
  const ttAccount = ttAccounts.find(a => a.id === ttPick) || ttAccounts[0] || null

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

  // "متجدول قبل كده" بيتحسب لكل حساب تيك توك لوحده
  const sameAccount = (p) => !multiTiktok || p.platform !== 'tiktok' || (p.options?.account || ttAccounts[0].id) === ttAccount.id
  const takenOf = (key) => (selected ? takenSlots(posts.filter(sameAccount), selected.id, key) : new Set())
  // سبب إن المنصة ماتنفعش للفيديو المختار (أو null)
  const blocked = (key) => (selected ? platformProblem(key, selected, takenOf(key)) : null)
  const targets = chosen.filter(key => !blocked(key))
  const shapes = Object.fromEntries(targets.map(k => [k, formatFor(k, selected, formats[k], takenOf(k))]))
  const drafts = { tiktok: ttDraft, facebook: fbDraft && shapes.facebook !== 'story' }
  const setDraft = (k, value) => (k === 'tiktok' ? setTtDraft(value) : setFbDraft(value))
  const storyOn = (k) => !!alsoStory[k] && !!shapes[k] && shapes[k] !== 'story' && !formatProblem(k, 'story', selected, takenOf(k))
  const toggle = (key) => setChosen(list => (list.includes(key) ? list.filter(x => x !== key) : [...list, key]))

  const slots = targets.flatMap(platform => [
    { key: platform, platform, format: shapes[platform], draft: !!drafts[platform] },
    ...(storyOn(platform) ? [{ key: `${platform}:story`, platform, format: 'story', draft: false }] : [])
  ]).map(slot => {
    const value = (split && times[slot.key]) || when
    return { ...slot, when: value, at: cairoInputToIso(value) }
  })
  const coverOf = (slot) => (takesCover(slot.platform, slot.format, slot.draft) ? ownCovers[slot.platform] || cover : null)
  const covered = slots.filter(s => takesCover(s.platform, s.format, s.draft))
  // الأماكن اللي الغلاف المشترك هيظهر فيها (اللي ليها غلاف خاص مش منها)
  const spots = covered.filter(s => !ownCovers[s.platform]).map(s => ({ ...s, frame: coverFrame(s.platform, s.format, selected) }))
  // منصات ريلز/فيديو من غير غلاف: هتاخد أول لقطة (يوتيوب Short ليه تنبيه لوحده)
  const noCover = [...new Set(covered.filter(s => !coverOf(s) && s.platform !== 'youtube').map(s => platformOf(s.platform).name))]
  const needsDoctor = !!selected && lastReview?.doctor_required === true

  const toYoutube = targets.includes('youtube'), toInstagram = targets.includes('instagram')
  // إنستجرام وتيك توك وفيسبوك ليهم كابشن واحد. مسودة تيك توك والستوري مابياخدوش كابشن
  const captioned = slots.filter(s => s.platform !== 'youtube' && s.format !== 'story' && !(s.platform === 'tiktok' && s.draft))
  const toSocial = captioned.length > 0
  const socialNames = captioned.map(s => platformOf(s.platform).name).join(' + ')
  const shared = toYoutube && sameText
  const socialText = shared ? description : caption
  // هاشتاجات الحساب بتتضاف في آخر كابشن كل منصة (لو المجموعة تخص المنصة دي)
  const tagSets = hashtags?.sets || []
  const tagOn = (set) => tagPick[set.id] ?? !!set.auto
  const socialTextOf = (platform) => captionWith(socialText, tagsFor(tagSets, tagOn, platform))
  const tooManyTags = captioned.some(s => s.platform === 'instagram' && tagCount(socialTextOf('instagram')) > 30)
  const captionBad = toSocial && (captioned.some(s => socialTextOf(s.platform).length > MAX_CAPTION) || tooManyTags)
  const longestSocial = Math.max(socialText.length, ...captioned.map(s => socialTextOf(s.platform).length))
  const addedTags = [...new Set(captioned.flatMap(s => freshTags(socialText, tagsFor(tagSets, tagOn, s.platform))))]
  const youtubeBad = toYoutube && /[<>]/.test(title + description)

  const moment = (iso) => `${dayTitle(dayKey(iso), language)} ${timeCairo(iso, language)}`
  const slotName = (s) => `${platformOf(s.platform).name}${s.platform === 'tiktok' && multiTiktok ? ` (${ttAccount.name})` : ''}${s.format ? ` · ${t(`content.format.${s.format}`)}` : ''}`
  const isPast = (iso) => !iso || new Date(iso).getTime() < now
  const late = slots.find(s => isPast(s.at))
  const past = slots.length ? !!late : isPast(cairoInputToIso(when))
  const collabSlot = slots.some(s => s.platform === 'instagram' && s.format !== 'story')
  const collabBad = collabSlot && !!collaboratorsProblem(collabs, t)
  const ready = selected && title.trim() && slots.length > 0 && !past && !captionBad && !youtubeBad && !collabBad && !saving
  // اللي هيشوفه الناس (غير المسودات وغير المدرج والخاص)
  const publicSlots = slots.filter(s => (s.platform === 'youtube' ? privacy === 'public' : !s.draft))
  const downTargets = targets.filter(k => health?.items?.[k] && !health.items[k].ok)

  const textOf = (s) => (s.platform === 'youtube' ? description : s.format === 'story' || (s.platform === 'tiktok' && s.draft) ? '' : socialTextOf(s.platform))
  const previewItems = selected ? slots.map(s => ({ ...s, title, text: textOf(s), cover: coverOf(s)?.url || null, privacy: s.platform === 'youtube' ? privacy : null })) : []
  const preview = { items: previewItems, video: selected, frame, accounts: multiTiktok ? { ...accounts, tiktok: ttAccount } : accounts, language }

  const save = async (confirmed) => {
    if (!ready) return
    if (publicSlots.length && confirmed !== true) return setConfirming(true)
    setConfirming(false)
    setSaving(true)
    setCoverError(null)
    const covers = {}
    try {
      const uploaded = new Map()                  // نفس الصورة لكذا منصة بتترفع مرة واحدة
      for (const slot of slots) {
        const chosenCover = coverOf(slot)
        if (!chosenCover) continue
        const image = await coverForPlatform(chosenCover, slot.platform)
        if (!uploaded.has(image.blob)) uploaded.set(image.blob, await onUploadCover(image.blob))
        covers[slot.key] = uploaded.get(image.blob)
      }
    } catch (err) { setCoverError(err.message); setSaving(false); return }
    const ok = await onSubmit(slots.map(slot => ({
      drive_file_id: selected.id, title: title.trim(), scheduled_at: slot.at, platform: slot.platform, format: slot.format, cover: covers[slot.key],
      ...(slot.platform === 'tiktok' && ttAccount ? { account: ttAccount.id } : {}),
      ...(slot.platform === 'instagram' && slot.format !== 'story' && parseCollaborators(collabs).length ? { collaborators: parseCollaborators(collabs) } : {}),
      ...(slot.platform === 'youtube' ? { description, privacy } : { description: slot.format === 'story' ? '' : socialTextOf(slot.platform), privacy: slot.draft ? 'private' : 'public' })
    })))
    if (!ok) setSaving(false)
  }

  const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'
  const label = 'mb-1.5 block text-[11px] font-bold text-fg-muted'

  const line = (s) => {
    const publish = moment(s.at)
    const before = (lead) => moment(new Date(Math.max(now, new Date(s.at).getTime() - lead)).toISOString())
    const startsNow = (lead) => new Date(s.at).getTime() - lead <= now
    const format = s.format ? t(`content.format.${s.format}`) : ''
    if (s.platform === 'youtube') {
      const lead = youtubeLeadMs(selected?.size)
      if (privacy !== 'public') return t(privacy === 'unlisted' ? 'content.summaryUnlisted' : 'content.summaryPrivate', { publish })
      return startsNow(lead) ? t('content.summaryPublicNow', { publish }) : t('content.summaryPublic', { upload: before(lead), publish })
    }
    if (s.platform === 'instagram') return startsNow(IG_LEAD_MS) ? t('content.summaryInstagramNow', { format, publish }) : t('content.summaryInstagram', { format, prepare: before(IG_LEAD_MS), publish })
    if (s.platform === 'tiktok') return t(s.draft ? 'content.summaryTiktokDraft' : 'content.summaryTiktok', { publish })
    if (s.draft) return t('content.summaryFacebookDraft', { publish })
    return t(s.format === 'video' ? 'content.summaryFacebookVideo' : 'content.summaryFacebook', { format, publish })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.schedule')} onClick={e => e.stopPropagation()}
        className="slide-in relative flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-w-4xl lg:rounded-3xl xl:max-w-[1240px]">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <CalendarPlus size={18} className="text-brand" />
          <h2 className="flex-1 text-sm font-bold">{t('content.schedule')}</h2><Help id="publish.schedule" inDialog />
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-5 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)_320px]">
          <div className="mb-4 flex min-h-0 min-w-0 flex-col lg:mb-0">
            <span className={label}>{t('content.pickVideo')}</span>
            <DriveBrowser browse={browse} selected={selected} onSelect={pick} used={used} language={language} />
            {selected && (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/10 px-3 py-2">
                {frame ? <img src={frame} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-black object-contain" /> : <Check size={15} className="shrink-0 text-brand" />}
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
            {selected && reviewer && <HookHint videoId={selected.id} reviewer={reviewer} language={language} onReview={setLastReview} />}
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
              {multiTiktok && chosen.includes('tiktok') && (
                <div className="mt-2">
                  <span className={label}>{t('content.account.pick')}</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('content.account.pick')}>
                    {ttAccounts.map(a => (
                      <button key={a.id} type="button" onClick={() => setTtPick(a.id)} aria-pressed={ttAccount.id === a.id}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${ttAccount.id === a.id ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand' : 'border-surface-3 text-fg-muted'}`}>
                        <bdi>{a.name}</bdi>{a.primary && <span className="ms-1 text-[10px] font-semibold text-fg-subtle">{t('content.account.main')}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                <span className={`${label} flex justify-between`}><span>{t('content.caption', { platform: socialNames })}</span><span className={captionBad ? 'text-danger' : ''}>{longestSocial}/{MAX_CAPTION}</span></span>
                {toYoutube && (
                  <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs text-fg-muted">
                    <input type="checkbox" checked={sameText} onChange={e => { setSameText(e.target.checked); if (!e.target.checked && !caption) setCaption(description) }} className="accent-[rgb(var(--color-brand))]" />
                    {t('content.sameAsYoutube')}
                  </label>
                )}
                {!shared && <textarea value={caption} onChange={e => setCaption(e.target.value)} rows={3} dir="auto" aria-label={t('content.caption', { platform: socialNames })} className={`${field} resize-y`} />}
                {tooManyTags && <p className="mt-1 text-[11px] font-semibold text-danger">{t('content.tooManyTags')}</p>}
                {hashtags && (
                  <HashtagBox sets={tagSets} isOn={tagOn} onToggle={(set) => setTagPick(all => ({ ...all, [set.id]: !tagOn(set) }))}
                    platforms={captioned.map(s => s.platform)} extra={addedTags} igOver={tooManyTags} canEdit={!!hashtags.canEdit} onSave={hashtags.save} />
                )}
              </div>
            )}

            {selected && targets.length > 0 && (
              <>
                {covered.length > 0 && <CoverStudio cover={cover} onChange={setCover} spots={spots} removeText={t('content.cover.remove')} />}
                {covered.length > 0 && team && <CoverDesigner videoId={selected.id} topic={title} team={team} language={language} onUse={setCover} />}
                {noCover.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded-xl bg-warning/10 px-3 py-2 text-[11px] font-semibold leading-relaxed text-warning"><ImageOff size={13} className="mt-0.5 shrink-0" />{t('content.noCover', { platforms: noCover.join(' + ') })}</p>
                )}
                {toYoutube && youtubeKind(selected).kind === 'short' && (
                  <p className="flex items-start gap-1.5 rounded-xl bg-warning/10 px-3 py-2 text-[11px] font-semibold leading-relaxed text-warning"><Globe size={13} className="mt-0.5 shrink-0" />{t('content.shortCover')}</p>
                )}
                <div>
                  <span className={label}>{t('content.publishAs')}</span>
                  <PublishAs targets={targets} video={selected} formats={shapes} onFormat={(k, value) => setFormats(all => ({ ...all, [k]: value }))}
                    drafts={drafts} onDraft={setDraft} sharedCover={cover} ownCovers={ownCovers} onOwnCover={(k, value) => setOwnCovers(all => ({ ...all, [k]: value }))}
                    takenOf={takenOf} storyAddon={{ isOn: (k) => !!alsoStory[k], set: (k, value) => setAlsoStory(all => ({ ...all, [k]: value })) }} />
                </div>
              </>
            )}

            {collabSlot && <CollaboratorsField value={collabs} onChange={setCollabs} field={field} label={label} />}

            <ScheduleTimes slots={slots} when={when} onWhen={setWhen} split={split} onSplit={setSplit} now={now}
              onTime={(key, value) => setTimes(all => ({ ...all, [key]: value }))} onTimes={setTimes} />

            {selected && growth && <SlotWarnings slots={slots} title={title} growth={growth} language={language} />}

            {toYoutube && (
              <div>
                <span className={label}>{toInstagram ? t('content.visibilityYoutube') : t('content.visibility')}</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
                  {Object.entries(PRIVACY_ICON).map(([key, Icon]) => (
                    <button key={key} type="button" onClick={() => setPrivacy(key)} aria-pressed={privacy === key}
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

          <aside className="sticky top-0 hidden self-start xl:block">
            <span className={label}>{t('content.mock.title')}</span>
            <PostPreview {...preview} />
          </aside>
        </div>

        <footer className="border-t border-surface-3 p-3 lg:flex lg:items-center lg:gap-4">
          <div className={`mb-2 max-h-24 flex-1 overflow-y-auto text-xs leading-relaxed lg:mb-0 lg:max-h-32 ${past ? 'font-bold text-danger' : 'text-fg-muted'}`}>
            {past ? <p>{late && split ? t('content.times.past', { name: slotName(late) }) : t('content.pastTime')}</p> : slots.map(s => <p key={s.key}>{line(s)}</p>)}
            {coverError && <p role="alert" className="font-bold text-danger">{t('content.cover.uploadFailed')} <bdi>{coverError}</bdi></p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setPreviewing(true)} disabled={!previewItems.length} className="flex items-center gap-1.5 rounded-xl border border-brand/50 px-4 py-3 text-sm font-bold text-brand disabled:opacity-40 xl:hidden"><Eye size={16} />{t('content.mock.open')}</button>
            <button onClick={() => save()} disabled={!ready} className="flex-1 rounded-xl bg-brand px-8 py-3 text-sm font-bold text-white disabled:opacity-40 lg:flex-none">
              {saving ? t('content.saving') : slots.length > 1 ? t('content.saveMany', { count: slots.length }) : t('content.save')}
            </button>
          </div>
        </footer>

        {confirming && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 p-4">
            <div role="alertdialog" aria-modal="true" aria-label={t('content.confirm.title')} className="slide-in flex max-h-full w-full max-w-md flex-col gap-3 rounded-2xl bg-surface-2 p-4 shadow-2xl">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><Globe size={17} className="text-warning" />{t('content.confirm.title')}</h3>
              <p className="line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere]" dir="auto">{title}</p>
              <p className="line-clamp-1 text-[11px] text-fg-subtle [overflow-wrap:anywhere]" dir="auto">{selected.name}</p>
              <ul className="min-h-0 space-y-1.5 overflow-y-auto">
                {publicSlots.map(s => {
                  const item = platformOf(s.platform), image = coverOf(s)
                  return (
                    <li key={s.key} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-xs font-bold">
                      <item.Icon size={15} style={{ color: item.color }} className="shrink-0" />
                      <span className="min-w-0 flex-1"><span className="block">{slotName(s)}</span><span className="block text-[11px] font-semibold text-warning">{moment(s.at)}</span></span>
                      {image && <img src={image.url} alt={t('content.cover.alt')} className="h-9 max-w-[48px] shrink-0 rounded object-cover" />}
                    </li>
                  )
                })}
              </ul>
              {needsDoctor && <p role="alert" className="flex items-start gap-1.5 rounded-xl bg-danger/10 px-3 py-2 text-[11px] font-bold leading-relaxed text-danger"><ShieldAlert size={13} className="mt-0.5 shrink-0" />{t('content.confirm.needsDoctor')}</p>}
              <div className="flex gap-2">
                <button onClick={() => save(true)} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white">{t('content.confirm.yes')}</button>
                <button onClick={() => setConfirming(false)} className="rounded-xl bg-surface-3 px-5 py-2.5 text-sm font-semibold text-fg-muted">{t('content.confirm.back')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
      {previewing && <PreviewSheet {...preview} onClose={() => setPreviewing(false)} />}
    </div>
  )
}

const cleanName = (name) => String(name).replace(/\.(mp4|mov|m4v|webm|mkv|avi)\b.*$/i, '').slice(0, 100).trim()

// تعديل منشور مجدول: الاسم والنص والميعاد والشكل والغلاف. المنصة والفيديو مايتغيروش (إلغاء وجدولة من جديد)
// السيرفر هو اللي بيقرر لو المتجهز على المنصة لازم يتعمل من جديد، وبيبعت التعديل ليوتيوب لو الفيديو اترفع عليه
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Pencil, Globe, Link2, Lock, Eye } from 'lucide-react'
import { cairoInputToIso, isoToCairoInput } from '../../lib/cairoTime'
import { platformOf, isDraft, MAX_CAPTION } from './platforms'
import { FORMATS, takesCover, takenSlots, coverFrame } from './publishFormats'
import CoverStudio from './CoverStudio'
import { PreviewSheet, useThumbnail } from './PostPreview'
import { coverForPlatform } from './coverImage'
import PublishAs from './PublishAs'
import CollaboratorsField, { parseCollaborators, collaboratorsProblem } from './CollaboratorsField'
import { todayKey, dayKey, dayTitle, timeCairo, videoLength } from './contentUtils'
import Help from './help/Help'

const PRIVACY_ICON = { public: Globe, unlisted: Link2, private: Lock }

// day (اختياري): لما المستخدم يسحب منشور ليوم ساعته فاتت، بنفتح التعديل على اليوم ده عشان يغير الساعة
export default function EditModal({ post, posts, day, language, now, onClose, onSave, onUploadCover, loadVideo, accounts, loadThumbnail }) {
  const { t } = useTranslation()
  const platform = platformOf(post.platform)
  const youtube = post.platform === 'youtube'
  const onYoutube = youtube && post.status === 'uploaded'          // مرفوع ومستني: الظهور مقفول والغلاف مايتشالش
  const original = isoToCairoInput(post.scheduled_at)
  const originalFormat = FORMATS[post.platform] ? post.options?.format || Object.keys(FORMATS[post.platform])[0] : undefined

  const [title, setTitle] = useState(post.title)
  const [description, setDescription] = useState(post.description || '')
  const [privacy, setPrivacy] = useState(post.privacy)
  const [format, setFormat] = useState(originalFormat)
  const [draft, setDraft] = useState(isDraft(post))
  const [cover, setCover] = useState(undefined)                     // undefined = زي ما هو، null = اتشال، غير كده صورة جديدة
  const originalCollabs = (post.options?.collaborators || []).join(' ')
  const [collabs, setCollabs] = useState(originalCollabs)
  const [when, setWhen] = useState(() => (day ? `${day}T${original.slice(11)}` : original))
  const [video, setVideo] = useState(null)
  const [videoError, setVideoError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState(null)
  const [previewing, setPreviewing] = useState(false)
  const frame = useThumbnail(post.drive_file_id, loadThumbnail)
  const [date, time] = when.split('T')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => {
    let alive = true
    loadVideo(post.id).then(v => alive && setVideo(v), err => alive && setVideoError(err.message))
    return () => { alive = false }
  }, [post.id])                                                    // eslint-disable-line react-hooks/exhaustive-deps

  const story = format === 'story'
  const hasDraft = ['tiktok', 'facebook'].includes(post.platform) && !story
  const asDraft = hasDraft && draft
  const nextPrivacy = youtube ? privacy : asDraft ? 'private' : 'public'
  const covered = takesCover(post.platform, format, asDraft)

  const changes = {}
  if (title.trim() !== post.title) changes.title = title.trim()
  if (!story && description.trim() !== (post.description || '')) changes.description = description.trim()
  if (nextPrivacy !== post.privacy) changes.privacy = nextPrivacy
  if (format !== originalFormat) changes.format = format
  if (when !== original) changes.scheduled_at = cairoInputToIso(when)
  if (covered && cover !== undefined) changes.cover = cover
  // الكولاب لإنستجرام (ريلز/بوست). التحويل لستوري بيشيله من السيرفر
  const collabOn = post.platform === 'instagram' && !story
  const collabBad = collabOn && !!collaboratorsProblem(collabs, t)
  if (collabOn && parseCollaborators(collabs).join(' ') !== originalCollabs) changes.collaborators = parseCollaborators(collabs)
  if (post.platform === 'instagram' && story && originalCollabs) changes.collaborators = []

  const failed = post.status === 'failed'
  const at = cairoInputToIso(when)
  // المنشور اللي ميعاده لسه زي ما هو مايتمنعش (السيرفر عنده سماحية دقيقتين)
  const past = (when !== original || failed) && (!at || new Date(at).getTime() < now)
  const changed = Object.keys(changes).length > 0
  const textBad = youtube ? /[<>]/.test(title + description) : !story && description.length > MAX_CAPTION
  const ready = title.trim() && (changed || failed) && !past && !textBad && !collabBad && !saving
  // تعديل هيخلي حاجة تنزل للناس وهي ماكانتش هتنزل
  const goesPublic = nextPrivacy === 'public' && (post.privacy !== 'public' || failed)

  const save = async () => {
    if (!ready) return
    if (goesPublic && !window.confirm(`${t('content.edit.confirmPublic', { platform: platform.name })}\n${dayTitle(dayKey(at), language)} ${timeCairo(at, language)}`)) return
    setSaving(true); setProblem(null)
    try {
      const body = { ...changes }
      if (body.cover) {
        const image = await coverForPlatform(body.cover, post.platform)
        body.cover = await onUploadCover(image.blob)
      }
      if (await onSave(post, body)) onClose()
      else setSaving(false)
    } catch (err) { setProblem(err.message); setSaving(false) }
  }

  const shownCover = cover === undefined ? (post.cover_url ? { url: post.cover_url } : null) : cover
  // "شيل" على صورة جديدة بيرجّع القديمة. الصورة اللي على يوتيوب خلاص مابتتشالش
  const changeCover = (value) => setCover(value || (cover ? undefined : null))
  const removeText = cover ? t(post.cover_url ? 'content.edit.oldCover' : 'content.cover.remove') : onYoutube ? null : t('content.cover.remove')

  // الخانة التانية لنفس الفيديو لو مشغولة (مثلًا ستوري مستني) مابينفعش نحوّل ليها
  const taken = takenSlots(posts.filter(p => p.id !== post.id), post.drive_file_id, post.platform)
  const previewItem = {
    key: post.id, platform: post.platform, format, draft: asDraft, privacy: youtube ? privacy : null, title,
    text: story || (post.platform === 'tiktok' && asDraft) ? '' : description,
    cover: covered ? shownCover?.url || null : null, at: past ? null : at
  }

  const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand disabled:opacity-50'
  const label = 'mb-1.5 block text-[11px] font-bold text-fg-muted'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.edit.title')} onClick={e => e.stopPropagation()}
        className="slide-in flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-w-xl lg:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <Pencil size={16} className="text-brand" />
          <h2 className="text-sm font-bold">{t('content.edit.title')}</h2><Help id="publish.edit" inDialog />
          <span className="flex min-w-0 flex-1 items-center gap-1 text-xs font-semibold text-fg-muted"><platform.Icon size={13} style={{ color: platform.color }} />{platform.name}</span>
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
          <p className="text-[11px] text-fg-subtle [overflow-wrap:anywhere]" dir="auto">
            {post.file_name}
            {video?.width && <> · <bdi dir="ltr">{video.width}×{video.height}</bdi></>}
            {video?.duration_seconds != null && <> · <bdi dir="ltr">{videoLength(video.duration_seconds)}</bdi></>}
          </p>
          {videoError && <p className="text-[11px] font-semibold text-warning">{videoError}</p>}
          {failed && <p className="rounded-xl bg-warning/10 px-3 py-2 text-[11px] font-semibold text-warning">{t('content.edit.failedNote')}</p>}
          {onYoutube && <p className="rounded-xl bg-brand/10 px-3 py-2 text-[11px] font-semibold text-brand">{t('content.edit.youtubeNote')}</p>}

          <label className="block">
            <span className={`${label} flex justify-between`}><span>{youtube ? t('content.videoTitle') : t('content.postName')}</span><span>{title.length}/100</span></span>
            <input value={title} onChange={e => setTitle(e.target.value.slice(0, 100))} dir="auto" className={field} />
          </label>

          {story ? <p className="text-[11px] text-fg-muted">{t('content.edit.storyNoText')}</p> : (
            <label className="block">
              <span className={label}>{youtube ? t('content.descriptionYoutube') : t('content.caption', { platform: platform.name })}</span>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} dir="auto" className={`${field} resize-y`} />
            </label>
          )}
          {textBad && <p className="text-[11px] font-semibold text-danger">{youtube ? t('content.noAngleBrackets') : `${description.length}/${MAX_CAPTION}`}</p>}

          <div>
            <span className={label}>{t('content.publishAs')}</span>
            <PublishAs targets={[post.platform]} video={video} formats={{ [post.platform]: format }} onFormat={(_, value) => setFormat(value)}
              drafts={{ [post.platform]: asDraft }} onDraft={(_, value) => setDraft(value)} takenOf={() => taken} hideCover />
          </div>

          {covered ? <CoverStudio cover={shownCover} onChange={changeCover} removeText={removeText}
              spots={[{ key: post.platform, platform: post.platform, format, frame: coverFrame(post.platform, format, video) }]} />
            : <p className="text-[11px] text-fg-subtle">{t(story ? 'content.cover.storyNone' : 'content.cover.draftNone')}</p>}

          {collabOn && <CollaboratorsField value={collabs} onChange={setCollabs} field={field} label={label} />}

          <div>
            <span className={label}>{t('content.when')}</span>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={date} min={todayKey(now)} onChange={e => e.target.value && setWhen(`${e.target.value}T${time}`)} dir="ltr" className={field} />
              <input type="time" value={time} onChange={e => e.target.value && setWhen(`${date}T${e.target.value}`)} dir="ltr" className={field} />
            </div>
          </div>

          {youtube && (
            <div>
              <span className={label}>{t('content.visibility')}</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
                {Object.entries(PRIVACY_ICON).map(([key, Icon]) => (
                  <button key={key} type="button" onClick={() => setPrivacy(key)} disabled={onYoutube} aria-pressed={privacy === key}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold disabled:opacity-50 ${privacy === key ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                    <Icon size={13} /> {t(`content.privacy.${key}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="space-y-2 border-t border-surface-3 p-3">
          {past && <p className="text-xs font-bold text-danger">{t('content.pastTime')}</p>}
          {problem && <p role="alert" className="text-xs font-bold text-danger"><bdi>{problem}</bdi></p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreviewing(true)} className="flex items-center gap-1.5 rounded-xl border border-brand/50 px-4 py-3 text-sm font-bold text-brand"><Eye size={16} />{t('content.mock.open')}</button>
            <button onClick={save} disabled={!ready} className="flex-1 rounded-xl bg-brand py-3 text-sm font-bold text-white disabled:opacity-40">
              {saving ? t('content.saving') : t(failed ? 'content.edit.reschedule' : 'content.edit.save')}
            </button>
          </div>
        </footer>
      </div>
      {previewing && <PreviewSheet items={[previewItem]} video={video} frame={frame} accounts={accounts} language={language} onClose={() => setPreviewing(false)} />}
    </div>
  )
}

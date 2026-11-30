// "هينزل إزاي": كارت لكل منصة مختارة — الشكل، ستوري كمان، نشر ولا مسودة، تحذير المقاس، وغلاف مختلف
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Send, FileEdit, AlertTriangle, CircleDashed } from 'lucide-react'
import { platformOf } from './platforms'
import { FORMATS, suggestFormat, formatProblem, youtubeKind, shapeWarning, takesCover, coverFrame, coverMismatch, frameName } from './publishFormats'
import CoverPicker from './CoverPicker'

// takenOf(platform): الخانات المشغولة للفيديو ده. storyAddon (اختياري): { isOn(platform), set(platform, value) }
// hideCover (شاشة التعديل): الغلاف ليه قسمه الكبير لوحده
export default function PublishAs({ targets, video, formats, onFormat, drafts, onDraft, sharedCover, ownCovers, onOwnCover, takenOf, storyAddon, hideCover }) {
  return (
    <div className="space-y-2">
      {targets.map(key => (
        <PlatformCard key={key} platform={key} video={video} format={formats[key]} onFormat={(value) => onFormat(key, value)}
          draft={drafts[key]} onDraft={(value) => onDraft(key, value)} sharedCover={sharedCover} ownCover={ownCovers?.[key] || null} onOwnCover={(value) => onOwnCover(key, value)}
          taken={takenOf?.(key)} storyAddon={storyAddon} hideCover={hideCover} />
      ))}
    </div>
  )
}

function PlatformCard({ platform, video, format, onFormat, draft, onDraft, sharedCover, ownCover, onOwnCover, taken, storyAddon, hideCover }) {
  const { t } = useTranslation()
  const [wantsOwn, setWantsOwn] = useState(false)
  const item = platformOf(platform)
  const rules = FORMATS[platform]
  const story = format === 'story'
  const youtube = platform === 'youtube' && video ? youtubeKind(video) : null
  const warning = shapeWarning(platform, format, video)
  const covered = takesCover(platform, format, draft)
  const cover = ownCover || sharedCover
  const frame = coverFrame(platform, format, video)
  // المنصة اللي "private" عليها مسودة. الستوري مالهوش مسودة
  const hasDraft = (platform === 'tiktok' || platform === 'facebook') && !story
  const suggested = rules && video ? suggestFormat(platform, video, taken) : null
  const reasons = rules ? Object.keys(rules).map(key => [key, formatProblem(platform, key, video, taken)]).filter(([, why]) => why) : []
  const canAddStory = !!storyAddon && !!rules?.story && !story
  const storyWhy = canAddStory ? formatProblem(platform, 'story', video, taken) : null
  const storyOn = canAddStory && !storyWhy && storyAddon.isOn(platform)

  const badge = youtube ? (youtube.kind === 'unknown' ? null : t(`content.format.${youtube.kind}`)) : platform === 'tiktok' ? t('content.format.tiktok') : null
  const note = youtube
    ? t(youtube.kind === 'short' ? 'content.formatNote.ytShort' : youtube.kind === 'unknown' ? 'content.formatNote.ytUnknown' : youtube.why === 'shape' ? 'content.formatNote.ytLongShape' : 'content.formatNote.ytLongDuration')
    : rules ? t(`content.formatNote.${platform}.${format}`) : null

  return (
    <section aria-label={item.name} className="rounded-2xl border border-surface-3 bg-surface p-2.5">
      <div className="flex items-center gap-2">
        <item.Icon size={16} style={{ color: item.color }} />
        <span className="text-xs font-extrabold">{item.name}</span>
        <span className="flex-1" />
        {badge && <span className="rounded-full bg-brand/15 px-2.5 py-0.5 text-[11px] font-bold text-brand">{badge}</span>}
      </div>

      {rules && (
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={`${item.name} — ${t('content.publishAs')}`}>
          {Object.keys(rules).map(key => {
            const why = formatProblem(platform, key, video, taken)
            return (
              <button key={key} type="button" onClick={() => onFormat(key)} disabled={!!why} aria-pressed={format === key}
                className={`rounded-lg px-1 py-1.5 text-[11px] font-bold leading-tight disabled:opacity-40 ${format === key ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                {t(`content.format.${key}`)}
                {suggested === key && <span className="block text-[9px] font-semibold text-success">{t('content.suggested')}</span>}
              </button>
            )
          })}
        </div>
      )}
      {note && <p className="mt-1.5 text-[11px] text-fg-muted">{note}</p>}
      {reasons.map(([key, why]) => <p key={key} className="mt-1 text-[10px] text-fg-subtle">{t(`content.format.${key}`)}: {t(`content.blocked.${why}`)}</p>)}
      {warning && (
        <p className="mt-1.5 flex gap-1.5 text-[11px] font-semibold text-warning"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span>{t(`content.shape.${warning}`)}</span></p>
      )}

      {canAddStory && (
        <label className={`mt-2 flex items-start gap-2 rounded-xl border px-2.5 py-2 ${storyOn ? 'border-brand bg-brand/10' : 'border-surface-3'} ${storyWhy ? 'opacity-50' : 'cursor-pointer'}`}>
          <input type="checkbox" checked={storyOn} disabled={!!storyWhy} onChange={e => storyAddon.set(platform, e.target.checked)} className="mt-0.5 accent-[rgb(var(--color-brand))]" />
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-[11px] font-bold"><CircleDashed size={12} className="text-brand" />{t('content.addStory')}</span>
            <span className="block text-[10px] text-fg-muted">{storyWhy ? t(`content.blocked.${storyWhy}`) : t('content.addStoryNote')}</span>
            {storyOn && draft && <span className="block text-[10px] font-bold text-warning">{t('content.addStoryPublic')}</span>}
          </span>
        </label>
      )}

      {hasDraft && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={`${item.name} — ${t('content.ttDraft')}`}>
            {[[false, Send, 'ttPublish'], [true, FileEdit, 'ttDraft']].map(([value, Icon, key]) => (
              <button key={key} type="button" onClick={() => onDraft(value)} aria-pressed={draft === value}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold ${draft === value ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                <Icon size={12} /> {t(`content.${key}`)}
              </button>
            ))}
          </div>
          {draft && <p className="mt-1.5 text-[11px] text-fg-muted">{t(platform === 'tiktok' ? 'content.ttDraftNote' : 'content.fbDraftNote')}</p>}
        </>
      )}
      {platform === 'tiktok' && <p className="mt-1.5 text-[10px] text-fg-subtle">{t('content.ttNoStory')}</p>}

      {!hideCover && (
        <div className="mt-2 border-t border-surface-3 pt-2">
          {!covered ? <p className="text-[11px] text-fg-subtle">{t(story ? 'content.cover.storyNone' : 'content.cover.draftNone')}</p> : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {ownCover || wantsOwn ? <CoverPicker cover={ownCover} onChange={(value) => { onOwnCover(value); if (!value) setWantsOwn(false) }} pickText={t('content.cover.pick')} removeText={t('content.cover.ownRemove')} /> : (
                  <>
                    <span className="text-[11px] text-fg-muted">{t(sharedCover ? 'content.cover.usesShared' : 'content.cover.none')}</span>
                    <button type="button" onClick={() => setWantsOwn(true)} className="text-[11px] font-bold text-brand hover:underline">{t('content.cover.own')}</button>
                  </>
                )}
              </div>
              {coverMismatch(cover, frame) && <p className="mt-1 text-[11px] font-semibold text-warning">{t('content.cover.mismatch', { frame: frameName(frame) })}</p>}
              {cover && youtube?.kind === 'short' && <p className="mt-1 text-[10px] text-fg-subtle">{t('content.cover.shorts')}</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}

// المعاينة: تبويب لكل منشور هيتعمل، وشكله وهو نازل، وشكل غلافه وسط باقي الفيديوهات
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Eye } from 'lucide-react'
import { platformOf } from './platforms'
import { youtubeKind, shapeOf } from './publishFormats'
import { dayKey, dayTitle, timeCairo, videoLength } from './contentUtils'
import { ReelScreen, StoryScreen, FeedCard, YoutubeCard, Grid } from './PostMockups'

// صورة من الفيديو من Drive (عن طريق السيرفر). null = مفيش أو لسه
export function useThumbnail(driveId, load) {
  const [result, setResult] = useState({ id: null, url: null })
  useEffect(() => {
    if (!driveId || !load) return
    let alive = true
    load(driveId).then(url => alive && setResult({ id: driveId, url }))
    return () => { alive = false }
  }, [driveId])                                                    // eslint-disable-line react-hooks/exhaustive-deps
  return result.id === driveId ? result.url : null
}

// فين الغلاف هيظهر وسط باقي الفيديوهات (null = مفيش شبكة للشكل ده)
function gridOf(item, kind) {
  if (item.draft || item.format === 'story') return null
  if (item.platform === 'youtube') return kind === 'short' ? 'shorts' : null
  if (item.platform === 'tiktok' || (item.platform === 'instagram' && item.format === 'reel')) return 'profile'
  return item.format === 'video' ? null : 'reelsTab'
}

// items: { key, platform, format, draft, privacy, title, text, cover, at }
export default function PostPreview({ items, video, frame, accounts, language }) {
  const { t } = useTranslation()
  const [active, setActive] = useState(null)
  const [view, setView] = useState('post')
  const item = items.find(i => i.key === active) || items[0]

  if (!item) return <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-10 text-center text-xs text-fg-subtle">{t('content.mock.empty')}</p>

  const platform = platformOf(item.platform)
  const account = accounts?.[item.platform] || { name: platform.name }
  const kind = video ? youtubeKind(video).kind : 'unknown'
  const grid = gridOf(item, kind)
  const showing = grid ? view : 'post'
  const shared = { account, frame, cover: item.cover, empty: t('content.mock.noPicture') }
  const length = video?.duration_seconds != null ? videoLength(video.duration_seconds) : null

  const screen = () => {
    if (showing === 'grid') return <Grid kind={grid} title={item.title} {...shared} />
    if (item.format === 'story') return <StoryScreen platform={item.platform} {...shared} />
    if (item.platform === 'youtube') {
      // لو لسه مش عارفين المقاس بنفترض الطولي شورت
      if (kind === 'short' || (kind === 'unknown' && shapeOf(video) === 'vertical')) return <ReelScreen platform="youtube" text={item.title} {...shared} />
      return <YoutubeCard title={item.title} description={item.text} length={length} {...shared} />
    }
    if (item.format === 'video') return <FeedCard text={item.text} ratio={video?.width && video?.height ? video.width / video.height : null} {...shared} />
    return <ReelScreen platform={item.platform} text={item.text} {...shared} />
  }

  const badge = item.draft ? t('content.mock.draft') : item.platform === 'youtube' && item.privacy !== 'public' ? t(`content.mock.${item.privacy}`) : null
  const formatName = (i) => (i.format ? t(`content.format.${i.format}`) : null)

  return (
    <div className="space-y-2.5">
      {items.length > 1 && (
        <div className="flex flex-wrap justify-center gap-1.5" role="tablist" aria-label={t('content.mock.title')}>
          {items.map(i => {
            const p = platformOf(i.platform), on = i.key === item.key
            return (
              <button key={i.key} type="button" role="tab" aria-selected={on} onClick={() => setActive(i.key)} title={`${p.name}${formatName(i) ? ` — ${formatName(i)}` : ''}`}
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[10px] font-bold ${on ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>
                <p.Icon size={13} style={{ color: p.color }} />{i.format === 'story' ? t('content.format.story') : p.name}
              </button>
            )
          })}
        </div>
      )}
      {grid && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1">
          {['post', 'grid'].map(key => (
            <button key={key} type="button" onClick={() => setView(key)} aria-pressed={showing === key}
              className={`rounded-lg py-1.5 text-[11px] font-bold ${showing === key ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
              {t(key === 'post' ? 'content.mock.post' : `content.mock.${grid}`)}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        {screen()}
        {badge && <span className="absolute left-1/2 top-11 -translate-x-1/2 whitespace-nowrap rounded-full bg-warning px-3 py-1 text-[10px] font-bold text-black shadow-lg">{badge}</span>}
      </div>
      <div className="space-y-0.5 text-center">
        <p className="text-xs font-bold">{platform.name}{formatName(item) ? ` · ${formatName(item)}` : ''}</p>
        {item.at && <p className="text-[11px] text-fg-muted">{dayTitle(dayKey(item.at), language)} · {timeCairo(item.at, language)}</p>}
        <p className="text-[10px] text-fg-subtle">{t('content.mock.note')}</p>
      </div>
    </div>
  )
}

// للشاشات الصغيرة (وشاشة التعديل): المعاينة في نافذة فوق
export function PreviewSheet({ onClose, ...props }) {
  const { t } = useTranslation()
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 lg:items-center lg:p-6" onClick={(e) => { e.stopPropagation(); onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={t('content.mock.title')} onClick={e => e.stopPropagation()}
        className="slide-in flex max-h-[96%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-w-sm lg:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <Eye size={16} className="text-brand" />
          <h2 className="flex-1 text-sm font-bold">{t('content.mock.title')}</h2>
          <button onClick={onClose} aria-label={t('content.mock.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4"><PostPreview {...props} /></div>
      </div>
    </div>
  )
}

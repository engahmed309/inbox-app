// كل تفاصيل منشور واحد: أرقامه، نموه عند كل عمر، الاحتفاظ ومصادر المشاهدة، وقرار الدكتور
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ExternalLink } from 'lucide-react'
import { platformOf } from '../platforms'
import { RetentionLine, RankBars } from './Charts'
import { Thumb, ReviewBadge } from './PostRow'
import { metricValue, shortDate } from './perfUtils'
import { dateTime, videoLength } from '../contentUtils'
import { useContentAccess } from '../access'
import Help from '../help/Help'

const DECISIONS = ['ok', 'edit', 'remove', 'check']
// أسماء مصادر المشاهدة زي ما تيك توك بيرجعها. الاسم اللي مش هنا بيتعرض زي ما هو
const SOURCES = { 'For You': 'forYou', Follow: 'follow', Search: 'search', 'Personal Profile': 'profile', Sound: 'sound', 'Direct Message': 'dm', Hashtag: 'hashtag', Others: 'other' }
const GROWTH = { instagram: ['reach', 'shares', 'saves', 'skip_rate'], facebook: ['views', 'likes', 'shares', 'new_followers'], tiktok: ['views', 'reach', 'shares', 'new_followers'], youtube: ['views', 'likes', 'comments'] }
const ORDER = ['reach', 'views', 'skip_rate', 'completion_rate', 'avg_watch_sec', 'likes', 'comments', 'shares', 'saves', 'shares_per_1k', 'saves_per_1k', 'new_followers', 'profile_visits']

export default function PostPanel({ post, language, loadPost, saveReview, onSaved, onClose }) {
  const { t } = useTranslation()
  const access = useContentAccess()                        // قرار المراجعة الطبية للأدمن بس
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [review, setReview] = useState(post.review || null)
  const [note, setNote] = useState(post.review?.note || '')
  const [saving, setSaving] = useState(null)
  const platform = platformOf(post.platform)

  useEffect(() => {
    let alive = true
    loadPost(post.id).then(d => { if (alive) { setData(d); setReview(d.post.review); setNote(d.post.review?.note || '') } }, err => alive && setError(err.message))
    return () => { alive = false }
  }, [post.id])                                                    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const decide = async (status) => {
    setSaving(status || 'clear'); setError(null)
    try {
      const saved = await saveReview(post.id, { status, note })
      setReview(saved.review)
      if (!status) setNote('')
      onSaved(post.id, saved.review)
    } catch (err) { setError(err.message) } finally { setSaving(null) }
  }

  const values = data?.post.values || post.values
  const extra = data?.extra || {}
  const percent = (v) => new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { style: 'percent', maximumFractionDigits: 0 }).format(v)
  const sources = (extra.impression_sources || []).filter(s => s.percentage > 0).sort((a, b) => b.percentage - a.percentage).slice(0, 7)
  const facts = [
    extra.replays != null && ['replays', metricValue('views', extra.replays, language, t)],
    extra.first_plays != null && ['firstPlays', metricValue('views', extra.first_plays, language, t)],
    extra.estimated_minutes_watched != null && ['minutes', metricValue('views', extra.estimated_minutes_watched, language, t)],
    extra.average_view_percentage != null && ['viewedShare', percent(extra.average_view_percentage / 100)]
  ].filter(Boolean)
  const box = 'rounded-2xl border border-surface-3 bg-surface p-3'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-stretch lg:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.perf.postDetails')} onClick={e => e.stopPropagation()}
        className="slide-in flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-h-full lg:max-w-md lg:rounded-none">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <platform.Icon size={16} style={{ color: platform.color }} />
          <h2 className="flex-1 text-sm font-bold">{t('content.perf.postDetails')}</h2><Help id="perf.post" inDialog />
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          <div className="flex gap-3">
            <Thumb url={post.thumbnail_url} className="h-28 w-20" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[11px] text-fg-muted">{dateTime(post.published_at, language)}{post.duration_sec ? <> · <bdi dir="ltr">{videoLength(Math.round(post.duration_sec))}</bdi></> : null}</p>
              <ReviewBadge post={{ ...post, review }} />
              {post.permalink && <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="flex w-fit items-center gap-1 text-xs font-semibold text-brand hover:underline"><ExternalLink size={12} />{t('content.openOn', { platform: platform.name })}</a>}
              {post.from_bridge && <p className="text-[10px] text-fg-subtle">{t('content.perf.fromBridge')}</p>}
            </div>
          </div>
          <p className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-surface px-3 py-2 text-xs leading-relaxed" dir="auto">{post.caption.trim() || t('content.perf.noCaption')}</p>

          {(data?.post.twin || post.twin) && (data?.post.total_views ?? post.total_views) != null && (() => {
            const twin = data?.post.twin || post.twin, total = data?.post.total_views ?? post.total_views
            return (
              <div className="rounded-xl border border-brand/40 bg-brand/10 px-3 py-2">
                <p className="text-[10px] font-bold text-brand">{t('content.perf.total')}</p>
                <p className="text-xl font-extrabold tabular-nums">{metricValue('views', total, language, t)}</p>
                <p className="text-[10px] leading-relaxed text-fg-muted">{t('content.perf.totalNote', { ig: metricValue('views', values.views, language, t), fb: metricValue('views', twin.views, language, t) })}</p>
                {twin.permalink && <a href={twin.permalink} target="_blank" rel="noopener noreferrer" className="mt-1 flex w-fit items-center gap-1 text-[11px] font-semibold text-brand hover:underline"><ExternalLink size={11} />{t('content.perf.totalFacebook')}</a>}
              </div>
            )
          })()}
          <div className="grid grid-cols-3 gap-1.5">
            {ORDER.filter(key => values[key] !== null && values[key] !== undefined).map(key => (
              <div key={key} className="rounded-xl border border-surface-3 bg-surface px-2 py-1.5">
                <p className="text-[10px] text-fg-muted">{t(`content.perf.metric.${key}`)}</p>
                <p className="text-sm font-extrabold tabular-nums">{metricValue(key, values[key], language, t)}</p>
              </div>
            ))}
            {facts.map(([key, value]) => (
              <div key={key} className="rounded-xl border border-surface-3 bg-surface px-2 py-1.5">
                <p className="text-[10px] text-fg-muted">{t(`content.perf.fact.${key}`)}</p>
                <p className="text-sm font-extrabold tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          {post.platform === 'youtube' && values.shares_per_1k != null && <p className="text-[10px] font-semibold text-fg-muted">{t('content.perf.youtubeOurs')}</p>}
          {!data && !error && <p className="py-2 text-center text-xs text-fg-subtle">{t('content.loading')}</p>}

          {extra.retention_graph && <section className={box}><h3 className="mb-1 text-xs font-bold">{t('content.perf.retention')}</h3><RetentionLine graph={extra.retention_graph} percent={percent} /></section>}
          {sources.length > 0 && (
            <section className={box}>
              <h3 className="mb-2 text-xs font-bold">{t('content.perf.sources')}</h3>
              <RankBars rows={sources.map(s => ({ key: s.impression_source, label: SOURCES[s.impression_source] ? t(`content.perf.source.${SOURCES[s.impression_source]}`) : s.impression_source, value: s.percentage }))} format={percent} />
            </section>
          )}

          {data && (
            <section className={box}>
              <h3 className="mb-2 text-xs font-bold">{t('content.perf.growth')}</h3>
              {data.snapshots.length === 0 ? <p className="text-[11px] text-fg-subtle">{t('content.perf.noGrowth')}</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr className="text-fg-subtle"><th className="py-1 text-start font-semibold">{t('content.perf.age')}</th>{GROWTH[post.platform].map(k => <th key={k} className="py-1 text-end font-semibold">{t(`content.perf.metric.${k}`)}</th>)}</tr></thead>
                    <tbody>{data.snapshots.map(s => <tr key={s.bucket} className="border-t border-surface-3"><td className="py-1 font-semibold">{t(`content.perf.bucket.${s.bucket}`)}</td>{GROWTH[post.platform].map(k => <td key={k} className="py-1 text-end tabular-nums">{metricValue(k, s.values[k], language, t)}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
              {data.latest_at && <p className="mt-1.5 text-[10px] text-fg-subtle">{t('content.perf.readAt', { time: dateTime(data.latest_at, language) })}</p>}
            </section>
          )}

          {access.admin && <section className={box}>
            <h3 className="text-xs font-bold">{t('content.perf.decision')}</h3>
            <p className="mb-2 mt-0.5 text-[11px] text-fg-muted">{t('content.perf.decisionNote')}</p>
            {review?.status && <p className="mb-2 text-[11px] font-semibold">{t('content.perf.decidedBy', { name: review.by_name || t('content.unknownUser'), time: shortDate(review.at, language) })}</p>}
            <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 500))} rows={2} dir="auto" placeholder={t('content.perf.notePlaceholder')} aria-label={t('content.perf.notePlaceholder')}
              className="w-full resize-y rounded-xl border border-surface-3 bg-surface-2 px-3 py-2 text-xs text-fg outline-none focus:border-brand" />
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {DECISIONS.map(status => (
                <button key={status} type="button" onClick={() => decide(status)} disabled={!!saving} aria-pressed={review?.status === status}
                  className={`rounded-xl border px-2 py-2 text-xs font-bold disabled:opacity-50 ${review?.status === status ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>
                  {saving === status ? t('content.saving') : t(`content.perf.decide.${status}`)}
                </button>
              ))}
            </div>
            {review?.status && <button type="button" onClick={() => decide(null)} disabled={!!saving} className="mt-2 text-[11px] font-semibold text-fg-subtle hover:text-danger">{t('content.perf.decide.clear')}</button>}
          </section>}
          {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}
        </div>
      </div>
    </div>
  )
}

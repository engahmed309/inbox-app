// إجمالي المشاهدات على إنستجرام + فيسبوك + تيك توك. الحساب كله في السيرفر (contentReport.overall). يوتيوب بيتعرض لوحده ومش داخل الجمع
import { useTranslation } from 'react-i18next'
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react'
import { platformOf } from '../platforms'
import { metricValue, compact, change, signedPercent, shortDate } from './perfUtils'
import { WeekBars, RankBars } from './Charts'
import PostRow from './PostRow'
import { num } from '../contentUtils'
import Help from '../help/Help'

const panel = 'rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4'
const TOP_COLUMNS = ['views', 'likes', 'comments', 'shares']

export default function TotalView({ data, days, language, onOpen }) {
  const { t } = useTranslation()
  const total = data.total
  const delta = change(total.views, total.previous_views, 'high')
  const Icon = !delta || delta.flat ? Minus : delta.up ? TrendingUp : TrendingDown
  const notes = [
    ...data.platforms.filter(p => p.partial && p.since).map(p => t('content.perf.sum.partial', { platform: platformOf(p.platform).name, date: shortDate(p.since, language) })),
    total.missing > 0 && t('content.perf.sum.missing', { count: num(total.missing, language) }),
    total.fresh_posts > 0 && t('content.perf.sum.fresh', { posts: num(total.fresh_posts, language), views: compact(total.fresh_views, language) })
  ].filter(Boolean)
  const percent = (value) => (total.views > 0 && value !== null ? new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { style: 'percent', maximumFractionDigits: 0 }).format(value / total.views) : '—')
  const platforms = [...data.platforms].sort((a, b) => (b.views || 0) - (a.views || 0))
  const points = data.weeks.map(w => ({ key: w.week, label: shortDate(w.week, language), value: w.views, hint: t('content.perf.weekOf', { date: shortDate(w.week, language), posts: num(w.posts, language) }) }))

  return (
    <>
      <section aria-label={t('content.perf.sum.title')}>
        <div className="rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3">
          <p className="flex items-center gap-1 text-[11px] font-bold text-brand">{t('content.perf.sum.title')}<Help id="perf.total" /></p>
          <p className="mt-1 text-3xl font-extrabold leading-none tabular-nums">{metricValue('views', total.views, language, t)}</p>
          {delta ? (
            <p className={`mt-1.5 flex items-center gap-1 text-[11px] font-bold ${delta.good === true ? 'text-success' : delta.good === false ? 'text-danger' : 'text-fg-subtle'}`}>
              <Icon size={12} />{delta.flat ? t('content.perf.same') : <bdi>{signedPercent(delta.ratio, language)}</bdi>}
              <span className="font-normal text-fg-subtle">{t('content.perf.sum.before', { value: compact(total.previous_views, language) })}</span>
            </p>
          ) : <p className="mt-1.5 text-[11px] text-fg-subtle">{days ? t('content.perf.noPrevious') : ' '}</p>}
          <p className="mt-1.5 text-[10px] leading-relaxed text-fg-muted">{days ? t('content.perf.compareNote', { count: days, value: num(days, language), posts: num(total.posts, language) }) : t('content.perf.allNote', { posts: num(total.posts, language) })}</p>
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-fg-subtle">{t('content.perf.sum.note')}</p>
      </section>

      {notes.length > 0 && (
        <ul className="space-y-1.5">
          {notes.map(note => (
            <li key={note} className="flex gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs leading-relaxed"><Info size={14} className="mt-0.5 shrink-0 text-warning" /><span>{note}</span></li>
          ))}
        </ul>
      )}

      <section className={panel}>
        <h2 className="mb-2 text-sm font-bold">{t('content.perf.sum.byPlatform')}</h2>
        <RankBars format={(v) => compact(v, language)}
          rows={platforms.map(p => ({ key: p.platform, label: platformOf(p.platform).name, value: p.views, detail: t('content.perf.sum.share', { percent: percent(p.views), posts: num(p.posts, language) }), faded: p.partial }))} />
        {data.youtube.posts > 0 && (
          <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-fg-muted">{t('content.perf.sum.youtube', { views: compact(data.youtube.views, language), posts: num(data.youtube.posts, language) })}</p>
        )}
      </section>

      <section className={panel}>
        <h2 className="mb-2 text-sm font-bold">{t('content.perf.sum.weekly')}</h2>
        <WeekBars points={points} format={(v) => compact(v, language)} name={t('content.perf.sum.title')} />
        <p className="mt-2 text-[10px] text-fg-subtle">{t('content.perf.trendNote')}</p>
      </section>

      <section className={panel}>
        <h2 className="mb-2 text-sm font-bold">{t('content.perf.sum.top')}</h2>
        {data.top.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.perf.noData')}</p> : (
          <ol className="grid gap-1.5 lg:grid-cols-2">
            {data.top.map((post, i) => <PostRow key={post.id} post={post} columns={TOP_COLUMNS} language={language} onOpen={onOpen} showPlatform rank={num(i + 1, language)} />)}
          </ol>
        )}
      </section>
    </>
  )
}

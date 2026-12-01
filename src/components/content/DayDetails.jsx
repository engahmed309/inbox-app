// تفاصيل يوم واحد: ملخصه، كل منشور فيه بتفاصيله، وسجل اللي حصل في اليوم ده ومين عمله
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Plus, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import PostCard from './PostCard'
import EventList from './EventList'
import { PLATFORMS } from './platforms'
import { dayKey, dayTitle, summarize, allEvents, num } from './contentUtils'
import Help from './help/Help'

export const STAT_TILES = [['total', 'text-fg'], ['published', 'text-success'], ['waiting', 'text-brand'], ['failed', 'text-danger']]

export function StatTiles({ stats, language }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {STAT_TILES.map(([key, color]) => (
        <div key={key} className="rounded-xl border border-surface-3 bg-surface px-2 py-1.5 text-center">
          <p className={`text-lg font-extrabold leading-tight ${stats[key] ? color : 'text-fg-subtle'}`}>{num(stats[key], language)}</p>
          <p className="text-[10px] font-semibold text-fg-muted">{t(`content.stats.${key}`)}</p>
        </div>
      ))}
    </div>
  )
}

const shiftDay = (key, delta) => new Date(new Date(`${key}T12:00:00Z`).getTime() + delta * 86400000).toISOString().slice(0, 10)

export default function DayDetails({ day, today, posts, language, busyId, onDay, onClose, onSchedule, onCancel, onRetry, onEdit }) {
  const { t } = useTranslation()
  const rtl = language !== 'en'
  const Previous = rtl ? ChevronRight : ChevronLeft
  const Next = rtl ? ChevronLeft : ChevronRight

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const list = posts.filter(p => dayKey(p.scheduled_at) === day).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  const log = allEvents(posts).filter(e => dayKey(e.at) === day).reverse()
  const stats = summarize(list)
  const perPlatform = PLATFORMS.map(p => [p, list.filter(x => x.platform === p.key && x.status !== 'cancelled').length]).filter(([, n]) => n)
  const arrow = 'flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-3 hover:text-fg'

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`${t('content.day.title')} ${dayTitle(day, language)}`} onClick={e => e.stopPropagation()}
        className="slide-in flex h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:h-[88%] lg:max-w-5xl lg:rounded-3xl">
        <header className="space-y-3 border-b border-surface-3 p-3 sm:px-4">
          <div className="flex items-center gap-1.5">
            <CalendarDays size={18} className="shrink-0 text-brand" />
            <h2 className="min-w-0 truncate text-base font-extrabold">{dayTitle(day, language)}</h2>
            {day === today && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">{t('content.cal.today')}</span>}
            <button onClick={() => onDay(shiftDay(day, -1))} className={arrow} aria-label={t('content.day.previous')}><Previous size={17} /></button>
            <button onClick={() => onDay(shiftDay(day, 1))} className={arrow} aria-label={t('content.day.next')}><Next size={17} /></button>
            <span className="flex-1" />
            <Help id="publish.day" inDialog /><button onClick={onClose} aria-label={t('content.close')} className={arrow}><X size={18} /></button>
          </div>
          <StatTiles stats={stats} language={language} />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {perPlatform.map(([p, n]) => <span key={p.key} className="flex items-center gap-1 text-xs font-semibold text-fg-muted"><p.Icon size={13} style={{ color: p.color }} />{p.name}: {num(n, language)}</span>)}
            {stats.cancelled > 0 && <span className="text-xs text-fg-subtle">{t('content.status.cancelled')}: {num(stats.cancelled, language)}</span>}
            <span className="flex-1" />
            {day >= today && onSchedule && <button onClick={() => onSchedule(day)} className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white"><Plus size={14} /> {t('content.day.schedule')}</button>}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-5 lg:overflow-hidden">
          <section className="min-w-0 space-y-2.5 lg:overflow-y-auto">
            <h3 className="text-xs font-bold text-fg-muted">{t('content.day.posts')}</h3>
            {list.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-8 text-center text-xs text-fg-subtle">{t('content.dayEmpty')}</p>}
            {list.map(p => <PostCard key={p.id} post={p} language={language} busy={busyId === p.id} onCancel={onCancel} onRetry={onRetry} onEdit={onEdit} detailed />)}
          </section>
          <section className="mt-5 min-w-0 lg:mt-0 lg:overflow-y-auto">
            <h3 className="mb-2 text-xs font-bold text-fg-muted">{t('content.day.log')}</h3>
            {log.length === 0 ? <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.day.noLog')}</p>
              : <EventList events={log} language={language} showPost />}
          </section>
        </div>
      </div>
    </div>
  )
}

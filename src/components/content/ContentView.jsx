// تخطيط شاشة نشر المحتوى (عرض بس — البيانات والطلبات في screens/ContentScreen.jsx)
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clapperboard, Plus, RefreshCw, AlertTriangle } from 'lucide-react'
import BackArrow from '../BackArrow'
import PublishNetwork from './PublishNetwork'
import PublishCalendar from './PublishCalendar'
import PostCard from './PostCard'
import ScheduleModal from './ScheduleModal'
import { platformOf } from './platforms'
import { STATUS, dayKey, todayKey, dayTitle, timeCairo, nextUp, num } from './contentUtils'

export default function ContentView({ posts, browse, sourceError, loading, disabled, error, busyId, language, now, onBack, onRefresh, refreshing, onCancel, onRetry, onSubmit }) {
  const { t } = useTranslation()
  const today = todayKey(now)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(today)
  const [showCancelled, setShowCancelled] = useState(false)
  const [scheduling, setScheduling] = useState(null)       // اليوم اللي هنبدأ بيه، أو null = النافذة مقفولة

  const visible = showCancelled ? posts : posts.filter(p => p.status !== 'cancelled')
  const dayPosts = visible.filter(p => dayKey(p.scheduled_at) === selected).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  const upcoming = posts.filter(p => ['scheduled', 'uploading', 'uploaded'].includes(p.status)).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).slice(0, 5)
  const failed = posts.filter(p => p.status === 'failed')
  const goTo = (post) => { const key = dayKey(post.scheduled_at); setSelected(key); setMonth(key.slice(0, 7)) }
  const openSchedule = (day) => setScheduling(day || (selected >= today ? selected : today))

  return (
    <div className="flex h-full flex-col bg-surface text-fg">
      <header className="shrink-0 border-b border-surface-3 bg-surface-2">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:px-4">
          <button onClick={onBack} aria-label={t('content.back')} className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3 hover:text-fg"><BackArrow size={18} /></button>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand"><Clapperboard size={18} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold">{t('content.title')}</h1>
            <p className="truncate text-[11px] text-fg-subtle">{t('content.subtitle')}</p>
          </div>
          <button onClick={onRefresh} disabled={refreshing} aria-busy={refreshing || undefined} title={t('content.refresh')} aria-label={t('content.refresh')} className={`flex h-9 w-9 items-center justify-center rounded-xl hover:bg-surface-3 hover:text-fg ${refreshing ? 'text-brand' : 'text-fg-muted'}`}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} /></button>
          {!disabled && <button onClick={() => openSchedule()} className="flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand/30 hover:bg-brand-dark"><Plus size={15} /> {t('content.schedule')}</button>}
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-4 p-3 sm:p-4">
          {disabled && <p className="py-10 text-center text-sm text-fg-muted">{t('content.disabled')}</p>}
          {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{error}</p>}
          {loading && <p className="py-4 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
          {!disabled && !loading && (
            <>
              {failed.length > 0 && (
                <button onClick={() => goTo(failed[0])} className="flex w-full items-center gap-2 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-start text-xs font-semibold text-danger">
                  <AlertTriangle size={16} className="shrink-0" /><span className="flex-1">{t('content.failedBanner', { value: num(failed.length, language) })}</span><span className="underline">{t('content.show')}</span>
                </button>
              )}
              <PublishNetwork posts={posts} sourceError={sourceError} language={language} now={now} onSchedule={() => openSchedule()} />
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_350px]">
                <PublishCalendar posts={visible} language={language} today={today} month={month} onMonth={setMonth} selected={selected} onSelect={setSelected}
                  showCancelled={showCancelled} onShowCancelled={setShowCancelled} />
                <aside className="space-y-4">
                  <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3">
                    <div className="mb-2.5 flex items-center gap-2 px-1">
                      <h2 className="flex-1 text-sm font-bold">{selected === today ? `${t('content.cal.today')} · ` : ''}{dayTitle(selected, language)}</h2>
                      {selected >= today && <button onClick={() => openSchedule(selected)} className="flex shrink-0 items-center gap-1 rounded-lg bg-brand/10 px-2.5 py-1.5 text-[11px] font-bold text-brand"><Plus size={13} /> {t('content.addHere')}</button>}
                    </div>
                    <div className="space-y-2.5">
                      {dayPosts.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.dayEmpty')}</p>}
                      {dayPosts.map(p => <PostCard key={p.id} post={p} language={language} busy={busyId === p.id} onCancel={onCancel} onRetry={onRetry} />)}
                    </div>
                  </section>
                  {upcoming.length > 0 && (
                    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3">
                      <h2 className="mb-2 px-1 text-sm font-bold">{t('content.upcoming')}</h2>
                      <ol className="space-y-1">
                        {upcoming.map(p => {
                          const platform = platformOf(p.platform)
                          return (
                            <li key={p.id}>
                              <button onClick={() => goTo(p)} className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-start hover:bg-surface-3 ${nextUp(posts, now)?.id === p.id ? 'bg-brand/5' : ''}`}>
                                <span className={`h-8 w-1 shrink-0 rounded-full ${STATUS[p.status].dot}`} />
                                <platform.Icon size={15} style={{ color: platform.color }} className="shrink-0" />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-semibold">{p.title}</span>
                                  <span className="block truncate text-[10px] text-fg-subtle">{dayTitle(dayKey(p.scheduled_at), language)} · {timeCairo(p.scheduled_at, language)}</span>
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ol>
                    </section>
                  )}
                </aside>
              </div>
            </>
          )}
        </div>
      </main>

      {scheduling && (
        <ScheduleModal posts={posts} browse={browse} language={language} now={now} day={scheduling} onClose={() => setScheduling(null)}
          onSubmit={async (payload) => {
            const ok = await onSubmit(payload)
            if (ok) { setScheduling(null); goTo(payload[0]) }
            return ok
          }} />
      )}
    </div>
  )
}

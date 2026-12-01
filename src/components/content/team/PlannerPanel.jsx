// مدير النشر: أحسن وأضعف وقت، والحد اليومي، وزحمة الأسبوع الجاي — من أرقامنا بالكود
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { platformOf } from '../platforms'
import { compact, shortDate } from '../performance/perfUtils'
import { num, timeCairo } from '../contentUtils'

export default function PlannerPanel({ growth, language }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ data: null, error: null, off: false })
  useEffect(() => { growth.advice().then(data => setState({ data, error: null, off: false }), err => setState({ data: null, error: err.message, off: err.status === 404 })) }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.growth.off')}</p>
  if (!state.data) return <p className={`py-8 text-center text-sm ${state.error ? 'text-danger' : 'text-fg-subtle'}`}>{state.error || t('content.loading')}</p>
  const slot = (key) => t(`content.perf.group.hours.${key}`)
  const youtube = platformOf('youtube')
  const schedule = state.data.youtube_schedule?.week
  const upcoming = schedule?.flatMap(d => d.posts) || []
  return (
    <div className="space-y-3">
      <p className="rounded-2xl border border-surface-3 bg-surface-2 px-4 py-3 text-[11px] leading-relaxed text-fg-muted">{t('content.planner.intro')}</p>
      {state.data.platforms.map(p => {
        const platform = platformOf(p.platform)
        return (
          <section key={p.platform} className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold"><platform.Icon size={15} style={{ color: platform.color }} />{platform.name}</h3>
            {!p.enough ? <p className="text-xs text-fg-subtle">{t('content.planner.notEnough', { value: num(p.posts, language) })}</p> : (
              <ul className="space-y-1 text-xs leading-relaxed">
                {p.best_hour ? <li>✅ {t('content.planner.best', { slot: slot(p.best_hour.slot), value: compact(p.best_hour.typical, language) })}</li> : <li>{t('content.planner.noHour')}</li>}
                {p.worst_hour && <li>⚠️ {t('content.planner.worst', { slot: slot(p.worst_hour.slot), value: compact(p.worst_hour.typical, language) })}</li>}
                <li>📅 {t(p.cap_from_data ? 'content.planner.capData' : 'content.planner.capDefault', { value: num(p.daily_cap, language) })}</li>
                {p.floods?.[0] && <li>🧩 {t('content.planner.flood', { parts: num(p.floods[0].count, language), typical: compact(p.floods[0].typical, language), others: compact(p.floods[0].others, language) })}</li>}
              </ul>
            )}
            <div className="mt-3 grid grid-cols-7 gap-1 text-center">
              {p.week.map(d => (
                <div key={d.day} className={`rounded-lg border px-0.5 py-1.5 ${d.count > p.daily_cap ? 'border-danger/60 bg-danger/10' : d.count ? 'border-brand/50 bg-brand/10' : 'border-surface-3'}`}>
                  <p className="truncate text-[9px] text-fg-muted">{shortDate(d.day, language)}</p>
                  <p className="text-sm font-extrabold">{num(d.count, language)}</p>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-fg-subtle">{t('content.planner.weekNote')}</p>
          </section>
        )
      })}
      {schedule && (
        <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-bold"><youtube.Icon size={15} style={{ color: youtube.color }} />{youtube.name}</h3>
          <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.planner.youtubeNote')}</p>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {schedule.map(d => (
              <div key={d.day} className={`rounded-lg border px-0.5 py-1.5 ${d.posts.length ? 'border-brand/50 bg-brand/10' : 'border-surface-3'}`}>
                <p className="truncate text-[9px] text-fg-muted">{shortDate(d.day, language)}</p>
                <p className="text-sm font-extrabold">{num(d.posts.length, language)}</p>
              </div>
            ))}
          </div>
          {!upcoming.length ? <p className="mt-2 text-xs text-fg-subtle">{t('content.planner.youtubeEmpty')}</p> : (
            <ul className="mt-2 space-y-1">
              {upcoming.map(p => (
                <li key={p.id} className="flex items-baseline gap-2 border-t border-surface-3 pt-1 text-[11px]">
                  <span className="shrink-0 text-fg-muted">{shortDate(p.at, language)} · {timeCairo(p.at, language)}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{p.title}</span>
                  <span className="shrink-0 text-[10px] text-fg-subtle">{t(`content.status.${p.status}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

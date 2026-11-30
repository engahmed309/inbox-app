// تقويم الشهر: كل فيديو على يومه بتوقيت القاهرة، ولونه حسب حالته. الضغط على اليوم بيعرض تفاصيله
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { platformOf } from './platforms'
import { STATUS, monthGrid, shiftMonth, weekdayNames, monthTitle, dayKey, dayTitle, timeCairo, num } from './contentUtils'

const LEGEND = ['scheduled', 'uploading', 'uploaded', 'published', 'failed']

export default function PublishCalendar({ posts, language, today, month, onMonth, selected, onSelect, showCancelled, onShowCancelled }) {
  const { t } = useTranslation()
  const rtl = language !== 'en'
  const Previous = rtl ? ChevronRight : ChevronLeft
  const Next = rtl ? ChevronLeft : ChevronRight
  const byDay = new Map()
  for (const p of [...posts].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
    const key = dayKey(p.scheduled_at)
    byDay.set(key, [...(byDay.get(key) || []), p])
  }
  const monthCount = posts.filter(p => dayKey(p.scheduled_at).startsWith(month) && p.status !== 'cancelled').length
  const arrow = 'flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-3 hover:text-fg'

  return (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CalendarDays size={17} className="text-brand" />
        <h2 className="text-sm font-bold">{monthTitle(month, language)}</h2>
        <span className="hidden rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-semibold text-fg-muted sm:inline">{t('content.cal.count', { value: num(monthCount, language) })}</span>
        <div className="ms-auto flex items-center gap-1">
          <button onClick={() => { onMonth(today.slice(0, 7)); onSelect(today) }} className="rounded-lg border border-surface-3 px-2.5 py-1.5 text-[11px] font-semibold text-fg-muted hover:bg-surface-3">{t('content.cal.today')}</button>
          <button onClick={() => onMonth(shiftMonth(month, -1))} className={arrow} aria-label={t('content.cal.previous')}><Previous size={17} /></button>
          <button onClick={() => onMonth(shiftMonth(month, 1))} className={arrow} aria-label={t('content.cal.next')}><Next size={17} /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekdayNames(language).map(name => <div key={name} className="truncate pb-1 text-center text-[10px] font-bold text-fg-subtle sm:text-[11px]">{name}</div>)}
        {monthGrid(month).map(cell => {
          const list = byDay.get(cell.key) || []
          const isToday = cell.key === today, isSelected = cell.key === selected, past = cell.key < today
          return (
            <button key={cell.key} onClick={() => { onSelect(cell.key); if (!cell.inMonth) onMonth(cell.key.slice(0, 7)) }}
              aria-label={`${dayTitle(cell.key, language)}${list.length ? ` (${list.length})` : ''}`} aria-pressed={isSelected}
              className={`flex min-h-[54px] min-w-0 flex-col items-stretch gap-1 rounded-xl border p-1 text-start transition-colors sm:min-h-[96px] sm:p-1.5
                ${isSelected ? 'border-brand bg-brand/10 ring-1 ring-brand' : `hover:border-brand/50 ${cell.inMonth ? 'border-surface-3 bg-surface' : 'border-dashed border-surface-3 bg-transparent'}`}`}>
              {/* أيام الشهر اللي قبل/بعد: الرقم بس هو اللي يبهت، والفيديوهات تفضل واضحة */}
              <span className={`flex h-5 w-5 items-center justify-center self-start rounded-full text-[11px] font-bold ${isToday ? 'bg-brand text-white' : !cell.inMonth ? 'text-fg-subtle/60' : past ? 'text-fg-subtle' : 'text-fg'}`}>{num(cell.day, language)}</span>
              {/* موبايل: نقط ملونة. أكبر: كروت صغيرة بالوقت والعنوان */}
              <span className="flex flex-wrap justify-center gap-1 sm:hidden">
                {list.slice(0, 4).map(p => <span key={p.id} className={`h-1.5 w-1.5 rounded-full ${STATUS[p.status]?.dot}`} />)}
              </span>
              <span className="hidden min-w-0 flex-col gap-1 sm:flex">
                {list.slice(0, 2).map(p => {
                  const platform = platformOf(p.platform)
                  return (
                    <span key={p.id} title={p.title} className={`flex min-w-0 flex-col rounded-lg border px-1.5 py-1 text-[10px] leading-tight ${STATUS[p.status]?.chip}`}>
                      <span className="flex items-center gap-1 font-bold">
                        <platform.Icon size={11} style={{ color: platform.color }} className="shrink-0" />
                        <span className="truncate">{timeCairo(p.scheduled_at, language)}</span>
                      </span>
                      <span className="truncate text-fg" dir="auto">{p.title}</span>
                    </span>
                  )
                })}
                {list.length > 2 && <span className="text-[10px] font-semibold text-fg-muted">{t('content.cal.more', { value: num(list.length - 2, language) })}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {LEGEND.map(s => <span key={s} className="flex items-center gap-1.5 text-[11px] text-fg-muted"><span className={`h-2 w-2 rounded-full ${STATUS[s].dot}`} />{t(`content.status.${s}`)}</span>)}
        <span className="flex-1" />
        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-fg-muted">
          <input type="checkbox" checked={showCancelled} onChange={e => onShowCancelled(e.target.checked)} className="accent-[rgb(var(--color-brand))]" />
          {t('content.cal.showCancelled')}
        </label>
      </div>
    </section>
  )
}

// تقويم الشهر بتوقيت القاهرة: ملخص الشهر، فلتر المنصات، وكل يوم عليه فيديوهاته ونتيجته. الضغط على اليوم بيفتح تفاصيله
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, CalendarDays, Check, X, Clock } from 'lucide-react'
import { PLATFORMS, platformOf } from './platforms'
import { StatTiles } from './DayDetails'
import { STATUS, monthGrid, shiftMonth, weekdayNames, monthTitle, dayKey, dayTitle, timeCairo, summarize, num, canEdit } from './contentUtils'
import Help from './help/Help'

const LEGEND = ['scheduled', 'uploading', 'uploaded', 'published', 'failed']

export default function PublishCalendar({ posts, language, today, month, onMonth, selected, onOpenDay, platform, onPlatform, showCancelled, onShowCancelled, onMove }) {
  const { t } = useTranslation()
  const [dragged, setDragged] = useState(null)           // المنشور اللي بيتسحب
  const [over, setOver] = useState(null)                 // اليوم اللي فوقه
  const accepts = (key) => !!dragged && key >= today && key !== dayKey(dragged.scheduled_at)
  const drop = (event, key) => { event.preventDefault(); if (accepts(key) && onMove) onMove(dragged, key); setDragged(null); setOver(null) }
  const rtl = language !== 'en'
  const Previous = rtl ? ChevronRight : ChevronLeft
  const Next = rtl ? ChevronLeft : ChevronRight
  const mine = platform ? posts.filter(p => p.platform === platform) : posts
  const visible = showCancelled ? mine : mine.filter(p => p.status !== 'cancelled')
  const byDay = new Map()
  for (const p of [...visible].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
    const key = dayKey(p.scheduled_at)
    byDay.set(key, [...(byDay.get(key) || []), p])
  }
  const monthStats = summarize(mine.filter(p => dayKey(p.scheduled_at).startsWith(month)))
  const arrow = 'flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-3 hover:text-fg'
  const used = PLATFORMS.filter(p => p.available)

  return (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CalendarDays size={18} className="text-brand" />
        <h2 className="text-base font-extrabold">{monthTitle(month, language)}</h2><Help id="publish.calendar" />
        <div className="ms-auto flex items-center gap-1">
          <button onClick={() => onMonth(today.slice(0, 7))} className="rounded-lg border border-surface-3 px-2.5 py-1.5 text-[11px] font-semibold text-fg-muted hover:bg-surface-3">{t('content.cal.today')}</button>
          <button onClick={() => onMonth(shiftMonth(month, -1))} className={arrow} aria-label={t('content.cal.previous')}><Previous size={17} /></button>
          <button onClick={() => onMonth(shiftMonth(month, 1))} className={arrow} aria-label={t('content.cal.next')}><Next size={17} /></button>
        </div>
      </div>

      <StatTiles stats={monthStats} language={language} />

      <div className="my-3 flex flex-wrap gap-1.5">
        {[null, ...used.map(p => p.key)].map(key => {
          const item = key && platformOf(key)
          const count = posts.filter(p => (!key || p.platform === key) && p.status !== 'cancelled' && dayKey(p.scheduled_at).startsWith(month)).length
          return (
            <button key={key || 'all'} onClick={() => onPlatform(key)} aria-pressed={platform === key}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${platform === key ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>
              {item && <item.Icon size={12} style={{ color: item.color }} />}{item ? item.name : t('content.filterAll')}
              <span className="rounded-full bg-surface-3 px-1.5 text-[10px] text-fg-muted">{num(count, language)}</span>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekdayNames(language).map(name => <div key={name} className="truncate pb-1 text-center text-[10px] font-bold text-fg-subtle sm:text-[11px]">{name}</div>)}
        {monthGrid(month).map(cell => {
          const list = byDay.get(cell.key) || []
          const stats = summarize(list)
          const isToday = cell.key === today, isSelected = cell.key === selected, past = cell.key < today
          // مش <button> عشان المنشورات جواه تتسحب (بعض المتصفحات مابتسحبش من جوه زرار)
          return (
            <div key={cell.key} role="button" tabIndex={0} onClick={() => onOpenDay(cell.key)} data-day={cell.key}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenDay(cell.key) } }}
              onDragOver={(e) => { if (accepts(cell.key)) { e.preventDefault(); if (over !== cell.key) setOver(cell.key) } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && over === cell.key) setOver(null) }}
              onDrop={(e) => drop(e, cell.key)}
              aria-label={`${t('content.day.title')} ${dayTitle(cell.key, language)}${list.length ? ` (${list.length})` : ''}`}
              className={`group flex min-h-[58px] min-w-0 cursor-pointer flex-col items-stretch gap-1 rounded-xl border p-1 text-start outline-none transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand sm:min-h-[128px] sm:p-1.5
                ${over === cell.key ? 'ring-2 ring-brand' : dragged && !accepts(cell.key) ? 'opacity-50' : ''}
                ${isSelected ? 'border-brand ring-1 ring-brand' : cell.inMonth ? 'border-surface-3' : 'border-dashed border-surface-3'}
                ${isToday ? 'bg-brand/10' : cell.inMonth ? 'bg-surface' : 'bg-transparent'}`}>
              <span className="flex items-center justify-between gap-1">
                {/* أيام الشهر اللي قبل/بعد: الرقم بس هو اللي يبهت، والفيديوهات تفضل واضحة */}
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-brand text-white' : !cell.inMonth ? 'text-fg-subtle/60' : past ? 'text-fg-subtle' : 'text-fg'}`}>{num(cell.day, language)}</span>
                {list.length > 0 && <span className="hidden rounded-full bg-surface-3 px-1.5 text-[10px] font-bold text-fg-muted sm:inline">{num(list.length, language)}</span>}
              </span>
              {/* موبايل: نقط ملونة. أكبر: كروت صغيرة بالوقت والعنوان، وتحتها نتيجة اليوم */}
              <span className="flex flex-wrap justify-center gap-1 sm:hidden">
                {list.slice(0, 4).map(p => <span key={p.id} className={`h-1.5 w-1.5 rounded-full ${STATUS[p.status]?.dot}`} />)}
                {list.length > 4 && <span className="text-[9px] font-bold text-fg-muted">+{num(list.length - 4, language)}</span>}
              </span>
              <span className="hidden min-w-0 flex-col gap-1 sm:flex">
                {list.slice(0, 2).map(p => {
                  const item = platformOf(p.platform)
                  return (
                    <span key={p.id} title={`${p.title} — ${t(`content.status.${p.status}`)}`} draggable={!!onMove && canEdit(p)}
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); setDragged(p) }}
                      onDragEnd={() => { setDragged(null); setOver(null) }}
                      className={`flex min-w-0 flex-col rounded-lg border px-1.5 py-1 text-[10px] leading-tight ${canEdit(p) ? 'cursor-grab active:cursor-grabbing' : ''} ${STATUS[p.status]?.chip}`}>
                      <span className="flex items-center gap-1 font-bold">
                        <item.Icon size={11} style={{ color: item.color }} className="shrink-0" />
                        <span className="truncate">{timeCairo(p.scheduled_at, language)}</span>
                      </span>
                      <span className="truncate text-fg" dir="auto">{p.title}</span>
                    </span>
                  )
                })}
                {list.length > 2 && <span className="text-[10px] font-semibold text-fg-muted">{t('content.cal.more', { value: num(list.length - 2, language) })}</span>}
              </span>
              {list.length > 0 && (
                <span className="mt-auto hidden items-center gap-2 text-[10px] font-bold sm:flex">
                  {stats.published > 0 && <span className="flex items-center gap-0.5 text-success"><Check size={11} />{num(stats.published, language)}</span>}
                  {stats.waiting > 0 && <span className="flex items-center gap-0.5 text-brand"><Clock size={10} />{num(stats.waiting, language)}</span>}
                  {stats.failed > 0 && <span className="flex items-center gap-0.5 text-danger"><X size={11} />{num(stats.failed, language)}</span>}
                </span>
              )}
            </div>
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
      <p className="mt-2 text-center text-[11px] text-fg-subtle">{t('content.cal.hint')}<span className="hidden sm:inline"> {t('content.cal.dragHint')}</span></p>
    </section>
  )
}

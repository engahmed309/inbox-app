// لوحة النمو: المتابعين يوم بيوم وهدف لكل منصة وحساب، والوصول أسبوع بأسبوع. كل منصة لوحدها
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Target } from 'lucide-react'
import { platformOf } from '../platforms'
import { WeekBars, TrendLine } from '../performance/Charts'
import { compact, shortDate } from '../performance/perfUtils'
import { num } from '../contentUtils'
import { useContentAccess } from '../access'
import Help from '../help/Help'

const exact = (value, language) => new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG').format(value)

function Change({ value, label, language }) {
  const { t } = useTranslation()
  return (
    <span className="text-[11px]">
      <span className="text-fg-subtle">{label}: </span>
      {value === null || value === undefined ? <span className="text-fg-subtle">{t('content.growth.soon')}</span>
        : <bdi className={`font-bold ${value > 0 ? 'text-success' : value < 0 ? 'text-danger' : 'text-fg-muted'}`}>{value > 0 ? '+' : ''}{exact(value, language)}</bdi>}
    </span>
  )
}

function SeriesCard({ row, language, onGoal }) {
  const { t } = useTranslation()
  const platform = platformOf(row.platform)
  const access = useContentAccess()
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(row.goal?.target || '')
  const [byDate, setByDate] = useState(row.goal?.by_date || '')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const save = async (clear) => {
    setSaving(true); setError(null)
    try { await onGoal({ platform: row.platform, account: row.account, target: clear ? 0 : Number(target), by_date: byDate }); setEditing(false) }
    catch (err) { setError(err.message) } finally { setSaving(false) }
  }
  const points = row.points.slice(-30).map(p => ({ key: p.day, label: shortDate(p.day, language), value: p.followers }))
  const done = row.goal ? Math.min(1, row.followers / row.goal.target) : 0
  const field = 'w-full rounded-lg border border-surface-3 bg-surface px-2 py-2 text-xs text-fg outline-none focus:border-brand'
  return (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <header className="mb-1 flex items-center gap-2">
        <platform.Icon size={16} style={{ color: platform.color }} />
        <h3 className="min-w-0 flex-1 truncate text-xs font-bold">{platform.name}{row.name ? <> · <bdi>{row.name}</bdi></> : null}</h3>
        {access.manage && <button type="button" onClick={() => setEditing(v => !v)} className="flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"><Target size={12} />{t(row.goal ? 'content.growth.editGoal' : 'content.growth.addGoal')}</button>}
      </header>
      <p className="text-2xl font-extrabold"><bdi>{exact(row.followers, language)}</bdi> <span className="text-[11px] font-semibold text-fg-muted">{t('content.growth.followers')}</span></p>
      <p className="mb-2 flex flex-wrap gap-x-3">
        <Change value={row.change_7} label={t('content.growth.week')} language={language} />
        <Change value={row.change_28} label={t('content.growth.month')} language={language} />
      </p>
      {row.goal && (
        <div className="mb-2 rounded-xl bg-surface px-3 py-2">
          <div className="flex justify-between text-[11px] font-semibold"><span>{t('content.growth.goal', { target: exact(row.goal.target, language), date: shortDate(row.goal.by_date, language) })}</span><span>{num(Math.floor(done * 100), language)}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-surface-3"><div className="h-full rounded bg-brand" style={{ width: `${done * 100}%` }} /></div>
          <p className="mt-1 text-[10px] text-fg-muted">{row.goal.left === 0 ? t('content.growth.reached') : row.goal.per_day === null ? t('content.growth.late', { left: exact(row.goal.left, language) }) : t('content.growth.perDay', { left: exact(row.goal.left, language), perDay: exact(row.goal.per_day, language) })}</p>
        </div>
      )}
      {editing && (
        <div className="mb-2 space-y-2 rounded-xl border border-brand/40 p-2">
          <div className="grid grid-cols-2 gap-2">
            <input type="number" inputMode="numeric" min="1" value={target} onChange={e => setTarget(e.target.value)} placeholder={t('content.growth.target')} aria-label={t('content.growth.target')} className={field} />
            <input type="date" value={byDate} onChange={e => setByDate(e.target.value)} aria-label={t('content.growth.byDate')} className={field} />
          </div>
          {error && <p role="alert" className="text-[11px] font-semibold text-danger">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={saving || !target || !byDate} onClick={() => save(false)} className="flex-1 rounded-lg bg-brand py-2 text-xs font-bold text-white disabled:opacity-40">{t('content.growth.save')}</button>
            {row.goal && <button type="button" disabled={saving} onClick={() => save(true)} className="rounded-lg bg-surface-3 px-3 text-xs font-semibold text-fg-muted">{t('content.growth.clear')}</button>}
          </div>
        </div>
      )}
      {row.points.length > 1 ? <TrendLine points={points} format={(v) => exact(v, language)} name={t('content.growth.followers')} /> : <p className="rounded-xl border border-dashed border-surface-3 px-3 py-4 text-center text-[11px] text-fg-subtle">{t('content.growth.started', { date: shortDate(row.since, language) })}</p>}
    </section>
  )
}

export default function GrowthView({ language, growth }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ data: null, error: null, off: false })
  const load = useCallback(() => growth.board().then(
    data => setState({ data, error: null, off: false }),
    err => setState(current => ({ ...current, error: err.status === 404 ? null : err.message, off: err.status === 404 }))
  ), [])                                                           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  const onGoal = async (body) => { await growth.goal(body); await load() }

  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.growth.off')}</p>
  if (!state.data) return <p className={`py-10 text-center text-sm ${state.error ? 'text-danger' : 'text-fg-subtle'}`}>{state.error || t('content.loading')}</p>
  const { series, reach } = state.data
  return (
    <div className="space-y-4">
      <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.growth.intro')}</p>
      {series.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.growth.empty')}</p>}
      <div className="grid gap-3 lg:grid-cols-2">{series.map(row => <SeriesCard key={`${row.platform}-${row.account}`} row={row} language={language} onGoal={onGoal} />)}</div>
      <h2 className="flex items-center gap-1 pt-1 text-sm font-bold">{t('content.growth.reachTitle')}<Help id="growth.reach" /></h2>
      <div className="grid gap-3 lg:grid-cols-3">
        {reach.filter(r => r.weeks.length > 1).map(r => {
          const platform = platformOf(r.platform)
          const metric = t(`content.perf.metric.${r.metric}`)
          return (
            <section key={r.platform} className="rounded-3xl border border-surface-3 bg-surface-2 p-3">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold"><platform.Icon size={13} style={{ color: platform.color }} />{platform.name} · {t('content.perf.trend.total', { metric })}</h3>
              <WeekBars points={r.weeks.map(w => ({ key: w.week, label: shortDate(w.week, language), value: w.total, hint: t('content.perf.weekOf', { date: shortDate(w.week, language), posts: num(w.posts, language) }) }))} format={(v) => compact(v, language)} name={metric} />
            </section>
          )
        })}
      </div>
      <p className="text-[10px] text-fg-subtle">{t('content.growth.reachNote')}</p>
    </div>
  )
}

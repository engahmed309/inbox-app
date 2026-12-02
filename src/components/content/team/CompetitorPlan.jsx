// خطة المتابعة: هدف على مقياس، تجارب بتتقاس لوحدها من منشوراتنا، وسلاسل مسمّاة بنتابع انتظامها وأداءها
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Layers, FlaskConical, Target, Trash2, Check, X, Pause, Play } from 'lucide-react'
import { compact, shortDate } from '../performance/perfUtils'
import { num } from '../contentUtils'
import { card, times, useFormat, useRuleLabel } from './competitorUi'
import Help from '../help/Help'

const GOAL_METRICS = ['reach_ratio', 'engagement_rate', 'views', 'per_week']
const OPENINGS = ['myth', 'question', 'warning', 'story', 'number', 'plain']
const SLOTS = ['night', 'morning', 'noon', 'evening', 'late']
const DIALECTS = ['maghreb', 'egypt', 'levant', 'gulf_iraq']
const TOPICS = ['sugar', 'liver', 'weight', 'thyroid', 'gut', 'heart', 'women', 'immunity', 'fasting', 'food', 'supplements', 'fitness']
const CHOICES = { opening: OPENINGS, hour: SLOTS, dialect: DIALECTS, topic: TOPICS }
const input = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2 text-xs text-fg outline-none focus:border-brand'

export function GoalCard({ goal, language, onClear }) {
  const { t } = useTranslation()
  const fmt = useFormat(language)
  const pct = goal.pct === null || goal.pct === undefined ? null : Math.round(goal.pct * 100)
  return (
    <section className="space-y-1.5 rounded-3xl border border-brand/40 bg-brand/5 p-3 sm:p-4">
      <div className="flex items-start gap-2">
        <h3 className="flex flex-1 items-center gap-1.5 text-sm font-bold"><Target size={14} className="text-brand" />{t(`content.competitors.sort.${goal.metric}`)}</h3>
        {goal.on_track !== null && <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${goal.on_track ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}>{goal.on_track ? t('content.plan.onTrack') : t('content.plan.behind')}</span>}
        {onClear && <button type="button" onClick={onClear} aria-label={t('content.plan.goalClear')} title={t('content.plan.goalClear')} className="text-fg-subtle hover:text-danger"><Trash2 size={14} /></button>}
      </div>
      <p className="text-xs tabular-nums"><b className="text-base font-extrabold">{fmt(goal.metric, goal.current)}</b> <span className="text-fg-subtle">← {fmt(goal.metric, goal.target)}</span></p>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-brand" style={{ width: `${pct ?? 0}%` }} /></div>
      <p className="flex flex-wrap gap-x-3 text-[10px] text-fg-muted">
        {goal.start !== null && <span>{t('content.plan.goalStart', { value: fmt(goal.metric, goal.start) })}</span>}
        {pct !== null && <span>{num(pct, language)}٪</span>}
        <span>{goal.days_left > 0 ? t('content.plan.goalLeft', { days: num(goal.days_left, language) }) : t('content.plan.goalEnded')}</span>
      </p>
    </section>
  )
}

function Arm({ label, arm, language, volume }) {
  const { t } = useTranslation()
  return (
    <p className="flex justify-between gap-2 text-[11px]"><span className="text-fg-muted">{label}</span>
      <span className="tabular-nums font-semibold">{volume
        ? t('content.plan.volumeArm', { perWeek: num(arm.per_week, language), views: arm.views === null ? '—' : compact(arm.views, language) })
        : t('content.plan.arm', { n: num(arm.n, language), views: arm.views === null ? '—' : compact(arm.views, language), reach: arm.reach === null ? '—' : times(arm.reach, language) })}</span></p>
  )
}

function Experiment({ e, language, manage, onFinish, onRemove }) {
  const { t } = useTranslation()
  const rl = useRuleLabel()
  const r = e.result
  const active = e.status === 'active'
  const days = Math.max(0, Math.floor((Date.now() - new Date(e.started_at).getTime()) / 86400000))
  return (
    <li className="space-y-1.5 rounded-2xl bg-surface px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold" dir="auto">{e.title}</p>
          <p className="text-[10px] text-fg-subtle">{rl.title(e.rule)} · {active ? t('content.plan.expRunning', { days: num(days, language) }) : t(`content.plan.status.${e.status}`)} · {shortDate(e.started_at, language)}</p>
        </div>
        {r && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${r.verdict === 'better' ? 'bg-success/15 text-success' : r.verdict === 'worse' ? 'bg-danger/15 text-danger' : 'bg-surface-3 text-fg-muted'}`}>{t(`content.insights.verdict.${r.verdict}`)}</span>}
      </div>
      {e.hypothesis && <p className="text-[10px] leading-relaxed text-fg-muted" dir="auto">{e.hypothesis}</p>}
      {r && r.mode === 'compare' && (
        <div className="space-y-0.5 rounded-xl bg-surface-2 px-2.5 py-1.5">
          <Arm label={t('content.plan.expWith')} arm={r.a} language={language} />
          <Arm label={t('content.plan.expWithout')} arm={r.b} language={language} />
          {r.before.n > 0 && <Arm label={t('content.plan.expBefore')} arm={r.before} language={language} />}
          {r.lift !== null && <p className="text-[11px] font-bold">{t('content.plan.lift', { value: `${r.lift > 0 ? '+' : ''}${num(Math.round(r.lift * 100), language)}٪` })}</p>}
        </div>
      )}
      {r && r.mode === 'volume' && (
        <div className="space-y-0.5 rounded-xl bg-surface-2 px-2.5 py-1.5">
          <Arm label={t('content.plan.volumeAfter')} arm={r.a} language={language} volume />
          <Arm label={t('content.plan.volumeBefore')} arm={r.b} language={language} volume />
          {r.lift !== null && <p className="text-[11px] font-bold">{t('content.plan.volumeLift', { value: `${r.lift > 0 ? '+' : ''}${num(Math.round(r.lift * 100), language)}٪` })}</p>}
          {r.need_days > 0 && <p className="text-[10px] text-warning">{t('content.plan.expNeedDays', { n: num(r.need_days, language) })}</p>}
        </div>
      )}
      {r && r.mode === 'compare' && r.verdict === 'early' && <p className="text-[10px] text-warning">{t('content.plan.expNeed', { n: num(Math.max(r.need, 1), language) })}{r.waiting > 0 ? ` · ${t('content.plan.expWaiting', { n: num(r.waiting, language) })}` : ''}</p>}
      {manage && (
        <div className="flex gap-2 pt-0.5">
          {active && <button type="button" onClick={() => onFinish(e.id, 'done')} className="flex items-center gap-1 rounded-lg bg-success/15 px-2 py-1 text-[10px] font-bold text-success"><Check size={11} />{t('content.plan.expFinish')}</button>}
          {active && <button type="button" onClick={() => onFinish(e.id, 'cancelled')} className="flex items-center gap-1 rounded-lg bg-surface-3 px-2 py-1 text-[10px] font-bold text-fg-muted"><X size={11} />{t('content.plan.expCancel')}</button>}
          {!active && <button type="button" onClick={() => onRemove(e.id)} className="flex items-center gap-1 rounded-lg bg-surface-3 px-2 py-1 text-[10px] font-bold text-fg-muted hover:text-danger"><Trash2 size={11} />{t('content.plan.remove')}</button>}
        </div>
      )}
    </li>
  )
}

function SeriesCard({ s, language, manage, onToggle, onRemove }) {
  const { t } = useTranslation()
  const st = s.stats
  return (
    <li className="space-y-1 rounded-2xl bg-surface px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold" dir="auto">{s.name}</p>
          <p className="text-[10px] text-fg-subtle" dir="auto">«{s.phrase}…» · {t('content.plan.seriesTarget', { n: num(s.per_week, language) })}</p>
        </div>
        {s.status === 'stopped' && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-bold text-fg-muted">{t('content.plan.status.stopped')}</span>}
        {s.status === 'active' && st.behind && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-extrabold text-warning">{t('content.plan.behind')}</span>}
      </div>
      <p className="flex flex-wrap gap-x-3 text-[10px] text-fg-muted">
        <span>{t('content.plan.seriesWeeks', { weeks: [...st.weeks].reverse().map(w => num(w, language)).join(' · ') })}</span>
        <span>{t('content.plan.seriesPosts', { n: num(st.posts, language) })}</span>
        {st.vs_usual !== null && <span className={`font-bold ${st.vs_usual >= 1.2 ? 'text-success' : st.vs_usual <= 0.8 ? 'text-danger' : ''}`}>{t('content.plan.seriesVs', { x: times(st.vs_usual, language) })}</span>}
        {st.views !== null && <span>{t('content.perf.metric.views')} {compact(st.views, language)}</span>}
      </p>
      {manage && (
        <div className="flex gap-2 pt-0.5">
          <button type="button" onClick={() => onToggle(s)} className="flex items-center gap-1 rounded-lg bg-surface-3 px-2 py-1 text-[10px] font-bold text-fg-muted">{s.status === 'active' ? <Pause size={11} /> : <Play size={11} />}{s.status === 'active' ? t('content.plan.stop') : t('content.plan.resume')}</button>
          <button type="button" onClick={() => onRemove(s.id)} className="flex items-center gap-1 rounded-lg bg-surface-3 px-2 py-1 text-[10px] font-bold text-fg-muted hover:text-danger"><Trash2 size={11} />{t('content.plan.remove')}</button>
        </div>
      )}
    </li>
  )
}

export default function CompetitorPlan({ data, growth, access, language, seed, onChanged }) {
  const { t } = useTranslation()
  const rl = useRuleLabel()
  const [note, setNote] = useState(null)
  const [busy, setBusy] = useState(false)
  const [goal, setGoal] = useState({ metric: 'reach_ratio', target: '', by_date: '' })
  const [exp, setExp] = useState({ preset: '', type: 'opening', value: 'warning', title: '' })
  const [series, setSeries] = useState({ name: '', phrase: '', per_week: 3 })

  // لما اكتشاف يبعتنا هنا بنملا النموذج المناسب
  useEffect(() => {
    if (seed?.goal) setGoal(g => ({ ...g, metric: seed.goal.metric, target: seed.goal.target ?? '' }))
    if (seed?.series) setSeries(s => ({ ...s, name: seed.series.topic ? t(`content.perf.group.topics.${seed.series.topic}`) : s.name }))
  }, [seed])                                                       // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (work, ok) => {
    setBusy(true); setNote(null)
    try { await work(); setNote({ ok: true, text: ok || t('content.plan.saved') }) } catch (err) { setNote({ ok: false, text: err.message }) } finally { setBusy(false); onChanged() }
  }
  const manage = access.manage
  const active = data.experiments.filter(e => e.status === 'active')
  const past = data.experiments.filter(e => e.status !== 'active')
  const customRule = { type: exp.type, value: exp.type === 'volume' ? Number(exp.value) : exp.value }

  const startExperiment = (e) => {
    e.preventDefault()
    if (exp.preset) {
      const id = exp.preset
      run(() => growth.competitors.experiment.create({ title: t(`content.plan.preset.${id}.title`), hypothesis: t(`content.plan.preset.${id}.hyp`), preset: id }))
    } else {
      run(() => growth.competitors.experiment.create({ title: exp.title.trim() || rl.title(customRule), hypothesis: '', rule: customRule }))
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1"><p className="flex-1 text-[11px] leading-relaxed text-fg-muted">{t('content.plan.intro')}</p><Help id="competitors.plan" /></div>
      {note && <p role="status" className={`rounded-xl px-3 py-2 text-xs font-semibold ${note.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`} dir="auto">{note.text}</p>}

      <section className={`${card} space-y-2`}>
        <h2 className="flex items-center gap-1.5 text-sm font-bold"><Target size={14} />{t('content.plan.goals')}</h2>
        {data.goals.length === 0 && <p className="text-[11px] text-fg-subtle">{t('content.plan.goalsEmpty')}</p>}
        {data.goals.map(g => <GoalCard key={`${g.metric}-${g.kind}`} goal={g} language={language} onClear={manage ? () => run(() => growth.competitors.goal({ metric: g.metric, kind: g.kind, target: 0 }), t('content.plan.goalCleared')) : null} />)}
        {manage && (
          <form className="grid gap-2 sm:grid-cols-4" onSubmit={e => { e.preventDefault(); run(() => growth.competitors.goal({ metric: goal.metric, kind: 'all', target: Number(goal.target), by_date: goal.by_date })) }}>
            <select value={goal.metric} onChange={e => setGoal(g => ({ ...g, metric: e.target.value }))} className={input} aria-label={t('content.plan.goalMetric')}>{GOAL_METRICS.map(m => <option key={m} value={m}>{t(`content.competitors.sort.${m}`)}</option>)}</select>
            <input type="number" step="any" min="0" value={goal.target} onChange={e => setGoal(g => ({ ...g, target: e.target.value }))} placeholder={t('content.plan.goalTarget')} aria-label={t('content.plan.goalTarget')} className={input} />
            <input type="date" value={goal.by_date} onChange={e => setGoal(g => ({ ...g, by_date: e.target.value }))} aria-label={t('content.plan.goalDate')} className={input} />
            <button type="submit" disabled={busy || !goal.target || !goal.by_date} className="rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{t('content.plan.goalSave')}</button>
          </form>
        )}
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="flex items-center gap-1.5 text-sm font-bold"><FlaskConical size={14} />{t('content.plan.experiments')}</h2>
        {manage && (
          <form onSubmit={startExperiment} className="space-y-2 rounded-2xl bg-surface px-3 py-2.5">
            <select value={exp.preset} onChange={e => setExp(x => ({ ...x, preset: e.target.value }))} className={input} aria-label={t('content.plan.expPreset')}>
              <option value="">{t('content.plan.expCustom')}</option>
              {data.presets.map(p => <option key={p.id} value={p.id}>{t(`content.plan.preset.${p.id}.title`)}</option>)}
            </select>
            {exp.preset
              ? <p className="text-[10px] leading-relaxed text-fg-muted" dir="auto">{t(`content.plan.preset.${exp.preset}.hyp`)}</p>
              : (
                <div className="grid gap-2 sm:grid-cols-3">
                  <select value={exp.type} onChange={e => setExp(x => ({ ...x, type: e.target.value, value: e.target.value === 'volume' ? 10 : CHOICES[e.target.value][0] }))} className={input} aria-label={t('content.plan.ruleKind')}>
                    {['opening', 'hour', 'dialect', 'topic', 'volume'].map(k => <option key={k} value={k}>{t(`content.plan.ruleType.${k}`)}</option>)}
                  </select>
                  {exp.type === 'volume'
                    ? <input type="number" min="1" max="60" value={exp.value} onChange={e => setExp(x => ({ ...x, value: e.target.value }))} className={input} aria-label={t('content.plan.volumeValue', { n: '' })} />
                    : <select value={exp.value} onChange={e => setExp(x => ({ ...x, value: e.target.value }))} className={input} aria-label={t('content.plan.ruleValue')}>{CHOICES[exp.type].map(v => <option key={v} value={v}>{rl.value({ type: exp.type, value: v })}</option>)}</select>}
                  <input value={exp.title} onChange={e => setExp(x => ({ ...x, title: e.target.value }))} placeholder={t('content.plan.expTitle')} aria-label={t('content.plan.expTitle')} className={input} />
                </div>
              )}
            <button type="submit" disabled={busy} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{t('content.plan.expStart')}</button>
          </form>
        )}
        {active.length === 0 && past.length === 0 && <p className="text-[11px] text-fg-subtle">{t('content.plan.expEmpty')}</p>}
        <ul className="space-y-2">{active.map(e => <Experiment key={e.id} e={e} language={language} manage={manage} onFinish={(id, status) => run(() => growth.competitors.experiment.finish(id, status))} onRemove={(id) => run(() => growth.competitors.experiment.remove(id))} />)}</ul>
        {past.length > 0 && <details><summary className="cursor-pointer text-[11px] font-bold">{t('content.plan.expPast', { n: num(past.length, language) })}</summary>
          <ul className="mt-2 space-y-2">{past.map(e => <Experiment key={e.id} e={e} language={language} manage={manage} onFinish={() => {}} onRemove={(id) => run(() => growth.competitors.experiment.remove(id))} />)}</ul></details>}
        <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.plan.expNote')}</p>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="flex items-center gap-1.5 text-sm font-bold"><Layers size={14} />{t('content.plan.series')}</h2>
        {manage && (
          <form className="grid gap-2 sm:grid-cols-4" onSubmit={e => { e.preventDefault(); run(() => growth.competitors.series.create({ name: series.name.trim(), phrase: series.phrase.trim(), per_week: Number(series.per_week) }).then(() => setSeries({ name: '', phrase: '', per_week: 3 }))) }}>
            <input value={series.name} onChange={e => setSeries(s => ({ ...s, name: e.target.value }))} placeholder={t('content.plan.seriesName')} aria-label={t('content.plan.seriesName')} className={input} dir="auto" />
            <input value={series.phrase} onChange={e => setSeries(s => ({ ...s, phrase: e.target.value }))} placeholder={t('content.plan.seriesPhrase')} aria-label={t('content.plan.seriesPhrase')} className={input} dir="auto" />
            <input type="number" min="1" max="14" value={series.per_week} onChange={e => setSeries(s => ({ ...s, per_week: e.target.value }))} aria-label={t('content.plan.seriesPerWeek')} title={t('content.plan.seriesPerWeek')} className={input} />
            <button type="submit" disabled={busy || !series.name.trim() || !series.phrase.trim()} className="rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{t('content.plan.seriesAdd')}</button>
          </form>
        )}
        {data.series.length === 0 && <p className="text-[11px] text-fg-subtle">{t('content.plan.seriesEmpty')}</p>}
        <ul className="space-y-2">{data.series.map(s => <SeriesCard key={s.id} s={s} language={language} manage={manage} onToggle={(x) => run(() => growth.competitors.series.update(x.id, x.status === 'active' ? 'stopped' : 'active'))} onRemove={(id) => run(() => growth.competitors.series.remove(id))} />)}</ul>
        <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.plan.seriesNote')}</p>
      </section>
    </div>
  )
}

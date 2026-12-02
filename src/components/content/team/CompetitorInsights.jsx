// الاكتشافات المستمرة: بتتجدد لوحدها كل يوم من ترتيبنا وأنماط المنافسين. مقصّرين فين، ماشيين كويس في إيه، وفرص دلوقتي
// كل اكتشاف ليه زرار يحوّله لفعل: تجربة، سلسلة، هدف، أو مهمة على لوحة الإنتاج
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ExternalLink, FlaskConical, Layers, ListChecks, Target } from 'lucide-react'
import { compact } from '../performance/perfUtils'
import { num } from '../contentUtils'
import { card, sameRule, times, useFormat, useRuleLabel } from './competitorUi'
import { GoalCard } from './CompetitorPlan'
import Help from '../help/Help'

const TONES = [['gap', 'border-warning/50 bg-warning/10', 'text-warning'], ['win', 'border-success/40 bg-success/10', 'text-success'], ['info', 'border-surface-3 bg-surface-2', 'text-fg']]
const HEADING_ONLY = ['breakout', 'sequel', 'overtake', 'best_series']          // عنوان وتحته سطور، مش جملة واحدة
const RANK_ORDER = ['followers', 'per_week', 'views', 'reach_ratio', 'engagement_rate']

function useDescribe(language) {
  const { t } = useTranslation()
  const fmt = useFormat(language)
  const n = (v) => num(v, language)
  const metric = (key) => t(`content.competitors.sort.${key}`)
  const topic = (key) => t(`content.perf.group.topics.${key}`)
  return (f) => {
    const d = f.data
    switch (f.kind) {
      case 'lead': return t('content.insights.lead', { list: d.metrics.map(metric).join('، ') })
      case 'volume_quality': return t('content.insights.volume_quality', {
        perWeek: n(d.per_week), multiple: n(d.multiple), rank: n(d.views_rank), of: n(d.of),
        best: d.best ? t('content.insights.volumeBest', { username: d.best.username, views: compact(d.best.views, language) }) : ''
      })
      case 'reach_gap': return t('content.insights.reach_gap', { mine: times(d.mine, language), rank: n(d.rank), of: n(d.of), username: d.best.username, best: times(d.best.value, language), multiple: n(d.multiple) })
      case 'engagement_gap': return t('content.insights.engagement_gap', {
        mine: fmt('engagement_rate', d.mine), rank: n(d.rank), of: n(d.of),
        best: d.best ? t('content.insights.engagementBest', { username: d.best.username, value: fmt('engagement_rate', d.best.value) }) : ''
      })
      case 'topic_gap': return t('content.insights.topic_gap', { topic: topic(d.topic), accounts: n(d.accounts), x: times(d.vs_usual, language), posts: n(d.comp_posts), ours: n(d.our_posts) })
      case 'owned_topic': return t('content.insights.owned_topic', { topic: topic(d.topic), x: times(d.ours.vs_usual, language), posts: n(d.ours.posts), theirs: n(d.theirs.posts) })
      case 'opening_gap': return t('content.insights.opening_gap', {
        opening: t(`content.perf.group.openings.${d.opening}`), posts: n(d.ours.posts), x: times(d.ours.vs_usual, language), theirs: times(d.theirs.vs_usual, language),
        better: d.better ? t('content.insights.openingBetter', { opening: t(`content.perf.group.openings.${d.better.opening}`), x: times(d.better.vs_usual, language), share: n(Math.round(d.better.ours_share * 100)) }) : ''
      })
      case 'hour_gap': return t('content.insights.hour_gap', { share: n(Math.round(d.share * 100)), slot: t(`content.perf.group.hours.${d.slot}`), x: times(d.vs_usual, language), best: t(`content.perf.group.hours.${d.best.slot}`), bx: times(d.best.vs_usual, language) })
      case 'dialect_gap': return t('content.insights.dialect_gap', {
        dialect: t(`content.competitors.dialect.${d.dialect}`), theirs: times(d.theirs.vs_usual, language), posts: n(d.theirs.posts),
        ours: d.ours.posts ? t('content.insights.dialectOurs', { posts: n(d.ours.posts), x: times(d.ours.vs_usual, language) }) : t('content.insights.dialectNone')
      })
      case 'series_behind': return t('content.insights.series_behind', { name: d.name, target: n(d.target), weeks: [...d.weeks].reverse().map(n).join(' · ') })
      case 'experiment_result': return t('content.insights.experiment_result', { title: d.title, verdict: t(`content.insights.verdict.${d.verdict}`), lift: d.lift !== null && d.lift !== undefined ? ` (${d.lift > 0 ? '+' : ''}${n(Math.round(d.lift * 100))}٪)` : '' })
      default: return t(`content.insights.${f.kind}`, { defaultValue: f.kind })
    }
  }
}

function Ranks({ finding, weekAgo, language }) {
  const { t } = useTranslation()
  const fmt = useFormat(language)
  const ranks = finding.data.ranks
  return (
    <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
      {RANK_ORDER.filter(k => ranks[k]).map(key => {
        const r = ranks[key], was = weekAgo?.[key]
        const delta = was ? was.rank - r.rank : 0
        return (
          <li key={key} className="rounded-xl bg-surface px-2.5 py-2">
            <p className="text-[10px] text-fg-muted">{t(`content.competitors.sort.${key}`)}</p>
            <p className="flex items-center gap-1 text-sm font-extrabold tabular-nums">
              <span className={r.rank === 1 ? 'text-success' : ''}>{num(r.rank, language)}</span><span className="text-[10px] font-semibold text-fg-subtle">/ {num(r.of, language)}</span>
              {delta !== 0 && <span className={`flex items-center text-[10px] font-bold ${delta > 0 ? 'text-success' : 'text-danger'}`} title={t('content.insights.was', { was: num(was.rank, language) })}>{delta > 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}{num(Math.abs(delta), language)}</span>}
            </p>
            <p className="text-[10px] text-fg-subtle tabular-nums">{fmt(key, r.value)}</p>
          </li>
        )
      })}
    </ul>
  )
}

export default function CompetitorInsights({ data, growth, access, language, onChanged, onGo }) {
  const { t } = useTranslation()
  const describe = useDescribe(language)
  const rl = useRuleLabel()
  const [busy, setBusy] = useState(null)
  const [note, setNote] = useState(null)
  const insights = data.insights || []
  const running = (rule) => data.experiments.some(e => e.status === 'active' && sameRule(e.rule, rule))

  const run = async (key, work, ok) => {
    setBusy(key); setNote(null)
    try { await work(); setNote({ ok: true, text: ok }) } catch (err) { setNote({ ok: false, text: err.message }) } finally { setBusy(null); onChanged() }
  }
  const ruleOf = (action) => (action.preset ? data.presets.find(p => p.id === action.preset)?.rule : action.rule)
  const startExperiment = (key, action) => {
    const rule = ruleOf(action)
    if (!rule) return
    run(key, () => growth.competitors.experiment.create(action.preset
      ? { title: t(`content.plan.preset.${action.preset}.title`), hypothesis: t(`content.plan.preset.${action.preset}.hyp`), preset: action.preset }
      : { title: rl.title(rule), hypothesis: '', rule }), t('content.insights.act.done'))
  }
  const makeTask = (key, task, ref) => run(key, () => growth.competitors.task(task, ref), t('content.insights.act.taskDone'))

  if (!insights.length) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.insights.empty')}</p>
  const standing = insights.find(f => f.kind === 'standing')

  const button = 'flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40'
  const actionsOf = (f) => {
    const a = f.action
    if (!a || !access.manage) return null
    if (a.type === 'experiment') {
      const rule = ruleOf(a)
      const already = !rule || running(rule)
      return <button type="button" disabled={already || busy === f.id} onClick={() => startExperiment(f.id, a)} className={button}><FlaskConical size={12} />{already ? t('content.insights.act.running') : t('content.insights.act.experiment')}</button>
    }
    if (a.type === 'series') return <button type="button" onClick={() => onGo('plan', { series: { topic: a.topic || null } })} className={button}><Layers size={12} />{t('content.insights.act.series')}</button>
    if (a.type === 'goal') return <button type="button" onClick={() => onGo('plan', { goal: { metric: a.metric, target: f.data.suggest_target } })} className={button}><Target size={12} />{t('content.insights.act.goal')}</button>
    return null
  }

  const items = (f) => {
    if (f.kind === 'overtake') return f.data.items.map(i => <li key={i.metric} className="text-[11px]">{t('content.insights.overtakeLine', { metric: t(`content.competitors.sort.${i.metric}`), username: i.username, pct: num(Math.round(i.pct * 100), language), value: i.metric === 'followers' || i.metric === 'views' ? compact(i.value, language) : i.metric === 'engagement_rate' ? `${num(Number(i.value.toFixed(2)), language)}%` : times(i.value, language), mine: i.metric === 'followers' || i.metric === 'views' ? compact(i.mine, language) : i.metric === 'engagement_rate' ? `${num(Number(i.mine.toFixed(2)), language)}%` : times(i.mine, language) })}</li>)
    if (f.kind === 'best_series') return f.data.best.map(s => <li key={`${s.username}-${s.phrase}`} className="text-[11px]" dir="auto">{t('content.insights.seriesBest', { username: s.username, phrase: s.phrase, posts: num(s.posts, language), x: times(s.vs_usual, language) })}</li>).concat(
      <li key="ours" className="text-[11px] text-fg-muted">{f.data.ours ? t('content.insights.seriesOurs', { phrase: f.data.ours.phrase, x: times(f.data.ours.vs_usual || 0, language) }) : t('content.insights.seriesNone')}</li>)
    if (f.kind === 'breakout' || f.kind === 'sequel') {
      return f.data.items.map(p => (
        <li key={p.ref} className="rounded-xl bg-surface px-3 py-2">
          <p className="line-clamp-2 text-xs [overflow-wrap:anywhere]" dir="auto">{p.caption || t('content.perf.noCaption')}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-fg-subtle">
            {p.username && <bdi dir="ltr" className="font-bold text-fg-muted">@{p.username}</bdi>}
            <span className="font-bold text-success">{f.kind === 'breakout' ? t('content.competitors.vsTheirs', { value: num(p.vs_usual, language) }) : t('content.insights.sequelLine', { x: num(p.vs_usual, language), hours: num(p.age_hours, language) })}</span>
            {p.views !== null && p.views !== undefined && <span>{t('content.perf.metric.views')} {compact(p.views, language)}</span>}
            {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-brand hover:underline"><ExternalLink size={10} />{t('content.competitors.open')}</a>}
            <button type="button" disabled={busy === p.ref} onClick={() => makeTask(p.ref, f.action.task, p.ref)} className="ms-auto flex items-center gap-1 rounded-lg bg-brand px-2 py-1 text-[10px] font-bold text-white disabled:opacity-40"><ListChecks size={11} />{t(`content.insights.act.${f.action.task}`)}</button>
          </p>
        </li>
      ))
    }
    return null
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1"><p className="flex-1 text-[11px] leading-relaxed text-fg-muted">{t('content.insights.intro')}</p><Help id="competitors.insights" /></div>
      {note && <p role="status" className={`rounded-xl px-3 py-2 text-xs font-semibold ${note.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`} dir="auto">{note.text}</p>}
      {data.goals.length > 0 && <div className="space-y-2">{data.goals.map(g => <GoalCard key={`${g.metric}-${g.kind}`} goal={g} language={language} />)}</div>}
      {standing && (
        <section className={card} aria-label={t('content.insights.ranks')}>
          <h2 className="mb-2 text-sm font-bold">{t('content.insights.ranks')}</h2>
          <Ranks finding={standing} weekAgo={data.rank_week_ago} language={language} />
        </section>
      )}
      {TONES.map(([tone, box, color]) => {
        const list = insights.filter(f => f.tone === tone && f.kind !== 'standing')
        if (!list.length) return null
        return (
          <section key={tone} className={`space-y-2 rounded-3xl border p-3 sm:p-4 ${box}`}>
            <h2 className={`text-sm font-extrabold ${color}`}>{t(`content.insights.${tone}`)}</h2>
            <ul className="space-y-2">
              {list.map(f => (
                <li key={f.id} className="rounded-2xl bg-surface-2/70 p-3">
                  {HEADING_ONLY.includes(f.kind)
                    ? <p className="mb-1.5 text-xs font-bold">{t(`content.insights.${f.kind}`)}</p>
                    : <p className="text-xs leading-relaxed" dir="auto">{describe(f)}</p>}
                  {items(f) && <ul className="mt-1.5 space-y-1.5">{items(f)}</ul>}
                  <div className="mt-2 flex flex-wrap gap-2">{actionsOf(f)}</div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.insights.basis')}</p>
    </div>
  )
}

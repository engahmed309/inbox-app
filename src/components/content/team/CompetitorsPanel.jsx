// مراقب المنافسين: إضافة حسابات، ترتيبهم من الأعلى للأقل بفلاتر (المدة، النوع، المقياس)، وقايمة منشوراتهم كلها بفلاتر، وتحليل المحلل تحتها
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2, ExternalLink, RefreshCw, ShieldAlert, KeyRound, Search } from 'lucide-react'
import AgentPanel from './AgentPanel'
import { compact, shortDate } from '../performance/perfUtils'
import { num, dateTime } from '../contentUtils'
import { useContentAccess } from '../access'
import Help from '../help/Help'
import CompetitorInsights from './CompetitorInsights'
import CompetitorPlan from './CompetitorPlan'
import { REGIONS, LANGS, segment, field, useFormat } from './competitorUi'

const DAY = 86400000
const PERIODS = [7, 28, 90]
const SORTS = ['followers', 'growth', 'views_total', 'per_week', 'likes', 'comments', 'views', 'engagement_rate', 'reach_ratio']
const STANDING = ['followers', 'views_total', 'per_week', 'views', 'likes', 'comments', 'engagement_rate', 'reach_ratio']
const POST_SORTS = ['vs_usual', 'likes', 'comments', 'views', 'recent']
const VIEWS = ['insights', 'accounts', 'posts', 'patterns', 'plan']
const FILTERS = ['all', 'arab', ...REGIONS]

// أرقام الحساب في المدة والنوع المختارين (محسوبة في السيرفر)
const statsOf = (c, days, kind) => c.windows?.[days]?.[kind] || null
function rankValue(c, key, days, kind) {
  if (key === 'followers') return c.followers
  if (key === 'growth') return c.followers_week_change
  return statsOf(c, days, kind)?.[key] ?? null
}
// الأعلى الأول، والحساب اللي مالوش الرقم ده في الآخر
const highFirst = (valueOf) => (a, b) => {
  const x = valueOf(a), y = valueOf(b)
  if (x === null || x === undefined) return y === null || y === undefined ? 0 : 1
  if (y === null || y === undefined) return -1
  return y - x
}

export default function CompetitorsPanel({ team, growth, language }) {
  const { t } = useTranslation()
  const access = useContentAccess()                        // الإضافة والمسح لمدير المحتوى
  const [state, setState] = useState({ data: null, error: null, off: false })
  const [name, setName] = useState('')
  const [addRegion, setAddRegion] = useState('')
  const [addLang, setAddLang] = useState('')
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState(null)
  const [view, setView] = useState('insights')
  const [seed, setSeed] = useState(null)                       // اكتشاف بيبعتنا لتبويب الخطة بنموذج متعبّي
  const [region, setRegion] = useState('all')
  const [days, setDays] = useState(28)
  const [kind, setKind] = useState('all')
  const [sort, setSort] = useState('followers')
  const load = useCallback(() => growth.competitors.list(region).then(
    data => setState({ data, error: null, off: false }),
    err => setState({ data: null, error: err.message, off: err.status === 404 })
  ), [region])                                                     // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  const run = async (key, work) => {
    setBusy(key); setMessage(null)
    try { await work() } catch (err) { setMessage(err.message) } finally { setBusy(null); load() }
  }
  const goTo = (next, nextSeed = null) => { setSeed(nextSeed); setView(next); window.scrollTo?.({ top: 0 }) }
  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    run('add', async () => {
      const result = await growth.competitors.add(name.trim(), { ...(addRegion ? { region: addRegion } : {}), ...(addLang ? { lang: addLang } : {}) })
      setName('')
      if (!result.ok) setMessage(result.permission ? t('content.competitors.needsPermission') : result.error)
    })
  }
  const data = state.data
  const ranked = useMemo(() => (data ? [...data.competitors].sort(highFirst(c => rankValue(c, sort, days, kind))) : []), [data, sort, days, kind])
  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.growth.off')}</p>

  return (
    <div className="space-y-3">
      <section className="space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
        <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.competitors.intro')}</p>
        {access.manage && <form onSubmit={add} className="flex flex-wrap gap-2">
          <input value={name} onChange={e => setName(e.target.value)} dir="ltr" placeholder="@account" aria-label={t('content.competitors.add')} className="min-w-0 flex-1 basis-40 rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand" />
          <select value={addRegion} onChange={e => setAddRegion(e.target.value)} aria-label={t('content.regions.label')} className={field}>
            <option value="">{t('content.regions.none')}</option>
            {REGIONS.map(r => <option key={r} value={r}>{t(`content.regions.${r}`)}</option>)}
          </select>
          <select value={addLang} onChange={e => setAddLang(e.target.value)} aria-label={t('content.regions.lang')} className={field}>
            <option value="">{t('content.regions.lang')}</option>
            {LANGS.map(l => <option key={l} value={l}>{t(`content.regions.langs.${l}`)}</option>)}
          </select>
          <button type="submit" disabled={busy === 'add' || !name.trim()} className="flex items-center gap-1 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"><Plus size={14} />{busy === 'add' ? t('content.saving') : t('content.competitors.add')}</button>
        </form>}
        {message && <p role="alert" className="text-xs font-semibold text-danger" dir="auto">{message}</p>}
      </section>

      {data?.needs_permission && access.admin && (
        <section className="rounded-3xl border border-warning/50 bg-warning/10 p-3 text-xs leading-relaxed sm:p-4">
          <h3 className="mb-1 flex items-center gap-2 font-extrabold text-warning"><KeyRound size={15} />{t('content.competitors.permissionTitle')}</h3>
          <ol className="list-decimal space-y-1 ps-4">{[1, 2, 3].map(step => <li key={step}>{t(`content.competitors.step${step}`)}</li>)}</ol>
        </section>
      )}

      {state.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{state.error}</p>}
      {!data && !state.error && <p className="py-6 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {data?.competitors.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.competitors.empty')}</p>}

      {data?.competitors.length > 0 && (
        <>
          <section className="space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4" aria-label={t('content.competitors.filters')}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.competitors.view.label')}>
                {VIEWS.map(value => <button key={value} type="button" onClick={() => { setSeed(null); setView(value) }} aria-pressed={view === value} className={segment(view === value)}>{t(`content.competitors.view.${value}`)}</button>)}
              </div>
              <span className="flex-1" />
              <Help id="competitors.board" />
              <button type="button" disabled={!!busy} onClick={() => run('refresh', () => growth.competitors.refresh())} className="flex items-center gap-1.5 text-[11px] font-bold text-brand disabled:opacity-40"><RefreshCw size={12} className={busy === 'refresh' ? 'animate-spin' : ''} />{t('content.competitors.refresh')}</button>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label={t('content.regions.label')}>
              {FILTERS.filter(r => r === 'all' || (data.region_counts?.[r] ?? 0) > 0 || r === region).map(r => (
                <button key={r} type="button" onClick={() => setRegion(r)} aria-pressed={region === r} className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${region === r ? 'border-brand bg-brand text-white' : 'border-surface-3 bg-surface text-fg-muted'}`}>
                  {t(`content.regions.${r}`)}{data.region_counts ? ` · ${num(data.region_counts[r] ?? 0, language)}` : ''}
                </button>
              ))}
            </div>
            {view !== 'insights' && view !== 'plan' && <div className="flex flex-wrap items-center gap-2">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.perf.period')}>
                {PERIODS.map(value => <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={segment(days === value)}>{t('content.perf.days', { count: value, value: num(value, language) })}</button>)}
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.competitors.kind.label')}>
                {['all', 'reel'].map(value => <button key={value} type="button" onClick={() => setKind(value)} aria-pressed={kind === value} className={segment(kind === value)}>{t(`content.competitors.kind.${value}`)}</button>)}
              </div>
              {view === 'accounts' && (
                <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">{t('content.competitors.rankBy')}
                  <select value={sort} onChange={e => setSort(e.target.value)} className={field}>
                    {SORTS.map(key => <option key={key} value={key}>{t(`content.competitors.sort.${key}`)}</option>)}
                  </select>
                </label>
              )}
            </div>}
          </section>

          {view === 'insights' && <CompetitorInsights data={data} growth={growth} access={access} language={language} onChanged={load} onGo={goTo} />}
          {view === 'plan' && <CompetitorPlan data={data} growth={growth} access={access} language={language} seed={seed} onChanged={load} />}
          {view === 'accounts' && (
            <>
              <Standing data={data} days={days} kind={kind} language={language} />
              <Breakout posts={data.posts} language={language} />
              <Accounts list={ranked} sort={sort} days={days} kind={kind} language={language} access={access} busy={busy} onRegion={(c, value) => run(c.id, () => growth.competitors.update(c.id, { region: value }))} onRemove={(c) => window.confirm(t('content.competitors.confirmRemove', { name: c.username })) && run(c.id, () => growth.competitors.remove(c.id))} />
            </>
          )}
          {view === 'posts' && <Posts data={data} days={days} kind={kind} language={language} />}
          {view === 'patterns' && <><div className="flex items-center gap-1"><h2 className="text-sm font-bold">{t('content.competitors.view.patterns')}</h2><Help id="competitors.patterns" /></div><Patterns patterns={data.patterns} language={language} /></>}
        </>
      )}

      <div className="flex items-center gap-1 pt-2"><h2 className="text-sm font-bold">{t('content.competitors.analyst')}</h2><Help id="competitors.analyst" /></div>
      <AgentPanel agent="competitors" team={team} language={language} />
    </div>
  )
}

// ترتيبنا بين المنافسين في المدة والنوع المختارين: رقمنا، مكاننا، ومين سبقناه ومين سابقنا (الأقرب)
function Standing({ data, days, kind, language }) {
  const { t } = useTranslation()
  const fmt = useFormat(language)
  const mine = data.standing?.[days]?.[kind]
  if (!mine) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-4 text-center text-xs text-fg-subtle">{t('content.competitors.standing.none')}</p>
  const rows = [...STANDING, ...(mine.growth ? ['growth'] : [])].map(key => [key, mine[key]]).filter(([, row]) => row)
  const lead = rows.filter(([, r]) => r.rank === 1).map(([key]) => t(`content.competitors.sort.${key}`))
  const weak = rows.filter(([, r]) => r.of >= 4 && r.rank > r.of * 0.6).map(([key]) => t(`content.competitors.sort.${key}`))
  const names = (list) => list.slice(0, 2).map(a => `@${a.username}`).join('، ')
  return (
    <section className="space-y-2 rounded-3xl border border-brand/40 bg-brand/5 p-3 sm:p-4" aria-label={t('content.competitors.standing.title')}>
      <h2 className="flex items-center gap-1 text-sm font-bold">{t('content.competitors.standing.title')}<Help id="competitors.standing" /></h2>
      {lead.length > 0 && <p className="text-xs font-semibold text-success">{t('content.competitors.standing.lead', { list: lead.join('، ') })}</p>}
      {weak.length > 0 && <p className="text-xs font-semibold text-warning">{t('content.competitors.standing.weak', { list: weak.join('، ') })}</p>}
      {data.followers_rank_week_ago && mine.followers && <p className="text-[11px] text-fg-muted">{t('content.competitors.standing.weekAgo', { was: num(data.followers_rank_week_ago, language), now: num(mine.followers.rank, language) })}</p>}
      <ul className="space-y-1.5">
        {rows.map(([key, r]) => (
          <li key={key} className="rounded-xl bg-surface px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold">{t(`content.competitors.sort.${key}`)}</span>
              <span className="text-xs tabular-nums"><b className="text-sm font-extrabold">{fmt(key, r.value)}</b> · <span className={r.rank === 1 ? 'font-bold text-success' : 'text-fg-muted'}>{t('content.competitors.standing.rank', { rank: num(r.rank, language), of: num(r.of, language) })}</span></span>
            </div>
            <p className="mt-0.5 text-[10px] leading-relaxed text-fg-muted">
              {r.ahead.length > 0 && <span>{t('content.competitors.standing.ahead')} <bdi dir="ltr" className="font-semibold text-fg">{names(r.ahead)}</bdi>{r.ahead.length > 2 ? ` +${num(r.ahead.length - 2, language)}` : ''}</span>}
              {r.ahead.length > 0 && r.behind.length > 0 && ' · '}
              {r.behind.length > 0 && <span>{t('content.competitors.standing.behind')} <bdi dir="ltr" className="font-semibold text-fg">{names(r.behind)}</bdi>{r.behind.length > 2 ? ` +${num(r.behind.length - 2, language)}` : ''}</span>}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.competitors.standing.basis')}</p>
    </section>
  )
}

// ريلز المنافسين اللي انفجرت الأسبوع ده (٢٫٥ ضعف معتاد صاحبها أو أكتر)، من غير اللي فيها ادعاء طبي
function Breakout({ posts, language }) {
  const { t } = useTranslation()
  const list = posts.filter(p => !p.is_self && !p.flag && p.kind === 'reel' && p.vs_usual >= 2.5 && Date.now() - new Date(p.published_at).getTime() <= 7 * DAY).sort((a, b) => b.vs_usual - a.vs_usual).slice(0, 3)
  if (!list.length) return null
  return (
    <section className="space-y-1.5 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <h2 className="text-sm font-bold">{t('content.competitors.breakout.title')}</h2>
      <ul className="space-y-1.5">
        {list.map(p => (
          <li key={p.id} className="rounded-xl bg-surface px-3 py-2">
            <p className="line-clamp-2 text-xs [overflow-wrap:anywhere]" dir="auto">{p.caption || t('content.perf.noCaption')}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-fg-subtle">
              <bdi dir="ltr" className="font-bold text-fg-muted">@{p.username}</bdi>
              <span className="font-bold text-success">{t('content.competitors.vsTheirs', { value: num(p.vs_usual, language) })}</span>
              {p.views !== null && <span>{t('content.perf.metric.views')} {compact(p.views, language)}</span>}
              {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-brand hover:underline"><ExternalLink size={10} />{t('content.competitors.open')}</a>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// أنماط المحتوى (آخر ٩٠ يوم): عندهم مقابل عندنا. × = كام ضعف معتاد صاحب المنشور
function Patterns({ patterns, language }) {
  const { t } = useTranslation()
  if (!patterns || patterns.comp_posts === 0) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.competitors.found.empty')}</p>
  const cell = (side) => (side.posts ? `${num(side.posts, language)} · ${side.vs_usual !== null ? t('content.competitors.found.times', { x: num(side.vs_usual, language) }) : '—'}` : '—')
  const groups = [
    ['topics', (k) => t(`content.perf.group.topics.${k}`)], ['openings', (k) => t(`content.perf.group.openings.${k}`)], ['hours', (k) => t(`content.perf.group.hours.${k}`)],
    ['dialects', (k) => t(`content.competitors.dialect.${k}`)], ['hashtags', (k) => `#${k}`]
  ].filter(([name]) => patterns[name]?.length)
  const card = 'rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4'
  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.competitors.found.note', { comp: num(patterns.comp_posts, language), self: num(patterns.self_posts, language) })}</p>
      {patterns.gaps.length > 0 && (
        <section className="space-y-1.5 rounded-3xl border border-success/40 bg-success/10 p-3 text-xs leading-relaxed sm:p-4">
          <h3 className="font-extrabold text-success">{t('content.competitors.found.gaps')}</h3>
          <ul className="space-y-1">
            {patterns.gaps.map(g => <li key={g.key}>{t('content.competitors.found.gapLine', { topic: t(`content.perf.group.topics.${g.key}`), accounts: num(g.comp.accounts, language), x: num(g.comp.vs_usual, language), ours: num(g.self.posts, language) })}</li>)}
          </ul>
        </section>
      )}
      {patterns.series.length > 0 && (
        <section className={card}>
          <h3 className="mb-2 text-xs font-extrabold">{t('content.competitors.found.series')}</h3>
          <ul className="space-y-1.5">
            {patterns.series.map(s => (
              <li key={`${s.username}-${s.phrase}`} className="rounded-xl bg-surface px-3 py-2 text-xs">
                <p className="font-semibold" dir="auto">«{s.phrase}…»</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-fg-subtle">
                  <bdi dir="ltr" className="font-bold text-fg-muted">@{s.username}{s.is_self ? ` (${t('content.competitors.you')})` : ''}</bdi>
                  <span>{t('content.competitors.found.posts', { n: num(s.posts, language) })}</span>
                  {s.vs_usual !== null && <span className={`font-bold ${s.vs_usual >= 1.5 ? 'text-success' : s.vs_usual <= 0.6 ? 'text-danger' : ''}`}>{t('content.competitors.found.times', { x: num(s.vs_usual, language) })}</span>}
                  {s.views !== null && <span>{t('content.perf.metric.views')} {compact(s.views, language)}</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.map(([name, label]) => (
        <section key={name} className={card}>
          <h3 className="mb-2 text-xs font-extrabold">{t(`content.competitors.found.${name}`)}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-fg-subtle"><th className="py-1 text-start font-semibold" /><th className="py-1 text-end font-semibold">{t('content.competitors.found.them')}</th><th className="py-1 text-end font-semibold">{t('content.competitors.found.us')}</th></tr></thead>
              <tbody>
                {patterns[name].map(row => (
                  <tr key={row.key} className="border-t border-surface-3">
                    <td className="py-1 font-semibold" dir="auto">{label(row.key)}{name === 'hashtags' && <span className="ms-1 text-[10px] font-normal text-fg-subtle">({t('content.competitors.found.accounts', { n: num(row.comp.accounts, language) })})</span>}</td>
                    <td className="py-1 text-end tabular-nums">{cell(row.comp)}</td>
                    <td className="py-1 text-end tabular-nums text-brand">{cell(row.self)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-surface-3 bg-surface px-2 py-1.5">
      <p className="text-[10px] text-fg-muted">{label}</p>
      <p className="text-sm font-extrabold tabular-nums">{value}</p>
    </div>
  )
}

function Accounts({ list, sort, days, kind, language, access, busy, onRemove, onRegion }) {
  const { t } = useTranslation()
  const fmt = useFormat(language)
  const n = (v) => compact(v, language)
  return list.map((c, i) => {
    const w = statsOf(c, days, kind)
    return (
      <section key={c.id} className={`rounded-3xl border bg-surface-2 p-3 sm:p-4 ${c.is_self ? 'border-brand ring-1 ring-brand' : 'border-surface-3'}`}>
        <header className="flex items-start gap-2">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-extrabold tabular-nums">{num(i + 1, language)}</span>
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1.5 text-sm font-bold"><span className="truncate" dir="auto">{c.name}</span>{c.is_self && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold text-white">{t('content.competitors.you')}</span>}</h3>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <a href={`https://www.instagram.com/${c.username}/`} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-[11px] text-brand hover:underline">@{c.username}</a>
              {!c.is_self && access.manage
                ? <select value={c.region || ''} disabled={!!busy} onChange={e => onRegion(c, e.target.value)} aria-label={t('content.regions.label')} className="rounded-md border border-surface-3 bg-surface px-1 py-0.5 text-[10px] font-semibold text-fg-muted">
                  <option value="">{t('content.regions.none')}</option>{REGIONS.map(r => <option key={r} value={r}>{t(`content.regions.${r}`)}</option>)}</select>
                : c.region && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-semibold text-fg-muted">{t(`content.regions.${c.region}`)}</span>}
              {c.lang && <span className="text-[10px] font-semibold uppercase text-fg-subtle">{c.lang}</span>}
            </p>
          </div>
          {access.manage && !c.is_self && <button type="button" disabled={!!busy} aria-label={t('content.competitors.remove')} title={t('content.competitors.remove')} onClick={() => onRemove(c)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-danger"><Trash2 size={14} /></button>}
        </header>
        {c.status !== 'ok' && <p className="mt-1 text-[11px] font-semibold text-warning" dir="auto">{c.status === 'needs_permission' ? t('content.competitors.needsPermission') : c.error || t('content.competitors.waiting')}</p>}
        {c.followers !== null && (
          <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-fg-muted">
            <span className={sort === 'followers' ? 'font-bold text-fg' : ''}>{t('content.growth.followers')}: <b className="text-fg">{n(c.followers)}</b></span>
            {c.followers_week_change !== null && <span className={sort === 'growth' ? 'font-bold text-fg' : ''}>{t('content.growth.week')}: <bdi className="font-bold text-fg">{c.followers_week_change > 0 ? '+' : ''}{num(c.followers_week_change, language)}</bdi></span>}
            {c.last_fetched_at && <span>{dateTime(c.last_fetched_at, language)}</span>}
          </p>
        )}
        {w && (
          <>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <Stat label={t('content.competitors.postsIn', { value: num(days, language) })} value={`${num(w.posts, language)} · ${t('content.competitors.perWeek', { value: num(w.per_week, language) })}`} />
              <Stat label={t('content.competitors.typical', { metric: t('content.perf.metric.likes') })} value={n(w.likes)} />
              <Stat label={t('content.competitors.typical', { metric: t('content.perf.metric.comments') })} value={n(w.comments)} />
              <Stat label={t('content.competitors.typical', { metric: t('content.perf.metric.views') })} value={n(w.views)} />
              <Stat label={t('content.competitors.sort.views_total')} value={n(w.views_total)} />
              <Stat label={t('content.competitors.sort.engagement_rate')} value={fmt('engagement_rate', w.engagement_rate)} />
              <Stat label={t('content.competitors.sort.reach_ratio')} value={fmt('reach_ratio', w.reach_ratio)} />
            </div>
            {statsOf(c, days, 'all')?.posts > 0 && w.posts === 0 && <p className="mt-1 text-[10px] text-fg-subtle">{t('content.competitors.noneOfKind')}</p>}
            {c.windows[days].capped && <p className="mt-1 text-[10px] text-warning">{t('content.competitors.capped')}</p>}
          </>
        )}
        {c.top.length > 0 && (
          <details className="mt-2">
            <summary className="cursor-pointer text-[11px] font-bold">{t('content.competitors.top')}</summary>
            <ul className="mt-1 space-y-1.5">
              {c.top.map(p => (
                <li key={p.media_id} className="rounded-xl bg-surface px-3 py-2">
                  <p className="line-clamp-2 text-xs [overflow-wrap:anywhere]" dir="auto">{p.caption || t('content.perf.noCaption')}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-fg-subtle">
                    <span>{shortDate(p.published_at, language)}</span>
                    {p.vs_usual !== null && <span className="font-bold text-success">{t('content.competitors.vsTheirs', { value: num(p.vs_usual, language) })}</span>}
                    {p.views !== null && <span>{t('content.perf.metric.views')} {n(p.views)}</span>}
                    {p.likes !== null && <span>{t('content.perf.metric.likes')} {n(p.likes)}</span>}
                    {p.comments !== null && <span>{t('content.perf.metric.comments')} {n(p.comments)}</span>}
                    {p.flag && <span className="flex items-center gap-1 font-bold text-danger"><ShieldAlert size={10} />{t('content.competitors.claim')}</span>}
                    {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-brand hover:underline"><ExternalLink size={10} />{t('content.competitors.open')}</a>}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    )
  })
}

// كل منشورات المنافسين مع بعض، بفلاتر. الترتيب والفلترة هنا بس، والأرقام (والمقارنة بمعتاد صاحب المنشور) جاية من السيرفر
function Posts({ data, days, kind, language }) {
  const { t } = useTranslation()
  const [account, setAccount] = useState('')
  const [sort, setSort] = useState('vs_usual')
  const [query, setQuery] = useState('')
  const [noClaims, setNoClaims] = useState(false)
  const [limit, setLimit] = useState(20)
  const n = (v) => compact(v, language)
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const list = data.posts.filter(p => Date.now() - new Date(p.published_at).getTime() <= days * DAY
      && (kind === 'all' || p.kind === kind) && (!account || p.competitor_id === account) && (!noClaims || !p.flag)
      && words.every(w => p.caption.toLowerCase().includes(w)))
    if (sort === 'recent') return list
    return [...list].sort(highFirst(p => p[sort]))
  }, [data.posts, days, kind, account, sort, query, noClaims])
  const shown = rows.slice(0, limit)

  return (
    <section className="space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">{t('content.competitors.account')}
          <select value={account} onChange={e => { setAccount(e.target.value); setLimit(20) }} className={`${field} max-w-[11rem]`}>
            <option value="">{t('content.competitors.allAccounts')}</option>
            {data.competitors.map(c => <option key={c.id} value={c.id}>@{c.username}{c.is_self ? ` (${t('content.competitors.you')})` : ''}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">{t('content.perf.by')}
          <select value={sort} onChange={e => { setSort(e.target.value); setLimit(20) }} className={field}>
            {POST_SORTS.map(key => <option key={key} value={key}>{t(`content.competitors.postSort.${key}`)}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-fg-muted"><input type="checkbox" checked={noClaims} onChange={e => { setNoClaims(e.target.checked); setLimit(20) }} className="accent-brand" />{t('content.competitors.noClaims')}</label>
      </div>
      <label className="relative block">
        <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input value={query} onChange={e => { setQuery(e.target.value); setLimit(20) }} dir="auto" placeholder={t('content.perf.search')} aria-label={t('content.perf.search')}
          className="w-full rounded-xl border border-surface-3 bg-surface py-2.5 pe-3 ps-9 text-xs text-fg outline-none focus:border-brand" />
      </label>
      <p className="text-[10px] text-fg-subtle">{t('content.competitors.postsCount', { value: num(rows.length, language) })} · {t('content.competitors.viewsNote')}</p>
      {shown.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.competitors.none')}</p> : (
        <ol className="space-y-1.5">
          {shown.map((p, i) => (
            <li key={p.id} className="flex gap-2 rounded-xl bg-surface px-3 py-2">
              <span className="w-5 shrink-0 pt-0.5 text-center text-[11px] font-bold text-fg-subtle tabular-nums">{num(i + 1, language)}</span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs [overflow-wrap:anywhere]" dir="auto">{p.caption || t('content.perf.noCaption')}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-fg-subtle">
                  <bdi dir="ltr" className="font-bold text-fg-muted">@{p.username}</bdi>
                  <span>{shortDate(p.published_at, language)}</span>
                  {p.kind === 'reel' && <span className="rounded-full bg-surface-3 px-1.5 font-semibold">{t('content.competitors.kind.reel')}</span>}
                  {p.vs_usual !== null && <span className={`font-bold ${p.vs_usual >= 1.5 ? 'text-success' : p.vs_usual <= 0.6 ? 'text-danger' : 'text-fg-muted'}`}>{t('content.competitors.vsTheirs', { value: num(p.vs_usual, language) })}</span>}
                  {p.views !== null && <span>{t('content.perf.metric.views')} {n(p.views)}</span>}
                  {p.likes !== null && <span>{t('content.perf.metric.likes')} {n(p.likes)}</span>}
                  {p.comments !== null && <span>{t('content.perf.metric.comments')} {n(p.comments)}</span>}
                  {p.flag && <span className="flex items-center gap-1 font-bold text-danger"><ShieldAlert size={10} />{t('content.competitors.claim')}</span>}
                  {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-brand hover:underline"><ExternalLink size={10} />{t('content.competitors.open')}</a>}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {rows.length > shown.length && <button type="button" onClick={() => setLimit(l => l + 20)} className="w-full rounded-xl bg-surface-3 py-2 text-xs font-semibold text-fg-muted hover:text-fg">{t('content.drive.more')}</button>}
    </section>
  )
}

// مراقب المنافسين: إضافة حسابات، ترتيبهم من الأعلى للأقل بفلاتر (المدة، النوع، المقياس)، وقايمة منشوراتهم كلها بفلاتر، وتحليل المحلل تحتها
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2, ExternalLink, RefreshCw, ShieldAlert, KeyRound, Search } from 'lucide-react'
import AgentPanel from './AgentPanel'
import { compact, shortDate } from '../performance/perfUtils'
import { num, dateTime } from '../contentUtils'
import { useContentAccess } from '../access'
import Help from '../help/Help'

const DAY = 86400000
const PERIODS = [7, 28, 90]
const SORTS = ['followers', 'growth', 'per_week', 'likes', 'comments', 'views']
const POST_SORTS = ['vs_usual', 'likes', 'comments', 'views', 'recent']
const segment = (on) => `rounded-lg px-3 py-1.5 text-[11px] font-bold ${on ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`
const field = 'rounded-lg border border-surface-3 bg-surface px-2 py-1.5 text-[11px] font-semibold text-fg outline-none focus:border-brand'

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
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState(null)
  const [view, setView] = useState('accounts')
  const [days, setDays] = useState(28)
  const [kind, setKind] = useState('all')
  const [sort, setSort] = useState('followers')
  const load = useCallback(() => growth.competitors.list().then(
    data => setState({ data, error: null, off: false }),
    err => setState({ data: null, error: err.message, off: err.status === 404 })
  ), [])                                                           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  const run = async (key, work) => {
    setBusy(key); setMessage(null)
    try { await work() } catch (err) { setMessage(err.message) } finally { setBusy(null); load() }
  }
  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    run('add', async () => {
      const result = await growth.competitors.add(name.trim())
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
        {access.manage && <form onSubmit={add} className="flex gap-2">
          <input value={name} onChange={e => setName(e.target.value)} dir="ltr" placeholder="@account" aria-label={t('content.competitors.add')} className="min-w-0 flex-1 rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand" />
          <button type="submit" disabled={busy === 'add' || !name.trim()} className="flex items-center gap-1 rounded-xl bg-brand px-4 text-xs font-bold text-white disabled:opacity-40"><Plus size={14} />{busy === 'add' ? t('content.saving') : t('content.competitors.add')}</button>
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
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.competitors.view.label')}>
                {['accounts', 'posts'].map(value => <button key={value} type="button" onClick={() => setView(value)} aria-pressed={view === value} className={segment(view === value)}>{t(`content.competitors.view.${value}`)}</button>)}
              </div>
              <span className="flex-1" />
              <Help id="competitors.board" />
              <button type="button" disabled={!!busy} onClick={() => run('refresh', () => growth.competitors.refresh())} className="flex items-center gap-1.5 text-[11px] font-bold text-brand disabled:opacity-40"><RefreshCw size={12} className={busy === 'refresh' ? 'animate-spin' : ''} />{t('content.competitors.refresh')}</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
            </div>
          </section>

          {view === 'accounts'
            ? <Accounts list={ranked} sort={sort} days={days} kind={kind} language={language} access={access} busy={busy} onRemove={(c) => window.confirm(t('content.competitors.confirmRemove', { name: c.username })) && run(c.id, () => growth.competitors.remove(c.id))} />
            : <Posts data={data} days={days} kind={kind} language={language} />}
        </>
      )}

      <div className="flex items-center gap-1 pt-2"><h2 className="text-sm font-bold">{t('content.competitors.analyst')}</h2><Help id="competitors.analyst" /></div>
      <AgentPanel agent="competitors" team={team} language={language} />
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

function Accounts({ list, sort, days, kind, language, access, busy, onRemove }) {
  const { t } = useTranslation()
  const n = (v) => compact(v, language)
  return list.map((c, i) => {
    const w = statsOf(c, days, kind)
    return (
      <section key={c.id} className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
        <header className="flex items-start gap-2">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-extrabold tabular-nums">{num(i + 1, language)}</span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-bold" dir="auto">{c.name}</h3>
            <a href={`https://www.instagram.com/${c.username}/`} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-[11px] text-brand hover:underline">@{c.username}</a>
          </div>
          {access.manage && <button type="button" disabled={!!busy} aria-label={t('content.competitors.remove')} title={t('content.competitors.remove')} onClick={() => onRemove(c)} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-danger"><Trash2 size={14} /></button>}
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
            {data.competitors.map(c => <option key={c.id} value={c.id}>@{c.username}</option>)}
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

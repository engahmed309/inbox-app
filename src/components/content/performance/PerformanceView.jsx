// لوحة الأداء: منصة واحدة في المرة — ملخص ومقارنة، ملاحظات، اتجاه أسبوعي، المنشورات (أحسن/أضعف/بحث)، وإيه اللي بينجح
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, TrendingUp, TrendingDown, Minus, Lightbulb, Info, ShieldAlert, Layers } from 'lucide-react'
import { platformOf } from '../platforms'
import { PERF_PLATFORMS, PERIODS, metricValue, compact, change, signedPercent, shortDate, matches, linkId } from './perfUtils'
import { WeekBars, RankBars } from './Charts'
import PostRow from './PostRow'
import PostPanel from './PostPanel'
import TotalView from './TotalView'
import { dateTime, num } from '../contentUtils'
import Help from '../help/Help'

const GROUPS = ['skip', 'topics', 'openings', 'hours', 'lengths']
const LIST = { best: 10, worst: 10 }

const ALL = 'all'                                             // تبويب الإجمالي على إنستجرام + فيسبوك + تيك توك

export default function PerformanceView({ language, loadPerformance, loadTotal, loadPost, saveReview, onOpenReview, waiting, version }) {
  const { t } = useTranslation()
  const [platform, setPlatform] = useState(ALL)
  const [days, setDays] = useState(28)
  const [state, setState] = useState({ key: null, data: null, error: null })
  const [open, setOpen] = useState(null)
  const [account, setAccount] = useState(null)              // حساب تيك توك المعروض (لو أكتر من واحد)
  const wanted = platform === 'tiktok' ? account : null
  const key = `${platform}-${days}-${wanted || ''}`

  useEffect(() => {
    let alive = true
    const request = platform === ALL ? loadTotal(days).then(data => ({ ...data, platform: ALL })) : loadPerformance(platform, days, wanted)
    request.then(data => alive && setState({ key, data, error: null }), err => alive && setState({ key, data: null, error: err.message }))
    return () => { alive = false }
  }, [key, version])                                               // eslint-disable-line react-hooks/exhaustive-deps

  const loading = state.key !== key
  const data = state.data?.platform === platform ? state.data : null
  const updateReview = (id, review) => setState(s => (s.data ? { ...s, data: { ...s.data, ...(s.data.posts ? { posts: s.data.posts.map(p => (p.id === id ? { ...p, review } : p)) } : { top: s.data.top.map(p => (p.id === id ? { ...p, review } : p)) }) } } : s))

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label={t('content.perf.platform')}>
          {[ALL, ...PERF_PLATFORMS].map(name => {
            const item = name === ALL ? { Icon: Layers, color: undefined, name: t('content.perf.sumTab') } : platformOf(name)
            return (
              <button key={name} role="tab" aria-selected={platform === name} onClick={() => setPlatform(name)}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border py-2.5 sm:flex-row sm:gap-2 ${platform === name ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-surface-3 bg-surface-2 hover:border-brand/50'}`}>
                <item.Icon size={17} style={{ color: item.color }} /><span className="text-[11px] font-bold sm:text-xs">{item.name}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.perf.period')}>
            {PERIODS.map(value => (
              <button key={value} onClick={() => setDays(value)} aria-pressed={days === value} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${days === value ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>
                {value ? t('content.perf.days', { count: value, value: num(value, language) }) : t('content.perf.all')}
              </button>
            ))}
          </div>
          <span className="flex-1" />
          {data?.updated_at && <span className="text-[10px] text-fg-subtle">{t('content.perf.updated', { time: dateTime(data.updated_at, language) })}</span>}
        </div>
      </div>

      {data?.accounts && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('content.account.pick')}>
          {data.accounts.map(a => <button key={a.id} onClick={() => setAccount(a.id)} aria-pressed={data.account === a.id} className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${data.account === a.id ? 'border-brand bg-brand text-white' : 'border-surface-3 text-fg-muted'}`}><bdi>{a.name}</bdi></button>)}
        </div>
      )}

      {waiting?.waiting_high > 0 && (
        <button onClick={onOpenReview} className="flex w-full items-center gap-2 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-start text-xs font-semibold text-danger">
          <ShieldAlert size={16} className="shrink-0" /><span className="flex-1">{t('content.perf.reviewBanner', { value: num(waiting.waiting_high, language) })}</span><span className="underline">{t('content.show')}</span>
        </button>
      )}

      {state.error && !loading && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{state.error}</p>}
      {loading && <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {!loading && data && (platform === ALL
        ? (data.total.posts === 0 && !data.total.fresh_posts
          ? <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.perf.empty')}</p>
          : <TotalView key={key} data={data} days={days} language={language} onOpen={setOpen} />)
        : data.posts.length === 0 && !data.compared
          ? <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.perf.empty')}</p>
          : <Body key={key} data={data} days={days} language={language} onOpen={setOpen} />)}

      {open && <PostPanel key={open.id} post={open} language={language} loadPost={loadPost} saveReview={saveReview} onSaved={updateReview} onClose={() => setOpen(null)} />}
    </div>
  )
}

const panel = 'rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4'

function Body({ data, days, language, onOpen }) {
  const { t } = useTranslation()
  return (
    <>
      {/* شروط يوتيوب: لازم يبان بوضوح إن أي حساب فوق أرقامه محسوب عندنا */}
      {data.youtube && (
        <div className="flex gap-2 rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3 text-xs leading-relaxed">
          <Info size={15} className="mt-0.5 shrink-0 text-brand" />
          <div className="space-y-1">
            <p className="font-bold">{t('content.perf.youtubeOurs')}</p>
            <p className="text-fg-muted">{t('content.perf.youtubeViews')}</p>
            {data.youtube === 'simple' && <p className="text-fg-muted">{t('content.perf.youtubeSimple')}</p>}
          </div>
        </div>
      )}
      {data.summary && <Summary data={data} days={days} language={language} />}
      {data.observations?.length > 0 && <Observations list={data.observations} main={data.main} language={language} />}
      {data.weeks && <Trend data={data} language={language} />}
      <Posts data={data} language={language} onOpen={onOpen} />
      {data.insights && <Insights data={data} language={language} />}
    </>
  )
}

function Summary({ data, days, language }) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('content.perf.summary')}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {data.summary.map(tile => {
          const delta = change(tile.current, tile.previous, tile.better)
          const Icon = !delta || delta.flat ? Minus : delta.up ? TrendingUp : TrendingDown
          return (
            <div key={`${tile.key}-${tile.how}`} className="rounded-2xl border border-surface-3 bg-surface-2 px-3 py-2.5">
              <p className="text-[10px] font-semibold leading-tight text-fg-muted">{tile.key === 'posts' ? t('content.perf.metric.posts') : t(`content.perf.how.${tile.how}`, { metric: t(`content.perf.metric.${tile.key}`) })}</p>
              <p className="mt-1 text-xl font-extrabold leading-none">{metricValue(tile.key, tile.current, language, t)}</p>
              {delta ? (
                <p className={`mt-1 flex items-center gap-1 text-[10px] font-bold ${delta.good === true ? 'text-success' : delta.good === false ? 'text-danger' : 'text-fg-subtle'}`}>
                  <Icon size={11} />
                  {delta.flat ? t('content.perf.same') : <bdi>{signedPercent(delta.ratio, language)}</bdi>}
                </p>
              ) : <p className="mt-1 text-[10px] text-fg-subtle">{days ? t('content.perf.noPrevious') : ' '}</p>}
            </div>
          )
        })}
      </div>
      <div className="mt-1.5 flex items-center gap-1"><p className="min-w-0 flex-1 text-[10px] text-fg-subtle">{days ? t('content.perf.compareNote', { count: days, value: num(days, language), posts: num(data.compared, language) }) : t('content.perf.allNote', { posts: num(data.compared, language) })}</p><Help id="perf.summary" /></div>
    </section>
  )
}

function Observations({ list, main, language }) {
  const { t } = useTranslation()
  const metric = t(`content.perf.metric.${main}`)
  const text = (o) => {
    const n = (v) => compact(v, language)
    if (o.type === 'skip') return t('content.perf.obs.skip', { metric, low: n(o.low), high: n(o.high) })
    if (o.type === 'flood') return t('content.perf.obs.flood', { metric, count: num(o.count, language), day: shortDate(o.day, language), typical: n(o.typical), others: n(o.others) })
    if (o.type === 'volume') return t('content.perf.obs.volume', { metric, few: n(o.few), many: n(o.many), days: num(o.manyDays, language) })
    if (o.type === 'hours') return t('content.perf.obs.hours', { metric, best: t(`content.perf.group.hours.${o.best}`), worst: t(`content.perf.group.hours.${o.worst}`), bestValue: n(o.bestValue), worstValue: n(o.worstValue) })
    return t('content.perf.obs.topic', { topic: t(`content.perf.group.topics.${o.topic}`), value: n(o.value), usual: n(o.usual), count: num(o.count, language) })
  }
  return (
    <section className={panel}>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold"><Lightbulb size={15} className="text-brand" />{t('content.perf.observations')}<Help id="perf.observations" /></h2>
      <ul className="space-y-2">
        {list.map((o, i) => <li key={`${o.type}-${i}`} className="rounded-xl bg-surface px-3 py-2 text-xs leading-relaxed">{text(o)}</li>)}
      </ul>
      <p className="mt-2 text-[10px] text-fg-subtle">{t('content.perf.correlation')}</p>
    </section>
  )
}

function Trend({ data, language }) {
  const { t } = useTranslation()
  const options = [
    ['typical', t(`content.perf.how.${data.center}`, { metric: t(`content.perf.metric.${data.main}`) }), data.main],
    ['total', t('content.perf.trend.total', { metric: t(`content.perf.metric.${data.main}`) }), data.main],
    ['posts', t('content.perf.metric.posts'), 'posts'],
    data.weeks.some(w => w.skip !== null) && ['skip', t('content.perf.metric.skip_rate'), 'skip_rate'],
    data.weeks.some(w => w.watch !== null) && ['watch', t('content.perf.metric.avg_watch_sec'), 'avg_watch_sec']
  ].filter(Boolean)
  const [choice, setChoice] = useState('typical')
  const [, name, unit] = options.find(o => o[0] === choice) || options[0]
  const format = (v) => metricValue(unit, v, language, t)
  const points = data.weeks.map(w => ({ key: w.week, label: shortDate(w.week, language), value: w[choice], hint: t('content.perf.weekOf', { date: shortDate(w.week, language), posts: num(w.posts, language) }) }))
  return (
    <section className={panel}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-sm font-bold">{t('content.perf.trendTitle')}</h2><Help id="perf.trend" />
        <select value={choice} onChange={e => setChoice(e.target.value)} aria-label={t('content.perf.trendTitle')} className="rounded-lg border border-surface-3 bg-surface px-2 py-1.5 text-[11px] font-semibold text-fg outline-none focus:border-brand">
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <WeekBars points={points} format={format} name={name} />
      <p className="mt-2 text-[10px] text-fg-subtle">{t('content.perf.trendNote')}</p>
    </section>
  )
}

function Posts({ data, language, onOpen }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('best')
  const [sort, setSort] = useState(data.main)
  const [limit, setLimit] = useState(20)
  const columns = data.columns.slice(0, 5)
  const direction = sort === 'skip_rate' ? 1 : -1                   // التخطي الأقل هو الأحسن

  const rows = useMemo(() => {
    if (query.trim()) return data.posts.filter(p => matches(p, query))
    if (mode === 'latest') return data.posts
    // الأحسن والأضعف من المنشورات اللي أرقامها استقرت بس
    const ranked = data.posts.filter(p => !p.fresh && p.values[sort] !== null && p.values[sort] !== undefined).sort((a, b) => direction * (a.values[sort] - b.values[sort]))
    return mode === 'best' ? ranked : [...ranked].reverse()
  }, [data.posts, query, mode, sort, direction])
  const shown = rows.slice(0, query.trim() ? 50 : mode === 'latest' ? limit : LIST[mode] + (limit - 20))

  return (
    <section className={panel}>
      <h2 className="mb-2 flex items-center gap-1 text-sm font-bold">{t('content.perf.posts')} <span className="text-fg-subtle">({num(data.posts.length, language)})</span><Help id="perf.posts" /></h2>
      <label className="relative mb-2 block">
        <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input value={query} onChange={e => setQuery(e.target.value)} dir="auto" placeholder={t('content.perf.search')} aria-label={t('content.perf.search')}
          className="w-full rounded-xl border border-surface-3 bg-surface py-2.5 pe-3 ps-9 text-xs text-fg outline-none focus:border-brand" />
      </label>
      {!query.trim() && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
            {['best', 'worst', 'latest'].map(value => (
              <button key={value} onClick={() => { setMode(value); setLimit(20) }} aria-pressed={mode === value} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${mode === value ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>{t(`content.perf.mode.${value}`)}</button>
            ))}
          </div>
          {mode !== 'latest' && (
            <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">{t('content.perf.by')}
              <select value={sort} onChange={e => setSort(e.target.value)} className="rounded-lg border border-surface-3 bg-surface px-2 py-1.5 font-semibold text-fg outline-none focus:border-brand">
                {data.columns.map(c => <option key={c} value={c}>{t(`content.perf.metric.${c}`)}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {shown.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{query.trim() ? t(linkId(query) ? 'content.perf.linkNotFound' : 'content.perf.noMatch') : t('content.perf.noData')}</p> : (
        <ol className="grid gap-1.5 lg:grid-cols-2">
          {shown.map((post, i) => <PostRow key={post.id} post={post} columns={columns.includes(sort) ? columns : [sort, ...columns.slice(0, 4)]} language={language} onOpen={onOpen} rank={!query.trim() && mode !== 'latest' ? num(i + 1, language) : null} />)}
        </ol>
      )}
      {!query.trim() && rows.length > shown.length && <button onClick={() => setLimit(l => l + 20)} className="mt-2 w-full rounded-xl bg-surface-3 py-2 text-xs font-semibold text-fg-muted hover:text-fg">{t('content.drive.more')}</button>}
    </section>
  )
}

function Insights({ data, language }) {
  const { t } = useTranslation()
  const insights = data.insights
  const metric = t(`content.perf.metric.${data.main}`)
  const format = (v) => compact(v, language)
  const detail = (row) => [
    t('content.perf.countOf', { value: num(row.count, language) }),
    row.small && t('content.perf.small'),
    row.shares_per_1k !== null && `${t('content.perf.metric.shares_per_1k')} ${compact(row.shares_per_1k, language)}`,
    row.skip !== null && `${t('content.perf.metric.skip_rate')} ${metricValue('skip_rate', row.skip, language, t)}`,
    row.watch !== null && metricValue('avg_watch_sec', row.watch, language, t)
  ].filter(Boolean).join(' · ')
  const groups = GROUPS.filter(name => insights[name]?.length)
  const card = 'rounded-2xl border border-surface-3 bg-surface p-3'

  return (
    <section className={panel}>
      <h2 className="flex items-center gap-1 text-sm font-bold">{t('content.perf.whatWorks')}<Help id="perf.whatWorks" /></h2>
      <p className="mb-3 mt-0.5 text-[11px] text-fg-muted">{t(data.center === 'average' ? 'content.perf.whatWorksSimple' : 'content.perf.whatWorksNote', { metric, posts: num(insights.posts, language) })}</p>
      {groups.length === 0 && insights.volume.length === 0 && <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.perf.needMore')}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {groups.map(name => (
          <div key={name} className={card}>
            <h3 className="mb-2 text-xs font-extrabold">{t(`content.perf.groupTitle.${name}`)}</h3>
            <RankBars rows={insights[name].map(row => ({ key: row.key, label: t(`content.perf.group.${name}.${row.key}`), value: row.typical, detail: detail(row), faded: row.small }))} format={format} />
          </div>
        ))}
        {insights.volume.length > 0 && (
          <div className={card}>
            <h3 className="mb-2 text-xs font-extrabold">{t('content.perf.groupTitle.volume')}</h3>
            <RankBars rows={insights.volume.map(row => ({ key: row.key, label: t(`content.perf.group.volume.${row.key}`), value: row.typical, detail: t('content.perf.volumeDetail', { days: num(row.days, language), total: compact(row.day_total, language) }) }))} format={format} />
          </div>
        )}
        {insights.floods && (
          <div className={card}>
            <h3 className="mb-2 text-xs font-extrabold">{t('content.perf.floodTitle')}</h3>
            <ul className="space-y-2">
              {insights.floods.map(f => (
                <li key={`${f.day}-${f.title}`} className="text-xs">
                  <p className="line-clamp-2 font-semibold" dir="auto">{f.title}</p>
                  <p className="text-[10px] text-fg-subtle">{t('content.perf.floodDetail', { count: num(f.count, language), day: shortDate(f.day, language), typical: compact(f.typical, language), others: compact(f.others, language) })}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

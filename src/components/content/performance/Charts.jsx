// رسومات لوحة الأداء: سلسلة واحدة بلون واحد في كل رسمة، ومفيش محورين. كل رسمة ليها قيمة عند اللمس أو التركيز
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// أعمدة أسبوعية. points: { key, label, value, hint }
export function WeekBars({ points, format, name }) {
  const { t } = useTranslation()
  const [active, setActive] = useState(null)
  const [table, setTable] = useState(false)
  const top = Math.max(...points.map(p => p.value || 0), 0)
  if (!points.length || !top) return <p className="py-8 text-center text-xs text-fg-subtle">{t('content.perf.noData')}</p>
  const shown = active ?? points.length - 1
  const every = Math.ceil(points.length / 4)                // ٤ أسماء بالكتير عشان كل اسم ياخد مكانه على الموبايل

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs" aria-live="polite">
          <span className="font-extrabold">{format(points[shown].value)}</span>
          <span className="text-fg-muted"> · {points[shown].hint}</span>
        </p>
        <button type="button" onClick={() => setTable(v => !v)} aria-pressed={table} className="shrink-0 text-[11px] font-semibold text-brand hover:underline">{t(table ? 'content.perf.asChart' : 'content.perf.asTable')}</button>
      </div>
      {table ? (
        <div className="max-h-52 overflow-y-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-fg-subtle"><th className="py-1 text-start font-semibold">{t('content.perf.week')}</th><th className="py-1 text-end font-semibold">{name}</th></tr></thead>
            <tbody>{points.map(p => <tr key={p.key} className="border-t border-surface-3"><td className="py-1">{p.hint}</td><td className="py-1 text-end tabular-nums font-semibold">{format(p.value)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div dir="ltr">
          <div className="relative flex h-40 items-end gap-0.5 border-b border-surface-3 pt-4" onMouseLeave={() => setActive(null)}>
            <span className="pointer-events-none absolute inset-x-0 top-4 border-t border-dashed border-surface-3" />
            <span className="pointer-events-none absolute left-0 top-0 text-[10px] text-fg-subtle" dir="auto">{format(top)}</span>
            {points.map((p, i) => (
              <button key={p.key} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
                aria-label={`${p.hint}: ${format(p.value)}`} className="flex h-full min-w-0 flex-1 items-end justify-center outline-none">
                <span className={`block w-full max-w-[28px] rounded-t ${shown === i ? 'bg-brand' : 'bg-brand/55'}`} style={{ height: `${p.value ? Math.max(2, (100 * p.value) / top) : 0}%` }} />
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-0.5 text-[10px] text-fg-subtle">
            {points.map((p, i) => <span key={p.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{(points.length - 1 - i) % every === 0 ? <bdi>{p.label}</bdi> : ''}</span>)}
          </div>
        </div>
      )}
    </div>
  )
}

// خط لعدد بيتغير قليل بالنسبة لحجمه (المتابعين): المحور من أقل قراءة لأعلى قراءة، والاتنين مكتوبين. points: { key, label, value }
export function TrendLine({ points, format, name }) {
  const { t } = useTranslation()
  const [active, setActive] = useState(null)
  const [table, setTable] = useState(false)
  if (points.length < 2) return null
  const W = 300, H = 90
  const values = points.map(p => p.value)
  const low = Math.min(...values), high = Math.max(...values)
  const x = (i) => (i / (points.length - 1)) * W
  const y = (v) => (high === low ? H / 2 : H - 4 - ((v - low) / (high - low)) * (H - 8))
  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    setActive(Math.min(points.length - 1, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * (points.length - 1)))))
  }
  const step = (event) => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    event.preventDefault()
    setActive(i => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + by)))
  }
  const shown = active ?? points.length - 1
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs" aria-live="polite"><span className="font-extrabold">{format(points[shown].value)}</span><span className="text-fg-muted"> · {points[shown].label}</span></p>
        <button type="button" onClick={() => setTable(v => !v)} aria-pressed={table} className="shrink-0 text-[11px] font-semibold text-brand hover:underline">{t(table ? 'content.perf.asChart' : 'content.perf.asTable')}</button>
      </div>
      {table ? (
        <div className="max-h-52 overflow-y-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-fg-subtle"><th className="py-1 text-start font-semibold">{t('content.growth.day')}</th><th className="py-1 text-end font-semibold">{name}</th></tr></thead>
            <tbody>{points.map(p => <tr key={p.key} className="border-t border-surface-3"><td className="py-1">{p.label}</td><td className="py-1 text-end tabular-nums font-semibold">{format(p.value)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div dir="ltr">
          <p className="text-[10px] text-fg-subtle"><bdi>{format(high)}</bdi></p>
          <div className="relative border-y border-dashed border-surface-3">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full touch-pan-y outline-none focus-visible:ring-1 focus-visible:ring-brand" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)} onKeyDown={step} onBlur={() => setActive(null)} tabIndex={0} role="img" aria-label={name}>
              <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke="rgb(var(--color-brand))" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <line x1={x(shown)} x2={x(shown)} y1="0" y2={H} stroke="rgb(var(--color-brand))" strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-surface-2" style={{ left: `${(x(shown) / W) * 100}%`, top: `${(y(points[shown].value) / H) * 100}%` }} />
          </div>
          <p className="text-[10px] text-fg-subtle"><bdi>{format(low)}</bdi></p>
          <div className="flex justify-between text-[10px] text-fg-subtle"><bdi>{points[0].label}</bdi><bdi>{points[points.length - 1].label}</bdi></div>
        </div>
      )}
    </div>
  )
}

// أعمدة أفقية للمقارنة بين مجموعات، والقيمة مكتوبة على كل صف. rows: { key, label, value, detail, faded }
export function RankBars({ rows, format }) {
  const top = Math.max(...rows.map(r => r.value || 0), 0) || 1
  return (
    <ul className="space-y-2">
      {rows.map(row => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-semibold">{row.label}</span>
            <span className="shrink-0 font-extrabold tabular-nums">{format(row.value)}</span>
          </div>
          <div className="mt-0.5 h-2 overflow-hidden rounded bg-surface-3">
            <div className={`h-full rounded ${row.faded ? 'bg-brand/40' : 'bg-brand'}`} style={{ width: `${Math.max(1, (100 * (row.value || 0)) / top)}%` }} />
          </div>
          {row.detail && <p className="mt-0.5 text-[10px] text-fg-subtle">{row.detail}</p>}
        </li>
      ))}
    </ul>
  )
}

// منحنى احتفاظ فيسبوك زي ما المنصة بترجعه (أقصاه ٤١ نقطة، فبنعرضه بالترتيب من أول الفيديو لآخره)
export function RetentionLine({ graph, percent }) {
  const { t } = useTranslation()
  const points = Object.entries(graph || {}).map(([k, v]) => [Number(k), Number(v)]).sort((a, b) => a[0] - b[0])
  const [active, setActive] = useState(null)
  if (points.length < 2) return null
  const W = 300, H = 90
  const top = Math.max(1, ...points.map(p => p[1]))
  const x = (i) => (i / (points.length - 1)) * W
  const y = (v) => H - (v / top) * (H - 4)
  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    setActive(Math.min(points.length - 1, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * (points.length - 1)))))
  }
  const shown = active ?? points.length - 1
  return (
    <div dir="ltr">
      <p className="mb-1 text-[11px] text-fg-muted" aria-live="polite" dir="auto">
        {t('content.perf.retentionAt', { at: percent(shown / (points.length - 1)), left: percent(points[shown][1]) })}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full touch-none" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)} role="img" aria-label={t('content.perf.retention')}>
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} className="stroke-surface-3" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={W} y1={y(0.5)} y2={y(0.5)} className="stroke-surface-3" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <polyline points={points.map((p, i) => `${x(i)},${y(p[1])}`).join(' ')} fill="none" stroke="rgb(var(--color-brand))" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1={x(shown)} x2={x(shown)} y1="0" y2={H} stroke="rgb(var(--color-brand))" strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[10px] text-fg-subtle"><span dir="auto">{t('content.perf.start')}</span><span dir="auto">{t('content.perf.end')}</span></div>
    </div>
  )
}

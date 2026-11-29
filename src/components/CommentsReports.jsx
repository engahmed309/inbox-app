import { useState, useEffect, useMemo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { ExternalLink, Bot, Download } from 'lucide-react'
import { API_URL, apiFetch } from '../lib/supabase'
import { useToast } from '../contexts/ToastContext'
import { formatDateTime as localeFormatDateTime } from '../lib/locale'

const RANGES = ['today', '7d', '30d', 'custom']
const PLATFORMS = ['all', 'facebook', 'instagram', 'youtube', 'tiktok']
const TABS = ['overview', 'conversion', 'staff', 'posts', 'interest', 'followup', 'ai']
const SLAS = [60, 240, 1440]
const COLORS = { facebook: '#60a5fa', instagram: '#f472b6', youtube: '#ef4444', brand: '#8b7cf6', ok: '#34d399', warn: '#fbbf24', bad: '#f87171', muted: '#9ca3af' }

// حدود الفترة (ISO) بتوقيت جهاز المستخدم. الأيام نفسها بتتجمّع بتوقيت القاهرة جوه الداتابيز
function bounds(range, customFrom, customTo) {
  const now = new Date()
  if (range === 'today') { const d = new Date(); d.setHours(0, 0, 0, 0); return { from: d.toISOString(), to: null } }
  if (range === '7d') return { from: new Date(now.getTime() - 7 * 86400000).toISOString(), to: null }
  if (range === '30d') return { from: new Date(now.getTime() - 30 * 86400000).toISOString(), to: null }
  if (!customFrom || !customTo) return null
  let a = customFrom, b = customTo
  if (a > b) [a, b] = [b, a]
  const end = new Date(b); end.setHours(23, 59, 59, 999)
  return { from: new Date(a).toISOString(), to: new Date(end.getTime() + 1).toISOString() }
}

function minutesLabel(m, t) {
  if (m === null || m === undefined) return '—'
  if (m < 60) return `${m} ${t('comments.reports.min')}`
  const h = Math.floor(m / 60), r = m % 60
  return h >= 24 ? `${(m / 1440).toFixed(1)} ${t('comments.reports.day')}` : `${h} ${t('comments.reports.hr')}${r ? ` ${r} ${t('comments.reports.min')}` : ''}`
}

const fmt = (n) => Number(n || 0).toLocaleString()
const usd = (n, d = 4) => `$${Number(n || 0).toFixed(d)}`

function Kpi({ label, value, hint, tone }) {
  return (
    <div className="bg-surface-2 border border-surface-3 rounded-2xl p-3.5">
      <p className="text-[11px] text-fg-subtle">{label}</p>
      <p className={`text-xl font-bold mt-0.5 tabular-nums ${tone || 'text-fg'}`}>{value}</p>
      {hint && <p className="text-[10px] text-fg-subtle mt-0.5">{hint}</p>}
    </div>
  )
}

function Card({ title, children, className = '' }) {
  return (
    <div className={`bg-surface-2 border border-surface-3 rounded-2xl p-4 ${className}`}>
      {title && <p className="text-sm font-semibold text-fg mb-3">{title}</p>}
      {children}
    </div>
  )
}

function Bars({ rows, color = 'bg-brand' }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  return (
    <div className="space-y-2">
      {rows.map(r => (
        <div key={r.label} className="flex items-center gap-2 text-xs">
          <span className="w-24 flex-shrink-0 text-fg-muted truncate">{r.label}</span>
          <div className="flex-1 h-2.5 bg-surface-3 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${r.color || color}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          <span className="w-12 text-end tabular-nums text-fg">{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  )
}

const axisProps = { stroke: COLORS.muted, tick: { fontSize: 10, fill: COLORS.muted }, tickLine: false, axisLine: false }
const tooltipProps = { contentStyle: { background: '#1f2030', border: '1px solid #33354a', borderRadius: 12, fontSize: 12 }, labelStyle: { color: '#e5e7eb' } }

export default function CommentsReports({ onOpenPost }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [tab, setTab] = useState('overview')
  const [range, setRange] = useState('7d')
  const [platform, setPlatform] = useState('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [sla, setSla] = useState(240)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const b = useMemo(() => bounds(range, customFrom, customTo), [range, customFrom, customTo])

  const load = useCallback(async () => {
    if (!b) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({ from: b.from, platform })
      if (b.to) qs.set('to', b.to)
      qs.set('sla', String(sla))
      const endpoint = tab === 'ai' ? 'ai' : tab === 'interest' ? 'funnel' : tab === 'staff' ? 'staff' : tab === 'conversion' ? 'conversion' : tab === 'posts' ? 'posts' : 'overview'
      // التحويل بالشهور (آخر ٦) مش بالفترة المختارة
      const res = await apiFetch(tab === 'conversion' ? `${API_URL}/comments/reports/conversion?months=6` : `${API_URL}/comments/reports/${endpoint}?${qs}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setData(json)
    } catch (err) { toast.error(err.message); setData(null) } finally { setLoading(false) }
  }, [b, platform, tab, sla]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setData(null); load() }, [load])

  const days = (data?.by_day || []).map(d => ({ ...d, label: String(d.day).slice(5) }))
  const hours = useMemo(() => {
    const map = new Map((data?.by_hour || []).map(h => [h.hour, h.n]))
    return Array.from({ length: 24 }, (_, h) => ({ hour: String(h).padStart(2, '0'), n: map.get(h) || 0 }))
  }, [data])

  const pill = (active) => `px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${active ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted hover:text-fg'}`

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-3 space-y-3">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {TABS.map(k => <button key={k} onClick={() => setTab(k)} className={pill(tab === k)}>{t(`comments.reports.tabs.${k}`)}</button>)}
          <button onClick={() => exportCsv(tab, data, t)} disabled={!data} className="ms-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-surface-3 text-fg-muted hover:text-fg disabled:opacity-40 flex-shrink-0"><Download size={12} />{t('comments.reports.export')}</button>
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {RANGES.map(k => <button key={k} onClick={() => setRange(k)} className={pill(range === k)}>{t(`comments.reports.ranges.${k}`)}</button>)}
          <span className="w-px bg-surface-3 flex-shrink-0" />
          {PLATFORMS.map(k => <button key={k} onClick={() => setPlatform(k)} className={pill(platform === k)}>{t(`comments.platforms.${k}`)}</button>)}
        </div>
        {range === 'custom' && (
          <div className="flex items-center gap-2 bg-surface-2 rounded-xl p-3 border border-surface-3">
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="flex-1 bg-surface-3 rounded-lg px-2.5 py-2 text-sm text-fg" />
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="flex-1 bg-surface-3 rounded-lg px-2.5 py-2 text-sm text-fg" />
          </div>
        )}

        {loading || !data ? (
          <div className="flex items-center justify-center h-40">
            {loading ? <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" /> : <p className="text-sm text-fg-subtle">{t('comments.reports.pickRange')}</p>}
          </div>
        ) : tab === 'overview' ? (<>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Kpi label={t('comments.reports.received')} value={fmt(data.received)} />
            <Kpi label={t('comments.reports.handled')} value={fmt(data.by_status?.handled)} hint={data.received ? `${Math.round(((data.by_status?.handled || 0) / data.received) * 100)}%` : null} tone="text-success" />
            <Kpi label={t('comments.reports.awaiting')} value={fmt(data.backlog?.total)} hint={t('comments.reports.awaitingHint')} tone={data.backlog?.total ? 'text-amber-500' : undefined} />
            <Kpi label={t('comments.reports.medianResponse')} value={minutesLabel(data.response?.median, t)} hint={t('comments.reports.avgHint', { v: minutesLabel(data.response?.avg, t) })} />
            <Kpi label={t('comments.reports.publicReplies')} value={fmt(data.public_replies)} />
            <Kpi label={t('comments.reports.privateReplies')} value={fmt(data.private_replies)} />
            <Kpi label={t('comments.reports.deleted')} value={fmt(data.deleted)} />
            <Kpi label={t('comments.reports.hidden')} value={fmt(data.hidden)} />
          </div>

          <Card title={t('comments.reports.perDay')}>
            {days.length === 0 ? <p className="text-xs text-fg-subtle">{t('comments.reports.noData')}</p> : (
              <div className="h-56" dir="ltr">
                <ResponsiveContainer>
                  <BarChart data={days}>
                    <CartesianGrid stroke="#33354a" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} width={32} />
                    <Tooltip {...tooltipProps} /><Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="facebook" name={t('comments.platforms.facebook')} stackId="a" fill={COLORS.facebook} />
                    <Bar dataKey="instagram" name={t('comments.platforms.instagram')} stackId="a" fill={COLORS.instagram} />
                    <Bar dataKey="youtube" name={t('comments.platforms.youtube')} stackId="a" fill={COLORS.youtube} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div className="grid lg:grid-cols-2 gap-3">
            <Card title={t('comments.reports.byHour')}>
              <div className="h-44" dir="ltr">
                <ResponsiveContainer>
                  <BarChart data={hours}>
                    <XAxis dataKey="hour" {...axisProps} interval={2} /><YAxis {...axisProps} width={28} />
                    <Tooltip {...tooltipProps} /><Bar dataKey="n" name={t('comments.reports.received')} fill={COLORS.brand} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[10px] text-fg-subtle mt-1">{t('comments.reports.cairoTime')}</p>
            </Card>
            <Card title={t('comments.reports.aging')}>
              <Bars rows={[
                { label: t('comments.reports.age.lt1h'), value: data.backlog?.lt1h || 0, color: 'bg-success' },
                { label: t('comments.reports.age.h1_6'), value: data.backlog?.h1_6 || 0, color: 'bg-success' },
                { label: t('comments.reports.age.h6_24'), value: data.backlog?.h6_24 || 0, color: 'bg-amber-500' },
                { label: t('comments.reports.age.d1_3'), value: data.backlog?.d1_3 || 0, color: 'bg-amber-500' },
                { label: t('comments.reports.age.gt3d'), value: data.backlog?.gt3d || 0, color: 'bg-danger' },
              ]} />
              <p className="text-[10px] text-fg-subtle mt-2">{t('comments.reports.unassignedCount', { n: fmt(data.backlog?.unassigned) })}</p>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <Card title={t('comments.reports.handledBy')}>
              <Bars rows={[
                { label: t('comments.reports.by.human'), value: data.handled_by?.human || 0 },
                { label: t('comments.reports.by.ai'), value: data.handled_by?.ai || 0, color: 'bg-emerald-500' },
                { label: t('comments.reports.by.external'), value: data.handled_by?.external || 0, color: 'bg-surface-3' },
              ]} />
              <p className="text-[10px] text-fg-subtle mt-2">{t('comments.reports.externalHint')}</p>
              {(data.response?.human_median != null || data.response?.ai_median != null) && (
                <p className="text-[11px] text-fg-muted mt-2">
                  {t('comments.reports.human')}: {minutesLabel(data.response?.human_median, t)} · {t('comments.reports.by.ai')}: {minutesLabel(data.response?.ai_median, t)}
                </p>
              )}
            </Card>
            <Card title={t('comments.reports.byPlatform')}>
              <Bars rows={['facebook', 'instagram', 'youtube'].map(p => ({ label: t(`comments.platforms.${p}`), value: data.by_platform?.[p] || 0, color: p === 'facebook' ? 'bg-blue-400' : p === 'instagram' ? 'bg-pink-400' : 'bg-red-500' }))} />
            </Card>
          </div>
        </>) : tab === 'conversion' ? (
          <Conversion data={data} t={t} />
        ) : tab === 'interest' ? (
          <Funnel data={data} t={t} />
        ) : tab === 'followup' ? (
          <Followup data={data} t={t} sla={sla} setSla={setSla} />
        ) : tab === 'staff' ? (<>
          <Attendance rows={data.attendance || []} t={t} />
          <Card title={t('comments.reports.tabs.staff')}>
            <SlaPicker sla={sla} setSla={setSla} t={t} />
            {(data.by_agent || []).length === 0 ? <p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.noData')}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead><tr className="text-fg-subtle text-start">
                    <th className="text-start font-medium pb-2">{t('comments.reports.agent')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.handled')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.publicReplies')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.privateReplies')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.medianResponse')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.p90')}</th>
                    <th className="font-medium pb-2">{t('comments.reports.withinSla', { v: slaLabel(sla, t) })}</th>
                  </tr></thead>
                  <tbody>
                    {data.by_agent.map(a => (
                      <tr key={a.id} className="border-t border-surface-3 text-center tabular-nums">
                        <td className="py-2 text-start text-fg font-medium">
                          {a.name}{a.role === 'ai' && <span className="ms-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 inline-flex items-center gap-0.5"><Bot size={9} />AI</span>}
                        </td>
                        <td className="py-2 text-fg">{fmt(a.handled)}</td><td className="py-2 text-fg-muted">{fmt(a.public_replies)}</td>
                        <td className="py-2 text-fg-muted">{fmt(a.private_replies)}</td><td className="py-2 text-fg-muted">{minutesLabel(a.median_minutes, t)}</td>
                        <td className="py-2 text-fg-muted">{minutesLabel(a.p90_minutes, t)}</td>
                        <td className="py-2 text-fg-muted">{a.handled ? `${Math.round((a.within_sla / a.handled) * 100)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>) : tab === 'posts' ? (
          <PostsReport data={data} t={t} onOpenPost={onOpenPost} />
        ) : (<>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Kpi label={t('comments.reports.ai.totalCost')} value={usd(data.cost_usd, 3)} tone="text-brand" hint={t('comments.reports.ai.estimate')} />
            <Kpi label={t('comments.reports.ai.costPerReply')} value={usd(data.by_status?.replied ? data.cost_usd / data.by_status.replied : 0)} hint={t('comments.reports.ai.perPosted')} />
            <Kpi label={t('comments.reports.ai.processed')} value={fmt(data.total)} />
            <Kpi label={t('comments.reports.ai.privateSent')} value={fmt(data.private_sent)} hint={t('comments.reports.ai.privateHint')} />
            <Kpi label={t('comments.reports.ai.tokens')} value={fmt((data.input_tokens || 0) + (data.output_tokens || 0))} hint={`${fmt(data.input_tokens)} / ${fmt(data.output_tokens)}`} />
          </div>
          <Card title={t('comments.reports.ai.statuses')}>
            <Bars rows={[
              { label: t('comments.ai.status.replied'), value: data.by_status?.replied || 0, color: 'bg-success' },
              { label: t('comments.ai.status.draft'), value: data.by_status?.draft || 0, color: 'bg-brand' },
              { label: t('comments.ai.status.skipped'), value: data.by_status?.skipped || 0, color: 'bg-surface-3' },
              { label: t('comments.ai.status.escalated'), value: data.by_status?.escalated || 0, color: 'bg-amber-500' },
              { label: t('comments.ai.status.failed'), value: data.by_status?.failed || 0, color: 'bg-danger' },
              { label: t('comments.ai.status.pending'), value: (data.by_status?.pending || 0) + (data.by_status?.processing || 0), color: 'bg-surface-3' },
            ]} />
          </Card>
          {data.suggestions?.total > 0 && (() => {
            const sg = data.suggestions
            const decided = sg.used + sg.edited + sg.ignored
            return (
              <Card title={t('comments.reports.ai.suggestionsTitle')}>
                <Bars rows={[
                  { label: t('comments.ai.sugUsed'), value: sg.used, color: 'bg-success' },
                  { label: t('comments.ai.sugEdited'), value: sg.edited, color: 'bg-amber-500' },
                  { label: t('comments.ai.sugIgnored'), value: sg.ignored, color: 'bg-surface-3' },
                  { label: t('comments.reports.ai.sugPending'), value: sg.shown, color: 'bg-brand' },
                ]} />
                <p className="text-[10px] text-fg-subtle mt-2">
                  {t('comments.reports.ai.suggestionsHint', { total: fmt(sg.total), pct: decided ? Math.round(((sg.used + sg.edited) / decided) * 100) : 0, cost: usd(sg.cost, 3) })}
                </p>
              </Card>
            )
          })()}
          {(data.drafts?.approved || data.drafts?.rejected || data.drafts?.pending) ? (
            <Card title={t('comments.reports.ai.draftsTitle')}>
              <Bars rows={[
                { label: t('comments.reports.ai.approvedAsIs'), value: Math.max((data.drafts.approved || 0) - (data.drafts.approved_edited || 0), 0), color: 'bg-success' },
                { label: t('comments.reports.ai.approvedEdited'), value: data.drafts.approved_edited || 0, color: 'bg-amber-500' },
                { label: t('comments.reports.ai.rejected'), value: data.drafts.rejected || 0, color: 'bg-danger' },
                { label: t('comments.reports.ai.pendingReview'), value: data.drafts.pending || 0, color: 'bg-surface-3' },
              ]} />
              <p className="text-[10px] text-fg-subtle mt-2">{t('comments.reports.ai.draftsHint')}</p>
            </Card>
          ) : null}
          <Card title={t('comments.reports.ai.perDay')}>
            {(data.by_day || []).length === 0 ? <p className="text-xs text-fg-subtle">{t('comments.reports.noData')}</p> : (
              <div className="h-56" dir="ltr">
                <ResponsiveContainer>
                  <BarChart data={(data.by_day || []).map(d => ({ ...d, label: String(d.day).slice(5) }))}>
                    <CartesianGrid stroke="#33354a" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} width={32} />
                    <Tooltip {...tooltipProps} /><Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="replied" name={t('comments.ai.status.replied')} stackId="a" fill={COLORS.ok} />
                    <Bar dataKey="draft" name={t('comments.ai.status.draft')} stackId="a" fill={COLORS.brand} />
                    <Bar dataKey="skipped" name={t('comments.ai.status.skipped')} stackId="a" fill={COLORS.muted} />
                    <Bar dataKey="escalated" name={t('comments.ai.status.escalated')} stackId="a" fill={COLORS.warn} />
                    <Bar dataKey="failed" name={t('comments.ai.status.failed')} stackId="a" fill={COLORS.bad} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
          <Card title={t('comments.reports.ai.costPerDay')}>
            {(data.by_day || []).length === 0 ? <p className="text-xs text-fg-subtle">{t('comments.reports.noData')}</p> : (
              <Bars rows={data.by_day.map(d => ({ label: String(d.day).slice(5), value: Number(d.cost) || 0 }))} />
            )}
          </Card>
          <div className="grid lg:grid-cols-2 gap-3">
            <Card title={t('comments.reports.byPlatform')}>
              {(data.by_platform || []).length === 0 ? <p className="text-xs text-fg-subtle">{t('comments.reports.noData')}</p> : (
                <div className="space-y-1.5">
                  {data.by_platform.map(p => (
                    <div key={p.platform || 'x'} className="flex items-center text-xs gap-2">
                      <span className="flex-1 text-fg">{t(`comments.platforms.${p.platform}`, { defaultValue: p.platform || '—' })}</span>
                      <span className="text-fg-muted tabular-nums">{fmt(p.replied)}/{fmt(p.n)}</span>
                      <span className="w-20 text-end text-fg tabular-nums">{usd(p.cost, 3)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title={t('comments.reports.ai.byModel')}>
              {(data.by_model || []).length === 0 ? <p className="text-xs text-fg-subtle">{t('comments.reports.noData')}</p> : (
                <div className="space-y-1.5">
                  {data.by_model.map(m => (
                    <div key={m.model} className="flex items-center text-xs gap-2">
                      <span className="flex-1 text-fg truncate" dir="ltr">{m.model}</span>
                      <span className="text-fg-muted tabular-nums">{fmt(m.n)}</span>
                      <span className="w-20 text-end text-fg tabular-nums">{usd(m.cost, 3)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
          <p className="text-[10px] text-fg-subtle">{t('comments.reports.ai.disclaimer')}</p>
        </>)}
      </div>
    </div>
  )
}


// تصدير الجدول الظاهر كـCSV (بـBOM عشان إكسل يقرا العربي صح)
function exportCsv(tab, data, t) {
  if (!data) return
  const pick = {
    overview: () => [[t('comments.reports.perDay'), 'facebook', 'instagram', 'youtube', 'total'], ...(data.by_day || []).map(d => [d.day, d.facebook, d.instagram, d.youtube, d.total])],
    conversion: () => [['month', 'contacts', 'booked', 'booked_now', 'conversion_pct'], ...(data.months || []).map(m => [m.month, m.contacts, m.booked, m.booked_now, m.contacts ? Math.round((m.booked / m.contacts) * 1000) / 10 : 0])],
    staff: () => [['name', 'role', 'handled', 'public_replies', 'private_replies', 'median_min', 'p90_min', 'within_sla'], ...(data.by_agent || []).map(a => [a.name, a.role, a.handled, a.public_replies, a.private_replies, a.median_minutes, a.p90_minutes, a.within_sla])],
    posts: () => [['post', 'platform', 'comments', 'interested', 'private_sent', 'answered_private', 'booked', 'link'], ...(data.posts || []).map(p => [p.caption, p.platform, p.comments, p.interested, p.private_sent, p.responded, p.booked, p.permalink])],
    interest: () => [['step', 'count'], ...['interested', 'public_replied', 'private_sent', 'private_by_ai', 'conversations', 'customer_replied', 'booked_now'].map(k => [k, data[k]])],
    followup: () => [['agent', 'late_comments', 'oldest'], ...(data.stale || []).map(x => [x.name || 'unassigned', x.n, x.oldest]), [], ['commenter', 'platform', 'comments', 'handled'], ...(data.repeat_authors || []).map(x => [x.name, x.platform, x.n, x.handled])],
    ai: () => [['day', 'replied', 'draft', 'skipped', 'escalated', 'failed', 'cost_usd'], ...(data.by_day || []).map(d => [d.day, d.replied, d.draft, d.skipped, d.escalated, d.failed, d.cost])],
  }[tab]
  if (!pick) return
  const esc = (v) => { const x = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x }
  const csv = '\uFEFF' + pick().map(r => r.map(esc).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = `comments-${tab}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ─── المنشورات والحجوزات + ترشيحات التمويل ────────────────────────────
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0)
// نقاط الترشيح للتمويل: الحجز أهم حاجة، بعده العميل اللي رد على الخاص (بدأ محادثة فعلًا)، بعده الاهتمام.
// يوتيوب مفيهوش خاص، فبيتقاس بالاهتمام والتعليقات بس
function fundScore(p) {
  if (p.platform === 'youtube') return p.interested * 2 + p.comments * 0.5
  return p.booked * 25 + p.responded * 3 + p.interested + p.comments * 0.1
}
function fundReason(p, t) {
  if (p.booked > 0) return t('comments.reports.pr.whyBooked', { n: p.booked })
  if (p.platform !== 'youtube' && p.responded >= 5 && pctOf(p.responded, p.private_sent) >= 30) return t('comments.reports.pr.whyRate', { n: p.responded, pct: pctOf(p.responded, p.private_sent) })
  if (p.responded >= 5) return t('comments.reports.pr.whyResponded', { n: p.responded })
  return t('comments.reports.pr.whyInterest', { n: p.interested, c: p.comments })
}

function PostsReport({ data, t, onOpenPost }) {
  const [sort, setSort] = useState('booked')
  const posts = data?.posts || []
  const pv = data?.private || {}
  const recs = useMemo(() => ['facebook', 'instagram', 'youtube'].map(pf => ({
    platform: pf,
    items: posts.filter(p => p.platform === pf && p.comments >= 10).sort((a, b) => fundScore(b) - fundScore(a)).slice(0, 3)
  })), [posts])
  const sorted = useMemo(() => {
    const key = {
      booked: (p) => p.booked * 1e6 + p.responded * 1e3 + p.comments,
      responded: (p) => p.responded * 1e3 + p.comments,
      rate: (p) => (p.private_sent >= 10 ? pctOf(p.responded, p.private_sent) : -1) * 1e3 + p.responded,
      comments: (p) => p.comments
    }[sort]
    return [...posts].sort((a, b) => key(b) - key(a))
  }, [posts, sort])
  const variants = pv.by_variant || []

  return (<>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <Kpi label={t('comments.reports.pr.privateSent')} value={fmt(pv.sent)} hint={t('comments.reports.pr.privateSentHint')} />
      <Kpi label={t('comments.reports.pr.responded')} value={fmt(pv.responded)} tone="text-brand" hint={t('comments.reports.pr.rateHint', { pct: pctOf(pv.responded, pv.sent) })} />
      <Kpi label={t('comments.reports.pr.booked')} value={fmt(pv.booked)} tone="text-success" hint={t('comments.reports.pr.bookedRate', { pct: pctOf(pv.booked, pv.responded) })} />
      <Kpi label={t('comments.reports.pr.posts')} value={fmt(posts.length)} />
    </div>
    {pv.responded > 20 && pv.booked <= Math.max(1, pv.responded * 0.01) && (
      <p className="text-[11px] text-amber-500 bg-amber-500/10 rounded-xl px-3 py-2">{t('comments.reports.pr.lowBookedWarn')}</p>
    )}

    {/* تجربة A/B للرسالة الخاصة */}
    <Card title={t('comments.reports.pr.abTitle')}>
      {variants.length <= 1 && !variants.some(v => v.variant === 'B') ? (
        <p className="text-xs text-fg-subtle">{t('comments.reports.pr.abEmpty')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {variants.map(v => (
            <div key={v.variant} className="bg-surface rounded-xl p-3">
              <p className="text-xs font-semibold text-fg">{t('comments.reports.pr.variant', { v: v.variant })}</p>
              <p className="text-xl font-bold tabular-nums text-brand mt-1">{pctOf(v.responded, v.sent)}%</p>
              <p className="text-[10px] text-fg-subtle">{t('comments.reports.pr.variantLine', { sent: fmt(v.sent), r: fmt(v.responded), b: fmt(v.booked) })}</p>
            </div>
          ))}
        </div>
      )}
      {(pv.by_platform || []).length > 0 && (
        <p className="text-[11px] text-fg-subtle mt-2.5">{(pv.by_platform || []).map(x => `${t(`comments.platforms.${x.platform}`)}: ${pctOf(x.responded, x.sent)}% (${fmt(x.responded)}/${fmt(x.sent)})`).join(' · ')}</p>
      )}
    </Card>

    {/* ترشيحات التمويل */}
    <Card title={t('comments.reports.pr.recsTitle')}>
      <p className="text-[11px] text-fg-subtle -mt-1 mb-3">{t('comments.reports.pr.recsHint')}</p>
      <div className="space-y-3">
        {recs.map(r => (
          <div key={r.platform}>
            <p className="text-xs font-semibold text-fg mb-1.5">{t(`comments.platforms.${r.platform}`)}</p>
            {r.items.length === 0 ? <p className="text-[11px] text-fg-subtle">{t('comments.reports.pr.recsNone')}</p> : (
              <div className="space-y-1.5">
                {r.items.map((p, i) => (
                  <div key={p.post_id} className="flex items-center gap-2.5 bg-surface rounded-xl p-2">
                    <span className="w-5 h-5 rounded-full bg-brand/15 text-brand text-[11px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                    {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" className="w-10 h-10 rounded-lg object-cover bg-surface-3 flex-shrink-0" onError={e => { e.target.style.display = 'none' }} />}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-fg line-clamp-1">{p.caption || t('comments.untitledPost')}</p>
                      <p className="text-[10px] text-success mt-0.5">{fundReason(p, t)}</p>
                    </div>
                    {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="text-fg-subtle hover:text-fg flex-shrink-0"><ExternalLink size={13} /></a>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>

    {/* كل المنشورات */}
    <Card>
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <p className="text-sm font-semibold text-fg me-auto">{t('comments.reports.pr.allTitle')}</p>
        {['booked', 'responded', 'rate', 'comments'].map(k => (
          <button key={k} onClick={() => setSort(k)} className={`px-2.5 py-1 rounded-full text-[11px] ${sort === k ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted'}`}>{t(`comments.reports.pr.sort.${k}`)}</button>
        ))}
      </div>
      {sorted.length === 0 ? <p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.noData')}</p> : (
        <div className="space-y-1.5">
          {sorted.map(p => (
            <div key={p.post_id} onClick={() => onOpenPost?.(p)} role="button" tabIndex={0}
              className="flex items-center gap-2.5 bg-surface rounded-xl p-2 hover:bg-surface-3 cursor-pointer">
              {p.thumbnail && <img src={p.thumbnail} alt="" loading="lazy" className="w-11 h-11 rounded-lg object-cover bg-surface-3 flex-shrink-0" onError={e => { e.target.style.display = 'none' }} />}
              <div className="flex-1 min-w-0">
                <p className="text-xs text-fg line-clamp-1">{p.caption || t('comments.untitledPost')}</p>
                <p className="text-[10px] text-fg-subtle mt-0.5 tabular-nums">
                  {t(`comments.platforms.${p.platform}`)} · {t('comments.reports.pr.line', { c: fmt(p.comments), i: fmt(p.interested), s: fmt(p.private_sent), r: fmt(p.responded) })}
                  {p.private_sent >= 10 && ` (${pctOf(p.responded, p.private_sent)}%)`}
                </p>
              </div>
              <div className="text-end flex-shrink-0">
                <p className={`text-sm font-bold tabular-nums ${p.booked ? 'text-success' : 'text-fg-subtle'}`}>{fmt(p.booked)}</p>
                <p className="text-[9px] text-fg-subtle">{t('comments.reports.pr.bookedShort')}</p>
              </div>
              {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="text-fg-subtle hover:text-fg flex-shrink-0"><ExternalLink size={12} /></a>}
            </div>
          ))}
        </div>
      )}
    </Card>
  </>)
}

// ─── من الكومنتات ← حجز ───────────────────────────────────────────────
function Conversion({ data, t }) {
  const months = data?.months || []
  const cur = months[0]
  const pct = (m) => (m?.contacts ? `${Math.round((m.booked / m.contacts) * 1000) / 10}%` : '—')
  const monthLabel = (d) => { try { return new Date(d).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) } catch { return d } }
  if (!data?.tag_id) return <Card><p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.conv.noTag')}</p></Card>
  return (<>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <Kpi label={t('comments.reports.conv.contacts', { m: cur ? monthLabel(cur.month) : '' })} value={fmt(cur?.contacts)} />
      <Kpi label={t('comments.reports.conv.booked')} value={fmt(cur?.booked)} tone="text-success" />
      <Kpi label={t('comments.reports.conv.rate')} value={pct(cur)} />
      <Kpi label={t('comments.reports.conv.bookedNow')} value={fmt(cur?.booked_now)} hint={t('comments.reports.conv.bookedNowHint')} />
    </div>
    <Card title={t('comments.reports.conv.byMonth')}>
      {!months.length ? <p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.noData')}</p> : (
        <table className="w-full text-xs">
          <thead><tr className="text-fg-subtle">
            <th className="text-start font-medium pb-2">{t('comments.reports.conv.month')}</th>
            <th className="font-medium pb-2">{t('comments.reports.conv.contactsCol')}</th>
            <th className="font-medium pb-2">{t('comments.reports.conv.booked')}</th>
            <th className="font-medium pb-2">{t('comments.reports.conv.rate')}</th>
          </tr></thead>
          <tbody>{months.map(m => (
            <tr key={m.month} className="border-t border-surface-3 text-center tabular-nums">
              <td className="py-2 text-start text-fg">{monthLabel(m.month)}</td>
              <td className="py-2 text-fg">{fmt(m.contacts)}</td>
              <td className="py-2 text-success">{fmt(m.booked)}</td>
              <td className="py-2 text-fg-muted">{pct(m)}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <p className="text-[10px] text-fg-subtle mt-2 leading-relaxed">{t('comments.reports.conv.hint')}</p>
    </Card>
    <Card title={t('comments.reports.conv.stages')}>
      <Bars rows={(data.stages || []).map(s => ({ label: s.name, value: s.n, color: s.name === 'تم الحجز' ? 'bg-success' : undefined }))} />
    </Card>
  </>)
}

// ─── حضور فريق التعليقات (من نبضات الحضور) ──────────────────────────────
function Attendance({ rows, t }) {
  const hrs = (m) => (m >= 60 ? `${Math.floor(m / 60)} ${t('comments.reports.hr')}${m % 60 ? ` ${m % 60} ${t('comments.reports.min')}` : ''}` : `${m} ${t('comments.reports.min')}`)
  return (
    <Card title={t('comments.reports.att.title')}>
      {!rows.length ? <p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.noData')}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-fg-subtle">
              <th className="text-start font-medium pb-2">{t('comments.reports.agent')}</th>
              <th className="font-medium pb-2">{t('comments.reports.att.active')}</th>
              <th className="font-medium pb-2">{t('comments.reports.att.days')}</th>
              <th className="font-medium pb-2">{t('comments.reports.att.lastSeen')}</th>
              <th className="font-medium pb-2">{t('comments.reports.att.pending')}</th>
            </tr></thead>
            <tbody>{rows.map(a => (
              <tr key={a.id} className="border-t border-surface-3 text-center tabular-nums">
                <td className="py-2 text-start text-fg font-medium">{a.name}</td>
                <td className="py-2 text-fg">{hrs(a.active_minutes || 0)}</td>
                <td className="py-2 text-fg-muted">{fmt(a.days)}</td>
                <td className="py-2 text-fg-muted">{a.last_seen ? localeFormatDateTime(a.last_seen) : '—'}</td>
                <td className={`py-2 ${a.pending ? 'text-amber-500' : 'text-fg-muted'}`}>{fmt(a.pending)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="text-[10px] text-fg-subtle mt-2 leading-relaxed">{t('comments.reports.att.hint')}</p>
    </Card>
  )
}

function slaLabel(minutes, t) {
  return minutes >= 1440 ? `${minutes / 1440} ${t('comments.reports.day')}` : minutes >= 60 ? `${minutes / 60} ${t('comments.reports.hr')}` : `${minutes} ${t('comments.reports.min')}`
}

// مهلة الرد المقبولة — بتتحكم في "الردود خلال المهلة" وفي "التعليقات المتأخرة"
function SlaPicker({ sla, setSla, t }) {
  return (
    <div className="flex items-center gap-2 mb-3 flex-wrap">
      <span className="text-[11px] text-fg-subtle">{t('comments.reports.slaLabel')}</span>
      {SLAS.map(m => (
        <button key={m} onClick={() => setSla(m)}
          className={`px-2.5 py-1 rounded-full text-[11px] ${sla === m ? 'bg-brand/20 text-brand font-semibold' : 'bg-surface-3 text-fg-subtle'}`}>{slaLabel(m, t)}</button>
      ))}
    </div>
  )
}

// قمع المهتمين: من كتب كلمة اهتمام ← اتردّ عليه ← اتفتحت معاه محادثة ← رد ← حجز. الكلمات من إعدادات الوكيل
function Funnel({ data, t }) {
  const steps = [
    { key: 'interested', value: data.interested || 0 },
    { key: 'public_replied', value: data.public_replied || 0 },
    { key: 'private_sent', value: data.private_sent || 0 },
    { key: 'conversations', value: data.conversations || 0 },
    { key: 'customer_replied', value: data.customer_replied || 0 },
    { key: 'booked_now', value: data.booked_now || 0 },
  ]
  const top = Math.max(1, steps[0].value)
  return (
    <div className="space-y-3">
      <Card title={t('comments.reports.funnel.title')}>
        <p className="text-[11px] text-fg-subtle -mt-1 mb-3 leading-relaxed">{t('comments.reports.funnel.hint')}</p>
        {steps[0].value === 0 ? <p className="text-xs text-fg-subtle py-4 text-center">{t('comments.reports.noData')}</p> : (
          <div className="space-y-2.5">
            {steps.map((st, i) => (
              <div key={st.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-fg">{t(`comments.reports.funnel.${st.key}`)}</span>
                  <span className="tabular-nums text-fg">
                    {fmt(st.value)}
                    <span className="text-fg-subtle ms-1.5">{Math.round((st.value / top) * 100)}%</span>
                    {i > 0 && steps[i - 1].value > 0 && <span className="text-fg-subtle ms-1.5">({t('comments.reports.funnel.ofPrev', { p: Math.round((st.value / steps[i - 1].value) * 100) })})</span>}
                  </span>
                </div>
                <div className="h-2.5 bg-surface-3 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(st.value / top) * 100}%`, opacity: 1 - i * 0.12 }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      {steps[0].value > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <Kpi label={t('comments.reports.funnel.byAi')} value={fmt(data.private_by_ai)} hint={t('comments.reports.funnel.byAiHint')} />
          <Kpi label={t('comments.reports.funnel.missed')} value={fmt(Math.max(steps[0].value - steps[1].value, 0))} hint={t('comments.reports.funnel.missedHint')} tone="text-amber-500" />
        </div>
      )}
      <p className="text-[10px] text-fg-subtle">{t('comments.reports.funnel.note')}</p>
    </div>
  )
}

// المتابعة: الالتزام بمهلة الرد + التعليقات المتأخرة لكل موظف + المتفاعلين المتكررين
function Followup({ data, t, sla, setSla }) {
  const r = data.response || {}
  const stale = data.stale || []
  const repeat = data.repeat_authors || []
  const staleTotal = stale.reduce((s, x) => s + x.n, 0)
  return (
    <div className="space-y-3">
      <SlaPicker sla={sla} setSla={setSla} t={t} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi label={t('comments.reports.withinSla', { v: slaLabel(sla, t) })} value={r.n ? `${Math.round(((r.within_sla || 0) / r.n) * 100)}%` : '—'} hint={r.n ? `${fmt(r.within_sla)} / ${fmt(r.n)}` : null} tone="text-success" />
        <Kpi label={t('comments.reports.p90')} value={minutesLabel(r.p90, t)} hint={t('comments.reports.p90Hint')} />
        <Kpi label={t('comments.reports.medianResponse')} value={minutesLabel(r.median, t)} />
        <Kpi label={t('comments.reports.lateNow')} value={fmt(staleTotal)} hint={t('comments.reports.lateHint', { v: slaLabel(sla, t) })} tone={staleTotal ? 'text-amber-500' : undefined} />
      </div>

      <Card title={t('comments.reports.lateByAgent')}>
        {stale.length === 0 ? <p className="text-xs text-fg-subtle py-3 text-center">{t('comments.reports.noneLate')}</p> : (
          <div className="space-y-1.5">
            {stale.map(x => (
              <div key={x.agent_id || 'none'} className="flex items-center text-xs gap-2">
                <span className={`flex-1 ${x.name ? 'text-fg' : 'text-amber-500'}`}>{x.name || t('comments.unassignedBadge')}</span>
                <span className="text-fg-subtle">{t('comments.reports.oldestAt', { d: localeFormatDateTime(x.oldest) })}</span>
                <span className="w-14 text-end tabular-nums text-fg font-semibold">{fmt(x.n)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title={t('comments.reports.repeatTitle')}>
        <p className="text-[11px] text-fg-subtle -mt-1 mb-2">{t('comments.reports.repeatHint')}</p>
        {repeat.length === 0 ? <p className="text-xs text-fg-subtle py-3 text-center">{t('comments.reports.noData')}</p> : (
          <div className="space-y-1.5">
            {repeat.map((x, i) => (
              <div key={`${x.platform}-${x.name}-${i}`} className="flex items-center text-xs gap-2">
                <span className="flex-1 min-w-0 text-fg truncate">{x.name || t('comments.unknownAuthor')}</span>
                <span className="text-fg-subtle">{t(`comments.platforms.${x.platform}`, { defaultValue: x.platform })}</span>
                <span className="text-fg-subtle tabular-nums">{t('comments.reports.handledN', { n: x.handled })}</span>
                <span className="w-10 text-end tabular-nums text-fg font-semibold">{fmt(x.n)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

// متابعة الاستهلاك: صرف الشهر حسب الخدمة والموظف وآخر العمليات. الأدمن يشوف الكل، ومدير المحتوى فريقه
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RankBars } from '../performance/Charts'
import { dateTime, num } from '../contentUtils'
import { Card, Meter, money } from './parts'

const thisMonth = () => new Date().toISOString().slice(0, 7)

export default function UsageView({ load, language }) {
  const { t } = useTranslation()
  const [month, setMonth] = useState(thisMonth)
  const [state, setState] = useState({ data: null, error: null })
  const fetchIt = useCallback(() => load(month).then(data => setState({ data, error: null }), err => setState({ data: null, error: err.message })), [month])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setState({ data: null, error: null }); fetchIt() }, [fetchIt])
  const { data, error } = state
  const service = (key) => t(`content.settings.services.${key}`)
  const who = (m) => (m.role === 'auto' ? t('content.settings.usage.auto') : m.name || t('content.unknownUser'))

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-bold">{t('content.settings.usage.month')}
            <input type="month" value={month} max={thisMonth()} onChange={e => e.target.value && setMonth(e.target.value)} className="rounded-lg border border-surface-3 bg-surface px-2 py-1.5 text-xs text-fg" />
          </label>
          {data && <p className="ms-auto text-xs text-fg-muted">{t('content.settings.usage.operations', { value: num(data.operations, language) })}</p>}
        </div>
        {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}
        {!data && !error && <p className="py-4 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
        {data && <p className="text-3xl font-extrabold"><bdi>{money(data.total_usd, language)}</bdi></p>}
        {data && Object.keys(data.caps).length > 0 && (
          <div className="space-y-2">{Object.entries(data.caps).map(([key, c]) => <Meter key={key} label={t(`content.settings.caps.${key}`)} spent={c.spent_usd} cap={c.cap_usd} language={language} />)}</div>
        )}
        <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.settings.usage.estimate')}</p>
      </Card>

      {data && (
        <>
          <Card title={t('content.settings.usage.byMember')}>
            {data.members.length === 0 ? <p className="text-xs text-fg-subtle">{t('content.settings.usage.nothing')}</p> : (
              <ul className="space-y-2">
                {data.members.map(m => (
                  <li key={m.id} className="rounded-xl bg-surface px-3 py-2">
                    <p className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="min-w-0 truncate font-bold"><bdi>{who(m)}</bdi>{m.role === 'admin' && <span className="ms-1 text-[10px] font-semibold text-fg-subtle">{t('content.settings.usage.admin')}</span>}{m.suspended && <span className="ms-1 text-[10px] font-semibold text-danger">{t('content.settings.team.suspended')}</span>}</span>
                      <span className="shrink-0 font-extrabold tabular-nums">{money(m.cost_usd, language)}</span>
                    </p>
                    {m.cap_usd !== null && <div className="mt-1"><Meter label={t('content.settings.usage.personal')} spent={m.cost_usd} cap={m.cap_usd} language={language} /></div>}
                    <p className="mt-0.5 text-[10px] leading-relaxed text-fg-subtle">
                      {t('content.settings.usage.operations', { value: num(m.count, language) })}
                      {Object.entries(m.by_service).sort((a, b) => b[1] - a[1]).map(([key, cost]) => <span key={key}> · {service(key)} {money(cost, language)}</span>)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {data.services.length > 0 && (
            <Card title={t('content.settings.usage.byService')}>
              <RankBars rows={data.services.map(s => ({ key: s.service, label: service(s.service), value: s.cost_usd, detail: `${t('content.settings.usage.operations', { value: num(s.count, language) })}${s.failed ? ` · ${t('content.settings.usage.failed', { value: num(s.failed, language) })}` : ''}` }))} format={(v) => money(v, language)} />
            </Card>
          )}
          {data.recent.length > 0 && (
            <Card title={t('content.settings.usage.recent')}>
              <ul className="divide-y divide-surface-3">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-2 py-1.5 text-[11px]">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold"><bdi>{r.auto ? t('content.settings.usage.auto') : r.name || t('content.unknownUser')}</bdi> · {service(r.service)}{!r.ok && <span className="text-danger"> · {t('content.settings.usage.didNotFinish')}</span>}</span>
                      <span className="text-[10px] text-fg-subtle">{dateTime(r.at, language)}</span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{money(r.cost_usd, language)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

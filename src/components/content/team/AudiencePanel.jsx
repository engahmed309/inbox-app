// محلل الجمهور: أعداد مجمّعة بالكود — الناس بتسأل عن إيه، من التعليقات والرسايل
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RankBars } from '../performance/Charts'
import { num } from '../contentUtils'

const MARKETS = ['gulf', 'maghreb', 'egypt', 'other', 'unknown']

export default function AudiencePanel({ team, language }) {
  const { t } = useTranslation()
  const [days, setDays] = useState(28)
  const [market, setMarket] = useState('all')
  const [state, setState] = useState({ days: null, data: null, error: null, off: false })

  useEffect(() => {
    let alive = true
    team.audience(days).then(
      data => alive && setState({ days, data, error: null, off: false }),
      err => alive && setState({ days, data: null, error: err.status === 404 ? null : err.message, off: err.status === 404 })
    )
    return () => { alive = false }
  }, [days])                                                       // eslint-disable-line react-hooks/exhaustive-deps

  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.team.audienceOff')}</p>
  const data = state.days === days ? state.data : null
  const percent = (v) => new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { style: 'percent', maximumFractionDigits: 0 }).format(v)
  const label = (key) => (key.startsWith('topic_') ? t('content.team.about', { topic: t(`content.perf.group.topics.${key.slice(6)}`) }) : t(`content.team.theme.${key}`))
  const rows = (section) => section.themes.map(theme => ({
    key: theme.key, label: label(theme.key), value: theme.share,
    detail: [t('content.team.times', { value: num(theme.count, language) }), theme.previous_share != null && t('content.team.before', { value: percent(theme.previous_share) })].filter(Boolean).join(' · ')
  }))
  const card = (title, section) => (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <h3 className="text-sm font-bold">{title}</h3>
      <p className="mb-3 text-[11px] text-fg-muted">{t('content.team.outOf', { value: num(section.total, language) })}</p>
      {section.themes.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.perf.noData')}</p> : <RankBars rows={rows(section)} format={percent} />}
    </section>
  )

  return (
    <div className="space-y-3">
      <p className="rounded-2xl border border-surface-3 bg-surface-2 px-4 py-3 text-[11px] leading-relaxed text-fg-muted">{t('content.team.audienceIntro')}</p>
      <div className="grid w-fit grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.perf.period')}>
        {[7, 28].map(value => <button key={value} onClick={() => setDays(value)} aria-pressed={days === value} className={`rounded-lg px-4 py-1.5 text-[11px] font-bold ${days === value ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>{t('content.perf.days', { count: value, value: num(value, language) })}</button>)}
      </div>
      {state.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{state.error}</p>}
      {!data && !state.error && <p className="py-6 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {data && (
        <>
          {data.complete_days < data.days && <p className="rounded-2xl bg-warning/15 px-4 py-2.5 text-xs font-semibold text-warning">{t('content.team.filling', { done: num(data.complete_days, language), all: num(data.days, language) })}</p>}
          <div className="grid gap-3 lg:grid-cols-2">
            {card(t('content.team.commentsTitle'), data.comments)}
            <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
              <h3 className="text-sm font-bold">{t('content.team.messagesTitle')}</h3>
              <div className="my-2 flex flex-wrap gap-1.5" role="group" aria-label={t('content.team.marketLabel')}>
                {['all', ...MARKETS].map(m => <button key={m} type="button" onClick={() => setMarket(m)} aria-pressed={market === m} className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${market === m ? 'border-brand bg-brand text-white' : 'border-surface-3 text-fg-muted'}`}>{t(`content.team.market.${m}`)}</button>)}
              </div>
              {(() => {
                const section = market === 'all' ? data.messages : data.by_market[market]
                return (
                  <>
                    <p className="mb-3 text-[11px] text-fg-muted">{t('content.team.outOfChats', { value: num(section.total, language) })}{market === 'all' && data.from_ads > 0 ? ` · ${t('content.team.fromAds', { value: num(data.from_ads, language) })}` : ''}</p>
                    {section.themes.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.perf.noData')}</p> : <RankBars rows={rows(section)} format={percent} />}
                  </>
                )
              })()}
            </section>
          </div>
          <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.team.audienceNote')}</p>
        </>
      )}
    </div>
  )
}

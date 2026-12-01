// «القواعد شغالة ولا لأ؟»: كل قاعدة من معمل الهوك، ونسبة التخطي للي اتبعها مقابل اللي ماتبعهاش
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Scale, LoaderCircle, CircleCheck, CircleAlert, Hourglass, CircleMinus, ExternalLink } from 'lucide-react'
import { useContentAccess } from '../access'
import { dayTitle, num } from '../contentUtils'
import Help from '../help/Help'

// الحكم بأيقونة وكلام مش باللون لوحده
const VERDICT = { helps: [CircleCheck, 'bg-success/15 text-success'], hurts: [CircleAlert, 'bg-danger/15 text-danger'], unclear: [CircleMinus, 'bg-surface-3 text-fg-muted'], early: [Hourglass, 'bg-warning/15 text-warning'] }
const MARK = { yes: '✓', no: '✗', na: '—' }

export default function RuleScorePanel({ api, language }) {
  const { t } = useTranslation()
  const access = useContentAccess()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [off, setOff] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api.board().then(d => { setData(d); setError(null) }, err => { if (err.status === 404) setOff(true); else setError(err.message) }), [api])
  useEffect(() => { load() }, [load])
  const running = !!data?.progress?.running
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 5000)
    return () => clearInterval(id)
  }, [running, load])

  if (off) return null
  const act = async (work) => {
    setBusy(true); setError(null)
    try { await work(); await load() } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const pct = (v) => (v === null || v === undefined ? '—' : `${num(Math.round(v * 1000) / 10, language)}%`)
  const points = (v) => num(Math.round(Math.abs(v) * 1000) / 10, language)
  const money = (v) => `⁦${num(v, language)}$⁩`
  // الزراير بتستهدف اللي بيدخل في الحساب، ولما يخلصوا بتبقى على الباقي
  const counting = data?.progress?.counting_pending || 0
  const target = counting || data?.progress?.pending || 0
  const targetCost = counting ? data?.cost?.counting_estimate_usd : data?.cost?.pending_estimate_usd
  const runAll = () => {
    if (window.confirm(t('content.rules.confirmAll', { value: num(target, language), cost: money(targetCost) }))) act(() => api.run(target))
  }
  const adopt = () => act(() => api.adopt())
  const button = 'rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50'

  return (
    <section className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <header>
        <h2 className="flex items-center gap-2 text-sm font-extrabold"><Scale size={16} className="text-brand" />{t('content.rules.title')}<Help id="rules" /></h2>
        <p className="mt-1 text-[11px] leading-relaxed text-fg-muted">{t('content.rules.intro')}</p>
      </header>
      {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">{error}</p>}
      {!data && !error && <p className="py-4 text-center text-xs text-fg-subtle">{t('content.loading')}</p>}

      {data && !data.set && (
        <div className="space-y-2 rounded-2xl border border-dashed border-surface-3 p-4 text-center">
          <p className="text-xs text-fg-muted">{t(data.lab?.rules ? 'content.rules.notAdopted' : 'content.rules.noLab')}</p>
          {data.lab?.rules > 0 && (access.manage
            ? <button type="button" onClick={adopt} disabled={busy} className={`${button} bg-brand text-white`}>{t('content.rules.adopt', { value: num(data.lab.rules, language) })}</button>
            : <p className="text-[11px] text-fg-subtle">{t('content.rules.managerOnly')}</p>)}
        </div>
      )}

      {data?.set && (
        <>
          {data.newer_lab && access.manage && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand/40 bg-brand/10 px-3 py-2">
              <p className="min-w-0 flex-1 text-[11px] font-semibold">{t('content.rules.newer')}</p>
              <button type="button" onClick={() => { if (window.confirm(t('content.rules.confirmNewer'))) adopt() }} disabled={busy || running} className={`${button} bg-brand text-white`}>{t('content.rules.useNewer')}</button>
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-surface-3 bg-surface p-3">
            <p className="flex items-baseline justify-between gap-2 text-xs font-bold">
              <span>{t('content.rules.progress', { done: num(data.progress.tagged, language), all: num(data.progress.reels, language) })}</span>
              <span className="text-[10px] font-semibold text-fg-subtle">{t('content.rules.spend', { used: money(data.month_cost_usd), cap: money(data.month_cap_usd) })}</span>
            </p>
            <div className="h-2 overflow-hidden rounded bg-surface-3"><div className="h-full rounded bg-brand" style={{ width: `${data.progress.reels ? (data.progress.tagged / data.progress.reels) * 100 : 0}%` }} /></div>
            <p className="text-[11px] text-fg-muted">{t('content.rules.counting', { done: num(data.progress.counting_tagged, language), all: num(data.progress.counting, language) })}</p>
            {!data.switched_on && <p className="text-[11px] font-semibold text-warning">{t('content.rules.switchedOff')}</p>}
            {data.progress.last_error && <p className="text-[11px] font-semibold text-danger" dir="auto">{data.progress.last_error}</p>}
            {data.progress.failed > 0 && <p className="text-[11px] text-fg-muted">{t('content.rules.failed', { value: num(data.progress.failed, language) })}</p>}
            {running ? (
              <p className="flex items-center gap-2 text-xs font-semibold">
                <LoaderCircle size={14} className="animate-spin text-brand" /><span className="flex-1">{t('content.rules.running', { value: num(data.progress.left_in_job, language) })}</span>
                {access.manage && <button type="button" onClick={() => act(() => api.stop())} disabled={busy} className={`${button} border border-surface-3`}>{t('content.rules.stop')}</button>}
              </p>
            ) : access.manage && data.progress.pending > 0 && (
              <div className="flex flex-wrap gap-2">
                {target > 20 && <button type="button" onClick={() => act(() => api.run(20))} disabled={busy || !data.switched_on} className={`${button} flex-1 bg-brand text-white`}>{t('content.rules.run20', { cost: money(Math.round(20 * data.cost.per_video_usd * 100) / 100) })}</button>}
                <button type="button" onClick={runAll} disabled={busy || !data.switched_on} className={`${button} flex-1 border border-brand text-brand`}>{t(counting ? 'content.rules.runCounting' : 'content.rules.runAll', { value: num(target, language), cost: money(targetCost) })}</button>
              </div>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.rules.basis', { measured: num(data.score.measured, language), usual: pct(data.score.usual), excluded: num(data.score.excluded, language), min: num(data.score.min_group, language) })}</p>

          <ol className="space-y-2">
            {data.score.rules.map((r) => {
              const [Icon, tone] = VERDICT[r.verdict]
              const scale = Math.max(r.yes.skip || 0, r.no.skip || 0, 0.01)
              return (
                <li key={r.key} className="space-y-2 rounded-2xl border border-surface-3 bg-surface p-3">
                  <p className="flex flex-wrap items-center gap-2">
                    <bdi dir="ltr" className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-bold">{r.key.toUpperCase()}</bdi>
                    <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${tone}`}><Icon size={11} />{t(`content.rules.verdict.${r.verdict}`)}</span>
                  </p>
                  <p className="text-xs font-semibold leading-relaxed" dir="auto">{r.rule}</p>
                  {[['yes', r.yes], ['no', r.no]].map(([side, group]) => (
                    <div key={side}>
                      <p className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span>{t(`content.rules.side.${side}`, { value: num(group.n, language) })}</span>
                        <b className="tabular-nums">{pct(group.skip)}</b>
                      </p>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-surface-3"><div className={`h-full rounded ${side === 'yes' ? 'bg-brand' : 'bg-fg-subtle'}`} style={{ width: `${group.skip === null ? 0 : (group.skip / scale) * 100}%` }} /></div>
                    </div>
                  ))}
                  <p className="text-[10px] leading-relaxed text-fg-muted">
                    {r.verdict === 'early'
                      ? t('content.rules.need', { min: num(data.score.min_group, language) })
                      : Math.round(Math.abs(r.diff) * 1000) === 0 ? t('content.rules.same') : `${t(r.diff < 0 ? 'content.rules.lower' : 'content.rules.higher', { value: points(r.diff) })}${r.verdict === 'unclear' ? ` ${t('content.rules.maybeChance')}` : ''}`}
                    {r.na > 0 ? ` · ${t('content.rules.na', { value: num(r.na, language) })}` : ''}
                    {` · ${t('content.rules.forward', { yes: num(r.forward.yes, language), no: num(r.forward.no, language) })}`}
                    {r.forward.verdict !== 'early' ? ` — ${t(`content.rules.verdict.${r.forward.verdict}`)}` : ''}
                  </p>
                </li>
              )
            })}
          </ol>
          <p className="rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-fg-muted">{t('content.rules.caution')}</p>

          {data.recent.length > 0 && (
            <details className="rounded-2xl border border-surface-3 bg-surface p-3">
              <summary className="cursor-pointer text-xs font-extrabold">{t('content.rules.recent')}</summary>
              <ul className="mt-2 space-y-2">
                {data.recent.map((v, i) => (
                  <li key={i} className="border-t border-surface-3 pt-2 text-[11px] leading-relaxed">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className="text-fg-subtle">{dayTitle(v.published_at.slice(0, 10), language)}</span>
                      <b>{t('content.perf.metric.skip_rate')} {pct(v.skip_rate)}</b>
                      {v.permalink && <a href={v.permalink} target="_blank" rel="noopener noreferrer" aria-label={t('content.board.openPost')} className="text-brand"><ExternalLink size={11} /></a>}
                    </p>
                    <p className="line-clamp-2 text-fg-muted" dir="auto">{v.on_screen || v.caption}</p>
                    <p className="mt-0.5 flex flex-wrap gap-1">{Object.entries(v.tags).map(([key, value]) => <bdi key={key} dir="ltr" className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${value === 'yes' ? 'bg-brand/15 text-brand' : 'bg-surface-3 text-fg-muted'}`}>{key.toUpperCase()} {MARK[value]}</bdi>)}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}

// وقت الجدولة: درجة الهوك من آخر مراجعة للفيديو، وتحذيرات مدير النشر لكل ميعاد
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoaderCircle, ShieldAlert, TriangleAlert, Clapperboard } from 'lucide-react'
import { VerdictBadge } from './reviewer/VerdictBadge'
import { platformOf } from './platforms'
import { num } from './contentUtils'

export function HookHint({ videoId, reviewer, language, onReview }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ id: null, data: null, off: false, error: null })
  const load = useCallback(() => reviewer.latest(videoId).then(
    data => setState({ id: videoId, data, off: false, error: null }),
    err => setState({ id: videoId, data: null, off: err.status === 404, error: err.status === 404 ? null : err.message })
  ), [videoId])                                                    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  const data = state.id === videoId ? state.data : null
  useEffect(() => {
    if (!data?.pending) return
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load() }, 5000)
    return () => clearInterval(timer)
  }, [data?.pending, load])

  // شاشة الجدولة محتاجة تعرف لو المراجع قال «محتاج الدكتور» علشان تحذّر في التأكيد
  const reported = data?.review || null
  useEffect(() => { onReview?.(reported) }, [reported?.id, reported?.doctor_required])        // eslint-disable-line react-hooks/exhaustive-deps

  if (state.off || (!data && !state.error)) return null
  const review = data?.review
  const start = async () => {
    try { await reviewer.create({ drive_file_id: videoId }); await load() } catch (err) { setState(s => ({ ...s, error: err.message })) }
  }
  return (
    <div className={`mt-2 rounded-xl border px-3 py-2 text-[11px] ${review && (review.hook_score < 6 || review.doctor_required) ? 'border-warning/60 bg-warning/10' : 'border-surface-3 bg-surface'}`}>
      {review ? (
        <p className="flex flex-wrap items-center gap-2">
          <VerdictBadge verdict={review.verdict} />
          <span className="font-bold">{t('content.reviewer.hookShort', { value: num(review.hook_score, language) })}</span>
          {review.doctor_required && <span className="flex items-center gap-1 font-bold text-danger"><ShieldAlert size={11} />{t('content.reviewer.needsDoctor')}</span>}
          {review.hook_score < 6 && <span className="font-semibold text-warning">{t('content.hints.weakHook')}</span>}
        </p>
      ) : data?.pending ? (
        <p className="flex items-center gap-2 font-bold text-brand"><LoaderCircle size={12} className="animate-spin" />{t('content.hints.reviewing')}</p>
      ) : data ? (
        <p className="flex flex-wrap items-center gap-2"><Clapperboard size={12} className="text-fg-subtle" /><span className="text-fg-muted">{t('content.hints.notReviewed')}</span>
          <button type="button" onClick={start} className="font-bold text-brand hover:underline">{t('content.reviewer.start')}</button></p>
      ) : null}
      {state.error && <p role="alert" className="mt-1 font-semibold text-danger">{state.error}</p>}
    </div>
  )
}

export function SlotWarnings({ slots, title, growth, language }) {
  const { t } = useTranslation()
  const [found, setFound] = useState([])
  const key = JSON.stringify(slots.filter(s => s.at && s.format !== 'story').map(s => [s.platform, s.at]))
  useEffect(() => {
    let alive = true
    // بنستنى المستخدم يهدى شوية قبل ما نسأل
    const timer = setTimeout(async () => {
      const results = await Promise.all(JSON.parse(key).map(([platform, at]) => growth.check({ platform, at, title }).then(d => d.warnings.map(w => ({ ...w, platform })), () => [])))
      if (alive) setFound(results.flat())
    }, 700)
    return () => { alive = false; clearTimeout(timer) }
  }, [key, title])                                                 // eslint-disable-line react-hooks/exhaustive-deps
  if (!found.length) return null
  const text = (w) => (w.type === 'crowded' ? t('content.hints.crowded', { total: num(w.count, language), cap: num(w.cap, language) })
    : w.type === 'series' ? t('content.hints.series', { total: num(w.count, language) })
      : t('content.hints.hour', { slot: t(`content.perf.group.hours.${w.slot}`), best: t(`content.perf.group.hours.${w.best}`) }))
  return (
    <ul className="space-y-1 rounded-xl border border-warning/60 bg-warning/10 px-3 py-2" aria-live="polite">
      {found.map((w, i) => <li key={i} className="flex gap-1.5 text-[11px] font-semibold leading-relaxed text-warning"><TriangleAlert size={12} className="mt-0.5 shrink-0" /><span>{platformOf(w.platform).name}: {text(w)}</span></li>)}
    </ul>
  )
}

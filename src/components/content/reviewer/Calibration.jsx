// «تقييمي مقابل اللي حصل»: درجة المراجع للهوك قبل النشر ونتيجة الفيديو بعده (إنستجرام وفيسبوك)
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Scale, ExternalLink } from 'lucide-react'
import { platformOf } from '../platforms'
import { compact, shortDate } from '../performance/perfUtils'
import { num, percent } from '../contentUtils'
import Help from '../help/Help'

const RESULT = { better: 'text-success', worse: 'text-danger', usual: 'text-fg-muted' }

export default function Calibration({ language, reviewer, version }) {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    reviewer.calibration().then(d => alive && setData(d), () => alive && setData(null))       // القسم إضافي: لو فشل مابيظهرش
    return () => { alive = false }
  }, [version])                                                    // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null
  const { pairs, summary } = data
  const value = (p, v) => (p.metric === 'skip_rate' ? percent(Math.round(v * 100), language) : compact(v, language))

  return (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Scale size={15} className="text-brand" />{t('content.calibration.title')}<Help id="reviewer.calibration" /></h2>
      <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted">{t('content.calibration.intro')}</p>
      <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs font-semibold">
        {summary.enough ? t('content.calibration.score', { agreed: num(summary.agreed, language), judged: num(summary.judged, language) }) : t('content.calibration.notEnough', { judged: num(summary.judged, language), needed: num(summary.needed, language) })}
        {summary.waiting > 0 && <span className="font-normal text-fg-muted"> · {t('content.calibration.waiting', { value: num(summary.waiting, language) })}</span>}
      </p>
      {pairs.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {pairs.map(p => {
            const platform = platformOf(p.platform)
            return (
              <li key={`${p.review_id}-${p.platform}-${p.published_at}`} className="rounded-xl bg-surface px-3 py-2">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <platform.Icon size={12} style={{ color: platform.color }} className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate" dir="auto">{p.file_name}</span>
                  {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" aria-label={t('content.openOn', { platform: platform.name })} className="text-brand"><ExternalLink size={12} /></a>}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-fg-muted">
                  <span>{shortDate(p.published_at, language)}</span>
                  <span className="font-bold text-fg">{t('content.reviewer.hookShort', { value: num(p.hook_score, language) })}</span>
                  <span>{t(`content.perf.metric.${p.metric}`)} {value(p, p.value)} ({t('content.calibration.usual', { value: value(p, p.usual) })})</span>
                  <span className={`font-bold ${RESULT[p.result]}`}>{t(`content.calibration.result.${p.result}`)}</span>
                  {p.agreed !== null && <span className="font-bold">{t(p.agreed ? 'content.calibration.right' : 'content.calibration.wrong')}</span>}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// النسخ اللي طلعت من المصلّح: التقدم، المشاهدة والتنزيل، وإعادة المراجعة والمقارنة
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, LoaderCircle, Trash2, Search, TriangleAlert } from 'lucide-react'
import { dateTime, megabytes, num, videoLength } from '../contentUtils'
import { VerdictBadge } from '../reviewer/VerdictBadge'

export const working = (fix) => fix.status === 'queued' || fix.status === 'running'

function Recheck({ fix, before, fixer, getReview, language, onReviewed }) {
  const { t } = useTranslation()
  const [review, setReview] = useState(null)
  const [id, setId] = useState(fix.recheck_review_id)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const pending = review ? review.status === 'queued' || review.status === 'running' : !!id

  useEffect(() => {
    if (!id) return
    let alive = true, timer
    const ask = () => getReview(id).then(d => {
      if (!alive) return
      setReview(d.review)
      if (d.review.status === 'queued' || d.review.status === 'running') timer = setTimeout(ask, 5000)
      else onReviewed?.()
    }, err => alive && setError(err.message))
    ask()
    return () => { alive = false; clearTimeout(timer) }
  }, [id])                                                        // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setSending(true); setError(null)
    try { const d = await fixer.recheck(fix.id); setReview(null); setId(d.review.id) }
    catch (err) { setError(err.message) } finally { setSending(false) }
  }

  const done = review?.status === 'done'
  return (
    <div className="space-y-1.5">
      {done && (
        <div className="rounded-xl bg-surface-2 p-2 text-xs">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            {t('content.fixer.compare', { before: num(before, language), after: num(review.hook_score, language) })}
            <VerdictBadge verdict={review.verdict} />
          </p>
          {review.report?.summary && <p className="mt-1 text-[11px] leading-relaxed text-fg-muted" dir="auto">{review.report.summary}</p>}
          <p className="mt-1 text-[10px] text-fg-subtle">{t('content.fixer.compareNote')}</p>
        </div>
      )}
      {pending && <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand"><LoaderCircle size={13} className="animate-spin" />{t('content.fixer.reviewing')}</p>}
      {review?.status === 'failed' && <p className="text-[11px] font-semibold text-danger" dir="auto">{review.error}</p>}
      {error && <p role="alert" className="text-[11px] font-semibold text-danger">{error}</p>}
      {!pending && !done && <button type="button" disabled={sending} onClick={start} className="flex items-center gap-1.5 rounded-xl border border-brand px-3 py-2 text-[11px] font-bold text-brand disabled:opacity-50"><Search size={13} />{t('content.fixer.recheck')}</button>}
    </div>
  )
}

export default function FixResults({ fixes, before, keepDays, fixer, getReview, language, onRemoved, onReviewed }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(null)
  const [error, setError] = useState(null)
  if (!fixes.length) return null
  const remove = async (fix) => {
    if (!window.confirm(t('content.fixer.confirmRemove'))) return
    try { await fixer.remove(fix.id); onRemoved(fix.id) } catch (err) { setError(err.message) }
  }
  return (
    <section className="space-y-2 rounded-2xl border border-surface-3 bg-surface p-3">
      <h3 className="text-xs font-extrabold">{t('content.fixer.results')}</h3>
      {error && <p role="alert" className="text-[11px] font-semibold text-danger">{error}</p>}
      <ul className="space-y-2">
        {fixes.map((fix) => (
          <li key={fix.id} className="space-y-2 rounded-xl border border-surface-3 p-2.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold [overflow-wrap:anywhere]" dir="auto">{fix.output_name}</p>
                <p className="text-[10px] text-fg-subtle">{dateTime(fix.created_at, language)}
                  {fix.status === 'done' && <> · <bdi dir="ltr">{videoLength(Math.round(fix.output_duration))}</bdi> · {megabytes(fix.output_size, language)}</>}
                </p>
              </div>
              <button type="button" onClick={() => remove(fix)} aria-label={t(working(fix) ? 'content.fixer.stop' : 'content.fixer.remove')} title={t(working(fix) ? 'content.fixer.stop' : 'content.fixer.remove')} className="rounded-lg p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-danger"><Trash2 size={14} /></button>
            </div>
            {fix.summary.length > 0 && <ul className="list-disc ps-4 text-[10px] leading-relaxed text-fg-muted">{fix.summary.map((line, i) => <li key={i} dir="auto">{line}</li>)}</ul>}
            {working(fix) && (
              <div aria-live="polite">
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-brand"><LoaderCircle size={13} className="animate-spin" />{t(`content.fixer.stage.${fix.status === 'queued' ? 'queued' : fix.stage || 'download'}`)}{fix.stage === 'render' && <bdi> {num(fix.progress || 0, language)}%</bdi>}</p>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${fix.stage === 'render' ? fix.progress || 0 : 5}%` }} /></div>
              </div>
            )}
            {fix.status === 'failed' && <p className="flex gap-1.5 text-[11px] font-semibold text-danger"><TriangleAlert size={13} className="shrink-0" /><span dir="auto">{fix.error}</span></p>}
            {fix.status === 'expired' && <p className="text-[11px] text-fg-subtle">{t('content.fixer.expired')}</p>}
            {fix.status === 'done' && (
              <>
                {open === fix.id
                  ? <video src={fixer.mediaUrl(fix.url)} controls playsInline autoPlay className="mx-auto block max-h-[50vh] max-w-full rounded-xl bg-black" />
                  : <button type="button" onClick={() => setOpen(fix.id)} className="w-full rounded-xl bg-surface-2 py-2 text-[11px] font-bold text-brand">{t('content.fixer.watch')}</button>}
                <a href={`${fixer.mediaUrl(fix.url)}?download=1`} className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-bold text-white"><Download size={14} />{t('content.fixer.download')}</a>
                <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.fixer.afterDownload', { days: num(keepDays, language) })}</p>
                <Recheck fix={fix} before={before} fixer={fixer} getReview={getReview} language={language} onReviewed={onReviewed} />
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

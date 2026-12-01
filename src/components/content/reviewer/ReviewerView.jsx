// مراجعة فيديو قبل النشر: اختار من Drive، (اختياري) الكابشن والاسكريبت، والمراجع يطلّع تقرير
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Film, ShieldAlert, LoaderCircle, Search } from 'lucide-react'
import DriveBrowser from '../DriveBrowser'
import ReviewReport from './ReviewReport'
import { VerdictBadge } from './VerdictBadge'
import Calibration from './Calibration'
import VoiceSetup from '../VoiceSetup'
import { dateTime, num, videoLength } from '../contentUtils'

const NONE = new Map()
const pending = (r) => r.status === 'queued' || r.status === 'running'

export default function ReviewerView({ language, browse, reviewer, voice, fixer, board }) {
  const { t } = useTranslation()
  const [data, setData] = useState({ reviews: null, error: null, off: false })
  const [video, setVideo] = useState(null)
  const [picking, setPicking] = useState(false)
  const [caption, setCaption] = useState('')
  const [script, setScript] = useState('')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState(null)
  const [open, setOpen] = useState(null)

  const load = useCallback(() => reviewer.list().then(
    (d) => setData({ ...d, error: null, off: false }),
    (err) => setData(current => ({ ...current, error: err.status === 404 ? null : err.message, off: err.status === 404 }))
  ), [])                                                           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  // طول ما فيه مراجعة شغالة بنسأل كل ٤ ثواني
  const busy = !!data.reviews?.some(pending)
  useEffect(() => {
    if (!busy) return
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 4000)
    return () => clearInterval(id)
  }, [busy, load])

  const send = async (input) => {
    setSending(true); setFormError(null)
    try {
      await reviewer.create(input)
      setVideo(null); setCaption(''); setScript(''); setPicking(false); setOpen(null)
      await load()
    } catch (err) { setFormError(err.message) } finally { setSending(false) }
  }

  if (data.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.reviewer.off')}</p>
  const field = 'w-full resize-y rounded-xl border border-surface-3 bg-surface px-3 py-2 text-xs text-fg outline-none focus:border-brand'

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
        <div>
          <h2 className="text-sm font-bold">{t('content.reviewer.title')}</h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted">{t('content.reviewer.intro')}</p>
        </div>
        {video && !picking ? (
          <div className="flex items-center gap-2 rounded-2xl border border-brand bg-brand/10 p-2">
            <Film size={18} className="shrink-0 text-brand" />
            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-xs font-bold [overflow-wrap:anywhere]" dir="auto">{video.name}</span><bdi dir="ltr" className="text-[10px] text-fg-subtle">{videoLength(video.duration_seconds)}</bdi></span>
            <button type="button" onClick={() => setPicking(true)} className="shrink-0 text-[11px] font-bold text-brand hover:underline">{t('content.reviewer.change')}</button>
          </div>
        ) : picking ? (
          <DriveBrowser browse={browse} selected={video} onSelect={(v) => { setVideo(v); setPicking(false) }} used={NONE} language={language} />
        ) : (
          <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/60 py-5 text-sm font-bold text-brand hover:bg-brand/10"><Search size={16} />{t('content.reviewer.pick')}</button>
        )}
        {video && !picking && (
          <>
            <label className="block text-[11px] font-bold">{t('content.reviewer.captionLabel')}
              <textarea value={caption} onChange={e => setCaption(e.target.value.slice(0, 3000))} rows={2} dir="auto" className={`${field} mt-1 font-normal`} />
            </label>
            <label className="block text-[11px] font-bold">{t('content.reviewer.scriptLabel')}
              <span className="block font-normal text-fg-muted">{t('content.reviewer.scriptHint')}</span>
              <textarea value={script} onChange={e => setScript(e.target.value.slice(0, 20000))} rows={4} dir="auto" className={`${field} mt-1 font-normal`} />
            </label>
            <button type="button" disabled={sending} onClick={() => send({ drive_file_id: video.id, caption, script })} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">{sending ? t('content.saving') : t('content.reviewer.start')}</button>
          </>
        )}
        {formError && <p role="alert" className="text-xs font-semibold text-danger">{formError}</p>}
        {data.month_cap_usd != null && <p className="text-[10px] text-fg-subtle">{t('content.reviewer.spend', { used: num(data.month_cost_usd, language), cap: num(data.month_cap_usd, language) })}</p>}
      </section>

      {data.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{data.error}</p>}
      {data.reviews === null && !data.error && <p className="py-6 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {data.reviews?.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.reviewer.empty')}</p>}
      {data.reviews?.length > 0 && (
        <ul className="grid gap-1.5 lg:grid-cols-2" aria-live="polite">
          {data.reviews.map(r => (
            <li key={r.id}>
              <button type="button" disabled={r.status !== 'done'} onClick={() => setOpen(r)} className="flex w-full items-start gap-2.5 rounded-xl border border-surface-3 bg-surface-2 p-3 text-start enabled:hover:border-brand/60">
                {pending(r) ? <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin text-brand" /> : <Film size={18} className="mt-0.5 shrink-0 text-fg-subtle" />}
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-xs font-bold [overflow-wrap:anywhere]" dir="auto">{r.file_name}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-fg-subtle">
                    <span>{dateTime(r.created_at, language)}</span>
                    {r.status === 'done' && <><VerdictBadge verdict={r.verdict} /><span className="font-bold text-fg-muted">{t('content.reviewer.hookShort', { value: num(r.hook_score, language) })}</span></>}
                    {r.doctor_required && <span className="flex items-center gap-1 font-bold text-danger"><ShieldAlert size={11} />{t('content.reviewer.needsDoctor')}</span>}
                    {pending(r) && <span className="font-bold text-brand">{t(`content.reviewer.stage.${r.status === 'queued' ? 'queued' : r.stage || 'download'}`)}</span>}
                  </span>
                  {r.status === 'failed' && <span className="mt-1 block text-[11px] font-semibold text-danger" dir="auto">{r.error}</span>}
                </span>
              </button>
              {r.status === 'failed' && <button type="button" onClick={() => reviewer.get(r.id).then(d => send(d.review), err => setFormError(err.message))} className="mt-1 text-[11px] font-bold text-brand hover:underline">{t('content.retry')}</button>}
            </li>
          ))}
        </ul>
      )}
      {voice && <VoiceSetup voice={voice} browse={browse} language={language} />}
      <Calibration language={language} reviewer={reviewer} version={data.reviews?.filter(r => r.status === 'done').length || 0} />
      {open && <ReviewReport key={open.id} row={open} language={language} loadReview={reviewer.get} fixer={fixer} browse={browse} board={board} onReviewed={load} onClose={() => setOpen(null)} onAgain={(full) => send({ drive_file_id: full.drive_file_id, caption: full.caption, script: full.script })} />}
    </div>
  )
}

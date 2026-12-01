// المصلّح: تعديلات تقرير المراجع على نسخة جديدة من الفيديو، بمعاينة حية قبل التطبيق
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X, Play, Plus, Trash2, LoaderCircle, Wrench, Captions, ClipboardList, UserRound, RefreshCw, Copy, Check, TriangleAlert } from 'lucide-react'
import Help from '../help/Help'
import DriveBrowser from '../DriveBrowser'
import FixPreview from './FixPreview'
import FixResults, { working } from './FixResults'
import { activeCuts, buildLayers, keptParts, lengthOf, loadFixFont, timeline } from './fixDesign'
import { num } from '../contentUtils'

const NONE = new Map()
const box = 'space-y-2 rounded-2xl border border-surface-3 bg-surface p-3'
const inputBase = 'rounded-xl border border-surface-3 bg-surface-2 px-3 py-2 text-xs text-fg outline-none focus:border-brand'
const field = `w-full ${inputBase}`
const seconds = `w-[4.5rem] !px-2 !py-1 ${inputBase}`
const small = 'rounded-lg border border-surface-3 px-2 py-1 text-[11px] font-bold text-brand hover:bg-surface-3 disabled:opacity-40'
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const tenth = (n) => Math.round(n * 10) / 10

function Toggle({ checked, onChange, title, children }) {
  return (
    <section className={box}>
      <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand,#7c5cff)]" />
        {title}
      </label>
      {checked && children}
    </section>
  )
}

// أول حالة من خطة التعديل. اللي الخطة رشحته بيبقى متعلّم، والباقي معروض ومقفول
function initialState(plan, review) {
  return {
    cuts: plan.cuts.map(c => ({ on: c.recommended, from: c.from, to: c.to, reason: c.reason, quote: c.quote })),
    hook: { on: plan.hook_title.recommended && plan.hook_title.options.length > 0, text: plan.hook_title.options[0] || '', position: 'top', seconds: 3 },
    // اسم مش معروف من الخطة: مقفول لحد ما حد يكتبه
    names: plan.name_tags.map(n => ({ on: !!n.name, at: n.at, name: n.name, role: n.role, reason: n.reason })),
    disclaimer: { on: plan.disclaimer.recommended && !!plan.disclaimer.text, text: plan.disclaimer.text, position: 'bottom', when: 'all' },
    endCard: { on: plan.end_card.recommended, line1: plan.end_card.line1, line2: plan.end_card.line2, seconds: 3 },
    captions: { on: false, lines: [], source: null },
    loudness: false,
    caption: review.caption || ''
  }
}

function CopyText({ text }) {
  const { t } = useTranslation()
  const [done, setDone] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* المتصفح مانع النسخ: النص ظاهر */ } }
  return <button type="button" onClick={copy} className={`${small} inline-flex items-center gap-1`}>{done ? <Check size={12} /> : <Copy size={12} />}{t('content.reviewer.copy')}</button>
}

function CaptionsPanel({ state, patch, fixer, browse, language, duration, cleanDuration, onSeek }) {
  const { t } = useTranslation()
  const [picking, setPicking] = useState(false)
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  const source = state.captions.source

  useEffect(() => {
    if (!job || job.status !== 'running') return
    const id = setTimeout(() => fixer.captionStatus(job.id).then(d => {
      if (d.status === 'done') { patch({ captions: { on: true, lines: d.lines, source: { id: job.id, name: job.name, url: job.source_url } } }); setJob(null) }
      else if (d.status === 'failed') setJob({ ...job, status: 'failed', error: d.error })
      else setJob({ ...job })
    }, err => setJob({ ...job, status: 'failed', error: err.message })), 4000)
    return () => clearTimeout(id)
  }, [job, fixer, patch])

  const choose = async (video) => {
    setPicking(false); setError(null)
    try {
      const d = await fixer.captions(video.id)
      if (d.status === 'done') patch({ captions: { on: true, lines: d.lines, source: { id: video.id, name: video.name, url: d.source_url } } })
      else setJob({ ...d, id: video.id, name: video.name })
    } catch (err) { setError(err.message) }
  }

  const lines = state.captions.lines
  const setLine = (i, changes) => patch({ captions: { ...state.captions, lines: lines.map((l, n) => (n === i ? { ...l, ...changes } : l)) } })
  const different = source && cleanDuration && duration && Math.abs(cleanDuration - duration) > 0.6

  return (
    <section className={box}>
      <div className="flex items-center gap-2">
        <Captions size={15} className="text-brand" />
        <h3 className="flex-1 text-xs font-extrabold">{t('content.fixer.captions')}</h3>
        <Help id="fixer.captions" inDialog />
      </div>
      <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.fixer.captionsIntro')}</p>
      {source && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1.5 font-bold"><input type="checkbox" checked={state.captions.on} onChange={e => patch({ captions: { ...state.captions, on: e.target.checked } })} />{t('content.fixer.useCaptions')}</label>
          <span className="min-w-0 flex-1 truncate text-fg-subtle" dir="auto">{source.name}</span>
          <button type="button" onClick={() => patch({ captions: { on: false, lines: [], source: null } })} className={small}>{t('content.fixer.backToOriginal')}</button>
        </div>
      )}
      {different && <p className="flex gap-1.5 rounded-xl border border-warning/40 bg-warning/10 px-2 py-1.5 text-[11px] font-semibold"><TriangleAlert size={13} className="shrink-0 text-warning" />{t('content.fixer.lengthDiffers')}</p>}
      {job?.status === 'running' && <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand"><LoaderCircle size={13} className="animate-spin" />{t('content.fixer.transcribing')}</p>}
      {(job?.status === 'failed' || error) && <p role="alert" className="text-[11px] font-semibold text-danger" dir="auto">{job?.error || error}</p>}
      {!job?.status?.startsWith('running') && (picking
        ? <DriveBrowser browse={browse} selected={null} onSelect={choose} used={NONE} language={language} />
        : <button type="button" onClick={() => setPicking(true)} className={`${small} w-full py-2`}>{t(source ? 'content.fixer.changeClean' : 'content.fixer.pickClean')}</button>)}
      {source && state.captions.on && (
        <ol className="max-h-64 space-y-1 overflow-y-auto pe-1">
          {lines.map((line, i) => (
            <li key={i} className="flex items-center gap-1">
              <button type="button" onClick={() => onSeek(line.from, line.to)} className="shrink-0 rounded-lg p-1 text-brand hover:bg-surface-3" aria-label={t('content.fixer.playLine')}><Play size={12} /></button>
              <bdi dir="ltr" className="w-10 shrink-0 text-[10px] text-fg-subtle">{clock(line.from)}</bdi>
              <input value={line.text} onChange={e => setLine(i, { text: e.target.value.slice(0, 80) })} dir="auto" className={`${field} py-1`} />
              <button type="button" onClick={() => patch({ captions: { ...state.captions, lines: lines.filter((_, n) => n !== i) } })} className="shrink-0 rounded-lg p-1 text-fg-subtle hover:text-danger" aria-label={t('content.fixer.remove')}><Trash2 size={12} /></button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default function FixStudio({ reviewId, report, fixer, browse, board, getReview, language, onClose, onReviewed }) {
  const { t } = useTranslation()
  const [info, setInfo] = useState(null)
  const [plan, setPlan] = useState(null)
  const [planning, setPlanning] = useState(false)
  const [state, setState] = useState(null)
  const [fixes, setFixes] = useState([])
  const [video, setVideo] = useState(null)                   // { width, height, duration } من المعاينة
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [card, setCard] = useState(null)                     // كارت المونتير بعد ما يتعمل
  const [fontReady, setFontReady] = useState(false)
  const preview = useRef(null)
  const results = useRef(null)
  const dirty = useRef(false)
  const patch = useCallback((changes) => { dirty.current = true; setSent(false); setState(current => ({ ...current, ...changes })) }, [])

  useEffect(() => { let alive = true; loadFixFont().then(() => alive && setFontReady(true)); return () => { alive = false } }, [])

  const makePlan = useCallback(async (review, force) => {
    setPlanning(true); setError(null)
    try {
      const d = await fixer.plan(review.id, force)
      setPlan(d.plan); setState(initialState(d.plan, review)); dirty.current = false
    } catch (err) { setError(err.message) } finally { setPlanning(false) }
  }, [fixer])

  useEffect(() => {
    let alive = true
    fixer.info(reviewId).then(d => {
      if (!alive) return
      setInfo(d); setFixes(d.fixes)
      if (d.plan) { setPlan(d.plan); setState(initialState(d.plan, d.review)) }
      else makePlan(d.review, false)
    }, err => alive && setError(err.message))
    return () => { alive = false }
  }, [reviewId])                                                  // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(() => {
    if (dirty.current && !window.confirm(t('content.fixer.confirmClose'))) return
    onClose()
  }, [onClose, t])
  useEffect(() => {
    // Escape بيقفل المصلّح بس، من غير ما يقفل التقرير اللي تحته
    // لو الشرح مفتوح فوقه، Escape يقفل الشرح بس
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-help-dialog]')) { e.stopImmediatePropagation(); close() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [close])

  // طول ما فيه نسخة شغالة بنسأل كل ٤ ثواني
  const busy = fixes.filter(working).map(f => f.id).join()
  useEffect(() => {
    if (!busy) return
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      for (const one of busy.split(',')) fixer.get(one).then(d => setFixes(list => list.map(f => (f.id === one ? d.fix : f))), () => {})
    }, 4000)
    return () => clearInterval(id)
  }, [busy, fixer])

  const source = state?.captions.source
  const videoUrl = source?.url ? fixer.mediaUrl(source.url) : info?.source_url ? fixer.mediaUrl(info.source_url) : null
  const [originalDuration, setOriginalDuration] = useState(null)
  const onVideo = useCallback((v) => { setVideo(v); if (v && !source) setOriginalDuration(v.duration) }, [source])

  const duration = video?.duration || info?.review.duration || 0
  const cuts = useMemo(() => (state ? activeCuts(state.cuts, duration) : []), [state, duration])
  const parts = useMemo(() => keptParts(cuts, duration), [cuts, duration])
  const layout = useMemo(() => (state ? timeline(state, parts) : null), [state, parts])

  const summary = () => {
    const out = []
    for (const [a, b] of cuts) out.push(t('content.fixer.sum.cut', { from: clock(a), to: clock(b) }))
    if (layout.items.some(i => i.kind === 'hook')) out.push(t('content.fixer.sum.hook', { text: state.hook.text.trim() }))
    for (const tag of layout.items.filter(i => i.kind === 'name')) out.push(t('content.fixer.sum.name', { text: tag.data.name }))
    if (layout.items.some(i => i.kind === 'note')) out.push(t('content.fixer.sum.note', { text: state.disclaimer.text.trim() }))
    const spoken = layout.items.filter(i => i.kind === 'caption').length
    if (spoken) out.push(t('content.fixer.sum.captions', { count: spoken }))
    if (layout.card) out.push(t('content.fixer.sum.card'))
    if (state.loudness) out.push(t('content.fixer.sum.loudness'))
    return out
  }
  const lines = state && layout ? summary() : []

  const apply = async () => {
    if (!video || !lines.length) return
    setSending(true); setError(null)
    try {
      await loadFixFont()
      const built = buildLayers(state, parts, video)
      const d = await fixer.create({
        review_id: reviewId, source_drive_file_id: source?.id || undefined, canvas: { width: video.width, height: video.height },
        cuts, card_sec: built.card_sec, loudness: state.loudness, layers: built.layers, blank: built.blank, texts: built.texts, summary: lines
      })
      setFixes(list => [d.fix, ...list]); setSent(true); dirty.current = false
      setTimeout(() => results.current?.scrollIntoView({ block: 'start' }), 60)
    } catch (err) { setError(err.message) } finally { setSending(false) }
  }

  const sendToEditor = async () => {
    setError(null)
    try {
      const notes = [
        plan.editor_tasks.length ? `${t('content.fixer.editorTasks')}:\n${plan.editor_tasks.map(x => `• ${x}`).join('\n')}` : '',
        plan.human_tasks.length ? `${t('content.fixer.humanTasks')}:\n${plan.human_tasks.map(x => `• ${x}`).join('\n')}` : ''
      ].filter(Boolean).join('\n\n').slice(0, 4000)
      const d = await board.create({ title: `${t('content.fixer.cardTitle')}: ${info.review.file_name}`.slice(0, 200), notes, stage: 'editing', drive_file_id: info.review.drive_file_id, drive_file_name: info.review.file_name })
      setCard(d.task)
    } catch (err) { setError(err.message) }
  }

  const setCut = (i, changes) => patch({ cuts: state.cuts.map((c, n) => (n === i ? { ...c, ...changes } : c)) })
  const addCut = () => { const at = tenth(preview.current?.time() || 0); patch({ cuts: [...state.cuts, { on: true, from: at, to: tenth(Math.min(duration, at + 2)), reason: '', quote: '' }] }) }
  const now = () => tenth(preview.current?.time() || 0)

  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col bg-surface-2 text-fg" role="dialog" aria-modal="true" aria-label={t('content.fixer.title')} onClick={e => e.stopPropagation()}>
      <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
        <Wrench size={17} className="shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-extrabold">{t('content.fixer.title')}</h2>
          {info && <p className="truncate text-[11px] text-fg-subtle" dir="auto">{info.review.file_name}</p>}
        </div>
        <Help id="fixer" inDialog />
        <button type="button" onClick={close} aria-label={t('content.close')} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:overflow-hidden">
        <div className="border-b border-surface-3 p-3 lg:overflow-y-auto lg:border-b-0 lg:border-e">
          {videoUrl && state && <FixPreview ref={preview} src={videoUrl} state={state} cuts={cuts} parts={parts} onVideo={onVideo} fontReady={fontReady} />}
          {layout && video && <p className="mt-1 text-center text-[11px] font-bold text-fg-muted">{t('content.fixer.length', { before: num(Math.round(duration), language), after: num(Math.round(layout.total), language) })}</p>}
        </div>

        <div className="space-y-3 p-3 lg:overflow-y-auto">
          {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger" dir="auto">{error}</p>}
          {info?.is_fix && <p className="rounded-xl bg-warning/10 px-3 py-2 text-xs font-semibold">{t('content.fixer.isFix')}</p>}
          {!info && !error && <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
          {planning && <p className="flex items-center justify-center gap-2 py-8 text-sm font-bold text-brand"><LoaderCircle size={17} className="animate-spin" />{t('content.fixer.planning')}</p>}
          {info && !planning && !state && error && <button type="button" onClick={() => makePlan(info.review, false)} className={`${small} w-full py-2.5`}>{t('content.retry')}</button>}

          {state && !info.is_fix && (
            <>
              <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.fixer.intro')}</p>

              <section className={box}>
                <h3 className="text-xs font-extrabold">{t('content.fixer.cuts')}</h3>
                {state.cuts.length === 0 && <p className="text-[11px] text-fg-subtle">{t('content.fixer.noCuts')}</p>}
                {state.cuts.map((cut, i) => (
                  <div key={i} className="space-y-1.5 rounded-xl border border-surface-3 p-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input type="checkbox" checked={cut.on} onChange={e => setCut(i, { on: e.target.checked })} aria-label={t('content.fixer.cutOn')} className="h-4 w-4" />
                      <label className="flex items-center gap-1 text-[10px] text-fg-muted">{t('content.fixer.from')}<input type="number" step="0.1" min="0" value={cut.from} onChange={e => setCut(i, { from: e.target.value })} dir="ltr" className={seconds} /></label>
                      <label className="flex items-center gap-1 text-[10px] text-fg-muted">{t('content.fixer.to')}<input type="number" step="0.1" min="0" value={cut.to} onChange={e => setCut(i, { to: e.target.value })} dir="ltr" className={seconds} /></label>
                      <button type="button" onClick={() => preview.current?.play(Math.max(0, Number(cut.from) - 2), Number(cut.to) + 2)} className={`${small} inline-flex items-center gap-1`}><Play size={11} />{t(cut.on ? 'content.fixer.hearJoin' : 'content.fixer.hearPart')}</button>
                      <button type="button" onClick={() => patch({ cuts: state.cuts.filter((_, n) => n !== i) })} className="ms-auto rounded-lg p-1 text-fg-subtle hover:text-danger" aria-label={t('content.fixer.remove')}><Trash2 size={13} /></button>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setCut(i, { from: now() })} className={small}>{t('content.fixer.fromHere')}</button>
                      <button type="button" onClick={() => setCut(i, { to: now() })} className={small}>{t('content.fixer.toHere')}</button>
                    </div>
                    {cut.quote && <p className="text-[11px] leading-relaxed" dir="auto">«{cut.quote}»</p>}
                    {cut.reason && <p className="text-[10px] leading-relaxed text-fg-muted" dir="auto">{cut.reason}</p>}
                  </div>
                ))}
                <button type="button" onClick={addCut} className={`${small} inline-flex items-center gap-1`}><Plus size={12} />{t('content.fixer.addCut')}</button>
              </section>

              <Toggle checked={state.hook.on} onChange={on => patch({ hook: { ...state.hook, on } })} title={t('content.fixer.hook')}>
                <div className="space-y-1">
                  {plan.hook_title.options.map((option, i) => <button key={i} type="button" onClick={() => patch({ hook: { ...state.hook, text: option } })} className={`block w-full rounded-lg border px-2 py-1.5 text-start text-[11px] ${state.hook.text === option ? 'border-brand bg-brand/10 font-bold' : 'border-surface-3'}`} dir="auto">{option}</button>)}
                </div>
                <textarea rows={2} value={state.hook.text} onChange={e => patch({ hook: { ...state.hook, text: e.target.value.slice(0, 90) } })} dir="auto" className={field} aria-label={t('content.fixer.hook')} />
                <div className="flex flex-wrap gap-2">
                  <select value={state.hook.position} onChange={e => patch({ hook: { ...state.hook, position: e.target.value } })} className={`${inputBase} w-auto`} aria-label={t('content.fixer.position')}>
                    <option value="top">{t('content.fixer.top')}</option><option value="middle">{t('content.fixer.middle')}</option>
                  </select>
                  <select value={state.hook.seconds} onChange={e => patch({ hook: { ...state.hook, seconds: Number(e.target.value) } })} className={`${inputBase} w-auto`} aria-label={t('content.fixer.duration')}>
                    {[3, 5, 8].map(s => <option key={s} value={s}>{t('content.fixer.firstSeconds', { value: num(s, language) })}</option>)}<option value={0}>{t('content.fixer.wholeVideo')}</option>
                  </select>
                </div>
              </Toggle>

              <section className={box}>
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold"><UserRound size={14} className="text-brand" />{t('content.fixer.names')}</h3>
                {state.names.map((tag, i) => {
                  const set = (changes) => patch({ names: state.names.map((x, n) => (n === i ? { ...x, ...changes } : x)) })
                  return (
                    <div key={i} className="space-y-1.5 rounded-xl border border-surface-3 p-2">
                      <div className="flex items-center gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5 font-bold"><input type="checkbox" checked={tag.on} onChange={e => set({ on: e.target.checked })} />{t('content.fixer.showName')}</label>
                        <bdi dir="ltr" className="text-fg-subtle">{clock(Number(tag.at) || 0)}</bdi>
                        <button type="button" onClick={() => set({ at: now() })} className={small}>{t('content.fixer.fromHere')}</button>
                        <button type="button" onClick={() => preview.current?.play(Number(tag.at) || 0, (Number(tag.at) || 0) + 4)} className={small} aria-label={t('content.fixer.playLine')}><Play size={11} /></button>
                        <button type="button" onClick={() => patch({ names: state.names.filter((_, n) => n !== i) })} className="ms-auto rounded-lg p-1 text-fg-subtle hover:text-danger" aria-label={t('content.fixer.remove')}><Trash2 size={13} /></button>
                      </div>
                      <input value={tag.name} onChange={e => set({ name: e.target.value.slice(0, 60), on: !!e.target.value.trim() })} placeholder={t('content.fixer.personName')} dir="auto" className={field} />
                      <input value={tag.role} onChange={e => set({ role: e.target.value.slice(0, 60) })} placeholder={t('content.fixer.personRole')} dir="auto" className={field} />
                      {tag.reason && <p className="text-[10px] text-fg-muted" dir="auto">{tag.reason}</p>}
                    </div>
                  )
                })}
                {state.names.length < 3 && <button type="button" onClick={() => patch({ names: [...state.names, { on: false, at: now(), name: '', role: '', reason: '' }] })} className={`${small} inline-flex items-center gap-1`}><Plus size={12} />{t('content.fixer.addName')}</button>}
                <p className="text-[10px] text-fg-subtle">{t('content.fixer.nameCheck')}</p>
              </section>

              <Toggle checked={state.disclaimer.on} onChange={on => patch({ disclaimer: { ...state.disclaimer, on } })} title={t('content.fixer.disclaimer')}>
                <input value={state.disclaimer.text} onChange={e => patch({ disclaimer: { ...state.disclaimer, text: e.target.value.slice(0, 120) } })} placeholder={t('content.fixer.disclaimerExample')} dir="auto" className={field} />
                <div className="flex flex-wrap gap-2">
                  <select value={state.disclaimer.position} onChange={e => patch({ disclaimer: { ...state.disclaimer, position: e.target.value } })} className={`${inputBase} w-auto`} aria-label={t('content.fixer.notePosition')}>
                    <option value="bottom">{t('content.fixer.bottom')}</option><option value="top">{t('content.fixer.top')}</option>
                  </select>
                  <select value={state.disclaimer.when} onChange={e => patch({ disclaimer: { ...state.disclaimer, when: e.target.value } })} className={`${inputBase} w-auto`} aria-label={t('content.fixer.noteWhen')}>
                    <option value="all">{t('content.fixer.wholeVideo')}</option><option value="start">{t('content.fixer.noteStart')}</option><option value="end">{t('content.fixer.noteEnd')}</option>
                  </select>
                </div>
                <p className="text-[10px] text-fg-subtle">{t('content.fixer.noteCover')}</p>
              </Toggle>

              <Toggle checked={state.endCard.on} onChange={on => patch({ endCard: { ...state.endCard, on } })} title={t('content.fixer.endCard')}>
                <input value={state.endCard.line1} onChange={e => patch({ endCard: { ...state.endCard, line1: e.target.value.slice(0, 90) } })} placeholder={t('content.fixer.line1')} dir="auto" className={field} />
                <input value={state.endCard.line2} onChange={e => patch({ endCard: { ...state.endCard, line2: e.target.value.slice(0, 90) } })} placeholder={t('content.fixer.line2')} dir="auto" className={field} />
              </Toggle>

              <CaptionsPanel state={state} patch={patch} fixer={fixer} browse={browse} language={language} duration={originalDuration || info.review.duration} cleanDuration={source ? video?.duration : null}
                onSeek={(from, to) => preview.current?.play(from, to)} />

              <section className={box}>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold"><input type="checkbox" checked={state.loudness} onChange={e => patch({ loudness: e.target.checked })} className="h-4 w-4" />{t('content.fixer.loudness')}</label>
                <p className="text-[10px] text-fg-subtle">{t('content.fixer.loudnessNote')}</p>
              </section>

              {(plan.editor_tasks.length > 0 || plan.human_tasks.length > 0) && (
                <section className={box}>
                  {plan.editor_tasks.length > 0 && (
                    <>
                      <h3 className="flex items-center gap-1.5 text-xs font-extrabold"><ClipboardList size={14} className="text-warning" />{t('content.fixer.editorTasks')}</h3>
                      <ul className="list-disc space-y-1 ps-4 text-[11px] leading-relaxed">{plan.editor_tasks.map((x, i) => <li key={i} dir="auto">{x}</li>)}</ul>
                    </>
                  )}
                  {plan.human_tasks.length > 0 && (
                    <>
                      <h3 className="flex items-center gap-1.5 pt-1 text-xs font-extrabold"><UserRound size={14} className="text-danger" />{t('content.fixer.humanTasks')}</h3>
                      <ul className="list-disc space-y-1 ps-4 text-[11px] leading-relaxed">{plan.human_tasks.map((x, i) => <li key={i} dir="auto">{x}</li>)}</ul>
                    </>
                  )}
                  {board && (card
                    ? <p className="text-[11px] font-bold text-success">{t('content.fixer.cardMade')}</p>
                    : <button type="button" onClick={sendToEditor} className={`${small} w-full py-2`}>{t('content.fixer.toEditor')}</button>)}
                </section>
              )}

              {report?.caption_suggestion && (
                <section className={box}>
                  <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-extrabold">{t('content.reviewer.caption')}</h3><CopyText text={report.caption_suggestion} /></div>
                  <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-fg-muted" dir="auto">{report.caption_suggestion}</p>
                  <p className="text-[10px] text-fg-subtle">{t('content.fixer.captionHint')}</p>
                </section>
              )}

              <button type="button" onClick={() => { if (!dirty.current || window.confirm(t('content.fixer.confirmReplan'))) makePlan(info.review, true) }} className="flex items-center gap-1 text-[11px] font-bold text-fg-muted hover:text-brand"><RefreshCw size={12} />{t('content.fixer.replan')}</button>
            </>
          )}

          <div ref={results} className="scroll-mt-2">
            {info && <FixResults fixes={fixes} before={info.review.hook_score} keepDays={info.keep_days} fixer={fixer} getReview={getReview} language={language}
              onRemoved={(id) => setFixes(list => list.filter(f => f.id !== id))} onReviewed={onReviewed} />}
          </div>
        </div>
      </div>

      {state && !info?.is_fix && (
        <footer className="space-y-1 border-t border-surface-3 bg-surface px-3 py-2.5 pb-safe">
          <button type="button" disabled={sending || sent || !video || !lines.length || lengthOf(parts) < 1} onClick={apply} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
            {sending && <LoaderCircle size={16} className="animate-spin" />}
            {sent ? t('content.fixer.sent') : t('content.fixer.apply', { count: lines.length })}
          </button>
          <p className="text-center text-[10px] text-fg-subtle">{!video ? t('content.fixer.needPreview') : lengthOf(parts) < 1 ? t('content.fixer.allCut') : t('content.fixer.applyNote', { minutes: num(Math.max(1, Math.round((layout.total * 2.5) / 60)), language) })}</p>
        </footer>
      )}
    </div>,
    document.body
  )
}

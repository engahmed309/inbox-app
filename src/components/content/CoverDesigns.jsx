// تصاميم مصمم الغلاف: كل تصميم يتعدل (الكلام والمكان واللون) ويتستخدم في الجدولة أو يتنزّل
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Download, ShieldAlert, LoaderCircle, Wand2 } from 'lucide-react'
import { ACCENTS, POSITIONS, loadCoverFont, loadFrame, drawCover, canvasFile } from './coverDesign'
import { prepareCover } from './coverImage'
import { num } from './contentUtils'

function Design({ design, language, onUse }) {
  const { t } = useTranslation()
  const canvas = useRef(null)
  const [form, setForm] = useState({ headline: design.headline, sub: design.sub, position: design.position, accent: design.accent })
  const [image, setImage] = useState(null)
  const [state, setState] = useState(null)                 // busy | used | error
  useEffect(() => {
    let alive = true
    Promise.all([loadFrame(design.image), loadCoverFont()]).then(([loaded]) => alive && setImage(loaded), () => alive && setState('error'))
    return () => { alive = false }
  }, [design.image])
  useEffect(() => { if (image && canvas.current) drawCover(canvas.current, image, form) }, [image, form])

  const set = (key, value) => { setState(null); setForm(f => ({ ...f, [key]: value })) }
  // النص اللي عليه علامة طبية لازم يتغير قبل الاستخدام
  const flagged = !!design.flag && form.headline === design.headline && form.sub === design.sub
  const run = async (work) => {
    setState('busy')
    try { await work(await canvasFile(canvas.current)) } catch { setState('error') }
  }
  const use = () => run(async (file) => { onUse(await prepareCover(file)); setState('used') })
  const save = () => run(async (file) => {
    const url = URL.createObjectURL(file)
    const link = Object.assign(document.createElement('a'), { href: url, download: `cover-${design.frame}.jpg` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    setState(null)
  })
  const field = 'w-full rounded-lg border border-surface-3 bg-surface-2 px-2 py-1.5 text-xs text-fg outline-none focus:border-brand'

  return (
    <li className="flex w-[240px] shrink-0 snap-start flex-col gap-1.5 rounded-2xl border border-surface-3 bg-surface p-2">
      <canvas ref={canvas} role="img" aria-label={`${form.headline} ${form.sub}`} className="max-h-[360px] w-full rounded-xl bg-black object-contain" />
      <input value={form.headline} onChange={e => set('headline', e.target.value.slice(0, 60))} dir="auto" aria-label={t('content.designer.headline')} placeholder={t('content.designer.headline')} className={`${field} font-bold`} />
      <input value={form.sub} onChange={e => set('sub', e.target.value.slice(0, 80))} dir="auto" aria-label={t('content.designer.sub')} placeholder={t('content.designer.sub')} className={field} />
      <div className="flex items-center gap-1">
        <div className="grid flex-1 grid-cols-3 gap-0.5 rounded-lg bg-surface-3 p-0.5" role="group" aria-label={t('content.designer.position')}>
          {POSITIONS.map(p => <button key={p} type="button" aria-pressed={form.position === p} onClick={() => set('position', p)} className={`rounded-md py-1 text-[10px] font-bold ${form.position === p ? 'bg-surface text-brand' : 'text-fg-muted'}`}>{t(`content.designer.at.${p}`)}</button>)}
        </div>
        {Object.entries(ACCENTS).map(([key, color]) => <button key={key} type="button" aria-pressed={form.accent === key} aria-label={t(`content.designer.color.${key}`)} title={t(`content.designer.color.${key}`)} onClick={() => set('accent', key)} className={`h-5 w-5 shrink-0 rounded-full border border-black/30 ${form.accent === key ? 'ring-2 ring-brand ring-offset-1 ring-offset-surface' : ''}`} style={{ background: color }} />)}
      </div>
      {flagged && <p className="flex gap-1 text-[10px] font-bold text-danger"><ShieldAlert size={11} className="mt-0.5 shrink-0" />{t('content.designer.flagged')}</p>}
      <p className="flex-1 text-[10px] leading-relaxed text-fg-muted" dir="auto">{t('content.designer.second', { value: num(design.at, language) })} · {design.why}</p>
      <div className="flex gap-1.5">
        {onUse && <button type="button" onClick={use} disabled={!image || flagged || state === 'busy'} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-brand py-2 text-xs font-bold text-white disabled:opacity-40">{state === 'used' ? <><Check size={13} />{t('content.designer.used')}</> : t('content.designer.use')}</button>}
        <button type="button" onClick={save} disabled={!image || flagged || state === 'busy'} className={`flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-40 ${onUse ? 'bg-surface-3 text-fg-muted' : 'flex-1 bg-brand text-white'}`}><Download size={13} />{t('content.designer.download')}</button>
      </div>
      {state === 'error' && <p role="alert" className="text-[10px] font-semibold text-danger">{t('content.designer.failed')}</p>}
    </li>
  )
}

export function CoverDesigns({ output, language, onUse }) {
  const { t } = useTranslation()
  const designs = output.designs.filter(d => d.image)
  if (!designs.length) return <p className="text-xs text-fg-subtle">{t('content.designer.expired')}</p>
  return (
    <div className="space-y-2">
      <ul className="flex snap-x gap-2 overflow-x-auto pb-1">{designs.map((d, i) => <Design key={`${d.frame}-${i}`} design={d} language={language} onUse={onUse} />)}</ul>
      <p className="text-[10px] text-fg-subtle">{t('content.designer.note')}</p>
    </div>
  )
}

// الزرار اللي جوه نافذة الجدولة: بيطلب من المصمم ويستنى ويعرض التصاميم
export function CoverDesigner({ videoId, topic, team, language, onUse }) {
  const { t } = useTranslation()
  const [job, setJob] = useState({ video: null, id: null, run: null, error: null, off: false })
  const current = job.video === videoId ? job : { id: null, run: null, error: null, off: job.off }
  const working = !!current.id && !current.error && (!current.run || ['queued', 'running'].includes(current.run.status))

  useEffect(() => {
    if (!working || current.id === 'starting') return
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      team.get(current.id).then(d => setJob(j => (j.id === d.run.id ? { ...j, run: d.run } : j)), err => setJob(j => ({ ...j, error: err.message })))
    }, 4000)
    return () => clearInterval(timer)
  }, [working, current.id])                                        // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setJob({ video: videoId, id: 'starting', run: null, error: null, off: false })
    try {
      const { run } = await team.create('cover', { drive_file_id: videoId, topic })
      setJob({ video: videoId, id: run.id, run, error: null, off: false })
    } catch (err) { setJob({ video: videoId, id: null, run: null, error: err.status === 404 ? null : err.message, off: err.status === 404 }) }
  }
  if (current.off) return null

  return (
    <div className="space-y-2">
      <button type="button" onClick={start} disabled={working} className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand/60 py-2.5 text-xs font-bold text-brand hover:bg-brand/10 disabled:opacity-60">
        {working ? <LoaderCircle size={14} className="animate-spin" /> : <Wand2 size={14} />}{t(working ? 'content.designer.working' : current.run?.status === 'done' ? 'content.designer.again' : 'content.designer.start')}
      </button>
      {current.error && <p role="alert" className="text-[11px] font-semibold text-danger" dir="auto">{current.error}</p>}
      {current.run?.status === 'failed' && <p role="alert" className="text-[11px] font-semibold text-danger" dir="auto">{current.run.error}</p>}
      {current.run?.status === 'done' && current.run.output && <CoverDesigns output={current.run.output} language={language} onUse={onUse} />}
    </div>
  )
}

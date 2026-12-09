// السمع: خانة مفتاح Groq (بيتفحص ويتحفظ متشفّر على السيرفر ومابيرجعش)، وتجربة دقة التفريغ على فيديو قصير
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Ear, Check, Trash2, LoaderCircle, ExternalLink } from 'lucide-react'
import DriveBrowser from './DriveBrowser'
import { num } from './contentUtils'
import { useContentAccess } from './access'
import Help from './help/Help'

const NO_VIDEOS = new Map()
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

export default function VoiceSetup({ voice, browse, language, onChange }) {
  const { t } = useTranslation()
  const access = useContentAccess()                        // المفتاح بيحطه ويمسحه الأدمن بس
  const [state, setState] = useState({ status: null, off: false, error: null })
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const [video, setVideo] = useState(null)
  const [result, setResult] = useState(null)

  const load = useCallback(() => voice.status().then(
    status => setState({ status, off: false, error: null }),
    err => setState({ status: null, off: err.status === 404, error: err.status === 404 ? null : err.message })
  ), [])                                                           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  const run = async (name, work) => {
    setBusy(name); setError(null)
    try { await work() } catch (err) { setError(err.message) } finally { setBusy(null) }
  }
  const save = (e) => {
    e.preventDefault()
    if (!key.trim()) return
    run('save', async () => {
      const status = await voice.saveKey(key.trim())
      setKey(''); setState({ status, off: false, error: null }); onChange?.(status)
    })
  }
  const remove = () => window.confirm(t('content.voice.confirmRemove')) && run('remove', async () => {
    const status = await voice.removeKey()
    setState({ status, off: false, error: null }); setResult(null); onChange?.(status)
  })
  const test = () => run('try', async () => { setResult(null); setResult(await voice.tryVideo(video.id)); load() })

  if (state.off) return null
  const status = state.status
  const ready = !!status?.configured

  return (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <div className="flex items-center gap-1">
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-start">
        <Ear size={16} className="shrink-0 text-brand" />
        <span className="min-w-0 flex-1 text-sm font-bold">{t('content.voice.title')}</span>
        {status && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ready ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}>{t(ready ? 'content.voice.on' : 'content.voice.off')}</span>}
      </button>
      <Help id="reviewer.voice" />
      </div>
      {state.error && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{state.error}</p>}
      {open && status && (
        <div className="mt-2 space-y-2">
          <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.voice.intro')}</p>
          <p className="rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-fg-muted">{t('content.voice.privacy')}</p>
          {status.unreadable && <p role="alert" className="text-[11px] font-bold text-warning">{t('content.voice.unreadable')}</p>}
          {ready ? (
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <Check size={13} className="text-success" />
              <span className="font-semibold">{status.source === 'server' ? t('content.voice.fromServer') : <>{t('content.voice.saved')} <bdi dir="ltr">••••{status.last4}</bdi></>}</span>
              <span className="text-[11px] text-fg-muted">{t('content.voice.usage', { minutes: num(status.month_minutes, language), used: num(status.month_cost_usd, language), cap: num(status.month_cap_usd, language) })}</span>
              {status.source === 'saved' && access.settings && <button type="button" onClick={remove} disabled={!!busy} className="flex items-center gap-1 text-[11px] font-bold text-fg-subtle hover:text-danger"><Trash2 size={11} />{t('content.voice.remove')}</button>}
            </p>
          ) : status.switched_off ? (
            <p className="text-[11px] font-semibold text-warning">{t('content.voice.switchedOff')}</p>
          ) : !access.settings ? (
            <p className="text-[11px] font-semibold text-warning">{t('content.voice.askAdmin')}</p>
          ) : (
            <ol className="list-decimal space-y-1 ps-4 text-[11px] leading-relaxed">
              <li>{t('content.voice.step1')} <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-brand hover:underline"><bdi dir="ltr">console.groq.com</bdi><ExternalLink size={10} /></a></li>
              <li>{t('content.voice.step2')}</li>
              <li>{t('content.voice.step3')}</li>
            </ol>
          )}
          {status.source !== 'server' && access.settings && (
            <form onSubmit={save} className="flex gap-2">
              <input type="password" value={key} onChange={e => setKey(e.target.value)} dir="ltr" autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true"
                placeholder={ready ? t('content.voice.replace') : 'gsk_…'} aria-label={t('content.voice.key')} className="min-w-0 flex-1 rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand" />
              <button type="submit" disabled={busy === 'save' || !key.trim()} className="shrink-0 rounded-xl bg-brand px-4 text-xs font-bold text-white disabled:opacity-40">{busy === 'save' ? t('content.voice.checking') : t('content.voice.save')}</button>
            </form>
          )}
          {error && <p role="alert" className="text-xs font-semibold text-danger" dir="auto">{error}</p>}

          {ready && (
            <div className="space-y-2 rounded-2xl border border-surface-3 p-2">
              <p className="text-xs font-bold">{t('content.voice.tryTitle')}</p>
              <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.voice.tryNote')}</p>
              {video ? (
                <div className="flex items-center gap-2 rounded-xl border border-brand bg-brand/10 px-3 py-2">
                  <span className="line-clamp-2 min-w-0 flex-1 text-xs font-bold [overflow-wrap:anywhere]" dir="auto">{video.name}</span>
                  <button type="button" onClick={() => { setVideo(null); setResult(null) }} className="shrink-0 text-[11px] font-bold text-brand hover:underline">{t('content.reviewer.change')}</button>
                </div>
              ) : <DriveBrowser browse={browse} selected={video} onSelect={setVideo} used={NO_VIDEOS} language={language} />}
              {video && <button type="button" onClick={test} disabled={busy === 'try'} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy === 'try' && <LoaderCircle size={13} className="animate-spin" />}{t(busy === 'try' ? 'content.voice.trying' : 'content.voice.try')}</button>}
              {result && (
                <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl bg-surface p-3" aria-live="polite">
                  {result.segments.length === 0 && <p className="text-xs text-fg-subtle">{t('content.voice.nothing')}</p>}
                  {result.segments.map((s, i) => <p key={i} className="flex gap-2 text-xs leading-relaxed"><bdi dir="ltr" className="shrink-0 text-[10px] font-bold text-brand">{clock(s.start)}</bdi><span dir="auto">{s.text}</span></p>)}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

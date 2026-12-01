// موظف واحد: نموذج الطلب، وآخر نتيجة، والنتايج القديمة
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoaderCircle } from 'lucide-react'
import { ScriptOutput, TrendOutput, ManagerOutput, CompetitorsOutput, HooksOutput, ClipsOutput, DoctorNote } from './AgentOutputs'
import { CoverDesigns } from '../CoverDesigns'
import ToCard, { CardSource } from '../board/ToCard'
import DriveBrowser from '../DriveBrowser'
import VoiceSetup from '../VoiceSetup'
import { dateTime, num } from '../contentUtils'

const OUTPUT = { script: ScriptOutput, trend: TrendOutput, manager: ManagerOutput, competitors: CompetitorsOutput, hooks: HooksOutput, cover: CoverDesigns, clips: ClipsOutput }
const NEEDS_VIDEO = ['cover', 'clips']
const NO_VIDEOS = new Map()
const MARKETS = { script: ['gulf', 'maghreb', 'egypt', 'all'], trend: ['gulf', 'maghreb', 'egypt'] }
const pending = (r) => r.status === 'queued' || r.status === 'running'
const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2 text-xs text-fg outline-none focus:border-brand'

// اللي أفكارهم بتتحول لكروت على لوحة الإنتاج
const MAKES_CARDS = ['hooks', 'trend', 'script']

export default function AgentPanel({ agent, team, language, initialTopic = '', browse, voice, board }) {
  const [video, setVideo] = useState(null)                 // مصمم الغلاف ومقطّع الحلقات محتاجين فيديو من Drive
  const { t } = useTranslation()
  const [data, setData] = useState({ runs: null, error: null, off: false })
  const [form, setForm] = useState({ topic: initialTopic, market: 'gulf', markets: ['gulf', 'maghreb'], seconds: 45, notes: '', pasted: '' })
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [full, setFull] = useState(null)

  const load = useCallback(() => team.list(agent).then(
    (d) => setData({ ...d, error: null, off: false }),
    (err) => setData(current => ({ ...current, error: err.status === 404 ? null : err.message, off: err.status === 404 }))
  ), [agent])                                                      // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  const busy = !!data.runs?.some(pending)
  useEffect(() => {
    if (!busy) return
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 4000)
    return () => clearInterval(id)
  }, [busy, load])

  // بنعرض اللي اختاره، ولو ماختارش فآخر نتيجة خلصت
  const shownId = selected || data.runs?.find(r => r.status === 'done')?.id || null
  useEffect(() => {
    if (!shownId) return
    let alive = true
    team.get(shownId).then(d => alive && setFull(d.run), err => alive && setFormError(err.message))
    return () => { alive = false }
  }, [shownId])                                                    // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    setSending(true); setFormError(null)
    try {
      const { topic, market, markets, seconds, notes, pasted } = form
      const inputs = { script: { topic, market, seconds, notes }, trend: { markets, notes }, competitors: { notes, pasted }, hooks: { topic, notes }, cover: { drive_file_id: video?.id, topic, notes }, clips: { drive_file_id: video?.id, name: video?.name, notes } }
      await team.create(agent, inputs[agent] || { notes })
      setSelected(null); setForm(f => ({ ...f, topic: '', notes: '', pasted: '' }))
      await load()
    } catch (err) { setFormError(err.message) } finally { setSending(false) }
  }

  if (data.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.team.off')}</p>
  const Output = OUTPUT[agent]
  const shown = full?.id === shownId && full?.status === 'done' ? full : null
  const toggleMarket = (m) => setForm(f => ({ ...f, markets: f.markets.includes(m) ? f.markets.filter(x => x !== m) : [...f.markets, m] }))

  return (
    <div className="space-y-3">
      {agent === 'clips' && voice && <VoiceSetup voice={voice} browse={browse} language={language} />}
      <section className="space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
        <p className="text-[11px] leading-relaxed text-fg-muted">{t(`content.team.intro.${agent}`)}</p>
        {agent === 'script' && (
          <>
            <input value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value.slice(0, 300) }))} dir="auto" placeholder={t('content.team.topic')} aria-label={t('content.team.topic')} className={`${field} py-2.5`} />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.market} onChange={e => setForm(f => ({ ...f, market: e.target.value }))} aria-label={t('content.team.marketLabel')} className={field}>{MARKETS.script.map(m => <option key={m} value={m}>{t(`content.team.market.${m}`)}</option>)}</select>
              <select value={form.seconds} onChange={e => setForm(f => ({ ...f, seconds: Number(e.target.value) }))} aria-label={t('content.team.length')} className={field}>{[30, 45, 60].map(s => <option key={s} value={s}>{t('content.team.secondsOption', { value: num(s, language) })}</option>)}</select>
            </div>
          </>
        )}
        {agent === 'trend' && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('content.team.marketLabel')}>
            {MARKETS.trend.map(m => <button key={m} type="button" onClick={() => toggleMarket(m)} aria-pressed={form.markets.includes(m)} className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${form.markets.includes(m) ? 'border-brand bg-brand text-white' : 'border-surface-3 text-fg-muted'}`}>{t(`content.team.market.${m}`)}</button>)}
          </div>
        )}
        {NEEDS_VIDEO.includes(agent) && (video ? (
          <div className="flex items-center gap-2 rounded-xl border border-brand bg-brand/10 px-3 py-2">
            <span className="line-clamp-2 min-w-0 flex-1 text-xs font-bold [overflow-wrap:anywhere]" dir="auto">{video.name}</span>
            <button type="button" onClick={() => setVideo(null)} className="shrink-0 text-[11px] font-bold text-brand hover:underline">{t('content.reviewer.change')}</button>
          </div>
        ) : <DriveBrowser browse={browse} selected={video} onSelect={setVideo} used={NO_VIDEOS} language={language} />)}
        {(agent === 'hooks' || agent === 'cover') && (
          <input value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value.slice(0, 300) }))} dir="auto" placeholder={t(`content.team.topicFor.${agent}`)} aria-label={t(`content.team.topicFor.${agent}`)} className={`${field} py-2.5`} />
        )}
        {agent === 'competitors' && (
          <textarea value={form.pasted} onChange={e => setForm(f => ({ ...f, pasted: e.target.value.slice(0, 4000) }))} rows={4} dir="auto" placeholder={t('content.competitors.paste')} aria-label={t('content.competitors.paste')} className={`${field} resize-y`} />
        )}
        <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value.slice(0, 1000) }))} rows={2} dir="auto" placeholder={t('content.team.notes')} aria-label={t('content.team.notes')} className={`${field} resize-y`} />
        <button type="button" onClick={send} disabled={sending || busy || (NEEDS_VIDEO.includes(agent) && !video) || (agent === 'script' && form.topic.trim().length < 3) || (agent === 'trend' && !form.markets.length)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy && <LoaderCircle size={15} className="animate-spin" />}{busy ? t('content.team.working') : t(`content.team.run.${agent}`)}
        </button>
        {formError && <p role="alert" className="text-xs font-semibold text-danger">{formError}</p>}
        {data.month_cap_usd != null && <p className="text-[10px] text-fg-subtle">{t('content.team.spend', { used: num(data.month_cost_usd, language), cap: num(data.month_cap_usd, language) })}</p>}
      </section>

      {data.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{data.error}</p>}
      {data.runs === null && !data.error && <p className="py-6 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {data.runs?.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.team.empty')}</p>}
      {data.runs?.[0]?.status === 'failed' && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-xs font-semibold text-danger" dir="auto">{data.runs[0].error}</p>}
      {data.runs?.filter(r => r.status === 'done').length > 1 && (
        <label className="flex items-center gap-2 text-[11px] font-semibold text-fg-muted">{t('content.team.history')}
          <select value={shownId || ''} onChange={e => setSelected(e.target.value)} className={`${field} min-w-0 flex-1`}>
            {data.runs.filter(r => r.status === 'done').map(r => <option key={r.id} value={r.id}>{dateTime(r.created_at, language)} — {r.title}</option>)}
          </select>
        </label>
      )}
      {shownId && !shown && <p className="py-4 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {shown && (
        <article className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
          <header>
            <h3 className="text-sm font-bold" dir="auto">{shown.title}</h3>
            <p className="text-[10px] text-fg-subtle">{dateTime(shown.created_at, language)} · {t('content.team.cost', { value: num(Number(shown.cost_usd), language), model: shown.model })}</p>
          </header>
          {shown.doctor_required && <DoctorNote text={t(`content.team.doctor.${agent}`)} />}
          <CardSource.Provider value={board && MAKES_CARDS.includes(agent) ? { runId: shown.id, kind: agent, create: board.create } : null}>
            {agent === 'script' && <ToCard />}
            <Output key={shown.id} output={shown.output} language={language} />
          </CardSource.Provider>
        </article>
      )}
    </div>
  )
}

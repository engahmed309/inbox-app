// تفاصيل الكارت: المرحلة والمسؤول والميعاد والنصوص والفيديو المربوط والنتيجة والسجل
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ExternalLink, Trash2 } from 'lucide-react'
import DriveBrowser from '../DriveBrowser'
import { platformOf } from '../platforms'
import { dateTime, dayTitle, num } from '../contentUtils'
import { STAGES } from './BoardView'
import Help from '../help/Help'

const FIELDS = [['hook_spoken', 600, 2], ['on_screen', 600, 2], ['first_shot', 600, 2], ['script', 8000, 8], ['notes', 4000, 4]]
const EMPTY = { title: '', stage: 'idea', assignee_id: null, due_date: null, hook_spoken: '', on_screen: '', first_shot: '', script: '', notes: '', drive_file_id: null, drive_file_name: null }
const NO_VIDEOS = new Map()
const input = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2 text-xs text-fg outline-none focus:border-brand disabled:opacity-60'
const label = 'mb-1 block text-[11px] font-bold text-fg-muted'
const pick = (task) => Object.fromEntries(Object.keys(EMPTY).map(k => [k, task[k] ?? EMPTY[k]]))

export default function TaskPanel({ id, api, browse, members, me, language, onClose, onCreated }) {
  const { t } = useTranslation()
  const [full, setFull] = useState(null)
  const [draft, setDraft] = useState(id ? null : EMPTY)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [picking, setPicking] = useState(false)

  const load = useCallback(() => api.get(id).then(d => { setFull(d); setDraft(pick(d.task)); setError(null) }, err => setError(err.message)), [api, id])
  useEffect(() => { if (id) load() }, [id, load])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const editable = !id || !!full?.can_edit
  const saved = full ? pick(full.task) : EMPTY
  const changes = draft ? Object.fromEntries(Object.entries(draft).filter(([k, v]) => (v ?? '') !== (saved[k] ?? ''))) : {}
  if (changes.drive_file_id !== undefined) changes.drive_file_name = draft.drive_file_name
  const dirty = Object.keys(changes).length > 0
  const set = (key, value) => setDraft(d => ({ ...d, [key]: value }))

  const run = async (work) => {
    setBusy(true); setError(null)
    try { await work(); return true } catch (err) { setError(err.message); return false } finally { setBusy(false) }
  }
  const save = () => run(async () => {
    if (id) { await api.update(id, { ...changes, expected_updated_at: full.task.updated_at }); await load(); return }
    const filled = Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== null && v !== ''))
    onCreated((await api.create(filled)).task.id)
  })
  const close = () => { if (dirty && editable && !window.confirm(t('content.board.discard'))) return; onClose() }
  const remove = () => { if (window.confirm(t('content.board.confirmRemove'))) run(async () => { await api.remove(id); onClose() }) }
  const comment = () => run(async () => { await api.comment(id, note); setNote(''); await load() })

  const owner = members.find(m => m.id === draft?.assignee_id)
  const published = draft && ['scheduled', 'published'].includes(draft.stage)
  // «مجدول» و«منشور» بييجوا من النشر نفسه، والمدير بس يقدر يحطهم بإيده
  const stages = STAGES.filter(s => me.manager || !['scheduled', 'published'].includes(s) || s === draft?.stage)
  const skip = (v) => `${num(Math.round(v * 1000) / 10, language)}%`

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-center lg:p-6" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label={t('content.board.card')} onClick={e => e.stopPropagation()} className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-surface-3 bg-surface-2 text-fg lg:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <h2 className="min-w-0 flex-1 truncate text-sm font-bold">{t(id ? 'content.board.card' : 'content.board.new')}</h2><Help id="board.card" inDialog />
          <button type="button" onClick={close} aria-label={t('content.board.close')} className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {!draft && !error && <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
          {draft && (
            <>
              {!editable && <p className="rounded-xl bg-surface px-3 py-2 text-[11px] text-fg-muted">{t('content.board.readOnly')}</p>}
              <label className="block"><span className={label}>{t('content.board.field.title')}</span>
                <input value={draft.title} disabled={!editable} maxLength={200} dir="auto" onChange={e => set('title', e.target.value)} className={`${input} py-2.5 font-bold`} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block"><span className={label}>{t('content.board.field.stage')}</span>
                  <select value={draft.stage} disabled={!editable} onChange={e => set('stage', e.target.value)} className={input}>{stages.map(s => <option key={s} value={s}>{t(`content.board.stage.${s}`)}</option>)}</select>
                </label>
                <label className="block"><span className={label}>{t('content.board.field.due')}</span>
                  <input type="date" value={draft.due_date || ''} disabled={!editable || (!!id && !me.manager)} onChange={e => set('due_date', e.target.value || null)} className={input} />
                </label>
              </div>
              <div><span className={label}>{t('content.board.field.assignee')}</span>
                {me.manager ? (
                  <select value={draft.assignee_id || ''} onChange={e => set('assignee_id', e.target.value || null)} aria-label={t('content.board.field.assignee')} className={input}>
                    <option value="">{t('content.board.nobody')}</option>
                    {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                ) : (
                  <p className="flex items-center gap-2 text-xs font-bold">
                    <span className="min-w-0 flex-1 truncate">{owner?.name || t('content.board.nobody')}</span>
                    {!saved.assignee_id && <button type="button" onClick={() => set('assignee_id', draft.assignee_id ? null : me.id)} className="rounded-lg border border-brand px-3 py-1.5 text-[11px] text-brand">{t(draft.assignee_id ? 'content.board.unclaim' : 'content.board.claim')}</button>}
                    {saved.assignee_id === me.id && <button type="button" onClick={() => set('assignee_id', draft.assignee_id ? null : me.id)} className="rounded-lg border border-surface-3 px-3 py-1.5 text-[11px] text-fg-muted">{t(draft.assignee_id ? 'content.board.leave' : 'content.board.keep')}</button>}
                  </p>
                )}
              </div>
              {FIELDS.map(([key, max, rows]) => (
                <label key={key} className="block"><span className={label}>{t(`content.board.field.${key}`)}</span>
                  <textarea value={draft[key]} disabled={!editable} maxLength={max} rows={rows} dir="auto" onChange={e => set(key, e.target.value)} className={`${input} resize-y leading-relaxed`} />
                </label>
              ))}

              <section className="space-y-2 rounded-2xl border border-surface-3 bg-surface p-3">
                <h3 className="text-xs font-extrabold">{t('content.board.video')}</h3>
                {draft.drive_file_id ? (
                  <p className="flex items-center gap-2 text-xs">
                    <span className="line-clamp-2 min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]" dir="auto">{draft.drive_file_name}</span>
                    {editable && !published && <button type="button" onClick={() => { setDraft(d => ({ ...d, drive_file_id: null, drive_file_name: null })); setPicking(false) }} className="shrink-0 text-[11px] font-bold text-danger">{t('content.board.unlink')}</button>}
                  </p>
                ) : picking
                  ? <DriveBrowser browse={browse} selected={null} used={NO_VIDEOS} language={language} onSelect={(v) => { if (v) { setDraft(d => ({ ...d, drive_file_id: v.id, drive_file_name: v.name })); setPicking(false) } }} />
                  : <button type="button" disabled={!editable} onClick={() => setPicking(true)} className="w-full rounded-xl border border-dashed border-surface-3 py-2.5 text-xs font-bold text-brand disabled:opacity-50">{t('content.board.link')}</button>}
                <p className="text-[10px] leading-relaxed text-fg-subtle">{t('content.board.videoNote')}</p>
                {full?.review && draft.drive_file_id === full.task.drive_file_id && full.review.status === 'done' && (
                  <p className="text-[11px] font-semibold">{t('content.board.reviewed', { verdict: t(`content.reviewer.verdict.${full.review.verdict}`), score: num(full.review.hook_score, language) })}</p>
                )}
                {full?.posts?.map((p, i) => {
                  const platform = platformOf(p.platform)
                  return (
                    <p key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-surface-3 pt-2 text-[11px]">
                      <platform.Icon size={13} style={{ color: platform.color }} />
                      <b>{t(`content.status.${p.status}`)}</b>
                      <span className="text-fg-muted">{dateTime(p.published_at || p.scheduled_at, language)}</span>
                      {p.result?.skip_rate != null && <span>{t('content.perf.metric.skip_rate')}: <b>{skip(p.result.skip_rate)}</b></span>}
                      {p.result?.reach != null && <span>{t('content.perf.metric.reach')}: <b>{num(p.result.reach, language)}</b></span>}
                      {p.result?.views != null && <span>{t('content.perf.metric.views')}: <b>{num(p.result.views, language)}</b></span>}
                      {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={t('content.board.openPost')} className="text-brand"><ExternalLink size={12} /></a>}
                    </p>
                  )
                })}
              </section>

              {id && (
                <section className="space-y-2">
                  <h3 className="text-xs font-extrabold">{t('content.board.log')}</h3>
                  <div className="flex gap-2">
                    <input value={note} maxLength={2000} dir="auto" placeholder={t('content.board.comment')} aria-label={t('content.board.comment')} onChange={e => setNote(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && note.trim() && !busy) comment() }} className={input} />
                    <button type="button" onClick={comment} disabled={busy || !note.trim() || dirty} className="shrink-0 rounded-xl bg-brand px-3 text-xs font-bold text-white disabled:opacity-50">{t('content.board.send')}</button>
                  </div>
                  <ul className="space-y-1.5">
                    {full?.events?.map(e => (
                      <li key={e.id} className={`rounded-xl px-3 py-2 text-[11px] leading-relaxed ${e.type === 'comment' ? 'border border-surface-3 bg-surface' : 'text-fg-muted'}`}>
                        <b>{e.by_name || t('content.board.auto')}</b>{' '}
                        {e.type === 'comment' ? <span className="whitespace-pre-wrap" dir="auto">{e.note}</span>
                          : e.type === 'stage' ? t('content.board.event.stage', { from: t(`content.board.stage.${e.from_value}`), to: t(`content.board.stage.${e.to_value}`) })
                            : e.type === 'assign' ? t(e.to_value ? 'content.board.event.assign' : 'content.board.event.unassign', { name: e.to_name || '—' })
                              : e.type === 'due' ? t('content.board.event.due', { date: e.to_value ? dayTitle(e.to_value, language) : '—' })
                                : t(`content.board.event.${e.type}`)}
                        <span className="block text-[10px] text-fg-subtle">{dateTime(e.at, language)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="space-y-2 border-t border-surface-3 px-4 py-3 pb-safe">
          {error && <p role="alert" className="flex items-center gap-2 text-xs font-semibold text-danger"><span className="min-w-0 flex-1">{error}</span>{id && <button type="button" onClick={load} className="shrink-0 underline">{t('content.board.reload')}</button>}</p>}
          <div className="flex items-center gap-2">
            {id && full && (me.manager || (full.task.created_by === me.id && full.task.stage === 'idea')) && <button type="button" onClick={remove} disabled={busy} className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-danger hover:bg-danger/10"><Trash2 size={14} />{t('content.board.remove')}</button>}
            <button type="button" onClick={save} disabled={busy || !editable || !draft || !dirty || !draft.title.trim()} className="ms-auto rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">{t(id ? 'content.board.save' : 'content.board.create')}</button>
          </div>
        </footer>
      </div>
    </div>
  )
}

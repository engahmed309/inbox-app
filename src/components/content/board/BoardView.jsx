// لوحة الإنتاج: كل فكرة كارت. على الموبايل مرحلة في المرة، وعلى الشاشة الكبيرة أعمدة
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Clock, Film, User, Sparkles } from 'lucide-react'
import TaskPanel from './TaskPanel'
import { dayTitle, num } from '../contentUtils'

export const STAGES = ['idea', 'script', 'filming', 'editing', 'review', 'ready', 'scheduled', 'published']
const FINISHED = ['scheduled', 'published']
export const isLate = (task, today) => !!task.due_date && task.due_date < today && !FINISHED.includes(task.stage)
const byDue = (a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || b.created_at.localeCompare(a.created_at)

function Card({ task, members, today, language, onOpen }) {
  const { t } = useTranslation()
  const owner = members.find(m => m.id === task.assignee_id)
  const late = isLate(task, today)
  return (
    <button type="button" onClick={() => onOpen(task.id)} className={`block w-full rounded-2xl border bg-surface p-3 text-start hover:border-brand ${late ? 'border-danger/60' : 'border-surface-3'}`}>
      <span className="line-clamp-3 text-xs font-bold leading-relaxed [overflow-wrap:anywhere]" dir="auto">{task.title}</span>
      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-fg-muted">
        <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${owner ? 'bg-surface-3' : 'border border-dashed border-surface-3 text-fg-subtle'}`}><User size={10} />{owner?.name || t('content.board.nobody')}</span>
        {task.due_date && <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${late ? 'bg-danger/15 text-danger' : 'bg-surface-3'}`}><Clock size={10} />{late ? `${t('content.board.late')} · ` : ''}{dayTitle(task.due_date, language)}</span>}
        {task.drive_file_id && <Film size={12} aria-label={t('content.board.hasVideo')} className="text-brand" />}
        {task.source_kind && <span className="flex items-center gap-1 text-fg-subtle"><Sparkles size={10} />{t(`content.board.source.${task.source_kind}`)}</span>}
      </span>
    </button>
  )
}

export default function BoardView({ api, browse, language, initialTask }) {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [who, setWho] = useState('all')                    // all | mine | none | معرف موظف
  const [stage, setStage] = useState(null)                 // للموبايل
  const [open, setOpen] = useState(initialTask || null)    // معرف الكارت، أو 'new'
  const load = useCallback(() => api.board().then(d => { setData(d); setError(null) }, err => setError(err.message)), [api])
  useEffect(() => { load() }, [load])
  // الكروت بتتحرك من ناس تانية ومن النشر: بنحدّث كل دقيقة والشاشة ظاهرة
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 60000)
    return () => clearInterval(id)
  }, [load])

  if (error && !data) return <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{error}</p>
  if (!data) return <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>

  const { me, members, today } = data
  const match = (task) => (who === 'all' ? true : who === 'mine' ? task.assignee_id === me.id : who === 'none' ? !task.assignee_id : task.assignee_id === who)
  const shown = data.tasks.filter(match).sort(byDue)
  const late = shown.filter(task => isLate(task, today)).length
  const of = (key) => shown.filter(task => task.stage === key)
  const current = stage || STAGES.find(key => of(key).length) || 'idea'
  const chip = (active) => `rounded-full border px-3 py-1.5 text-[11px] font-bold ${active ? 'border-brand bg-brand text-white' : 'border-surface-3 bg-surface-2 text-fg-muted'}`
  const empty = <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-6 text-center text-[11px] text-fg-subtle">{t('content.board.emptyStage')}</p>
  const cards = (key) => (of(key).length ? of(key).map(task => <Card key={task.id} task={task} members={members} today={today} language={language} onOpen={setOpen} />) : empty)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {['all', 'mine', 'none'].map(key => <button key={key} type="button" aria-pressed={who === key} onClick={() => setWho(key)} className={chip(who === key)}>{t(`content.board.who.${key}`)}</button>)}
        {me.manager && (
          <select value={['all', 'mine', 'none'].includes(who) ? '' : who} onChange={e => setWho(e.target.value || 'all')} aria-label={t('content.board.who.member')} className="rounded-full border border-surface-3 bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-fg-muted">
            <option value="">{t('content.board.who.member')}</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        <button type="button" onClick={() => setOpen('new')} className="ms-auto flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark"><Plus size={14} />{t('content.board.new')}</button>
      </div>
      {late > 0 && <p className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-xs font-bold text-danger">{t('content.board.lateCount', { value: num(late, language) })}</p>}
      {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}

      <div className="lg:hidden">
        <div className="flex gap-1.5 overflow-x-auto pb-2" role="tablist" aria-label={t('content.perf.tab.board')}>
          {STAGES.map(key => (
            <button key={key} role="tab" aria-selected={current === key} onClick={() => setStage(key)} className={`${chip(current === key)} flex shrink-0 items-center gap-1.5`}>
              {t(`content.board.stage.${key}`)}<span className="tabular-nums opacity-80">{num(of(key).length, language)}</span>
            </button>
          ))}
        </div>
        <div className="space-y-2">{cards(current)}</div>
      </div>

      <div className="hidden gap-3 overflow-x-auto pb-2 lg:flex">
        {STAGES.map(key => (
          <section key={key} className="w-60 shrink-0 space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-2">
            <h2 className="flex items-center justify-between px-1 text-xs font-extrabold">{t(`content.board.stage.${key}`)}<span className="tabular-nums text-fg-subtle">{num(of(key).length, language)}</span></h2>
            {cards(key)}
          </section>
        ))}
      </div>

      {open && (
        <TaskPanel key={open} id={open === 'new' ? null : open} api={api} browse={browse} members={members} me={me} language={language}
          onClose={() => { setOpen(null); load() }} onCreated={(id) => { setOpen(id); load() }} />
      )}
    </div>
  )
}

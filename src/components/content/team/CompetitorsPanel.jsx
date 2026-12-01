// مراقب المنافسين: إضافة حسابات، أرقامهم العامة وأعلى منشوراتهم، وتحليل المحلل تحتها
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2, ExternalLink, RefreshCw, ShieldAlert, KeyRound } from 'lucide-react'
import AgentPanel from './AgentPanel'
import { compact, shortDate } from '../performance/perfUtils'
import { num, dateTime } from '../contentUtils'
import { useContentAccess } from '../access'
import Help from '../help/Help'

export default function CompetitorsPanel({ team, growth, language }) {
  const { t } = useTranslation()
  const access = useContentAccess()                        // الإضافة والمسح لمدير المحتوى
  const [state, setState] = useState({ data: null, error: null, off: false })
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState(null)
  const load = useCallback(() => growth.competitors.list().then(
    data => setState({ data, error: null, off: false }),
    err => setState({ data: null, error: err.message, off: err.status === 404 })
  ), [])                                                           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  const run = async (key, work) => {
    setBusy(key); setMessage(null)
    try { await work() } catch (err) { setMessage(err.message) } finally { setBusy(null); load() }
  }
  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    run('add', async () => {
      const result = await growth.competitors.add(name.trim())
      setName('')
      if (!result.ok) setMessage(result.permission ? t('content.competitors.needsPermission') : result.error)
    })
  }
  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.growth.off')}</p>
  const data = state.data

  return (
    <div className="space-y-3">
      <section className="space-y-2 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
        <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.competitors.intro')}</p>
        {access.manage && <form onSubmit={add} className="flex gap-2">
          <input value={name} onChange={e => setName(e.target.value)} dir="ltr" placeholder="@account" aria-label={t('content.competitors.add')} className="min-w-0 flex-1 rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand" />
          <button type="submit" disabled={busy === 'add' || !name.trim()} className="flex items-center gap-1 rounded-xl bg-brand px-4 text-xs font-bold text-white disabled:opacity-40"><Plus size={14} />{busy === 'add' ? t('content.saving') : t('content.competitors.add')}</button>
        </form>}
        {message && <p role="alert" className="text-xs font-semibold text-danger" dir="auto">{message}</p>}
      </section>

      {data?.needs_permission && access.admin && (
        <section className="rounded-3xl border border-warning/50 bg-warning/10 p-3 text-xs leading-relaxed sm:p-4">
          <h3 className="mb-1 flex items-center gap-2 font-extrabold text-warning"><KeyRound size={15} />{t('content.competitors.permissionTitle')}</h3>
          <ol className="list-decimal space-y-1 ps-4">{[1, 2, 3].map(step => <li key={step}>{t(`content.competitors.step${step}`)}</li>)}</ol>
        </section>
      )}

      {state.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{state.error}</p>}
      {!data && !state.error && <p className="py-6 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
      {data?.competitors.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.competitors.empty')}</p>}
      {data?.competitors.length > 0 && (
        <div className="flex justify-end">
          <button type="button" disabled={!!busy} onClick={() => run('refresh', () => growth.competitors.refresh())} className="flex items-center gap-1.5 text-[11px] font-bold text-brand disabled:opacity-40"><RefreshCw size={12} className={busy === 'refresh' ? 'animate-spin' : ''} />{t('content.competitors.refresh')}</button>
        </div>
      )}
      {data?.competitors.map(c => (
        <section key={c.id} className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
          <header className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-bold" dir="auto">{c.name}</h3>
              <a href={`https://www.instagram.com/${c.username}/`} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-[11px] text-brand hover:underline">@{c.username}</a>
            </div>
            {access.manage && <button type="button" disabled={!!busy} aria-label={t('content.competitors.remove')} title={t('content.competitors.remove')} onClick={() => window.confirm(t('content.competitors.confirmRemove', { name: c.username })) && run(c.id, () => growth.competitors.remove(c.id))} className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-danger"><Trash2 size={14} /></button>}
          </header>
          {c.status !== 'ok' && <p className="mt-1 text-[11px] font-semibold text-warning" dir="auto">{c.status === 'needs_permission' ? t('content.competitors.needsPermission') : c.error || t('content.competitors.waiting')}</p>}
          {c.followers !== null && (
            <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-fg-muted">
              <span>{t('content.growth.followers')}: <b className="text-fg">{compact(c.followers, language)}</b></span>
              {c.followers_week_change !== null && <span>{t('content.growth.week')}: <bdi className="font-bold text-fg">{c.followers_week_change > 0 ? '+' : ''}{num(c.followers_week_change, language)}</bdi></span>}
              <span>{t(c.posts_capped ? 'content.competitors.perWeekAtLeast' : 'content.competitors.perWeek', { value: num(c.posts_per_week, language) })}</span>
              {c.last_fetched_at && <span>{dateTime(c.last_fetched_at, language)}</span>}
            </p>
          )}
          {c.top.length > 0 && (
            <>
              <p className="mt-2 text-[11px] font-bold">{t('content.competitors.top')}</p>
              <ul className="mt-1 space-y-1.5">
                {c.top.map(p => (
                  <li key={p.media_id} className="rounded-xl bg-surface px-3 py-2">
                    <p className="line-clamp-2 text-xs [overflow-wrap:anywhere]" dir="auto">{p.caption || t('content.perf.noCaption')}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-fg-subtle">
                      <span>{shortDate(p.published_at, language)}</span>
                      {p.vs_usual !== null && <span className="font-bold text-success">{t('content.competitors.vsTheirs', { value: num(p.vs_usual, language) })}</span>}
                      {p.views !== null && <span>{t('content.perf.metric.views')} {compact(p.views, language)}</span>}
                      {p.likes !== null && <span>{t('content.perf.metric.likes')} {compact(p.likes, language)}</span>}
                      {p.comments !== null && <span>{t('content.perf.metric.comments')} {compact(p.comments, language)}</span>}
                      {p.flag && <span className="flex items-center gap-1 font-bold text-danger"><ShieldAlert size={10} />{t('content.competitors.claim')}</span>}
                      {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-brand hover:underline"><ExternalLink size={10} />{t('content.competitors.open')}</a>}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ))}
      <div className="flex items-center gap-1 pt-2"><h2 className="text-sm font-bold">{t('content.competitors.analyst')}</h2><Help id="competitors.analyst" /></div>
      <AgentPanel agent="competitors" team={team} language={language} />
    </div>
  )
}

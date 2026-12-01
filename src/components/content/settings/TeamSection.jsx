// فريق المحتوى: صلاحيات كل موظف وحده الشهري وتجميده، وإضافة موظف جديد
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { UserPlus, PauseCircle, PlayCircle } from 'lucide-react'
import { dateTime } from '../contentUtils'
import { Card, Switch, CapInput, money } from './parts'

const EMPTY = { name: '', email: '', password: '', manager: false, publish: false }

export default function TeamSection({ data, language, actions, busy }) {
  const { t } = useTranslation()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const { members, settings } = data
  const general = settings.caps.member_usd
  const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'

  const add = async (e) => {
    e.preventDefault()
    if (await actions.addMember(form)) { setForm(EMPTY); setAdding(false) }
  }

  return (
    <div className="space-y-3">
      <Card title={t('content.settings.team.generalCap')} note={t('content.settings.team.generalCapNote')}>
        <CapInput label={t('content.settings.team.perMember')} value={general} allowEmpty placeholder={t('content.settings.team.noCap')} busy={busy} onSave={(value) => actions.save({ caps: { member_usd: value } })} />
      </Card>

      {members.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-8 text-center text-sm text-fg-subtle">{t('content.settings.team.empty')}</p>}
      {members.map(m => (
        <Card key={m.id}>
          <header className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-1.5 text-sm font-bold"><bdi className="truncate">{m.name}</bdi>{m.supervisor && <span className="shrink-0 rounded-full bg-brand/15 px-2 py-0.5 text-[10px] text-brand">{t('settings.common.roleSupervisor')}</span>}</h3>
              <p className="break-all text-[11px] text-fg-muted" dir="ltr">{m.email}</p>
              <p className="text-[10px] text-fg-subtle">{m.suspended ? <span className="font-bold text-danger">{t('content.settings.team.suspended')}</span> : m.last_seen_at ? t('content.settings.team.lastSeen', { time: dateTime(m.last_seen_at, language) }) : t('content.settings.team.never')}</p>
            </div>
            {/* المشرف: الإيقاف بيقفل حسابه كله، فبيتعمل من إعدادات الموظفين مش من هنا */}
            {!m.supervisor && <button type="button" disabled={busy} onClick={() => window.confirm(t(m.suspended ? 'content.settings.team.confirmResume' : 'content.settings.team.confirmSuspend', { name: m.name })) && actions.suspend(m.id, !m.suspended)}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-surface-3 px-2.5 py-1.5 text-[11px] font-bold text-fg-muted hover:text-fg disabled:opacity-50">
              {m.suspended ? <PlayCircle size={13} /> : <PauseCircle size={13} />}{t(m.suspended ? 'content.settings.team.resume' : 'content.settings.team.suspend')}
            </button>}
          </header>
          {m.supervisor && <p className="text-[11px] leading-relaxed text-fg-muted">{t('content.settings.team.supervisorNote')}</p>}
          <Switch label={t('content.settings.team.manager')} note={t('content.settings.team.managerNote')} checked={m.manager} disabled={busy} onChange={(value) => actions.updateMember(m.id, { manager: value })} />
          <Switch label={t('content.settings.team.publish')} note={t('content.settings.team.publishNote')} checked={m.manager || m.publish} disabled={busy || m.manager} onChange={(value) => actions.updateMember(m.id, { publish: value })} />
          <CapInput label={t('content.settings.team.ownCap')} value={m.cap_usd} allowEmpty busy={busy}
            placeholder={general === null || general === undefined ? t('content.settings.team.noCap') : money(general, language)} onSave={(value) => actions.updateMember(m.id, { cap_usd: value })} />
        </Card>
      ))}

      {!adding ? (
        <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/60 py-4 text-sm font-bold text-brand hover:bg-brand/10"><UserPlus size={16} />{t('content.settings.team.add')}</button>
      ) : (
        <Card title={t('content.settings.team.add')} note={t('content.settings.team.addNote')}>
          <form onSubmit={add} className="space-y-3">
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={t('settings.common.name')} aria-label={t('settings.common.name')} dir="auto" required className={field} />
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder={t('settings.common.email')} aria-label={t('settings.common.email')} dir="ltr" required className={field} />
            <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder={t('content.settings.team.password')} aria-label={t('content.settings.team.password')} dir="ltr" autoComplete="new-password" minLength={6} className={field} />
            <Switch label={t('content.settings.team.manager')} checked={form.manager} onChange={(value) => setForm(f => ({ ...f, manager: value }))} />
            <Switch label={t('content.settings.team.publish')} checked={form.manager || form.publish} disabled={form.manager} onChange={(value) => setForm(f => ({ ...f, publish: value }))} />
            <div className="flex gap-2">
              <button type="submit" disabled={busy || !form.name.trim() || !form.email.trim()} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white disabled:opacity-50">{t(form.password ? 'content.settings.team.create' : 'content.settings.team.invite')}</button>
              <button type="button" onClick={() => { setAdding(false); setForm(EMPTY) }} className="rounded-xl bg-surface-3 px-4 text-sm font-semibold text-fg-muted">{t('settings.common.cancel')}</button>
            </div>
          </form>
        </Card>
      )}
    </div>
  )
}

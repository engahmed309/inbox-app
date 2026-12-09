// إعدادات قسم المحتوى — للأدمن بس: الفريق، وموظفين الـAI وحدود صرفهم، والتشغيل التلقائي، والربط، والاستهلاك
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Users, Bot, Repeat, Plug, Wallet, CircleCheck, CircleX, ExternalLink } from 'lucide-react'
import BackArrow from '../components/BackArrow'
import { API_URL, apiFetch } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { settingsLocked } from '../lib/roles'
import { useToast } from '../contexts/ToastContext'
import { useLanguage } from '../contexts/LanguageContext'
import { ContentAccess } from '../components/content/access'
import TeamSection from '../components/content/settings/TeamSection'
import UsageView from '../components/content/settings/UsageView'
import VoiceSetup from '../components/content/VoiceSetup'
import { Card, Switch, CapInput, Meter } from '../components/content/settings/parts'
import { platformOf } from '../components/content/platforms'
import { timeCairo, num } from '../components/content/contentUtils'
import Help from '../components/content/help/Help'

const SECTIONS = [['team', Users], ['agents', Bot], ['auto', Repeat], ['links', Plug], ['usage', Wallet]]
// كل موظف AI تحت أنهي حد صرف
const GROUPS = [
  ['reviewer_usd', ['reviewer']],
  ['team_usd', ['manager', 'script', 'trend', 'competitors', 'hooks', 'cover', 'clips', 'fixer']],
  ['transcribe_usd', ['transcribe']],
  ['rules_usd', ['rules']]
]
const ADMIN_ACCESS = { publish: true, manage: true, admin: true, settings: true }

async function request(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status })
  return data
}
const send = (path, method, body) => request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })

export default function ContentSettingsScreen() {
  const { t } = useTranslation()
  const { agent } = useAuth()
  const { language } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const section = SECTIONS.some(([key]) => key === params.get('section')) ? params.get('section') : 'team'
  const [data, setData] = useState(null)
  const [usage, setUsage] = useState(null)
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => request('/content/settings').then(d => { setData(d); setError(null) }, err => setError(err.message)), [])
  const loadUsage = useCallback((month) => request(`/content/usage${month ? `?month=${month}` : ''}`), [])
  const refreshUsage = useCallback(() => loadUsage().then(setUsage, () => setUsage(null)), [loadUsage])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (section === 'agents') refreshUsage() }, [section, refreshUsage])
  useEffect(() => { if (section === 'links') request('/content/health').then(setHealth, () => setHealth(null)) }, [section])

  const voice = useMemo(() => ({
    status: () => request('/content/voice'), saveKey: (key) => send('/content/voice/key', 'PUT', { key }),
    removeKey: () => request('/content/voice/key', { method: 'DELETE' }), tryVideo: (id) => send('/content/voice/try', 'POST', { drive_file_id: id })
  }), [])
  const browse = useCallback((query) => request(`/content/drive?${new URLSearchParams(query)}`), [])

  // كل تغيير بيتحفظ على طول، وبعدها بنقرا من السيرفر عشان اللي ظاهر يبقى هو المحفوظ فعلًا
  const run = async (work, done) => {
    setBusy(true)
    try { await work(); await load(); if (section === 'agents') await refreshUsage(); toast.success(done || t('content.settings.saved')); return true }
    catch (err) { toast.error(err.message); await load(); return false } finally { setBusy(false) }
  }
  const actions = {
    save: (patch) => run(() => send('/content/settings', 'PUT', patch)),
    updateMember: (id, changes) => run(() => send(`/content/settings/members/${id}`, 'PATCH', changes)),
    suspend: (id, suspend) => run(() => send(`/admin/agent/${id}/${suspend ? 'suspend' : 'unsuspend'}`, 'POST', {})),
    addMember: ({ name, email, password, manager, publish }) => run(() => send(password ? '/admin/create-agent' : '/admin/invite-agent', 'POST', {
      name: name.trim(), email: email.trim(), ...(password ? { password } : {}), role: 'content', content_access: { manager, publish: manager || publish }
    }), t(password ? 'content.settings.team.created' : 'content.settings.team.invited'))
  }

  if (agent && (agent.role !== 'admin' || settingsLocked(agent))) return <Navigate to="/content" replace />
  const settings = data?.settings

  return (
    <ContentAccess.Provider value={ADMIN_ACCESS}>
      <div className="flex h-full flex-col bg-surface text-fg">
        <header className="shrink-0 border-b border-surface-3 bg-surface-2 pt-safe">
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3">
            <button onClick={() => navigate('/content')} aria-label={t('content.back')} className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3 hover:text-fg"><BackArrow size={18} /></button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-bold">{t('content.settings.title')}</h1>
              <p className="truncate text-[11px] text-fg-subtle">{t('content.settings.subtitle')}</p>
            </div>
          </div>
          <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-3 pb-2" role="tablist" aria-label={t('content.settings.title')}>
            {SECTIONS.map(([key, Icon]) => (
              <button key={key} role="tab" aria-selected={section === key} onClick={() => setParams({ section: key }, { replace: true })}
                className={`flex flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-bold sm:text-xs ${section === key ? 'bg-brand/15 text-brand' : 'text-fg-muted hover:bg-surface-3'}`}>
                <Icon size={13} />{t(`content.settings.section.${key}`)}
              </button>
            ))}
          </nav>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-3 p-3">
            {error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{error}</p>}
            {!data && !error && <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}

            <div className="flex flex-wrap justify-end gap-1.5">
              {(section === 'agents' ? ['agents', 'caps'] : [section]).map(key => <Help key={key} id={`settings.${key}`} label={t(`content.help.settings.${key}`)} />)}
            </div>
            {data && section === 'team' && <TeamSection data={data} language={language} actions={actions} busy={busy} />}

            {data && section === 'agents' && GROUPS.map(([capKey, keys]) => (
              <Card key={capKey} title={t(`content.settings.caps.${capKey}`)}>
                {usage?.caps?.[capKey] && <Meter label={t('content.settings.usage.thisMonth')} spent={usage.caps[capKey].spent_usd} cap={settings.caps[capKey]} language={language} />}
                <CapInput label={t('content.settings.agents.monthlyCap')} value={settings.caps[capKey]} busy={busy} onSave={(value) => actions.save({ caps: { [capKey]: value } })} />
                <div className="space-y-3 border-t border-surface-3 pt-3">
                  {keys.map(key => <Switch key={key} label={t(`content.settings.services.${key}`)} note={t(`content.settings.agents.about.${key}`)} checked={settings.agents[key] !== false} disabled={busy} onChange={(value) => actions.save({ agents: { [key]: value } })} />)}
                </div>
              </Card>
            ))}
            {data && section === 'agents' && (
              <Card>
                <Switch label={t('content.settings.services.audience')} note={t('content.settings.agents.about.audience')} checked={settings.agents.audience !== false} disabled={busy} onChange={(value) => actions.save({ agents: { audience: value } })} />
                <p className="text-[11px] text-fg-muted">{t('content.settings.agents.free')}</p>
              </Card>
            )}

            {data && section === 'auto' && (
              <>
                <Card>
                  <Switch label={t('content.settings.auto.review')} note={t('content.settings.auto.reviewNote')} checked={!!settings.auto.review} disabled={busy} onChange={(value) => actions.save({ auto: { review: value } })} />
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <span className="min-w-0 flex-1">{t('content.settings.auto.perDay')}</span>
                    <select value={settings.auto.review_per_day} disabled={busy || !settings.auto.review} onChange={e => actions.save({ auto: { review_per_day: Number(e.target.value) } })} className="rounded-lg border border-surface-3 bg-surface px-3 py-1.5 text-xs text-fg disabled:opacity-50">
                      {Array.from({ length: 10 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{num(n, language)}</option>)}
                    </select>
                  </label>
                </Card>
                <Card><Switch label={t('content.settings.auto.weekly')} note={t('content.settings.auto.weeklyNote')} checked={!!settings.auto.weekly_report} disabled={busy} onChange={(value) => actions.save({ auto: { weekly_report: value } })} /></Card>
                <Card><Switch label={t('content.settings.auto.rules')} note={t('content.settings.auto.rulesNote')} checked={!!settings.auto.rule_tagging} disabled={busy} onChange={(value) => actions.save({ auto: { rule_tagging: value } })} /></Card>
                <Card><Switch label={t('content.settings.auto.reminders')} note={t('content.settings.auto.remindersNote')} checked={!!settings.auto.board_reminders} disabled={busy} onChange={(value) => actions.save({ auto: { board_reminders: value } })} /></Card>
                <Card><Switch label={t('content.settings.auto.breakouts')} note={t('content.settings.auto.breakoutsNote')} checked={!!settings.auto.breakout_alerts} disabled={busy} onChange={(value) => actions.save({ auto: { breakout_alerts: value } })} /></Card>
                <p className="px-1 text-[11px] leading-relaxed text-fg-subtle">{t('content.settings.auto.note')}</p>
              </>
            )}

            {data && section === 'links' && (
              <>
                <Card title={t('content.settings.links.title')} note={health?.checked_at ? t('content.health.checkedAt', { time: timeCairo(health.checked_at, language) }) : undefined}>
                  {!health && <p className="text-xs text-fg-subtle">{t('content.loading')}</p>}
                  <ul className="space-y-1.5">
                    {Object.entries(health?.items || {}).map(([key, item]) => (
                      <li key={key} className="flex items-start gap-2 text-xs">
                        {item.ok ? <CircleCheck size={15} className="mt-0.5 shrink-0 text-success" /> : <CircleX size={15} className="mt-0.5 shrink-0 text-danger" />}
                        <span className="min-w-0 flex-1"><b>{key === 'drive' ? 'Google Drive' : platformOf(key).name}</b> · {t(item.ok ? 'content.settings.links.ok' : 'content.settings.links.broken')}{!item.ok && item.error && <bdi className="mt-0.5 block break-words text-[11px] text-danger">{item.error}</bdi>}</span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => navigate('/settings')} className="flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"><ExternalLink size={12} />{t('content.settings.links.channels')}</button>
                </Card>
                <VoiceSetup voice={voice} browse={browse} language={language} />
                <Card title={t('content.settings.links.switches')} note={t('content.settings.links.switchesNote')}>
                  <ul className="space-y-1 text-xs">{Object.entries(data.switches).map(([name, on]) => <li key={name} className="flex items-center gap-2">{on ? <CircleCheck size={13} className="text-success" /> : <CircleX size={13} className="text-fg-subtle" />}{t(`content.settings.links.switch.${name}`)}</li>)}</ul>
                </Card>
              </>
            )}

            {section === 'usage' && <UsageView load={loadUsage} language={language} />}
          </div>
        </main>
      </div>
    </ContentAccess.Provider>
  )
}

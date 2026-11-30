// نشر المحتوى: جدولة فيديوهات من فولدر النشر على Drive (للأدمن بس)
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Clapperboard, Plus, X, RefreshCw, ExternalLink, Youtube, Film } from 'lucide-react'
import { API_URL, apiFetch } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLanguage } from '../contexts/LanguageContext'
import BackArrow from '../components/BackArrow'
import { cairoInputToIso, isoToCairoInput, formatCairo } from '../lib/cairoTime'

const STATUS_STYLE = {
  scheduled: 'bg-brand/15 text-brand',
  uploading: 'bg-amber-500/15 text-amber-500',
  uploaded: 'bg-sky-500/15 text-sky-400',
  published: 'bg-success/15 text-success',
  failed: 'bg-danger/15 text-danger',
  cancelled: 'bg-surface-3 text-fg-muted'
}
const ACTIVE = ['scheduled', 'uploading', 'uploaded']

async function request(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code })
  return data
}
const post = (path, body) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })

const minutes = (sec) => (sec == null ? '—' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)
const megabytes = (bytes) => (bytes >= 1073741824 ? `${(bytes / 1073741824).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1048576))} MB`)

export default function ContentScreen() {
  const { t } = useTranslation()
  const { agent } = useAuth()
  const { language } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [disabled, setDisabled] = useState(false)
  const [error, setError] = useState(null)
  const [scheduling, setScheduling] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await request('/content/posts')
      setPosts(data.posts || []); setError(null); setDisabled(false)
    } catch (err) {
      if (err.status === 404) setDisabled(true)
      else setError(err.message)
    } finally { setLoading(false) }
  }, [])

  const hasActive = posts.some(p => ACTIVE.includes(p.status))
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!hasActive) return undefined
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [hasActive, load])

  if (agent && agent.role !== 'admin') return <Navigate to="/" replace />

  const cancel = async (p) => {
    if (!window.confirm(t('content.confirmCancel', { title: p.title }))) return
    setBusyId(p.id)
    try { await post(`/content/posts/${p.id}/cancel`); await load() }
    catch (err) { toast.error(err.message) } finally { setBusyId(null) }
  }

  const retry = async (p, confirmed = false) => {
    setBusyId(p.id)
    try { await post(`/content/posts/${p.id}/retry`, confirmed ? { confirmed_not_on_youtube: true } : {}); await load() }
    catch (err) {
      // الرفع كان بدأ: لازم الأدمن يتأكد من يوتيوب الأول عشان الفيديو مايتنشرش مرتين
      if (err.code === 'confirm_needed' && window.confirm(`${err.message}\n\n${t('content.confirmRetry')}`)) return retry(p, true)
      if (err.code !== 'confirm_needed') toast.error(err.message)
    } finally { setBusyId(null) }
  }

  return (
    <div className="min-h-screen bg-surface text-fg">
      <header className="sticky top-0 z-20 bg-surface-2 border-b border-surface-3">
        <div className="max-w-3xl mx-auto flex items-center gap-2 px-4 py-3">
          <button onClick={() => navigate('/')} className="w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg rounded-lg hover:bg-surface-3"><BackArrow size={18} /></button>
          <Clapperboard size={18} className="text-brand" />
          <h1 className="flex-1 text-sm font-semibold">{t('content.title')}</h1>
          <button onClick={load} title={t('content.refresh')} className="w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg rounded-lg hover:bg-surface-3"><RefreshCw size={15} /></button>
          {!disabled && (
            <button onClick={() => setScheduling(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand text-white text-xs font-semibold">
              <Plus size={14} /> {t('content.schedule')}
            </button>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-3">
        {loading && <p className="text-sm text-fg-subtle text-center py-10">{t('content.loading')}</p>}
        {disabled && <p className="text-sm text-fg-muted text-center py-10">{t('content.disabled')}</p>}
        {error && <p className="text-sm text-danger text-center">{error}</p>}
        {!loading && !disabled && !error && posts.length === 0 && <p className="text-sm text-fg-subtle text-center py-10">{t('content.empty')}</p>}
        {!disabled && posts.map(p => (
          <div key={p.id} className="bg-surface-2 border border-surface-3 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-start gap-2.5">
              <Youtube size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold break-words">{p.title}</p>
                <p className="text-[11px] text-fg-subtle break-words">{p.file_name}</p>
                <p className="text-xs text-fg-muted mt-1">{formatCairo(p.scheduled_at, language)} · {t(`content.privacy.${p.privacy}`)}</p>
              </div>
              <span className={`text-[11px] px-2 py-1 rounded-full whitespace-nowrap ${STATUS_STYLE[p.status] || ''}`}>{t(`content.status.${p.status}`)}</span>
            </div>
            {p.status === 'uploading' && (
              <div className="h-1.5 bg-surface-3 rounded-full overflow-hidden"><div className="h-full bg-amber-500 transition-all" style={{ width: `${p.progress || 3}%` }} /></div>
            )}
            {p.last_error && <p className="text-[11px] text-danger break-words">{p.last_error}</p>}
            <div className="flex items-center gap-2">
              {p.platform_url && (
                <a href={p.platform_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-brand hover:underline"><ExternalLink size={12} /> {t('content.openVideo')}</a>
              )}
              <span className="flex-1" />
              {p.status === 'failed' && !p.platform_post_id && (
                <button onClick={() => retry(p)} disabled={busyId === p.id} className="px-3 py-1.5 rounded-xl text-xs bg-brand/10 text-brand disabled:opacity-40">{t('content.retry')}</button>
              )}
              {['scheduled', 'failed'].includes(p.status) && (
                <button onClick={() => cancel(p)} disabled={busyId === p.id} className="px-3 py-1.5 rounded-xl text-xs bg-surface-3 text-fg-muted hover:text-danger disabled:opacity-40">{t('content.cancel')}</button>
              )}
            </div>
          </div>
        ))}
      </main>

      {scheduling && <ScheduleModal posts={posts} onClose={() => setScheduling(false)} onSaved={() => { setScheduling(false); toast.success(t('content.saved')); load() }} />}
    </div>
  )
}

function ScheduleModal({ posts, onClose, onSaved }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [videos, setVideos] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState('public')
  const [when, setWhen] = useState(() => isoToCairoInput(new Date(Date.now() + 2 * 3600 * 1000).toISOString()))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    request('/content/videos').then(d => setVideos(d.videos || [])).catch(err => setLoadError(err.message))
  }, [])

  const used = new Map(posts.filter(p => p.status !== 'cancelled' && p.status !== 'failed').map(p => [p.drive_file_id, p.status]))
  const pick = (v) => { setSelected(v); if (!title.trim()) setTitle(v.name.replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 100)) }

  const save = async () => {
    const iso = cairoInputToIso(when)
    if (!selected || !title.trim() || !iso) return
    setSaving(true)
    try {
      await post('/content/posts', { drive_file_id: selected.id, platform: 'youtube', title: title.trim(), description, privacy, scheduled_at: iso })
      onSaved()
    } catch (err) { toast.error(err.message); setSaving(false) }
  }

  const field = 'w-full bg-surface-3 rounded-xl px-3 py-2.5 text-sm text-fg outline-none focus:ring-1 focus:ring-brand/50'
  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/60" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="bg-surface-2 rounded-t-2xl lg:rounded-2xl w-full lg:w-[520px] max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-surface-2 flex items-center justify-between px-4 py-3 border-b border-surface-3">
          <span className="font-semibold text-sm text-fg">{t('content.schedule')}</span>
          <button onClick={onClose} className="text-fg-subtle hover:text-fg"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-3">
          <p className="text-[11px] font-semibold text-fg-muted">{t('content.pickVideo')}</p>
          {!videos && !loadError && <p className="text-xs text-fg-subtle">{t('content.loadingVideos')}</p>}
          {loadError && <p className="text-xs text-danger">{loadError}</p>}
          {videos && videos.length === 0 && <p className="text-xs text-fg-subtle">{t('content.noVideos')}</p>}
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {(videos || []).map(v => (
              <button key={v.id} onClick={() => pick(v)}
                className={`w-full flex items-center gap-2.5 text-start rounded-xl px-3 py-2 border ${selected?.id === v.id ? 'border-brand bg-brand/10' : 'border-surface-3 hover:bg-surface-3'}`}>
                <Film size={15} className="text-fg-muted flex-shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm text-fg truncate">{v.name}</span>
                  <span className="block text-[11px] text-fg-subtle">
                    {v.folder ? `${v.folder} · ` : ''}{minutes(v.duration_seconds)} · {megabytes(v.size)}{v.width ? ` · ${v.height > v.width ? t('content.vertical') : t('content.horizontal')}` : ''}
                    {used.has(v.id) ? ` · ${t(`content.status.${used.get(v.id)}`)}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {selected?.view_url && (
            <a href={selected.view_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-brand hover:underline"><ExternalLink size={12} /> {t('content.preview')}</a>
          )}
          <label className="block">
            <span className="flex justify-between text-[11px] font-semibold text-fg-muted mb-1"><span>{t('content.videoTitle')}</span><span>{title.length}/100</span></span>
            <input value={title} onChange={e => setTitle(e.target.value.slice(0, 100))} className={field} />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-fg-muted mb-1">{t('content.description')}</span>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} className={`${field} resize-y`} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[11px] font-semibold text-fg-muted mb-1">{t('content.when')}</span>
              <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} dir="ltr" className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-fg-muted mb-1">{t('content.visibility')}</span>
              <select value={privacy} onChange={e => setPrivacy(e.target.value)} className={field}>
                {['public', 'unlisted', 'private'].map(v => <option key={v} value={v}>{t(`content.privacy.${v}`)}</option>)}
              </select>
            </label>
          </div>
          <p className="text-[11px] text-fg-subtle">{privacy === 'public' ? t('content.hintPublic') : t('content.hintOther')}</p>
          <button onClick={save} disabled={saving || !selected || !title.trim()} className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-40">
            {saving ? t('content.saving') : t('content.save')}
          </button>
        </div>
      </div>
    </div>
  )
}

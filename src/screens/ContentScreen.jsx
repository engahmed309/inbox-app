// نشر المحتوى: جدولة فيديوهات من فولدر النشر على Drive (للأدمن بس). هنا البيانات والطلبات، والعرض في components/content
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { API_URL, apiFetch } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLanguage } from '../contexts/LanguageContext'
import ContentView from '../components/content/ContentView'

async function request(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code })
  return data
}
const post = (path, body) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })

export default function ContentScreen() {
  const { t } = useTranslation()
  const { agent } = useAuth()
  const { language } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const [posts, setPosts] = useState([])
  const [sourceError, setSourceError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [disabled, setDisabled] = useState(false)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    try {
      const data = await request('/content/posts')
      setPosts(data.posts || []); setError(null); setDisabled(false)
      return true
    } catch (err) {
      if (err.status === 404) setDisabled(true)
      else setError(err.message)
      return false
    } finally { setLoading(false); setNow(Date.now()) }
  }, [])

  // تصفح Drive. نتيجته كمان بتقول للشبكة المصدر سليم ولا مقطوع
  const browse = useCallback(async (params) => {
    try {
      const data = await request(`/content/drive?${new URLSearchParams(params)}`)
      setSourceError(null)
      return data
    } catch (err) {
      // أخطاء الطلب نفسه (400) مش معناها إن Drive مقطوع
      if (err.status !== 404 && err.status !== 400) setSourceError(err.message)
      throw err
    }
  }, [])
  const checkSource = useCallback(() => browse({ view: 'recent' }).then(() => true, () => false), [browse])

  useEffect(() => { load(); checkSource() }, [load, checkSource])

  // أثناء الرفع (أو قرب ميعاده) بنسأل كل ثانية ونص عشان الحركة والنسبة تبقى حية، وغير كده على مهلنا
  const live = posts.some(p => p.status === 'uploading')
    || posts.some(p => p.status === 'scheduled' && new Date(p.scheduled_at).getTime() - now < (p.privacy === 'public' ? 61 : 2) * 60000)
  const waiting = posts.some(p => ['scheduled', 'uploaded'].includes(p.status))
  const every = live ? 1500 : waiting ? 15000 : 60000
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, every)
    return () => clearInterval(id)
  }, [every, load])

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

  // زرار التحديث لازم يبيّن إنه اشتغل حتى لو مفيش جديد: بيلف (نص ثانية على الأقل) وبعدها رسالة بالنتيجة
  const refresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    const [postsOk, sourceOk] = await Promise.all([load(), checkSource(), new Promise(done => setTimeout(done, 600))])
    setRefreshing(false)
    if (postsOk && sourceOk) toast.success(t('content.refreshed'))
    else toast.error(t('content.refreshFailed'))
  }

  const submit = async (payload) => {
    try { await post('/content/posts', payload); toast.success(t('content.saved')); await load(); return true }
    catch (err) { toast.error(err.message); return false }
  }

  return (
    <ContentView posts={posts} browse={browse} sourceError={sourceError} loading={loading} disabled={disabled} error={error} busyId={busyId}
      language={language} now={now} onBack={() => navigate('/')} onRefresh={refresh} refreshing={refreshing} onCancel={cancel} onRetry={retry}
      onSubmit={submit} />
  )
}

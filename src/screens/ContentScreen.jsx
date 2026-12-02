// نشر المحتوى: جدولة فيديوهات من فولدر النشر على Drive (للأدمن بس). هنا البيانات والطلبات، والعرض في components/content
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { API_URL, apiFetch } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLanguage } from '../contexts/LanguageContext'
import ContentView from '../components/content/ContentView'
import { platformOf } from '../components/content/platforms'
import { contentAccessOf, isContentStaff } from '../lib/roles'

async function request(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code })
  return data
}
const OFFLINE = 'offline'
const post = (path, body) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
const put = (path, method, body) => request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })

export default function ContentScreen() {
  const { t } = useTranslation()
  const { agent, signOut } = useAuth()
  const { language } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()                             // التنبيه بيفتح تبويب معين: /content?tab=team&member=hunter
  const [posts, setPosts] = useState([])
  const [sourceError, setSourceError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [disabled, setDisabled] = useState(false)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [health, setHealth] = useState(null)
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
      // أخطاء الطلب نفسه (400) مش معناها إن Drive مقطوع. ومن غير status = الطلب ماوصلوش رد أصلًا (نت أو ريستارت)
      if (err.status !== 404 && err.status !== 400) setSourceError(err.status ? err.message : OFFLINE)
      throw err
    }
  }, [])
  const checkSource = useCallback(() => browse({ view: 'recent' }).then(() => true, () => false), [browse])
  // طول ما فيه مشكلة بنعيد الفحص لوحدنا، وأول ما النت يرجع أو الشاشة تتفتح تاني. غير كده العلامة بتفضل لحد زرار التحديث
  useEffect(() => {
    if (!sourceError) return
    const again = () => { if (document.visibilityState === 'visible') checkSource() }
    const id = setInterval(again, sourceError === OFFLINE ? 8000 : 60000)
    window.addEventListener('online', again)
    document.addEventListener('visibilitychange', again)
    return () => { clearInterval(id); window.removeEventListener('online', again); document.removeEventListener('visibilitychange', again) }
  }, [sourceError, checkSource])

  // حالة ربط Drive والمنصات (السيرفر بيفحصها كل ٣ ساعات). force = فحص دلوقتي
  const loadHealth = useCallback(async (force) => {
    try { const data = await request(`/content/health${force ? '?force=1' : ''}`); setHealth(data); return true }
    catch { return false }
  }, [])

  // للمعاينة: أسماء الحسابات، وصورة من كل فيديو (بتتحمل مرة واحدة)
  const [accounts, setAccounts] = useState({})
  const thumbnails = useRef(new Map())
  const loadThumbnail = useCallback((id) => {
    const cache = thumbnails.current
    if (!cache.has(id)) {
      cache.set(id, apiFetch(`${API_URL}/content/drive/${id}/thumbnail`)
        .then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null))
        .catch(() => null)
        .then((url) => { if (!url) cache.delete(id); return url }))    // مفيش صورة دلوقتي: نجرب تاني بعدين
    }
    return cache.get(id)
  }, [])
  useEffect(() => { request('/content/accounts').then(d => setAccounts({ ...(d.accounts || {}), tiktok_accounts: d.tiktok_accounts || [] }), () => {}) }, [])

  // هاشتاجات الحساب لشاشة الجدولة: الكل يقراها، ومدير المحتوى يعدّلها
  const [tagSets, setTagSets] = useState(null)
  useEffect(() => { request('/content/hashtags').then(d => setTagSets(d.sets || []), () => {}) }, [])
  const saveTagSets = useCallback(async (sets) => {
    const data = await request('/content/hashtags', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sets }) })
    setTagSets(data.sets || [])
  }, [])

  useEffect(() => { load(); checkSource(); loadHealth() }, [load, checkSource, loadHealth])
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') loadHealth() }, 10 * 60000)
    return () => clearInterval(id)
  }, [loadHealth])

  // أثناء الرفع (أو قرب ميعاده) بنسأل كل ثانية ونص عشان الحركة والنسبة تبقى حية، وغير كده على مهلنا
  const live = posts.some(p => p.status === 'uploading')
    || posts.some(p => p.status === 'scheduled' && new Date(p.scheduled_at).getTime() - now < ({ instagram: 31, tiktok: 11, facebook: 31 }[p.platform] || (p.privacy === 'public' ? 61 : 2)) * 60000)
    || posts.some(p => p.platform !== 'youtube' && p.status === 'uploaded' && new Date(p.scheduled_at).getTime() - now < 2 * 60000)
  const waiting = posts.some(p => ['scheduled', 'uploaded'].includes(p.status))
  const every = live ? 1500 : waiting ? 15000 : 60000
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, every)
    return () => clearInterval(id)
  }, [every, load])

  // ─── المراجع: تقييم فيديو قبل النشر ───
  const reviewer = useMemo(() => ({ list: () => request('/content/reviews'), get: (id) => request(`/content/reviews/${id}`), create: (body) => post('/content/reviews', body), calibration: () => request('/content/reviews/calibration'), latest: (videoId) => request(`/content/reviews/latest?drive_file_id=${videoId}`) }), [])

  // ─── المصلّح: تعديلات تقرير المراجع على نسخة جديدة. طلب التعديل له نوع محتوى خاص (صور الكتابة كبيرة) ───
  const fixer = useMemo(() => ({
    info: (reviewId) => request(`/content/reviews/${reviewId}/fix`), plan: (reviewId, force) => post(`/content/reviews/${reviewId}/fix-plan`, { force: !!force }),
    create: (body) => request('/content/fixes', { method: 'POST', headers: { 'Content-Type': 'application/vnd.bridge.fix+json' }, body: JSON.stringify(body) }),
    get: (id) => request(`/content/fixes/${id}`), remove: (id) => request(`/content/fixes/${id}`, { method: 'DELETE' }),
    recheck: (id) => post(`/content/fixes/${id}/recheck`),
    captions: (videoId) => post('/content/fix-captions', { drive_file_id: videoId }), captionStatus: (videoId) => request(`/content/fix-captions/${videoId}`),
    mediaUrl: (path) => `${API_URL}${path}`
  }), [])

  // ─── فريق المحتوى ───
  const team = useMemo(() => ({
    list: (agent) => request(`/content/team/runs?agent=${agent}`), get: (id) => request(`/content/team/runs/${id}`),
    create: (agent, input) => post('/content/team/runs', { agent, input }), audience: (days) => request(`/content/team/audience?days=${days}`)
  }), [])

  // ─── لوحة الإنتاج و«القواعد شغالة ولا لأ؟» ───
  const board = useMemo(() => {
    const send = (path, method, body) => request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    return {
      board: () => request('/content/board'), get: (id) => request(`/content/board/tasks/${id}`), create: (body) => post('/content/board/tasks', body),
      update: (id, body) => send(`/content/board/tasks/${id}`, 'PATCH', body), comment: (id, note) => post(`/content/board/tasks/${id}/comments`, { note }),
      remove: (id) => request(`/content/board/tasks/${id}`, { method: 'DELETE' })
    }
  }, [])
  const rules = useMemo(() => ({ board: () => request('/content/rules'), adopt: () => post('/content/rules/adopt'), run: (limit) => post('/content/rules/run', { limit }), stop: () => post('/content/rules/stop') }), [])

  // ─── السمع: مفتاح خدمة التفريغ وتجربة الدقة ───
  const voice = useMemo(() => ({
    status: () => request('/content/voice'),
    saveKey: (key) => request('/content/voice/key', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) }),
    removeKey: () => request('/content/voice/key', { method: 'DELETE' }),
    tryVideo: (id) => post('/content/voice/try', { drive_file_id: id })
  }), [])

  // ─── أدوات النمو: المتابعين، مدير النشر، صائد الفرص، المنافسين ───
  const growth = useMemo(() => ({
    board: () => request('/content/growth'),
    goal: (body) => request('/content/growth/goal', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    advice: () => request('/content/planner/advice'),
    check: (params) => request(`/content/planner/check?${new URLSearchParams(params)}`),
    opportunities: () => request('/content/opportunities'),
    competitors: {
      list: (region) => request(`/content/competitors${region && region !== 'all' ? `?region=${region}` : ''}`), add: (username, extra) => post('/content/competitors', { username, ...extra }),
      refresh: () => post('/content/competitors/refresh'), remove: (id) => request(`/content/competitors/${id}`, { method: 'DELETE' }),
      update: (id, body) => put(`/content/competitors/${id}`, 'PATCH', body), task: (task, ref) => post('/content/competitors/tasks', { task, ref }),
      goal: (body) => put('/content/competitors/goal', 'PUT', body),
      experiment: {
        create: (body) => post('/content/competitors/experiments', body), finish: (id, status) => put(`/content/competitors/experiments/${id}`, 'PATCH', { status }),
        remove: (id) => request(`/content/competitors/experiments/${id}`, { method: 'DELETE' })
      },
      series: {
        create: (body) => post('/content/competitors/series', body), update: (id, status) => put(`/content/competitors/series/${id}`, 'PATCH', { status }),
        remove: (id) => request(`/content/competitors/series/${id}`, { method: 'DELETE' })
      }
    }
  }), [])

  // ─── لوحة الأداء ومراجعة الدكتور ───
  const loadPerformance = useCallback((platform, days, account) => request(`/content/performance?platform=${platform}&days=${days}${account ? `&account=${account}` : ''}`), [])
  const loadTotal = useCallback((days) => request(`/content/performance/total?days=${days}`), [])
  const loadUsage = useCallback((month) => request(`/content/usage${month ? `?month=${month}` : ''}`), [])
  const loadPost = useCallback((id) => request(`/content/performance/items/${id}`), [])
  const [review, setReview] = useState({ queue: null, error: null, loading: true })
  const loadReview = useCallback(() => request('/content/performance/review').then(
    (queue) => setReview({ queue, error: null, loading: false }),
    (err) => setReview(current => ({ ...current, error: err.message, loading: false }))
  ), [])
  useEffect(() => { loadReview() }, [loadReview])
  const saveReview = (id, body) => request(`/content/performance/items/${id}/review`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const [version, setVersion] = useState(0)                 // زرار التحديث بيزوده عشان لوحة الأداء تقرا من جديد

  const access = contentAccessOf(agent)
  if (agent && !access.enter) return <Navigate to="/" replace />
  const staff = isContentStaff(agent) ? { name: agent.name, role: access.manage ? 'manager' : 'member', onSignOut: signOut } : null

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
      // الرفع كان بدأ: لازم الأدمن يتأكد من المنصة الأول عشان الفيديو مايتنشرش مرتين
      if (err.code === 'confirm_needed' && window.confirm(`${err.message}\n\n${t('content.confirmRetry', { platform: platformOf(p.platform).name })}`)) return retry(p, true)
      if (err.code !== 'confirm_needed') toast.error(err.message)
    } finally { setBusyId(null) }
  }

  // زرار التحديث لازم يبيّن إنه اشتغل حتى لو مفيش جديد: بيلف (نص ثانية على الأقل) وبعدها رسالة بالنتيجة
  const refresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    loadReview(); setVersion(v => v + 1)
    const [postsOk, sourceOk] = await Promise.all([load(), checkSource(), loadHealth(true), new Promise(done => setTimeout(done, 600))])
    setRefreshing(false)
    if (postsOk && sourceOk) toast.success(t('content.refreshed'))
    else toast.error(t('content.refreshFailed'))
  }

  // الغلاف بيترفع ساعة الحفظ، والسيرفر بيرجّع مكانه اللي بيتبعت مع المنشور
  const uploadCover = async (blob) => (await request('/content/covers', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })).cover

  const loadVideo = async (id) => (await request(`/content/posts/${id}/video`)).video

  // بيرجّع true لو اتحفظ. لو حاجة ممكن تكون نزلت على المنصة، بنخلي الأدمن يتأكد الأول
  const edit = async (p, changes, confirmed = false) => {
    try {
      await request(`/content/posts/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(confirmed ? { ...changes, confirmed_not_on_platform: true } : changes) })
      toast.success(t('content.edit.saved'))
      await load()
      return true
    } catch (err) {
      if (err.code === 'confirm_needed') return window.confirm(`${err.message}\n\n${t('content.confirmRetry', { platform: platformOf(p.platform).name })}`) ? edit(p, changes, true) : false
      toast.error(err.message)
      await load()
      return false
    }
  }

  // منشور لكل منصة. لو واحدة بس اللي فشلت، بنقول مين فشلت ونقفل النافذة (الباقي اتجدول فعلًا)
  const submit = async (payloads) => {
    let saved = 0
    for (const payload of payloads) {
      try { await post('/content/posts', payload); saved++ }
      catch (err) { toast.error(`${platformOf(payload.platform).name}${payload.format === 'story' ? ` (${t('content.format.story')})` : ''}: ${err.message}`) }
    }
    if (saved === payloads.length) toast.success(t('content.saved'))
    if (saved) await load()
    return saved > 0
  }

  // بحسابين تيك توك: كل منشور بيبان عليه اسم حسابه
  const tiktokAccounts = accounts.tiktok_accounts || []
  const shownPosts = tiktokAccounts.length > 1
    ? posts.map(p => (p.platform === 'tiktok' ? { ...p, account_name: tiktokAccounts.find(a => a.id === (p.options?.account || tiktokAccounts[0].id))?.name || t('content.account.gone') } : p))
    : posts

  return (
    <ContentView posts={shownPosts} browse={browse} sourceError={sourceError === OFFLINE ? t('content.net.retrying') : sourceError} sourceOffline={sourceError === OFFLINE} health={health} loading={loading} disabled={disabled} error={error} busyId={busyId}
      language={language} now={now} onBack={() => navigate('/')} onRefresh={refresh} refreshing={refreshing} onCancel={cancel} onRetry={retry}
      onSubmit={submit} onUploadCover={uploadCover} onEdit={edit} loadVideo={loadVideo} accounts={accounts} loadThumbnail={loadThumbnail}
      hashtags={tagSets ? { sets: tagSets, save: saveTagSets, canEdit: !!access.manage } : null}
      performance={{ loadPerformance, loadTotal, loadPost, saveReview, review, loadReview, version }} reviewer={reviewer} fixer={fixer} team={team} growth={growth} voice={voice} board={board} rules={rules} access={access} staff={staff} loadUsage={loadUsage} onSettings={() => navigate('/content/settings')} link={{ search: location.search, key: location.key }} />
  )
}

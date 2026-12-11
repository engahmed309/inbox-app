// تاب «جوجل درايف»: Drive كله جوه Bridge — تصفح وبحث، مشاهدة وتنزيل، رفع، فولدر جديد، تسمية وحذف (سلة Drive).
// الفيديو بيتشغّل من سيرفر Bridge برابط موقّع لملف واحد (مش بيعدّي على Vercel). الرفع بيروح من المتصفح لجوجل مباشرة.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Folder, FolderPlus, Upload, Search, X, Download, Pencil, Trash2, ChevronLeft, FileText, Film, Image as ImageIcon, Music, File, Link2, RefreshCw, History } from 'lucide-react'
import { API_URL, apiFetch } from '../../../lib/supabase'

async function call(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status })
  return data
}
const send = (method, path, body) => call(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })

const ICONS = { video: Film, image: ImageIcon, audio: Music, pdf: FileText, google: FileText, file: File }
const size = (n) => (n == null ? '' : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} جيجا` : n >= 1024 ** 2 ? `${Math.round(n / 1024 ** 2)} ميجا` : `${Math.max(1, Math.round(n / 1024))} كيلو`)
const length = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '')
const ROOT = { id: 'root', name: 'درايف' }

// السيرفر بيحدد عدد الفيديوهات اللي بتشتغل في نفس الوقت — لو الملف مااشتغلش بنسأل السيرفر ليه بدل رسالة عامة
async function whyNot(url) {
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-0' } })
    if (r.status === 503 || r.status === 410) return (await r.json().catch(() => ({}))).error || 'جرّب تاني'
    r.body?.cancel()
    return r.ok ? null : 'تعذّر فتح الملف من Drive'
  } catch { return 'النت فصل' }
}

// صورة مصغرة: بنجيبها بعد ما الكارت يبان (عشان فولدر فيه مية ملف مايعملش مية طلب مرة واحدة)
const thumbs = new Map()
function Thumb({ item }) {
  const box = useRef(null)
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!item.thumb) return
    const el = box.current
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      if (!thumbs.has(item.id)) thumbs.set(item.id, apiFetch(`${API_URL}/content/library/${item.id}/thumbnail`).then(async r => (r.ok ? URL.createObjectURL(await r.blob()) : null)).catch(() => null))
      thumbs.get(item.id).then(setUrl)
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [item.id, item.thumb])
  const Icon = ICONS[item.kind] || File
  return (
    <span ref={box} className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand/20 to-surface-3">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <Icon size={22} className="text-brand" />}
      {item.duration ? <span className="absolute bottom-1 end-1 rounded bg-black/70 px-1 text-[10px] font-bold text-white">{length(item.duration)}</span> : null}
    </span>
  )
}

function Preview({ item, canWrite, onClose, onChanged }) {
  const [link, setLink] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const google = item.kind === 'google'
  useEffect(() => {
    if (google) return
    call(`/content/library/${item.id}/link`).then(setLink, e => setError(e.message))
  }, [item.id, google])
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])

  const download = async () => {
    try {
      const r = await call(`/content/library/${item.id}/link?download=1`)
      const problem = await whyNot(r.url)
      if (problem) return setError(problem)
      window.location.href = r.url
    } catch (e) { setError(e.message) }
  }
  const failed = async () => setError((await whyNot(link.url)) || 'المتصفح مش عارف يشغّل الملف ده — نزّله')
  const rename = async () => {
    const name = window.prompt('الاسم الجديد', item.name)
    if (!name || name === item.name) return
    setBusy(true)
    try { await send('PATCH', `/content/library/${item.id}`, { name }); onChanged(); onClose() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!window.confirm(`حذف «${item.name}»؟ هيروح سلة Drive ويرجع منها لحد ٣٠ يوم.`)) return
    setBusy(true)
    try { await send('DELETE', `/content/library/${item.id}`); onChanged(); onClose() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const inline = link && new URL(link.url).searchParams.get('disp') === 'inline'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div dir="rtl" className="flex max-h-full w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-3xl bg-surface-2 p-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-sm font-bold [overflow-wrap:anywhere]" dir="auto">{item.name}</p>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-full p-1 text-fg-muted hover:bg-surface-3"><X size={18} /></button>
        </div>
        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-2xl bg-black">
          {error && <p className="p-4 text-sm text-danger">{error}</p>}
          {!error && !link && !google && <p className="p-4 text-sm text-white/70">بيجهّز الملف…</p>}
          {google && <p className="p-4 text-center text-sm text-white/80">ملفات جوجل (Docs/Sheets/Slides) بتتفتح من Drive نفسه.</p>}
          {!error && inline && item.kind === 'video' && <video src={link.url} controls autoPlay playsInline onError={failed} className="max-h-[70vh] w-full" />}
          {!error && inline && item.kind === 'audio' && <audio src={link.url} controls autoPlay onError={failed} className="w-full p-4" />}
          {!error && inline && item.kind === 'image' && <img src={link.url} alt={item.name} onError={failed} className="max-h-[70vh] object-contain" />}
          {!error && inline && item.kind === 'pdf' && <iframe src={link.url} title={item.name} className="h-[70vh] w-full bg-white" />}
          {link && !inline && <p className="p-4 text-sm text-white/80">مفيش معاينة للنوع ده — نزّله.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-fg-subtle">{size(item.size)}{item.modified ? ` · ${new Date(item.modified).toLocaleDateString('ar-EG')}` : ''}</span>
          <span className="flex-1" />
          {!google && <button onClick={download} className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 font-bold text-white"><Download size={14} />تنزيل</button>}
          {canWrite && <button onClick={rename} disabled={busy} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3 disabled:opacity-50"><Pencil size={14} />تسمية</button>}
          {canWrite && <button onClick={remove} disabled={busy} className="flex items-center gap-1.5 rounded-xl border border-danger/40 px-3 py-2 font-bold text-danger hover:bg-danger/10 disabled:opacity-50"><Trash2 size={14} />حذف</button>}
        </div>
      </div>
    </div>
  )
}

// الرفع: السيرفر بيفتح جلسة عند جوجل، والمتصفح يرفع الملف عليها مباشرة (PUT) مع نسبة التقدم
function uploadOne(file, folder, onProgress) {
  return send('POST', '/content/library/uploads', { folder, name: file.name, mime: file.type || 'application/octet-stream', size: file.size }).then(({ upload_url: url }) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`جوجل رفضت الرفع (${xhr.status})`)))
    xhr.onerror = () => reject(new Error('النت فصل أثناء الرفع'))
    xhr.send(file)
  }))
}

// السجل (الأدمن بس): مين عمل إيه وإمتى، والفيديوهات الشغالة دلوقتي
const ACTIONS = { view: 'مشاهدة', download: 'تنزيل', upload: 'رفع', folder_create: 'فولدر جديد', rename: 'تسمية', delete: 'حذف', drive_connect: 'ربط Drive', drive_disconnect: 'فصل Drive' }
const ACTION_TONE = { delete: 'text-danger', drive_disconnect: 'text-danger', upload: 'text-success', download: 'text-brand' }
const when = (iso) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
function detailOf(r) {
  if (r.action === 'rename' && r.detail?.from) return `من «${r.detail.from}»`
  if (r.action === 'upload' && r.detail?.size) return size(r.detail.size)
  if (r.action === 'drive_connect' && r.detail?.email) return r.detail.email
  return ''
}

function LogPanel() {
  const [filters, setFilters] = useState({ action: '', agent: '' })
  const [rows, setRows] = useState([])
  const [agents, setAgents] = useState([])
  const [streams, setStreams] = useState(null)
  const [next, setNext] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const latest = useRef(0)

  const load = useCallback(async (before) => {
    const ticket = ++latest.current
    setLoading(true); setError(null)
    try {
      const params = new URLSearchParams(Object.entries({ ...filters, before: before || '' }).filter(([, v]) => v))
      const r = await call(`/content/library/log?${params}`)
      if (ticket !== latest.current) return
      setRows(prev => (before ? [...prev, ...r.items] : r.items))
      setNext(r.next_before)
      if (r.streams) setStreams(r.streams)
      if (r.agents) setAgents(r.agents)
    } catch (e) { if (ticket === latest.current) setError(e.message) } finally { if (ticket === latest.current) setLoading(false) }
  }, [filters])
  useEffect(() => { load() }, [load])

  const names = Object.fromEntries(agents.map(a => [a.id, a.name]))
  const pick = 'rounded-xl border border-surface-3 bg-surface px-2.5 py-2 text-xs outline-none focus:border-brand'
  return (
    <div className="space-y-2">
      {streams && (
        <p className={`rounded-2xl px-3 py-2 text-xs ${streams.active >= streams.max ? 'bg-warning/10 text-warning' : 'bg-surface text-fg-muted'}`}>
          ملفات شغالة دلوقتي: <b>{streams.active}</b> من {streams.max}
          {streams.refused > 0 && <> · اتقالهم «السيرفر مشغول» <b>{streams.refused}</b> مرة من آخر تشغيل للسيرفر</>}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select value={filters.action} onChange={e => setFilters(f => ({ ...f, action: e.target.value }))} className={pick} aria-label="العملية">
          <option value="">كل العمليات</option>
          {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filters.agent} onChange={e => setFilters(f => ({ ...f, agent: e.target.value }))} className={pick} aria-label="الموظف">
          <option value="">كل الموظفين</option>
          {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button onClick={() => load()} aria-label="تحديث" className="rounded-xl border border-surface-3 p-2 text-fg-muted hover:bg-surface-3"><RefreshCw size={14} /></button>
      </div>
      {error && <div className="rounded-xl bg-danger/10 p-3 text-xs text-danger">{error}</div>}
      <div className="overflow-x-auto rounded-2xl border border-surface-3">
        <table className="w-full min-w-[560px] text-xs">
          <thead className="bg-surface text-fg-subtle">
            <tr><th className="p-2 text-start font-semibold">الوقت</th><th className="p-2 text-start font-semibold">الموظف</th><th className="p-2 text-start font-semibold">العملية</th><th className="p-2 text-start font-semibold">الملف</th><th className="p-2 text-start font-semibold">تفاصيل</th></tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-t border-surface-3">
                <td className="whitespace-nowrap p-2 text-fg-muted">{when(r.created_at)}</td>
                <td className="whitespace-nowrap p-2 font-semibold">{names[r.agent_id] || r.agent_name || '—'}</td>
                <td className={`whitespace-nowrap p-2 font-bold ${ACTION_TONE[r.action] || ''}`}>{ACTIONS[r.action] || r.action}</td>
                <td className="max-w-[260px] p-2 [overflow-wrap:anywhere]" dir="auto">{r.file_name || '—'}</td>
                <td className="p-2 text-fg-subtle [overflow-wrap:anywhere]" dir="auto">{detailOf(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !rows.length && !error && <p className="p-6 text-center text-xs text-fg-subtle">مفيش عمليات متسجلة{filters.action || filters.agent ? ' بالفلتر ده' : ' لسه'}</p>}
      </div>
      {loading && <p className="text-center text-xs text-fg-subtle">بيحمّل…</p>}
      {!loading && next && <button onClick={() => load(next)} className="w-full rounded-xl border border-surface-3 py-2 text-xs font-bold text-brand hover:bg-surface-3">عرض المزيد</button>}
    </div>
  )
}

export default function LibraryView({ admin, canSeeLog }) {
  const [path, setPath] = useState([ROOT])
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [data, setData] = useState({ folders: [], files: [], next: null, can_write: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [uploads, setUploads] = useState([])          // [{ key, name, progress, error, done }]
  const [status, setStatus] = useState(null)
  const [showLog, setShowLog] = useState(false)
  const picker = useRef(null)
  const latest = useRef(0)
  const folder = path[path.length - 1]

  useEffect(() => { const id = setTimeout(() => setSearch(query.trim()), 400); return () => clearTimeout(id) }, [query])
  useEffect(() => { if (admin) call('/content/library/status').then(setStatus, () => {}) }, [admin])

  const load = useCallback(async (pageToken) => {
    const ticket = ++latest.current
    setLoading(true); setError(null)
    try {
      const params = new URLSearchParams(search ? { q: search } : { folder: folder.id })
      if (pageToken) params.set('page_token', pageToken)
      const r = await call(`/content/library?${params}`)
      if (ticket !== latest.current) return
      setData(prev => ({ folders: pageToken ? [...prev.folders, ...r.folders] : r.folders, files: pageToken ? [...prev.files, ...r.files] : r.files, next: r.next_page_token, can_write: r.can_write }))
    } catch (e) { if (ticket === latest.current) setError(e.message) } finally { if (ticket === latest.current) setLoading(false) }
  }, [search, folder.id])
  useEffect(() => { load() }, [load])

  const openFolder = (f) => { setPath(prev => (search ? [ROOT, f] : [...prev, f])); setQuery(''); setSearch('') }
  const canWrite = data.can_write && !search

  const newFolder = async () => {
    const name = window.prompt('اسم الفولدر الجديد')
    if (!name?.trim()) return
    try { await send('POST', '/content/library/folders', { parent: folder.id, name }); load() } catch (e) { setError(e.message) }
  }
  const pickFiles = async (list) => {
    const files = [...list]
    if (!files.length) return
    const target = folder.id
    const batch = files.map((f, i) => ({ key: `${Date.now()}-${i}`, name: f.name, progress: 0 }))
    setUploads(prev => [...batch, ...prev])
    const patch = (key, p) => setUploads(prev => prev.map(u => (u.key === key ? { ...u, ...p } : u)))
    for (const [i, file] of files.entries()) {
      const { key } = batch[i]
      try { await uploadOne(file, target, (progress) => patch(key, { progress })); patch(key, { progress: 1, done: true }) } catch (e) { patch(key, { error: e.message }) }
    }
    load()
  }
  const connect = async () => {
    try { const r = await send('POST', '/content/library/drive/connect'); window.open(r.auth_url, '_blank', 'noopener') } catch (e) { setError(e.message) }
  }

  const empty = !loading && !error && !data.folders.length && !data.files.length
  if (showLog) return (
    <div dir="rtl" className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3">
      <div className="flex items-center gap-2">
        <History size={16} className="text-brand" />
        <p className="flex-1 text-sm font-bold">سجل العمليات</p>
        <button onClick={() => setShowLog(false)} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 text-xs font-bold hover:bg-surface-3"><Folder size={14} />رجوع للملفات</button>
      </div>
      <LogPanel />
    </div>
  )
  return (
    <div dir="rtl" className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="دوّر في الدرايف كله" dir="auto"
            className="w-full rounded-xl border border-surface-3 bg-surface py-2.5 pe-8 ps-9 text-sm outline-none focus:border-brand" />
          {query && <button onClick={() => { setQuery(''); setSearch('') }} aria-label="مسح" className="absolute end-2 top-1/2 -translate-y-1/2 text-fg-subtle"><X size={14} /></button>}
        </div>
        {canWrite && <button onClick={() => picker.current?.click()} className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2.5 text-xs font-bold text-white"><Upload size={15} />رفع ملفات</button>}
        {canWrite && <button onClick={newFolder} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2.5 text-xs font-bold hover:bg-surface-3"><FolderPlus size={15} />فولدر جديد</button>}
        {canSeeLog && <button onClick={() => setShowLog(true)} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2.5 text-xs font-bold hover:bg-surface-3"><History size={15} />السجل</button>}
        <button onClick={() => load()} aria-label="تحديث" className="rounded-xl border border-surface-3 p-2.5 text-fg-muted hover:bg-surface-3"><RefreshCw size={15} /></button>
        <input ref={picker} type="file" multiple hidden onChange={e => { pickFiles(e.target.files); e.target.value = '' }} />
      </div>

      {!data.can_write && !loading && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-warning/10 px-3 py-2 text-xs text-warning">
          <span className="flex-1">الرفع والتعديل مقفولين لحد ما الأدمن يربط Drive بصلاحية الكتابة (مرة واحدة). المشاهدة والتنزيل شغالين.</span>
          {admin && <button onClick={connect} className="flex items-center gap-1 rounded-xl bg-warning px-3 py-1.5 font-bold text-white"><Link2 size={13} />ربط Drive</button>}
        </div>
      )}
      {admin && status?.expires_at && <p className="rounded-2xl bg-warning/10 px-3 py-2 text-xs text-warning">ربط Drive هيخلص {new Date(status.expires_at).toLocaleDateString('ar-EG')} (مشروع جوجل في وضع الاختبار).</p>}

      <nav className="flex flex-wrap items-center gap-1 text-xs text-fg-muted">
        {search ? <span className="font-bold">نتايج البحث</span> : path.map((f, i) => (
          <Fragment key={f.id}>
            {i > 0 && <ChevronLeft size={12} className="text-fg-subtle" />}
            <button onClick={() => setPath(path.slice(0, i + 1))} dir="auto" className={`max-w-[160px] truncate ${i === path.length - 1 ? 'font-bold text-fg' : 'text-brand hover:underline'}`}>{f.name}</button>
          </Fragment>
        ))}
      </nav>

      {uploads.length > 0 && (
        <div className="space-y-1.5 rounded-2xl bg-surface p-2">
          {uploads.map(u => (
            <div key={u.key} className="text-xs">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate" dir="auto">{u.name}</span>
                <span className={u.error ? 'text-danger' : u.done ? 'text-success' : 'text-fg-muted'}>{u.error || (u.done ? 'اترفع' : `${Math.round(u.progress * 100)}%`)}</span>
              </div>
              {!u.error && !u.done && <div className="mt-1 h-1 overflow-hidden rounded bg-surface-3"><div className="h-full bg-brand transition-all" style={{ width: `${u.progress * 100}%` }} /></div>}
            </div>
          ))}
          {uploads.every(u => u.done || u.error) && <button onClick={() => setUploads([])} className="text-[11px] font-bold text-brand">مسح القايمة</button>}
        </div>
      )}

      {error && <div className="rounded-xl bg-danger/10 p-3 text-xs text-danger">{error} <button onClick={() => load()} className="font-bold underline">جرّب تاني</button></div>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {data.folders.map(f => (
          <button key={f.id} onClick={() => openFolder(f)} title={f.name} className="flex items-center gap-2 rounded-2xl border border-surface-3 bg-surface px-3 py-3 text-start hover:border-brand/50">
            <Folder size={18} className="shrink-0 text-warning" />
            <span className="line-clamp-2 min-w-0 flex-1 text-xs font-semibold [overflow-wrap:anywhere]" dir="auto">{f.name}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {data.files.map(f => (
          <button key={f.id} onClick={() => setOpen(f)} title={f.name} className="flex flex-col gap-1.5 rounded-2xl border border-surface-3 bg-surface p-1.5 text-start hover:border-brand/50">
            <Thumb item={f} />
            <span className="line-clamp-2 px-1 text-xs font-semibold leading-snug [overflow-wrap:anywhere]" dir="auto">{f.name}</span>
            <span className="px-1 text-[10px] text-fg-subtle">{size(f.size)}</span>
          </button>
        ))}
      </div>

      {loading && <p className="text-center text-xs text-fg-subtle">بيحمّل…</p>}
      {empty && <p className="rounded-xl border border-dashed border-surface-3 p-6 text-center text-xs text-fg-subtle">{search ? 'مفيش نتايج' : 'الفولدر فاضي'}</p>}
      {!loading && data.next && <button onClick={() => load(data.next)} className="w-full rounded-xl border border-surface-3 py-2 text-xs font-bold text-brand hover:bg-surface-3">عرض المزيد</button>}

      {open && <Preview item={open} canWrite={data.can_write} onClose={() => setOpen(null)} onChanged={() => load()} />}
    </div>
  )
}

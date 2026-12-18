// تاب «جوجل درايف»: Drive كله جوه Bridge — تصفح وبحث، مشاهدة وتنزيل، رفع، فولدر جديد، تسمية وحذف (سلة Drive).
// الفيديو بيتشغّل من سيرفر Bridge برابط موقّع لملف واحد (مش بيعدّي على Vercel). الرفع بيروح من المتصفح لجوجل مباشرة.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Folder, FolderPlus, Upload, Search, X, Download, Pencil, Trash2, ChevronLeft, ChevronRight, FileText, Film, Image as ImageIcon, Music, File, Link2, RefreshCw, History, LayoutGrid, List, ArrowUp, ArrowDown } from 'lucide-react'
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

// عرض وترتيب وفلاتر — كلها على اللي اتحمّل في الصفحة (الفلترة بالنوع والتاريخ بتتم في المتصفح)
const SORTS = { name: 'الاسم', modified: 'التاريخ', size: 'الحجم', kind: 'النوع' }
const TYPES = [['', 'كل الأنواع'], ['video', 'فيديو'], ['image', 'صور'], ['audio', 'صوت'], ['pdf', 'PDF'], ['other', 'تانية']]
const AGES = [['', 'أي وقت'], ['1', 'آخر ٢٤ ساعة'], ['7', 'آخر ٧ أيام'], ['30', 'آخر ٣٠ يوم']]
const KIND_LABEL = { video: 'فيديو', image: 'صورة', audio: 'صوت', pdf: 'PDF', google: 'مستند جوجل', file: 'ملف' }
const MAIN_KINDS = ['video', 'image', 'audio', 'pdf']
const stored = (key, fallback, allowed) => { try { const v = localStorage.getItem(`library.${key}`); return allowed.includes(v) ? v : fallback } catch { return fallback } }
const remember = (key, value) => { try { localStorage.setItem(`library.${key}`, value) } catch { /* مفيش تخزين — عادي */ } }
const time = (x) => (x?.modified ? new Date(x.modified).getTime() : 0)
const byName = (a, b) => (a.name || '').localeCompare(b.name || '', 'ar', { numeric: true })
const COMPARE = {
  name: byName,
  modified: (a, b) => time(a) - time(b),
  size: (a, b) => (a.size || 0) - (b.size || 0),
  kind: (a, b) => (a.kind || '').localeCompare(b.kind || '') || byName(a, b),
}
function arrange(items, { sort, desc, type, age }, isFolder) {
  const since = age ? Date.now() - Number(age) * 864e5 : 0
  const kept = isFolder ? items : items.filter(f => (!type || (type === 'other' ? !MAIN_KINDS.includes(f.kind) : f.kind === type)) && (!since || time(f) >= since))
  const cmp = COMPARE[isFolder && !['name', 'modified'].includes(sort) ? 'name' : sort]
  return [...kept].sort((a, b) => (desc ? cmp(b, a) : cmp(a, b)))
}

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

function Preview({ item, canWrite, onClose, onChanged, onStep, hasPrev, hasNext }) {
  const [link, setLink] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const google = item.kind === 'google'
  useEffect(() => {
    if (google) return
    call(`/content/library/${item.id}/link`).then(setLink, e => setError(e.message))
  }, [item.id, google])
  // Esc يقفل، والأسهم تنقل بين الملفات (الواجهة RTL: السهم الشمال = التالي). مابنتدخلش لو المؤشر على فيديو/صوت عشان الأسهم بتقدّم وترجّع فيهم
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.target.closest?.('video,audio,input,textarea,select')) return
      if (e.key === 'ArrowLeft' && hasNext) onStep(1)
      else if (e.key === 'ArrowRight' && hasPrev) onStep(-1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose, onStep, hasPrev, hasNext])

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
          <button onClick={() => onStep(-1)} disabled={!hasPrev} aria-label="السابق" className="rounded-xl border border-surface-3 p-2 hover:bg-surface-3 disabled:opacity-30"><ChevronRight size={14} /></button>
          <button onClick={() => onStep(1)} disabled={!hasNext} aria-label="التالي" className="rounded-xl border border-surface-3 p-2 hover:bg-surface-3 disabled:opacity-30"><ChevronLeft size={14} /></button>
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

// سحب وإفلات: ملفات وفولدرات (بمحتواها كلها) من أي مكان في الصفحة.
// لازم ناخد الـentries في نفس لحظة الـdrop (المتصفح بيفضّي القايمة بعدها)، وبعدين نقرا الفولدرات على مهلنا.
const JUNK = /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
const readBatch = (reader) => new Promise((resolve, reject) => reader.readEntries(resolve, reject))
const fileOf = (entry) => new Promise((resolve, reject) => entry.file(resolve, reject))
async function walkEntry(entry, dirs, out) {
  if (JUNK.test(entry.name)) return
  if (entry.isFile) { out.files.push({ file: await fileOf(entry), dirs }); return }
  const here = [...dirs, entry.name]
  out.dirs.push(here)
  const reader = entry.createReader()
  for (let batch = await readBatch(reader); batch.length; batch = await readBatch(reader)) {   // readEntries بترجّع 100 كل مرة
    for (const child of batch) await walkEntry(child, here, out)
  }
}
async function collectDropped(snapshot) {
  const out = { files: [], dirs: [] }
  for (const { entry, file } of snapshot) {
    if (entry) await walkEntry(entry, [], out)
    else if (file && !JUNK.test(file.name)) out.files.push({ file, dirs: [] })
  }
  return out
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
  const searchBox = useRef(null)
  const latest = useRef(0)
  const folder = path[path.length - 1]
  const [view, setView] = useState(() => stored('view', 'grid', ['grid', 'list']))
  const [sort, setSort] = useState(() => stored('sort', 'name', Object.keys(SORTS)))
  const [desc, setDesc] = useState(() => stored('desc', '0', ['0', '1']) === '1')
  const [type, setType] = useState('')
  const [age, setAge] = useState('')
  const pick = (setter, key) => (value) => { setter(value); remember(key, typeof value === 'boolean' ? (value ? '1' : '0') : value) }
  const folders = useMemo(() => arrange(data.folders, { sort, desc }, true), [data.folders, sort, desc])
  const files = useMemo(() => arrange(data.files, { sort, desc, type, age }, false), [data.files, sort, desc, type, age])
  const filtered = !!(type || age)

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

  const renameFolder = async (f) => {
    const name = window.prompt('الاسم الجديد للفولدر', f.name)
    if (!name?.trim() || name.trim() === f.name) return
    try { await send('PATCH', `/content/library/${f.id}`, { name: name.trim() }); load() } catch (e) { setError(e.message) }
  }
  const removeFolder = async (f) => {
    if (!window.confirm(`حذف الفولدر «${f.name}» بكل اللي جواه؟ هيروح سلة Drive ويرجع منها لحد ٣٠ يوم.`)) return
    try { await send('DELETE', `/content/library/${f.id}`); load() } catch (e) { setError(e.message) }
  }
  const step = useCallback((dir) => setOpen(cur => files[files.findIndex(f => f.id === cur?.id) + dir] || cur), [files])
  const openIndex = open ? files.findIndex(f => f.id === open.id) : -1

  const newFolder = async () => {
    const name = window.prompt('اسم الفولدر الجديد')
    if (!name?.trim()) return
    try { await send('POST', '/content/library/folders', { parent: folder.id, name }); load() } catch (e) { setError(e.message) }
  }
  // items: [{ file, dirs: ['فولدر', 'فرعي'] }] — dirs هو مسار الفولدرات اللي الملف جواها (فاضي = في الفولدر الحالي)
  // emptyDirs: فولدرات مافيهاش ملفات بس لازم تتعمل برضه
  const upload = async (items, emptyDirs = []) => {
    if (!items.length && !emptyDirs.length) return
    const target = folder.id
    const stamp = Date.now()
    const batch = items.map((it, i) => ({ key: `${stamp}-${i}`, name: [...it.dirs, it.file.name].join('/'), progress: 0 }))
    setUploads(prev => [...batch, ...prev])
    const patch = (key, p) => setUploads(prev => prev.map(u => (u.key === key ? { ...u, ...p } : u)))

    // الفولدرات الأول (الأب قبل الابن)، وكل مسار بيتعمل مرة واحدة
    const ids = new Map([['', target]])
    const failed = new Set()
    const ensure = async (dirs) => {
      let parent = target
      for (let i = 0; i < dirs.length; i++) {
        const key = dirs.slice(0, i + 1).join('/')
        if (failed.has(key)) throw new Error(`مااتعملش الفولدر «${dirs[i]}»`)
        if (!ids.has(key)) {
          try { ids.set(key, (await send('POST', '/content/library/folders', { parent, name: dirs[i] })).id) } catch (e) { failed.add(key); throw e }
        }
        parent = ids.get(key)
      }
      return parent
    }
    for (const dirs of emptyDirs) { try { await ensure(dirs) } catch (e) { setError(e.message) } }

    for (const [i, { file, dirs }] of items.entries()) {
      const { key } = batch[i]
      try {
        const parent = await ensure(dirs)
        await uploadOne(file, parent, (progress) => patch(key, { progress }))
        patch(key, { progress: 1, done: true })
      } catch (e) { patch(key, { error: e.message }) }
    }
    load()
  }
  const pickFiles = (list) => upload([...list].map(file => ({ file, dirs: [] })))

  // أحدث قيم للـlisteners بتاعة السحب (متسجلة مرة واحدة)
  const live = useRef({})
  live.current = { canWrite: data.can_write, searching: !!search, showLog, upload, setError }

  // اختصارات الكيبورد: «/» للبحث، Backspace أو Alt+↑ يطلع فولدر، Esc من خانة البحث يمسحها
  const shortcuts = useRef({})
  shortcuts.current = { blocked: showLog || !!open, up: () => (search ? (setQuery(''), setSearch('')) : setPath(p => (p.length > 1 ? p.slice(0, -1) : p))), canUp: !!search || path.length > 1 }
  useEffect(() => {
    const k = (e) => {
      if (e.ctrlKey || e.metaKey) return
      if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
        if (e.key === 'Escape' && e.target === searchBox.current) { setQuery(''); setSearch(''); e.target.blur() }
        return
      }
      const s = shortcuts.current
      if (s.blocked) return
      if (e.key === '/') { e.preventDefault(); searchBox.current?.focus() }
      else if ((e.key === 'Backspace' || (e.altKey && e.key === 'ArrowUp')) && s.canUp) { e.preventDefault(); s.up() }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    let depth = 0
    const enter = (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; setDragging(true) }
    const over = (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }
    const leave = (e) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDragging(false) }
    const drop = (e) => {
      if (!hasFiles(e)) return
      e.preventDefault(); depth = 0; setDragging(false)     // preventDefault بيمنع المتصفح يفتح الملف بدل الرفع
      const l = live.current
      if (l.showLog) return
      if (!l.canWrite) return l.setError('الرفع مقفول لحد ما الأدمن يربط Drive بصلاحية الكتابة')
      if (l.searching) return l.setError('اخرج من نتايج البحث وافتح الفولدر اللي عايز ترفع فيه، وبعدين اسحب الملفات')
      const snapshot = [...(e.dataTransfer.items || [])].filter(i => i.kind === 'file').map(i => ({ entry: i.webkitGetAsEntry?.() || null, file: i.getAsFile?.() || null }))
      if (!snapshot.length) snapshot.push(...[...(e.dataTransfer.files || [])].map(file => ({ entry: null, file })))
      collectDropped(snapshot).then(({ files, dirs }) => {
        const used = new Set(files.map(f => f.dirs.join('/')))
        const empty = dirs.filter(d => ![...used].some(u => u === d.join('/') || u.startsWith(`${d.join('/')}/`)))
        if (!files.length && !empty.length) return l.setError('مفيش ملفات اتسحبت')
        l.upload(files, empty)
      }, (err) => l.setError(`تعذّر قراءة اللي اتسحب: ${err.message || err}`))
    }
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', drop)
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop) }
  }, [])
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
          <input ref={searchBox} value={query} onChange={e => setQuery(e.target.value)} placeholder="دوّر في الدرايف كله   ( / )" dir="auto"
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

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="flex overflow-hidden rounded-xl border border-surface-3" role="group" aria-label="طريقة العرض">
          <button onClick={() => pick(setView, 'view')('grid')} aria-pressed={view === 'grid'} aria-label="شبكة" className={`p-2 ${view === 'grid' ? 'bg-brand text-white' : 'text-fg-muted hover:bg-surface-3'}`}><LayoutGrid size={14} /></button>
          <button onClick={() => pick(setView, 'view')('list')} aria-pressed={view === 'list'} aria-label="قائمة" className={`p-2 ${view === 'list' ? 'bg-brand text-white' : 'text-fg-muted hover:bg-surface-3'}`}><List size={14} /></button>
        </div>
        <select value={sort} onChange={e => pick(setSort, 'sort')(e.target.value)} aria-label="ترتيب حسب" className="rounded-xl border border-surface-3 bg-surface px-2.5 py-2 outline-none focus:border-brand">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>ترتيب: {v}</option>)}
        </select>
        <button onClick={() => pick(setDesc, 'desc')(!desc)} aria-label={desc ? 'ترتيب تنازلي' : 'ترتيب تصاعدي'} title={desc ? 'تنازلي' : 'تصاعدي'} className="rounded-xl border border-surface-3 p-2 text-fg-muted hover:bg-surface-3">{desc ? <ArrowDown size={14} /> : <ArrowUp size={14} />}</button>
        <select value={type} onChange={e => setType(e.target.value)} aria-label="النوع" className="rounded-xl border border-surface-3 bg-surface px-2.5 py-2 outline-none focus:border-brand">
          {TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={age} onChange={e => setAge(e.target.value)} aria-label="التاريخ" className="rounded-xl border border-surface-3 bg-surface px-2.5 py-2 outline-none focus:border-brand">
          {AGES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {filtered && <button onClick={() => { setType(''); setAge('') }} className="font-bold text-brand hover:underline">مسح الفلتر</button>}
      </div>
      {filtered && data.next && <p className="text-[11px] text-fg-subtle">الفلتر شغال على اللي اتحمّل بس — اضغط «عرض المزيد» عشان يشمل الباقي.</p>}

      <div className={view === 'list' ? 'space-y-1.5' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'}>
        {folders.map(f => (
          <div key={f.id} className="group relative">
            <button onClick={() => openFolder(f)} title={f.name} className={`flex w-full items-center gap-2 rounded-2xl border border-surface-3 bg-surface text-start hover:border-brand/50 ${view === 'list' ? 'px-3 py-2.5' : 'px-3 py-3'}`}>
              <Folder size={18} className="shrink-0 text-warning" />
              <span className={`min-w-0 flex-1 text-xs font-semibold [overflow-wrap:anywhere] ${view === 'list' ? 'truncate' : 'line-clamp-2'}`} dir="auto">{f.name}</span>
              {view === 'list' && f.modified && <span className="hidden w-24 shrink-0 text-[11px] text-fg-subtle sm:block">{new Date(f.modified).toLocaleDateString('ar-EG')}</span>}
              {canWrite && <span className="w-14 shrink-0" aria-hidden />}
            </button>
            {canWrite && (
              <span className="absolute end-1.5 top-1/2 flex -translate-y-1/2 gap-0.5">
                <button onClick={() => renameFolder(f)} aria-label={`تسمية ${f.name}`} title="تسمية" className="rounded-lg p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-fg"><Pencil size={13} /></button>
                <button onClick={() => removeFolder(f)} aria-label={`حذف ${f.name}`} title="حذف" className="rounded-lg p-1.5 text-fg-subtle hover:bg-danger/10 hover:text-danger"><Trash2 size={13} /></button>
              </span>
            )}
          </div>
        ))}
      </div>
      {view === 'list' ? (
        <div className="space-y-1.5">
          {files.map(f => (
            <button key={f.id} onClick={() => setOpen(f)} title={f.name} className="flex w-full items-center gap-3 rounded-2xl border border-surface-3 bg-surface p-1.5 text-start hover:border-brand/50">
              <span className="w-20 shrink-0"><Thumb item={f} /></span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold" dir="auto">{f.name}</span>
              <span className="hidden w-20 shrink-0 text-[11px] text-fg-subtle sm:block">{KIND_LABEL[f.kind] || 'ملف'}</span>
              <span className="w-16 shrink-0 text-[11px] text-fg-subtle">{size(f.size)}</span>
              <span className="hidden w-24 shrink-0 text-[11px] text-fg-subtle sm:block">{f.modified ? new Date(f.modified).toLocaleDateString('ar-EG') : ''}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {files.map(f => (
            <button key={f.id} onClick={() => setOpen(f)} title={f.name} className="flex flex-col gap-1.5 rounded-2xl border border-surface-3 bg-surface p-1.5 text-start hover:border-brand/50">
              <Thumb item={f} />
              <span className="line-clamp-2 px-1 text-xs font-semibold leading-snug [overflow-wrap:anywhere]" dir="auto">{f.name}</span>
              <span className="px-1 text-[10px] text-fg-subtle">{size(f.size)}</span>
            </button>
          ))}
        </div>
      )}

      {loading && <p className="text-center text-xs text-fg-subtle">بيحمّل…</p>}
      {empty && <p className="rounded-xl border border-dashed border-surface-3 p-6 text-center text-xs text-fg-subtle">{search ? 'مفيش نتايج' : 'الفولدر فاضي'}</p>}
      {!loading && !error && filtered && !files.length && data.files.length > 0 && <p className="rounded-xl border border-dashed border-surface-3 p-6 text-center text-xs text-fg-subtle">مفيش ملفات بالفلتر ده</p>}
      {!loading && data.next && <button onClick={() => load(data.next)} className="w-full rounded-xl border border-surface-3 py-2 text-xs font-bold text-brand hover:bg-surface-3">عرض المزيد</button>}

      {open && <Preview key={open.id} item={open} canWrite={data.can_write} onClose={() => setOpen(null)} onChanged={() => load()} onStep={step} hasPrev={openIndex > 0} hasNext={openIndex >= 0 && openIndex < files.length - 1} />}

      {dragging && !showLog && (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-brand/15 p-6 backdrop-blur-[2px]">
          <div className={`flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed bg-surface px-10 py-8 text-center shadow-xl ${canWrite ? 'border-brand' : 'border-warning'}`}>
            <Upload size={32} className={canWrite ? 'text-brand' : 'text-warning'} />
            <p className="text-sm font-bold">{canWrite ? `سيب الملفات أو الفولدرات هنا — هتترفع في «${folder.name}»` : search ? 'اخرج من نتايج البحث الأول عشان ترفع' : 'الرفع مقفول لحد ما الأدمن يربط Drive'}</p>
          </div>
        </div>
      )}
    </div>
  )
}

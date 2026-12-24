// تاب «جوجل درايف»: Drive كله جوه Bridge — تصفح وبحث، مشاهدة وتنزيل، رفع، فولدر جديد، تسمية وحذف (سلة Drive).
// الفيديو بيتشغّل من سيرفر Bridge برابط موقّع لملف واحد (مش بيعدّي على Vercel). الرفع بيروح من المتصفح لجوجل مباشرة.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Folder, FolderPlus, Upload, Search, X, Download, Pencil, Trash2, ChevronLeft, ChevronRight, FileText, Film, Image as ImageIcon, Music, File, Link2, RefreshCw, History, LayoutGrid, List, ArrowUp, ArrowDown, MoreVertical, Copy, Share2, CheckSquare, Square, FolderOpen } from 'lucide-react'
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

// نسخ نص للحافظة. المتصفحات (Safari خصوصًا) بتلغي «الضغطة» بعد أي await، فبنديها Promise جوه ClipboardItem،
// ولو مش مدعومة بنجرّب writeText، وآخر حاجة نافذة فيها النص عشان المستخدم ينسخه بإيده.
async function copyText(textOrPromise) {
  const text = Promise.resolve(textOrPromise)
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new window.ClipboardItem({ 'text/plain': text.then(t => new Blob([t], { type: 'text/plain' })) })])
      return await text
    }
    const t = await text
    await navigator.clipboard.writeText(t)
    return t
  } catch (e) {
    const t = await text.catch(() => null)
    if (t == null) throw e
    window.prompt('انسخ اللينك من هنا', t)
    return t
  }
}
const folderLink = (id) => `${window.location.origin}/content?tab=library&folder=${encodeURIComponent(id)}`
const FOLDER_ID = /^[\w-]{6,80}$/
const LINK_HOURS = 6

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
      {url ? <img src={url} alt="" draggable={false} className="h-full w-full object-cover" loading="lazy" /> : <Icon size={22} className="text-brand" />}
      {item.duration ? <span className="absolute bottom-1 end-1 rounded bg-black/70 px-1 text-[10px] font-bold text-white">{length(item.duration)}</span> : null}
    </span>
  )
}

function Preview({ item, canWrite, onClose, onChanged, onStep, hasPrev, hasNext }) {
  const [link, setLink] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const google = item.kind === 'google'
  const [copied, setCopied] = useState(false)
  const copyLink = async () => {
    try { await copyText(link ? link.url : call(`/content/library/${item.id}/link`).then(r => r.url)); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch (e) { setError(e.message) }
  }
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
          {!google && <button onClick={copyLink} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3"><Copy size={14} />{copied ? 'اتنسخ ✓' : 'نسخ اللينك'}</button>}
          {!google && <button onClick={download} className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 font-bold text-white"><Download size={14} />تنزيل</button>}
          {canWrite && <button onClick={rename} disabled={busy} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3 disabled:opacity-50"><Pencil size={14} />تسمية</button>}
          {canWrite && <button onClick={remove} disabled={busy} className="flex items-center gap-1.5 rounded-xl border border-danger/40 px-3 py-2 font-bold text-danger hover:bg-danger/10 disabled:opacity-50"><Trash2 size={14} />حذف</button>}
        </div>
      </div>
    </div>
  )
}

// الرفع: السيرفر بيفتح جلسة عند جوجل، والمتصفح يرفع الملف عليها مباشرة. الملفات الكبيرة بتتبعت قطع (١٦ ميجا) بـContent-Range:
//  • لو النت فصل بنستنى يرجع، ونسأل جوجل وصلت لفين (PUT بـ«bytes */الحجم»)، ونكمّل من هناك — مش من الصفر
//  • signal بيلغي الرفع في أي لحظة
//  • لو أول قطعة فشلت ٣ مرات والنت شغال (يعني المتصفح/جوجل مش قابلين Content-Range) بنرجع للرفع العادي بـPUT واحد
const CHUNK = 16 * 1024 * 1024        // لازم من مضاعفات ٢٥٦ كيلو (شرط جوجل لأي قطعة غير الأخيرة)
const MAX_RETRIES = 10                // محاولات متتالية فاشلة والنت شغال (بتاخد حوالي ٣ دقايق بالتأخير التصاعدي)
const abortError = () => Object.assign(new Error('اتلغى الرفع'), { name: 'AbortError' })
const fatal = (message) => Object.assign(new Error(message), { fatal: true })
const retriable = (status) => status >= 500 || status === 408 || status === 429
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const id = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve() }, ms)
  const onAbort = () => { clearTimeout(id); reject(abortError()) }
  signal?.addEventListener('abort', onAbort, { once: true })
})
// PUT واحد على جلسة الرفع → { status, last } (last = آخر بايت جوجل ثبّته، من هيدر Range، أو null)
function putChunk(url, body, contentRange, signal, onLoaded) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    if (contentRange) xhr.setRequestHeader('Content-Range', contentRange)
    xhr.upload.onprogress = (e) => e.lengthComputable && onLoaded?.(e.loaded)
    xhr.onload = () => { const m = /bytes=0-(\d+)/.exec(xhr.getResponseHeader('Range') || ''); resolve({ status: xhr.status, last: m ? Number(m[1]) : null }) }
    xhr.onerror = xhr.ontimeout = () => reject(Object.assign(new Error('النت فصل أثناء الرفع'), { network: true }))
    xhr.onabort = () => reject(abortError())
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(body)
  })
}
// استنى لحد ما النت يرجع (من غير ما يتحسب محاولة فاشلة)، وبعدين تأخير تصاعدي لو النت شغال بس ضعيف
async function breathe(signal, attempt, onNote) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    onNote?.('النت فاصل — الرفع واقف ومستني يرجع، ومش هيبدأ من الصفر')
    await new Promise((resolve, reject) => {
      const done = () => { window.removeEventListener('online', done); signal?.removeEventListener('abort', stop); resolve() }
      const stop = () => { window.removeEventListener('online', done); reject(abortError()) }
      window.addEventListener('online', done, { once: true }); signal?.addEventListener('abort', stop, { once: true })
    })
  } else {
    onNote?.(`النت ضعيف — بيعيد المحاولة (${attempt}/${MAX_RETRIES})…`)
    await sleep(Math.min(30000, 1000 * 2 ** (attempt - 1)), signal)
  }
}
async function uploadOne(file, folder, { onProgress, onNote, signal } = {}) {
  const { upload_url: url } = await send('POST', '/content/library/uploads', { folder, name: file.name, mime: file.type || 'application/octet-stream', size: file.size })
  const total = file.size
  const finished = (s) => s === 200 || s === 201
  const refused = (s) => fatal(s === 404 || s === 410 ? 'جلسة الرفع عند جوجل انتهت — ابدأ الرفع من الأول' : `جوجل رفضت الرفع (${s})`)
  let chunked = total > CHUNK, offset = 0, failures = 0
  try {
    for (;;) {
      if (signal?.aborted) throw abortError()
      const end = chunked ? Math.min(offset + CHUNK, total) : total
      try {
        const r = await putChunk(url, chunked || offset ? file.slice(offset, end) : file, chunked || offset ? `bytes ${offset}-${end - 1}/${total}` : null, signal, (loaded) => onProgress?.((offset + loaded) / total))
        if (finished(r.status)) { onProgress?.(1); return }
        if (r.status === 308) { offset = r.last != null ? r.last + 1 : end; failures = 0; onNote?.(null); onProgress?.(offset / total); continue }
        if (!retriable(r.status)) throw refused(r.status)
        throw new Error(`جوجل ردّت ${r.status}`)
      } catch (e) {
        if (e.name === 'AbortError' || e.fatal) throw e
        const online = typeof navigator === 'undefined' || navigator.onLine !== false
        if (online) failures++
        if (failures >= 3 && chunked && offset === 0 && e.network) { chunked = false; failures = 0; onNote?.('بيرفع بالطريقة العادية (من غير استكمال لو النت فصل)'); continue }
        if (failures > MAX_RETRIES) throw new Error('النت فصل أثناء الرفع ومارجعش — اضغط «إعادة المحاولة»')
        // بعد انقطاع: اسأل جوجل وصلت لفين
        for (let n = Math.max(failures, 1); ; n++) {
          await breathe(signal, n, onNote)
          try {
            const q = await putChunk(url, null, `bytes */${total}`, signal)
            if (finished(q.status)) { onProgress?.(1); return }
            if (q.status === 308) { offset = q.last != null ? q.last + 1 : 0; onNote?.(null); onProgress?.(offset / total); break }
            if (!retriable(q.status)) throw refused(q.status)
          } catch (e2) { if (e2.name === 'AbortError' || e2.fatal) throw e2 }
          if (n >= MAX_RETRIES) throw new Error('النت فصل أثناء الرفع ومارجعش — اضغط «إعادة المحاولة»')
        }
      }
    }
  } catch (e) {
    if (e.name === 'AbortError') fetch(url, { method: 'DELETE' }).catch(() => {})   // بيقفل الجلسة عند جوجل لو سمحت (لو مارضيتش، جوجل بتمسحها لوحدها)
    throw e
  }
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
const ACTIONS = { view: 'مشاهدة', download: 'تنزيل', upload: 'رفع', folder_create: 'فولدر جديد', rename: 'تسمية', move: 'نقل', delete: 'حذف', drive_connect: 'ربط Drive', drive_disconnect: 'فصل Drive' }
const ACTION_TONE = { delete: 'text-danger', drive_disconnect: 'text-danger', upload: 'text-success', download: 'text-brand' }
const when = (iso) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
function detailOf(r) {
  if (r.action === 'rename' && r.detail?.from) return `من «${r.detail.from}»`
  if (r.action === 'move' && (r.detail?.to || r.detail?.from)) return `${r.detail.from ? `من «${r.detail.from}» ` : ''}${r.detail.to ? `إلى «${r.detail.to}»` : ''}`.trim()
  if (r.action === 'download' && r.detail?.folder) return `فولدر كامل (ZIP) — ${r.detail.files} ملف${r.detail.size ? ` · ${size(r.detail.size)}` : ''}`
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

// القايمة اللي بتظهر عند ⋮ أو كليك يمين: بتتحط في أقرب مكان يناسب الشاشة وبتتقفل بأي ضغطة برّاها أو Esc
function ItemMenu({ x, y, entries, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); window.addEventListener('resize', onClose); window.addEventListener('scroll', onClose, true)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('resize', onClose); window.removeEventListener('scroll', onClose, true) }
  }, [onClose])
  const width = 190, height = entries.length * 38 + 12
  const left = Math.max(8, Math.min(x, window.innerWidth - width - 8))
  const top = Math.max(8, Math.min(y, window.innerHeight - height - 8))
  return (
    <div className="fixed inset-0 z-[60]" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose() }}>
      <div dir="rtl" role="menu" style={{ left, top, width }} className="absolute rounded-2xl border border-surface-3 bg-surface-2 p-1 shadow-xl" onClick={e => e.stopPropagation()}>
        {entries.map(en => (
          <button key={en.label} role="menuitem" onClick={() => { onClose(); en.run() }}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold ${en.danger ? 'text-danger hover:bg-danger/10' : 'hover:bg-surface-3'}`}>
            <en.icon size={14} />{en.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// نافذة «نقل إلى»: تصفّح فولدرات Drive واختار الوجهة. الفولدرات اللي بتتنقل نفسها مخفية (مينفعش تتنقل جوه نفسها).
function MoveDialog({ items, from, onClose, onPick }) {
  const [path, setPath] = useState([ROOT])
  const [folders, setFolders] = useState([])
  const [next, setNext] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const here = path[path.length - 1]
  const hidden = useMemo(() => new Set(items.map(i => i.id)), [items])
  useEffect(() => {
    let alive = true
    setLoading(true); setError(null); setFolders([]); setNext(null)
    call(`/content/library?folder=${encodeURIComponent(here.id)}`).then(r => { if (alive) { setFolders(r.folders); setNext(r.next_page_token) } }, e => { if (alive) setError(e.message) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [here.id])
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [onClose])
  const more = async () => {
    setLoading(true)
    try { const r = await call(`/content/library?folder=${encodeURIComponent(here.id)}&page_token=${encodeURIComponent(next)}`); setFolders(p => [...p, ...r.folders]); setNext(r.next_page_token) } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  const same = here.id === from
  const label = items.length === 1 ? `«${items[0].name}»` : `${items.length} عنصر`
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div dir="rtl" role="dialog" aria-label="نقل إلى" onClick={e => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl border border-surface-3 bg-surface-2 p-3 shadow-xl sm:rounded-3xl">
        <div className="mb-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm font-bold" dir="auto">نقل {label} إلى…</p>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-xl p-2 text-fg-muted hover:bg-surface-3"><X size={16} /></button>
        </div>
        <nav className="mb-2 flex flex-wrap items-center gap-1 text-xs text-fg-muted">
          {path.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && <ChevronLeft size={12} className="text-fg-subtle" />}
              <button onClick={() => setPath(path.slice(0, i + 1))} dir="auto" className={`max-w-[140px] truncate ${i === path.length - 1 ? 'font-bold text-fg' : 'text-brand hover:underline'}`}>{p.name}</button>
            </Fragment>
          ))}
        </nav>
        <div className="min-h-[160px] flex-1 space-y-1 overflow-y-auto rounded-2xl bg-surface p-1.5">
          {folders.filter(f => !hidden.has(f.id)).map(f => (
            <button key={f.id} onClick={() => setPath(p => [...p, f])} dir="auto" className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-xs font-semibold hover:bg-surface-3">
              <Folder size={16} className="shrink-0 text-warning" /><span className="min-w-0 flex-1 truncate">{f.name}</span><ChevronLeft size={13} className="shrink-0 text-fg-subtle" />
            </button>
          ))}
          {loading && <p className="p-3 text-center text-xs text-fg-subtle">بيحمّل…</p>}
          {error && <p className="p-3 text-center text-xs text-danger">{error}</p>}
          {!loading && !error && !folders.filter(f => !hidden.has(f.id)).length && <p className="p-3 text-center text-xs text-fg-subtle">مفيش فولدرات جوه «{here.name}»</p>}
          {!loading && next && <button onClick={more} className="w-full rounded-xl py-2 text-xs font-bold text-brand hover:bg-surface-3">عرض المزيد</button>}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button onClick={onClose} className="rounded-xl border border-surface-3 px-3 py-2.5 text-xs font-bold hover:bg-surface-3">إلغاء</button>
          <button onClick={async () => { setBusy(true); try { await onPick(here) } finally { setBusy(false) } }} disabled={busy || same || loading} dir="auto"
            className="min-w-0 flex-1 truncate rounded-xl bg-brand px-3 py-2.5 text-xs font-bold text-white disabled:opacity-40">{same ? 'دي نفس مكانهم الحالي' : `نقل هنا — «${here.name}»`}</button>
        </div>
      </div>
    </div>
  )
}

export default function LibraryView({ admin, canSeeLog, initialFolder }) {
  const [path, setPath] = useState(() => (FOLDER_ID.test(initialFolder || '') ? [ROOT, { id: initialFolder, name: 'فولدر من لينك' }] : [ROOT]))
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

  const step = useCallback((dir) => setOpen(cur => files[files.findIndex(f => f.id === cur?.id) + dir] || cur), [files])
  const openIndex = open ? files.findIndex(f => f.id === open.id) : -1

  // رسالة نجاح قصيرة
  const [notice, setNotice] = useState(null)
  const noticeTimer = useRef(null)
  const flash = useCallback((msg) => { setNotice(msg); clearTimeout(noticeTimer.current); noticeTimer.current = setTimeout(() => setNotice(null), 6000) }, [])
  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  // ── تحديد متعدد: checkbox، Ctrl/Cmd+click للإضافة، Shift+click لمدى كامل، Ctrl+A للكل ──
  // اللي بيتنفّذ عليه الإجراء هو اللي ظاهر قدامك بس (لو غيّرت الفلتر المخفي مابيتلمسش)
  const [picked, setPicked] = useState(() => new Set())
  const [picking, setPicking] = useState(false)
  const anchor = useRef(null)
  const ordered = useMemo(() => [...folders, ...files], [folders, files])
  const folderIds = useMemo(() => new Set(data.folders.map(f => f.id)), [data.folders])
  const isFolder = useCallback((it) => folderIds.has(it.id), [folderIds])
  const pickedItems = ordered.filter(x => picked.has(x.id))
  const clearPicked = useCallback(() => { setPicked(new Set()); setPicking(false); anchor.current = null }, [])
  useEffect(() => { clearPicked() }, [folder.id, search, clearPicked])
  const toggle = (id) => { setPicked(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n }); anchor.current = id; setPicking(true) }
  const range = (id) => {
    const a = ordered.findIndex(x => x.id === anchor.current), b = ordered.findIndex(x => x.id === id)
    if (a < 0 || b < 0) return toggle(id)
    const [lo, hi] = a < b ? [a, b] : [b, a]
    setPicked(prev => new Set([...prev, ...ordered.slice(lo, hi + 1).map(x => x.id)])); setPicking(true)
  }
  const selectAll = () => { setPicked(new Set(ordered.map(x => x.id))); setPicking(true) }

  // ── إجراءات على عنصر واحد (من القايمة ⋮ / كليك يمين) ──
  const renameItem = async (it) => {
    const name = window.prompt(isFolder(it) ? 'الاسم الجديد للفولدر' : 'الاسم الجديد', it.name)
    if (!name?.trim() || name.trim() === it.name) return
    try { await send('PATCH', `/content/library/${it.id}`, { name: name.trim() }); load() } catch (e) { setError(e.message) }
  }
  const removeItem = async (it) => {
    if (!window.confirm(isFolder(it) ? `حذف الفولدر «${it.name}» بكل اللي جواه؟ هيروح سلة Drive ويرجع منها لحد ٣٠ يوم.` : `حذف «${it.name}»؟ هيروح سلة Drive ويرجع منها لحد ٣٠ يوم.`)) return
    try { await send('DELETE', `/content/library/${it.id}`); load() } catch (e) { setError(e.message) }
  }
  const linkOfItem = async (it) => (isFolder(it) ? folderLink(it.id) : (await call(`/content/library/${it.id}/link`)).url)
  const copyItemLink = async (it) => {
    try {
      await copyText(linkOfItem(it))
      flash(isFolder(it) ? 'اتنسخ لينك الفولدر — بيفتح جوه Bridge لمن عنده دخول' : `اتنسخ لينك «${it.name}» — بيفتح لأي حد معاه من غير دخول، وبيخلص بعد ${LINK_HOURS} ساعات`)
    } catch (e) { setError(e.message) }
  }
  const shareItem = async (it) => {
    try { await navigator.share({ title: it.name, url: await linkOfItem(it) }) } catch (e) { if (e.name !== 'AbortError') setError(e.message) }
  }
  const startDownload = (url) => { const a = document.createElement('a'); a.href = url; a.download = ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove() }
  const downloadOne = async (it) => {
    const r = await call(`/content/library/${it.id}/link?download=1`)
    const problem = await whyNot(r.url)
    if (problem) throw new Error(problem)
    startDownload(r.url)
  }
  // فولدر كامل = ملف ZIP واحد بيتجمّع على السيرفر وهو بيتبعت (من غير تحميل مسبق). السيرفر بيعدّ الملفات الأول ويرفض الفاضي.
  const downloadFolder = async (it, { ask = true } = {}) => {
    const r = await call(`/content/library/${it.id}/folder-link`)
    if (ask && r.bytes > 1024 ** 3 && !window.confirm(`«${it.name}»: ${r.files} ملف (${size(r.bytes)}) هيتنزلوا ملف ZIP واحد. كمّل؟`)) return null
    const problem = await whyNot(`${r.url}&probe=1`)
    if (problem) throw new Error(problem)
    startDownload(r.url)
    return r
  }

  // ── إجراءات على المحدد ──
  const copyPicked = async () => {
    const list = pickedItems.filter(x => x.kind !== 'google')
    if (!list.length) return setError('مفيش حاجة تتنسخ لها لينك في المحدد')
    if (list.length > 30) return setError('انسخ لينكات ٣٠ عنصر كحد أقصى في المرة')
    try {
      await copyText(Promise.all(list.map(async it => `${it.name}\n${await linkOfItem(it)}`)).then(r => r.join('\n\n')))
      flash(`اتنسخ ${list.length} لينك — لينكات الملفات بتشتغل ${LINK_HOURS} ساعات`)
    } catch (e) { setError(e.message) }
  }
  const downloadPicked = async () => {
    const list = pickedItems.filter(x => x.kind !== 'google')
    const skipped = pickedItems.length - list.length
    if (!list.length) return setError('مستندات جوجل (Docs/Sheets) مابتتنزلش من هنا')
    const folderCount = list.filter(isFolder).length
    if (list.length > 5 && !window.confirm(`هيبدأ تنزيل ${list.length} عنصر ورا بعض${folderCount ? ` (الفولدرات كل واحد ملف ZIP)` : ''}. لو المتصفح سأل عن السماح بتنزيلات متعددة وافق.`)) return
    let started = 0
    for (const it of list) {
      try { if (isFolder(it)) await downloadFolder(it, { ask: false }); else await downloadOne(it); started++; await new Promise(r => setTimeout(r, 700)) } catch (e) { return setError(`بدأ تنزيل ${started} من ${list.length}. وقف عند «${it.name}»: ${e.message}`) }
    }
    flash(`بدأ تنزيل ${started} عنصر${skipped ? ` — اتخطّينا ${skipped} (مستند جوجل)` : ''}`)
  }
  const removePicked = async () => {
    const list = pickedItems, folderCount = list.filter(isFolder).length
    if (!list.length) return
    if (!window.confirm(`حذف ${list.length} عنصر${folderCount ? ` (منهم ${folderCount} فولدر بكل اللي جواه)` : ''}؟ هيروحوا سلة Drive ويرجعوا منها لحد ٣٠ يوم.`)) return
    const failed = []
    for (const it of list) { try { await send('DELETE', `/content/library/${it.id}`) } catch (e) { failed.push(`${it.name}: ${e.message}`) } }
    clearPicked()
    await load()
    if (failed.length) setError(`اتحذف ${list.length - failed.length} من ${list.length}. اللي فشل: ${failed.slice(0, 3).join(' — ')}`)
    else flash(`اتحذف ${list.length} عنصر`)
  }

  // ── نقل: من نافذة «نقل إلى» أو بالسحب على فولدر/مسار ──
  const [moving, setMoving] = useState(null)            // العناصر اللي النافذة مفتوحة عليها
  const dragItems = useRef(null)                        // اللي بيتسحب دلوقتي (dataTransfer مابيتقراش وقت dragover)
  const [dropOn, setDropOn] = useState(null)            // id الفولدر/المسار اللي فوقه السحب
  const moveItems = async (list, dest) => {
    const todo = list.filter(it => it.id !== dest.id)
    if (!todo.length) return
    const failed = []
    let ok = 0
    for (const it of todo) { try { await send('POST', `/content/library/${it.id}/move`, { to: dest.id }); ok++ } catch (e) { failed.push(`${it.name}: ${e.message}`) } }
    setMoving(null); clearPicked(); await load()
    if (ok) flash(`اتنقل ${ok} عنصر إلى «${dest.name}»`)
    if (failed.length) setError(`ماتنقلش ${failed.length} من ${todo.length}. ${failed.slice(0, 3).join(' — ')}`)
  }
  const dragStart = (it, e) => {
    const list = picked.has(it.id) ? pickedItems : [it]
    dragItems.current = list
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-library-items', JSON.stringify(list.map(x => x.id)))
  }
  const dragEnd = () => { dragItems.current = null; setDropOn(null) }
  // بيرجّع props لأي هدف إسقاط (فولدر أو مسار فوق): بيقبل بس لو اللي بيتسحب مش هو نفسه
  const dropProps = (dest, key) => ({
    onDragOver: (e) => { const d = dragItems.current; if (!d || d.some(x => x.id === dest.id)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropOn(key) },
    onDragLeave: () => setDropOn(cur => (cur === key ? null : cur)),
    onDrop: (e) => { const d = dragItems.current; if (!d) return; e.preventDefault(); dragEnd(); moveItems(d, dest) },
  })

  // ── قايمة ⋮ وكليك يمين ──
  const [menu, setMenu] = useState(null)             // { item, x, y }
  const openMenu = (item, e) => {
    e.preventDefault(); e.stopPropagation()
    const r = e.type === 'click' ? e.currentTarget.getBoundingClientRect() : null
    setMenu({ item, x: r ? r.left : e.clientX, y: r ? r.bottom : e.clientY })
  }
  const closeMenu = useCallback(() => setMenu(null), [])
  const menuEntries = (it) => {
    const folderItem = isFolder(it), google = it.kind === 'google'
    return [
      { label: 'فتح', icon: FolderOpen, run: () => (folderItem ? openFolder(it) : setOpen(it)) },
      !google && { label: 'نسخ اللينك', icon: Copy, run: () => copyItemLink(it) },
      !google && typeof navigator.share === 'function' && { label: 'إرسال', icon: Share2, run: () => shareItem(it) },
      !folderItem && !google && { label: 'تنزيل', icon: Download, run: () => downloadOne(it).catch(e => setError(e.message)) },
      folderItem && { label: 'تنزيل كملف ZIP', icon: Download, run: () => downloadFolder(it).catch(e => setError(e.message)) },
      data.can_write && { label: 'نقل إلى…', icon: FolderOpen, run: () => setMoving([it]) },
      data.can_write && { label: 'تسمية', icon: Pencil, run: () => renameItem(it) },
      data.can_write && { label: 'حذف', icon: Trash2, danger: true, run: () => removeItem(it) },
    ].filter(Boolean)
  }
  const activate = (it, e) => {
    if (e.shiftKey) return range(it.id)
    if (e.ctrlKey || e.metaKey || picking) return toggle(it.id)
    return isFolder(it) ? openFolder(it) : setOpen(it)
  }
  const renderItem = (it) => {
    const folderItem = isFolder(it), sel = picked.has(it.id), list = view === 'list'
    const shell = `select-none rounded-2xl border bg-surface text-start hover:border-brand/50 ${sel ? 'border-brand ring-2 ring-brand/40' : 'border-surface-3'}`
    return (
      <div key={it.id} className={`group relative rounded-2xl ${dropOn === it.id ? 'ring-2 ring-success' : ''}`} onContextMenu={(e) => openMenu(it, e)}
        {...(data.can_write ? { draggable: true, onDragStart: (e) => dragStart(it, e), onDragEnd: dragEnd } : {})} {...(folderItem && data.can_write ? dropProps(it, it.id) : {})}>
        {folderItem ? (
          <button onClick={(e) => activate(it, e)} title={it.name} className={`flex w-full items-center gap-2 ps-9 pe-9 ${list ? 'py-2.5' : 'py-3'} ${shell}`}>
            <Folder size={18} className="shrink-0 text-warning" />
            <span className={`min-w-0 flex-1 text-xs font-semibold [overflow-wrap:anywhere] ${list ? 'truncate' : 'line-clamp-2'}`} dir="auto">{it.name}</span>
            {list && it.modified && <span className="hidden w-24 shrink-0 text-[11px] text-fg-subtle sm:block">{new Date(it.modified).toLocaleDateString('ar-EG')}</span>}
          </button>
        ) : list ? (
          <button onClick={(e) => activate(it, e)} title={it.name} className={`flex w-full items-center gap-3 p-1.5 pe-9 ${shell}`}>
            <span className="w-20 shrink-0"><Thumb item={it} /></span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold" dir="auto">{it.name}</span>
            <span className="hidden w-20 shrink-0 text-[11px] text-fg-subtle sm:block">{KIND_LABEL[it.kind] || 'ملف'}</span>
            <span className="w-16 shrink-0 text-[11px] text-fg-subtle">{size(it.size)}</span>
            <span className="hidden w-24 shrink-0 text-[11px] text-fg-subtle sm:block">{it.modified ? new Date(it.modified).toLocaleDateString('ar-EG') : ''}</span>
          </button>
        ) : (
          <button onClick={(e) => activate(it, e)} title={it.name} className={`flex w-full flex-col gap-1.5 p-1.5 ${shell}`}>
            <Thumb item={it} />
            <span className="line-clamp-2 px-1 text-xs font-semibold leading-snug [overflow-wrap:anywhere]" dir="auto">{it.name}</span>
            <span className="px-1 text-[10px] text-fg-subtle">{size(it.size)}</span>
          </button>
        )}
        <button onClick={(e) => { e.stopPropagation(); if (e.shiftKey) range(it.id); else toggle(it.id) }} aria-pressed={sel} aria-label={`تحديد ${it.name}`}
          className={`absolute start-2 z-10 rounded-md bg-surface/90 p-0.5 ${folderItem || list ? 'top-1/2 -translate-y-1/2' : 'top-2'} ${sel ? 'text-brand' : 'text-fg-muted'} ${picking || sel ? '' : 'opacity-0 focus:opacity-100 group-hover:opacity-100'}`}>
          {sel ? <CheckSquare size={18} /> : <Square size={18} />}
        </button>
        <button onClick={(e) => openMenu(it, e)} aria-label={`خيارات ${it.name}`} aria-haspopup="menu"
          className={`absolute end-2 z-10 rounded-md bg-surface/90 p-1 text-fg-muted hover:text-fg ${folderItem || list ? 'top-1/2 -translate-y-1/2' : 'top-2'}`}>
          <MoreVertical size={16} />
        </button>
      </div>
    )
  }

  const newFolder = async () => {
    const name = window.prompt('اسم الفولدر الجديد')
    if (!name?.trim()) return
    try { await send('POST', '/content/library/folders', { parent: folder.id, name }); load() } catch (e) { setError(e.message) }
  }
  // الرفع بيتحكم فيه من الواجهة: إلغاء أي ملف (شغال أو مستني دوره) وإعادة محاولة اللي فشل (من الأول، في نفس الفولدر)
  const patch = useCallback((key, p) => setUploads(prev => prev.map(u => (u.key === key ? { ...u, ...p } : u))), [])
  const controllers = useRef(new Map())          // key → AbortController
  const jobs = useRef(new Map())                 // key → { file, parent } للإعادة
  const cancelled = useRef(new Set())            // اتلغى قبل ما دوره يجي
  const runUpload = async (key, file, parent) => {
    const ctl = new AbortController()
    controllers.current.set(key, ctl)
    jobs.current.set(key, { file, parent })
    cancelled.current.delete(key)
    patch(key, { progress: 0, error: null, cancelled: false, note: null, done: false })
    try {
      await uploadOne(file, parent, { signal: ctl.signal, onProgress: (progress) => patch(key, { progress }), onNote: (note) => patch(key, { note }) })
      patch(key, { progress: 1, done: true, note: null }); jobs.current.delete(key)
    } catch (e) {
      if (e.name === 'AbortError') { patch(key, { error: 'اتلغى الرفع', cancelled: true, note: null }); jobs.current.delete(key) } else patch(key, { error: e.message, note: null })
    } finally { controllers.current.delete(key) }
  }
  const cancelUpload = (key) => { cancelled.current.add(key); const c = controllers.current.get(key); if (c) c.abort(); else patch(key, { error: 'اتلغى الرفع', cancelled: true }) }
  const retryUpload = async (key) => { const j = jobs.current.get(key); if (!j) return; await runUpload(key, j.file, j.parent); load() }
  const uploading = uploads.some(u => !u.done && !u.error)
  useEffect(() => {
    if (!uploading) return undefined
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }      // قفل الصفحة هيقطع الرفع — الاستكمال بيشتغل مع فصل النت بس مش مع قفل التبويب
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [uploading])

  // items: [{ file, dirs: ['فولدر', 'فرعي'] }] — dirs هو مسار الفولدرات اللي الملف جواها (فاضي = في الفولدر الحالي)
  // emptyDirs: فولدرات مافيهاش ملفات بس لازم تتعمل برضه
  const upload = async (items, emptyDirs = []) => {
    if (!items.length && !emptyDirs.length) return
    const target = folder.id
    const stamp = Date.now()
    const batch = items.map((it, i) => ({ key: `${stamp}-${i}`, name: [...it.dirs, it.file.name].join('/'), progress: 0 }))
    setUploads(prev => [...batch, ...prev])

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
      if (cancelled.current.has(key)) continue
      let parent
      try { parent = await ensure(dirs) } catch (e) { patch(key, { error: e.message }); continue }
      if (cancelled.current.has(key)) continue
      await runUpload(key, file, parent)
    }
    load()
  }
  const pickFiles = (list) => upload([...list].map(file => ({ file, dirs: [] })))

  // أحدث قيم للـlisteners بتاعة السحب (متسجلة مرة واحدة)
  const live = useRef({})
  live.current = { canWrite: data.can_write, searching: !!search, showLog, upload, setError }

  // اختصارات الكيبورد: «/» للبحث، Backspace أو Alt+↑ يطلع فولدر، Esc من خانة البحث يمسحها
  // Ctrl+A يحدد الكل، Esc يلغي التحديد، Delete يحذف المحدد
  const shortcuts = useRef({})
  shortcuts.current = { blocked: showLog || !!open || !!menu || !!moving, up: () => (search ? (setQuery(''), setSearch('')) : setPath(p => (p.length > 1 ? p.slice(0, -1) : p))), canUp: !!search || path.length > 1, picked: pickedItems.length, picking, selectAll, clearPicked, removePicked, canWrite: data.can_write }
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
        if (e.key === 'Escape' && e.target === searchBox.current) { setQuery(''); setSearch(''); e.target.blur() }
        return
      }
      const s = shortcuts.current
      if (s.blocked) return
      if (e.key === 'Escape') { if (s.picking) s.clearPicked(); return }
      if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'a') { e.preventDefault(); s.selectAll() } return }
      if (e.key === 'Delete' && s.picked && s.canWrite) { e.preventDefault(); s.removePicked(); return }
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
        <button onClick={() => (picking ? clearPicked() : setPicking(true))} aria-pressed={picking} className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${picking ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 hover:bg-surface-3'}`}><CheckSquare size={15} />تحديد</button>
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
            <button onClick={() => setPath(path.slice(0, i + 1))} dir="auto" {...(data.can_write && i < path.length - 1 ? dropProps(f, `crumb-${f.id}`) : {})}
              className={`max-w-[160px] truncate rounded-md px-1 ${dropOn === `crumb-${f.id}` ? 'bg-success/20 ring-2 ring-success' : ''} ${i === path.length - 1 ? 'font-bold text-fg' : 'text-brand hover:underline'}`}>{f.name}</button>
          </Fragment>
        ))}
        {!search && path.length > 1 && <button onClick={() => copyText(folderLink(folder.id)).then(() => flash('اتنسخ لينك الفولدر — بيفتح جوه Bridge لمن عنده دخول'), e => setError(e.message))} className="ms-2 flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-brand hover:bg-surface-3"><Copy size={12} />نسخ لينك الفولدر</button>}
        {!search && path.length > 1 && <button onClick={() => downloadFolder(folder).then(r => r && flash(`بدأ تنزيل «${folder.name}» — ${r.files} ملف في ZIP واحد`), e => setError(e.message))} className="flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-brand hover:bg-surface-3"><Download size={12} />تنزيل الفولدر ZIP</button>}
      </nav>

      {uploads.length > 0 && (
        <div className="space-y-1.5 rounded-2xl bg-surface p-2">
          {uploads.map(u => (
            <div key={u.key} className="text-xs">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate" dir="auto">{u.name}</span>
                <span className={u.error ? 'text-danger' : u.done ? 'text-success' : 'text-fg-muted'}>{u.error || (u.done ? 'اترفع' : `${Math.round(u.progress * 100)}%`)}</span>
                {u.error && !u.cancelled && jobs.current.has(u.key) && <button onClick={() => retryUpload(u.key)} className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-brand hover:bg-surface-3">إعادة المحاولة</button>}
                {!u.error && !u.done && <button onClick={() => cancelUpload(u.key)} aria-label={`إلغاء رفع ${u.name}`} className="shrink-0 rounded-lg p-1 text-fg-muted hover:bg-danger/10 hover:text-danger"><X size={13} /></button>}
              </div>
              {!u.error && !u.done && <div className="mt-1 h-1 overflow-hidden rounded bg-surface-3"><div className="h-full bg-brand transition-all" style={{ width: `${u.progress * 100}%` }} /></div>}
              {u.note && !u.error && !u.done && <p className="mt-0.5 text-[11px] text-warning">{u.note}</p>}
            </div>
          ))}
          {uploads.every(u => u.done || u.error) && <button onClick={() => setUploads([])} className="text-[11px] font-bold text-brand">مسح القايمة</button>}
        </div>
      )}

      {error && <div className="rounded-xl bg-danger/10 p-3 text-xs text-danger">{error} <button onClick={() => load()} className="font-bold underline">جرّب تاني</button></div>}
      {notice && <div role="status" className="rounded-xl bg-success/10 p-3 text-xs font-semibold text-success">{notice}</div>}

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

      {picking && (
        <div role="toolbar" aria-label="إجراءات على المحدد" className="sticky top-2 z-30 flex flex-wrap items-center gap-2 rounded-2xl border border-brand/40 bg-surface-2 p-2 text-xs shadow-lg">
          <span className="px-1 font-bold">{pickedItems.length} محدد</span>
          <button onClick={selectAll} className="rounded-lg px-2 py-1.5 font-bold text-brand hover:bg-surface-3">تحديد الكل</button>
          <span className="flex-1" />
          <button onClick={copyPicked} disabled={!pickedItems.length} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3 disabled:opacity-40"><Copy size={14} />نسخ اللينكات</button>
          <button onClick={downloadPicked} disabled={!pickedItems.length} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3 disabled:opacity-40"><Download size={14} />تنزيل</button>
          {data.can_write && <button onClick={() => setMoving(pickedItems)} disabled={!pickedItems.length} className="flex items-center gap-1.5 rounded-xl border border-surface-3 px-3 py-2 font-bold hover:bg-surface-3 disabled:opacity-40"><FolderOpen size={14} />نقل</button>}
          {data.can_write && <button onClick={removePicked} disabled={!pickedItems.length} className="flex items-center gap-1.5 rounded-xl border border-danger/40 px-3 py-2 font-bold text-danger hover:bg-danger/10 disabled:opacity-40"><Trash2 size={14} />حذف</button>}
          <button onClick={clearPicked} aria-label="إلغاء التحديد" className="rounded-xl p-2 text-fg-muted hover:bg-surface-3"><X size={14} /></button>
        </div>
      )}

      <div className={view === 'list' ? 'space-y-1.5' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'}>
        {folders.map(renderItem)}
      </div>
      <div className={view === 'list' ? 'space-y-1.5' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'}>
        {files.map(renderItem)}
      </div>

      {loading && <p className="text-center text-xs text-fg-subtle">بيحمّل…</p>}
      {empty && <p className="rounded-xl border border-dashed border-surface-3 p-6 text-center text-xs text-fg-subtle">{search ? 'مفيش نتايج' : 'الفولدر فاضي'}</p>}
      {!loading && !error && filtered && !files.length && data.files.length > 0 && <p className="rounded-xl border border-dashed border-surface-3 p-6 text-center text-xs text-fg-subtle">مفيش ملفات بالفلتر ده</p>}
      {!loading && data.next && <button onClick={() => load(data.next)} className="w-full rounded-xl border border-surface-3 py-2 text-xs font-bold text-brand hover:bg-surface-3">عرض المزيد</button>}

      {moving && <MoveDialog items={moving} from={search ? '' : folder.id} onClose={() => setMoving(null)} onPick={(dest) => moveItems(moving, dest)} />}
      {menu && <ItemMenu x={menu.x} y={menu.y} entries={menuEntries(menu.item)} onClose={closeMenu} />}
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

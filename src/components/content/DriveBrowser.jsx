// تصفح Drive كله جوه نافذة الجدولة: فولدر النشر (بيفتح الأول) / الأحدث / درايف بتاعي / المتشارك معايا، والدخول في الفولدرات، والبحث بالاسم
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Folder, Film, Check, Search, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { videoLength, megabytes } from './contentUtils'

const TABS = [
  { key: 'publish', params: { view: 'folder', folder: 'publish' } },
  { key: 'recent', params: { view: 'recent' } },
  { key: 'mine', params: { view: 'folder', folder: 'root' } },
  { key: 'shared', params: { view: 'shared' } }
]

export default function DriveBrowser({ browse, selected, onSelect, used, language }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState('publish')
  const [path, setPath] = useState([])               // الفولدرات اللي دخلنا فيها [{ id, name }]
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')           // نص البحث بعد ما المستخدم يهدى
  const [data, setData] = useState({ folders: [], videos: [], next: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [hasPublish, setHasPublish] = useState(true)
  const [maxBytes, setMaxBytes] = useState(null)     // أكبر حجم مسموح (من السيرفر)
  const latest = useRef(0)                            // رد قديم وصل متأخر مايمسحش الجديد
  const browseRef = useRef(browse)
  browseRef.current = browse
  const Chevron = language === 'en' ? ChevronRight : ChevronLeft

  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 400)
    return () => clearTimeout(id)
  }, [query])

  const folder = path[path.length - 1]
  const params = search ? { view: 'search', q: search } : folder ? { view: 'folder', folder: folder.id } : TABS.find(x => x.key === tab).params
  const key = JSON.stringify(params)

  const load = useCallback(async (pageToken) => {
    const ticket = ++latest.current
    setLoading(true); setError(null)
    if (!pageToken) setData({ folders: [], videos: [], next: null })
    try {
      const res = await browseRef.current({ ...JSON.parse(key), ...(pageToken ? { page_token: pageToken } : {}) })
      if (ticket !== latest.current) return
      if (res.has_publish_folder !== undefined) setHasPublish(res.has_publish_folder)
      if (res.max_bytes) setMaxBytes(res.max_bytes)
      // مفيش فولدر نشر متحدد على السيرفر: نبدأ بالأحدث
      if (res.has_publish_folder === false) setTab(current => (current === 'publish' ? 'recent' : current))
      setData(prev => ({
        folders: pageToken ? [...prev.folders, ...(res.folders || [])] : res.folders || [],
        videos: pageToken ? [...prev.videos, ...(res.videos || [])] : res.videos || [],
        next: res.next_page_token || null
      }))
    } catch (err) {
      if (ticket === latest.current) setError(err.message)
    } finally { if (ticket === latest.current) setLoading(false) }
  }, [key])

  useEffect(() => { load() }, [load])

  const clearSearch = () => { setQuery(''); setSearch('') }
  const openTab = (next) => { setTab(next); setPath([]); clearSearch() }
  const openFolder = (f) => { setPath(prev => (search ? [f] : [...prev, f])); clearSearch() }
  const empty = !loading && !error && data.folders.length === 0 && data.videos.length === 0

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-2">
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('content.drive.search')} aria-label={t('content.drive.search')} dir="auto"
          className="w-full rounded-xl border border-surface-3 bg-surface py-2.5 pe-8 ps-9 text-sm text-fg outline-none focus:border-brand" />
        {query && <button onClick={clearSearch} aria-label={t('content.drive.clear')} className="absolute end-2 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg"><X size={14} /></button>}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.filter(x => x.key !== 'publish' || hasPublish).map(x => (
          <button key={x.key} onClick={() => openTab(x.key)} aria-pressed={!search && tab === x.key}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${!search && tab === x.key ? 'border-brand bg-brand text-white' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>
            {t(`content.drive.${x.key}`)}
          </button>
        ))}
      </div>

      {(path.length > 0 || search) && (
        <nav className="flex flex-wrap items-center gap-1 text-[11px] text-fg-muted">
          {search ? <span className="font-bold">{t('content.drive.results')}</span> : (
            <>
              <button onClick={() => setPath([])} className="font-semibold text-brand hover:underline">{t(`content.drive.${tab}`)}</button>
              {path.map((f, i) => (
                <Fragment key={f.id}>
                  <Chevron size={12} className="shrink-0 text-fg-subtle" />
                  <button onClick={() => setPath(path.slice(0, i + 1))} dir="auto" title={f.name} className={`max-w-[140px] truncate ${i === path.length - 1 ? 'font-bold text-fg' : 'text-brand hover:underline'}`}>{f.name}</button>
                </Fragment>
              ))}
            </>
          )}
        </nav>
      )}

      <div className="max-h-64 space-y-1.5 overflow-y-auto overflow-x-hidden lg:max-h-[360px]">
        {data.folders.map(f => (
          <button key={f.id} onClick={() => openFolder(f)} title={f.name} className="flex w-full items-center gap-2.5 rounded-xl border border-surface-3 bg-surface px-3 py-2.5 text-start hover:border-brand/50">
            <Folder size={17} className="shrink-0 text-warning" />
            <span className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]" dir="auto">{f.name}</span>
            <Chevron size={15} className="shrink-0 text-fg-subtle" />
          </button>
        ))}
        {data.videos.map(v => {
          const on = selected?.id === v.id
          const tooBig = !!maxBytes && v.size > maxBytes
          const locked = v.can_download === false || tooBig
          return (
            <button key={v.id} onClick={() => onSelect(v)} disabled={locked} aria-pressed={on} title={v.name} data-video
              className={`flex w-full items-center gap-3 rounded-2xl border p-2 text-start transition-colors disabled:opacity-45 ${on ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-surface-3 bg-surface hover:border-brand/50'}`}>
              <span className={`relative flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand/30 to-surface-3 ${v.height > v.width ? 'h-14 w-10' : 'h-10 w-14'}`}>
                <Film size={15} className="text-brand" />
                <span className="absolute bottom-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">{videoLength(v.duration_seconds)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]" dir="auto">{v.name}</span>
                <span className="block text-[11px] text-fg-subtle">{megabytes(v.size)}{v.width ? ` · ${v.height > v.width ? t('content.vertical') : t('content.horizontal')}` : ''}</span>
                {locked && <span className="block text-[10px] font-bold text-danger">{tooBig ? t('content.drive.tooBig', { size: megabytes(maxBytes) }) : t('content.drive.locked')}</span>}
                {used.has(v.id) && <span className="text-[10px] font-bold text-warning">{t(`content.status.${used.get(v.id)}`)}</span>}
              </span>
              {on && <Check size={17} className="shrink-0 text-brand" />}
            </button>
          )
        })}
        {loading && [0, 1, 2].map(i => <div key={i} className="relative h-14 overflow-hidden rounded-xl bg-surface-3"><div className="loading-bar h-full w-1/4 bg-surface/60" /></div>)}
        {loading && <p className="text-xs text-fg-subtle">{t('content.loadingVideos')}</p>}
        {error && (
          <div className="rounded-xl bg-danger/10 p-3 text-xs text-danger">
            <p className="break-words">{error}</p>
            <button onClick={() => load()} className="mt-1.5 font-bold underline">{t('content.retry')}</button>
          </div>
        )}
        {empty && !data.next && <p className="rounded-xl border border-dashed border-surface-3 p-4 text-center text-xs text-fg-subtle">{t('content.noVideos')}</p>}
        {!loading && data.next && <button onClick={() => load(data.next)} className="w-full rounded-xl border border-surface-3 py-2 text-xs font-bold text-brand hover:bg-surface-3">{t('content.drive.more')}</button>}
      </div>
    </div>
  )
}

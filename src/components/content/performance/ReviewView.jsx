// مراجعة الدكتور: المنشورات اللي كابشنها فيه ادعاء إيقاف دوا أو شفاء، واللي اتبعت بالإيد. القرار بيتسجل هنا بس
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, Info } from 'lucide-react'
import PostRow from './PostRow'
import PostPanel from './PostPanel'
import { matches } from './perfUtils'
import { num } from '../contentUtils'

const waiting = (post) => !post.review?.status || post.review.status === 'check'
const FILTERS = {
  high: (p) => waiting(p) && p.flag === 'high',
  waiting,
  edit: (p) => p.review?.status === 'edit' || p.review?.status === 'remove',
  done: (p) => p.review?.status === 'ok'
}

export default function ReviewView({ queue, error, loading, language, loadPost, saveReview, onSaved }) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('high')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)
  const [open, setOpen] = useState(null)

  if (!queue) return <p className="py-10 text-center text-sm text-fg-subtle">{error || (loading ? t('content.loading') : '')}</p>
  const list = queue.posts.filter(FILTERS[filter]).filter(p => !query.trim() || matches(p, query))

  return (
    <div className="space-y-3">
      <p className="flex gap-2 rounded-2xl border border-surface-3 bg-surface-2 px-4 py-3 text-xs leading-relaxed text-fg-muted"><Info size={15} className="mt-0.5 shrink-0 text-brand" />{t('content.perf.reviewIntro')}</p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label={t('content.perf.reviewTab')}>
        {Object.keys(FILTERS).map(key => (
          <button key={key} onClick={() => { setFilter(key); setLimit(30) }} aria-pressed={filter === key}
            className={`rounded-2xl border px-3 py-2 text-start ${filter === key ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-surface-3 bg-surface-2'}`}>
            <span className="block text-xl font-extrabold leading-tight">{num(queue.posts.filter(FILTERS[key]).length, language)}</span>
            <span className="text-[11px] font-semibold text-fg-muted">{t(`content.perf.reviewFilter.${key}`)}</span>
          </button>
        ))}
      </div>
      <label className="relative block">
        <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input value={query} onChange={e => setQuery(e.target.value)} dir="auto" placeholder={t('content.perf.search')} aria-label={t('content.perf.search')}
          className="w-full rounded-xl border border-surface-3 bg-surface-2 py-2.5 pe-3 ps-9 text-xs text-fg outline-none focus:border-brand" />
      </label>
      {list.length === 0 ? <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.perf.reviewEmpty')}</p> : (
        <ul className="grid gap-1.5 lg:grid-cols-2">
          {list.slice(0, limit).map(post => <PostRow key={post.id} post={post} columns={post.platform === 'instagram' ? ['reach', 'views'] : ['views', 'likes']} language={language} onOpen={setOpen} showPlatform />)}
        </ul>
      )}
      {list.length > limit && <button onClick={() => setLimit(l => l + 30)} className="w-full rounded-xl bg-surface-3 py-2 text-xs font-semibold text-fg-muted hover:text-fg">{t('content.drive.more')}</button>}
      {open && <PostPanel key={open.id} post={open} language={language} loadPost={loadPost} saveReview={saveReview} onSaved={onSaved} onClose={() => setOpen(null)} />}
    </div>
  )
}

// صائد الفرص: منشورات بتفرقع دلوقتي، وناجحة قديمة تتعاد بهوك جديد
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExternalLink, PenLine, Flame, RotateCcw, ShieldAlert } from 'lucide-react'
import { platformOf } from '../platforms'
import { Thumb } from '../performance/PostRow'
import { compact, shortDate } from '../performance/perfUtils'
import { num } from '../contentUtils'

export default function HunterPanel({ growth, language, onWrite }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ data: null, error: null, off: false })
  useEffect(() => { growth.opportunities().then(data => setState({ data, error: null, off: false }), err => setState({ data: null, error: err.message, off: err.status === 404 })) }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  if (state.off) return <p className="rounded-2xl border border-dashed border-surface-3 px-4 py-10 text-center text-sm text-fg-subtle">{t('content.growth.off')}</p>
  if (!state.data) return <p className={`py-8 text-center text-sm ${state.error ? 'text-danger' : 'text-fg-subtle'}`}>{state.error || t('content.loading')}</p>

  const item = (post, remake) => {
    const platform = platformOf(post.platform)
    return (
      <li key={post.id} className="flex gap-2.5 rounded-xl border border-surface-3 bg-surface p-2">
        <Thumb url={post.thumbnail_url} className="h-16 w-12" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-xs font-semibold [overflow-wrap:anywhere]" dir="auto">{post.caption.trim() || t('content.perf.noCaption')}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-fg-subtle">
            <span className="flex items-center gap-1"><platform.Icon size={11} style={{ color: platform.color }} />{platform.name}</span>
            <span>{shortDate(post.published_at, language)}</span>
            <span className="font-bold text-success">{t('content.perf.vsUsual', { value: num(post.ratio, language) })}</span>
            <span>{t(`content.perf.metric.${post.metric}`)} {compact(post.value, language)}</span>
          </p>
          {post.flag && <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-danger"><ShieldAlert size={11} />{t('content.hunter.flagged')}</p>}
          <p className="mt-1 flex flex-wrap gap-3 text-[11px] font-bold">
            {post.permalink && <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-brand hover:underline"><ExternalLink size={11} />{t('content.openOn', { platform: platform.name })}</a>}
            {!post.flag && <button type="button" onClick={() => onWrite(t(remake ? 'content.hunter.remakeTopic' : 'content.hunter.followTopic', { topic: post.caption.replace(/#\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 150) }))} className="flex items-center gap-1 text-brand hover:underline"><PenLine size={11} />{t(remake ? 'content.hunter.rewrite' : 'content.hunter.followUp')}</button>}
          </p>
        </div>
      </li>
    )
  }
  const block = (Icon, title, note, list, remake, empty) => (
    <section className="rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold"><Icon size={15} className="text-brand" />{title}</h3>
      <p className="mb-2 mt-0.5 text-[11px] leading-relaxed text-fg-muted">{note}</p>
      {list.length === 0 ? <p className="rounded-xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{empty}</p> : <ul className="space-y-1.5">{list.map(post => item(post, remake))}</ul>}
    </section>
  )
  return (
    <div className="space-y-3">
      {block(Flame, t('content.hunter.hot'), t('content.hunter.hotNote'), state.data.breakouts, false, t('content.hunter.noHot'))}
      {block(RotateCcw, t('content.hunter.remake'), t('content.hunter.remakeNote'), state.data.remakes, true, t('content.hunter.noRemake'))}
    </div>
  )
}

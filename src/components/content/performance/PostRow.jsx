// صف منشور في اللوحة وفي قايمة المراجعة
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Film, ShieldAlert, ShieldCheck, ShieldQuestion, Trash2, PencilLine } from 'lucide-react'
import { platformOf } from '../platforms'
import { metricValue, shortDate } from './perfUtils'

export function Thumb({ url, className }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-3 ${className}`}>
      {url && !failed ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" /> : <Film size={16} className="text-fg-subtle" />}
    </span>
  )
}

// علامة المراجعة: أيقونة وكلام، مش لون بس
export function ReviewBadge({ post }) {
  const { t } = useTranslation()
  const status = post.review?.status
  const style = status === 'ok' ? [ShieldCheck, 'bg-success/15 text-success', 'ok'] : status === 'edit' ? [PencilLine, 'bg-warning/15 text-warning', 'edit']
    : status === 'remove' ? [Trash2, 'bg-danger/15 text-danger', 'remove'] : status === 'check' ? [ShieldQuestion, 'bg-warning/15 text-warning', 'check']
      : post.flag === 'high' ? [ShieldAlert, 'bg-danger/15 text-danger', 'high'] : post.flag === 'medium' ? [ShieldQuestion, 'bg-warning/15 text-warning', 'medium'] : null
  if (!style) return null
  const [Icon, color, key] = style
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${color}`}><Icon size={11} />{t(`content.perf.badge.${key}`)}</span>
}

export default function PostRow({ post, columns, language, onOpen, showPlatform, rank }) {
  const { t } = useTranslation()
  const platform = platformOf(post.platform)
  return (
    <li>
      <button type="button" onClick={() => onOpen(post)} className="flex w-full items-start gap-2.5 rounded-xl border border-surface-3 bg-surface p-2 text-start hover:border-brand/60">
        {rank != null && <span className="w-4 shrink-0 pt-1 text-center text-[11px] font-bold text-fg-subtle">{rank}</span>}
        <Thumb url={post.thumbnail_url} className="h-16 w-12" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-xs font-semibold [overflow-wrap:anywhere]" dir="auto">{post.caption.trim() || t('content.perf.noCaption')}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-fg-subtle">
            {showPlatform && <span className="flex items-center gap-1"><platform.Icon size={11} style={{ color: platform.color }} />{platform.name}</span>}
            <span>{shortDate(post.published_at, language)}</span>
            {post.fresh && <span className="rounded-full bg-surface-3 px-1.5 font-semibold">{t('content.perf.fresh')}</span>}
            {post.vs_usual != null && <span className={`font-bold ${post.vs_usual >= 1.5 ? 'text-success' : post.vs_usual <= 0.6 ? 'text-danger' : 'text-fg-muted'}`}>{t('content.perf.vsUsual', { value: new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { maximumFractionDigits: 1 }).format(post.vs_usual) })}</span>}
            <ReviewBadge post={post} />
          </span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            {columns.map(key => (
              <span key={key} className="text-[11px]"><span className="text-fg-subtle">{t(`content.perf.metric.${key}`)} </span><b className="tabular-nums">{metricValue(key, post.values[key], language, t)}</b></span>
            ))}
            {post.total_views != null && <span className="text-[11px]"><span className="text-fg-subtle">{t('content.perf.total')} </span><b className="tabular-nums text-brand">{metricValue('views', post.total_views, language, t)}</b></span>}
          </span>
        </span>
      </button>
    </li>
  )
}

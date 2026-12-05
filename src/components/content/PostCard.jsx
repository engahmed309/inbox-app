// كارت الفيديو: صورته (بعد ما يترفع) ومراحله وأزرار الإلغاء/إعادة المحاولة
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExternalLink, Film, AlertTriangle, Pencil } from 'lucide-react'
import { platformOf, isDraft } from './platforms'
import EventList from './EventList'
import { STATUS, timeCairo, percent, thumbnailOf, dateTime, duration, historyOf, megabytes, num, canEdit } from './contentUtils'

export default function PostCard({ post, language, busy, onCancel, onRetry, onEdit, detailed }) {
  const { t } = useTranslation()
  const platform = platformOf(post.platform)
  const thumb = thumbnailOf(post)
  const [thumbFailed, setThumbFailed] = useState(false)
  // العام المجدول بيترفع بدري ويستنى ميعاده، غير كده مفيش مرحلة انتظار
  const steps = post.privacy === 'public' || post.platform !== 'youtube' ? ['scheduled', 'uploading', 'uploaded', 'published'] : ['scheduled', 'uploading', 'published']
  const reached = steps.indexOf(post.status)
  const live = post.status === 'uploading' ? { phase: post.live?.phase || 'upload', value: post.live ? post.live.percent : post.progress ?? 0 } : null
  const liveText = { download: 'downloading', upload: 'sending', processing: 'theyProcess', publishing: 'publishingNow' }
  // المتجهز لإنستجرام وتيك توك لسه مانزلش لحد، فينفع يتلغي
  const cancellable = ['scheduled', 'failed'].includes(post.status) || (post.platform !== 'youtube' && post.status === 'uploaded')
  const draft = isDraft(post)
  const muted = post.status === 'cancelled'

  return (
    <article className={`slide-in rounded-2xl border bg-surface p-3 ${post.status === 'failed' ? 'border-danger/40' : 'border-surface-3'} ${muted ? 'opacity-60' : ''}`}>
      <div className="flex gap-3">
        <div className="relative flex h-[72px] w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand/25 to-surface-3">
          {thumb && !thumbFailed ? <img src={thumb} alt="" onError={() => setThumbFailed(true)} className="h-full w-full object-cover" /> : <Film size={20} className="text-brand" />}
          <span className="absolute bottom-1 start-1 flex h-5 w-5 items-center justify-center rounded-md bg-surface/90"><platform.Icon size={12} style={{ color: platform.color }} /></span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-base font-extrabold leading-none">{timeCairo(post.scheduled_at, language)}</p>
            <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted">{draft ? t('content.ttDraft') : t(`content.privacy.${post.privacy}`)}</span>
            {post.options?.format && <span className="rounded-md bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand">{t(`content.format.${post.options.format}`)}</span>}
            <span className="flex-1" />
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS[post.status]?.pill}`}>{draft && post.status === 'published' ? t('content.draftSent') : t(`content.status.${post.status}`)}</span>
          </div>
          <p className="mt-1.5 break-words text-sm font-semibold leading-snug">{post.title}</p>
          {post.account_name && <p className="text-[11px] font-bold text-brand" dir="auto">{post.account_name}</p>}
          <p className="truncate text-[11px] text-fg-subtle" dir="auto">{post.file_name}</p>
        </div>
      </div>

      {reached >= 0 && (
        <div className="mt-3">
          <div className="flex items-center">
            {steps.map((step, i) => (
              <Fragment key={step}>
                {i > 0 && <span className={`h-0.5 flex-1 ${i <= reached ? 'bg-success' : 'bg-surface-3'}`} />}
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${i < reached || post.status === 'published' ? 'bg-success' : i === reached ? `${STATUS[step].dot} ring-4 ring-brand/15 ${step === 'uploading' ? 'pulse-dot' : ''}` : 'bg-surface-3'}`} />
              </Fragment>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[9px] font-semibold text-fg-subtle">
            {steps.map((step, i) => <span key={step} className={i === reached ? 'text-fg' : ''}>{t(`content.step.${step}`)}</span>)}
          </div>
        </div>
      )}

      {detailed && <Details post={post} language={language} platform={platform} draft={draft} />}

      {live && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11px] font-semibold text-warning">
            <span>{t(`content.net.${liveText[live.phase]}`, { platform: platform.name })}</span><span>{live.value != null ? percent(live.value, language) : ''}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3"><div className="content-stripes h-full rounded-full bg-warning transition-all duration-700" style={{ width: `${live.value == null ? 100 : Math.max(3, live.value)}%` }} /></div>
        </div>
      )}

      {post.last_error && !muted && (
        <p className="mt-2.5 flex gap-1.5 break-words rounded-xl bg-danger/10 px-2.5 py-2 text-[11px] text-danger"><AlertTriangle size={13} className="mt-0.5 shrink-0" /><span className="min-w-0">{post.last_error}</span></p>
      )}

      {(post.platform_url || cancellable || canEdit(post)) && (
        <div className="mt-2.5 flex items-center gap-2">
          {post.platform_url && <a href={post.platform_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline"><ExternalLink size={12} /> {t('content.openOn', { platform: platform.name })}</a>}
          <span className="flex-1" />
          {onRetry && post.status === 'failed' && !post.platform_post_id && <button onClick={() => onRetry(post)} disabled={busy} className="rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{t('content.retry')}</button>}
          {onEdit && canEdit(post) && <button onClick={() => onEdit(post)} disabled={busy} className="flex items-center gap-1 rounded-xl border border-brand/40 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/10 disabled:opacity-40"><Pencil size={12} /> {t('content.edit.button')}</button>}
          {onCancel && cancellable && <button onClick={() => onCancel(post)} disabled={busy} className="rounded-xl bg-surface-3 px-3 py-1.5 text-xs text-fg-muted hover:text-danger disabled:opacity-40">{t('content.cancel')}</button>}
        </div>
      )}
    </article>
  )
}

// تفاصيل المنشور جوه شاشة اليوم: مين جدوله وإمتى، ميعاده واتنشر فعلًا إمتى، الملف والنص، وكل اللي حصل له
function Details({ post, language, platform, draft }) {
  const { t } = useTranslation()
  const late = post.published_at ? new Date(post.published_at).getTime() - new Date(post.scheduled_at).getTime() : null
  // يوتيوب العام بيظهر في ميعاده بالظبط، وإحنا بنتأكد بعدها بكام دقيقة — فالتأخير الصغير ده مش تأخير نشر
  const onTime = late != null && late <= 7 * 60000
  const history = historyOf(post)
  const retries = history.filter(e => e.type === 'attempt_failed').length
  const rows = [
    [t('content.detail.platform'), platform.name],
    post.options?.format && [t('content.detail.format'), t(`content.format.${post.options.format}`)],
    post.cover_url && [t('content.detail.cover'), <a key="cover" href={post.cover_url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">{t('content.detail.viewCover')}</a>],
    post.options?.collaborators?.length > 0 && [t('content.detail.collaborators'), <bdi key="collab" dir="ltr">{post.options.collaborators.map(n => `@${n}`).join(' ')}</bdi>],
    [t('content.detail.visibility'), draft ? t('content.ttDraft') : t(`content.privacy.${post.privacy}`)],
    [t('content.detail.scheduledBy'), post.created_by_name || t('content.unknownUser')],
    post.created_at && [t('content.detail.createdAt'), dateTime(post.created_at, language)],
    [t('content.detail.planned'), dateTime(post.scheduled_at, language)],
    post.published_at && [t(draft ? 'content.draftSent' : 'content.detail.actual'), `${dateTime(post.published_at, language)} — ${onTime ? t('content.detail.onTime') : t('content.detail.late', { value: duration(late, language) })}`],
    retries > 0 && [t('content.detail.retries'), num(retries, language)],
    post.file_size && [t('content.detail.size'), megabytes(Number(post.file_size))]
  ].filter(Boolean)

  return (
    <div className="mt-3 space-y-2.5">
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-xl bg-surface-2 p-2.5 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[10px] font-bold text-fg-subtle">{label}</dt>
            {/* bdi: القيمة الإنجليزي تتكتب صح من غير ما محاذاتها تتقلب بعيد عن عنوانها */}
            <dd className="break-words text-xs font-semibold"><bdi>{value}</bdi></dd>
          </div>
        ))}
      </dl>
      <details className="rounded-xl bg-surface-2 p-2.5">
        <summary className="cursor-pointer text-[11px] font-bold text-fg-muted">{t(post.platform === 'youtube' ? 'content.descriptionYoutube' : 'content.detail.caption')}</summary>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-xs" dir="auto">{post.description || t('content.detail.noText')}</p>
        <p className="mt-1.5 break-words text-[10px] text-fg-subtle [overflow-wrap:anywhere]" dir="auto">{post.file_name}</p>
      </details>
      {history.length > 0 && (
        <details className="rounded-xl bg-surface-2 p-2.5" open={post.status === 'failed'}>
          <summary className="cursor-pointer text-[11px] font-bold text-fg-muted">{t('content.detail.history')} ({num(history.length, language)})</summary>
          <div className="mt-2"><EventList events={history} language={language} withDate /></div>
        </details>
      )}
    </div>
  )
}

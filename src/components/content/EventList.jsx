// سجل الأحداث: الوقت، إيه اللي حصل، ومين عمله (من غير اسم = السيرفر لوحده)
import { useTranslation } from 'react-i18next'
import { CalendarPlus, Cog, Check, UploadCloud, Send, AlertTriangle, RotateCcw, Ban, FileEdit, Image, ImageOff, Pencil, Users, UserX } from 'lucide-react'
import { platformOf } from './platforms'
import { timeCairo, dateTime } from './contentUtils'

const EVENT_STYLE = {
  created: [CalendarPlus, 'text-brand bg-brand/15'], started: [Cog, 'text-fg-muted bg-surface-3'], ready: [Check, 'text-sky-500 bg-sky-500/15'],
  uploaded: [UploadCloud, 'text-sky-500 bg-sky-500/15'], sent: [Send, 'text-warning bg-warning/15'], published: [Check, 'text-success bg-success/15'],
  draft_sent: [FileEdit, 'text-success bg-success/15'], attempt_failed: [AlertTriangle, 'text-warning bg-warning/15'], failed: [AlertTriangle, 'text-danger bg-danger/15'],
  cover_set: [Image, 'text-success bg-success/15'], cover_failed: [ImageOff, 'text-warning bg-warning/15'],
  collab_set: [Users, 'text-success bg-success/15'], collab_failed: [UserX, 'text-warning bg-warning/15'],
  edited: [Pencil, 'text-brand bg-brand/15'], retried: [RotateCcw, 'text-brand bg-brand/15'], cancelled: [Ban, 'text-fg-muted bg-surface-3'], interrupted: [RotateCcw, 'text-warning bg-warning/15']
}
const BY_PEOPLE = ['created', 'edited', 'retried', 'cancelled']

// showPost: في سجل اليوم والنشاط العام بنكتب اسم الفيديو والمنصة. withDate: لما الأحداث مش من يوم واحد
export default function EventList({ events, language, showPost, withDate, onOpen }) {
  const { t } = useTranslation()
  return (
    <ol className="space-y-0">
      {events.map((event, i) => {
        const [Icon, style] = EVENT_STYLE[event.type] || [Cog, 'text-fg-muted bg-surface-3']
        const platform = event.post ? platformOf(event.post.platform) : null
        const who = event.by_name ? t('content.byName', { name: event.by_name }) : BY_PEOPLE.includes(event.type) ? t('content.unknownUser') : t('content.automatic')
        const body = (
          <>
            <span className="flex flex-col items-center self-stretch">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${style}`}><Icon size={12} /></span>
              {i < events.length - 1 && <span className="w-px flex-1 bg-surface-3" />}
            </span>
            <span className="min-w-0 flex-1 pb-3 text-start">
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-xs font-bold">{t(`content.event.${event.type}`)}</span>
                <span className={`text-[11px] ${event.by_name ? 'font-bold text-brand' : 'text-fg-subtle'}`}>{who}</span>
              </span>
              {showPost && platform && (
                <span className="flex min-w-0 items-center gap-1 text-[11px] text-fg-muted">
                  <platform.Icon size={11} style={{ color: platform.color }} className="shrink-0" /><span className="truncate" dir="auto">{event.post.title}</span>
                </span>
              )}
              {event.changes?.length > 0 && (
                <span className="block break-words text-[11px] text-fg-muted">
                  {event.changes.map(c => t(`content.edit.field.${c}`)).join(language === 'en' ? ', ' : '، ')}
                  {event.from && ` (${t('content.edit.was', { time: dateTime(event.from, language) })})`}
                </span>
              )}
              {event.note && <span className="block break-words text-[11px] text-danger">{event.note}</span>}
              <span className="block text-[10px] text-fg-subtle">{withDate ? dateTime(event.at, language) : timeCairo(event.at, language)}</span>
            </span>
          </>
        )
        return (
          <li key={event.key || `${event.at}-${i}`}>
            {onOpen ? <button onClick={() => onOpen(event.post)} className="flex w-full gap-2.5 rounded-lg px-1 hover:bg-surface-3/60">{body}</button> : <div className="flex gap-2.5 px-1">{body}</div>}
          </li>
        )
      })}
    </ol>
  )
}

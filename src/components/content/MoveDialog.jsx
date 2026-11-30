// تأكيد سحب منشور ليوم تاني: بنفس الساعة. لو الساعة دي فاتت في اليوم الجديد بنودّيه للتعديل
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarClock, ArrowDown } from 'lucide-react'
import { platformOf } from './platforms'
import { dayTitle, dayKey, timeCairo, movedTo } from './contentUtils'

export default function MoveDialog({ post, day, language, now, onClose, onSave, onEdit }) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const platform = platformOf(post.platform)
  const target = movedTo(post, day)
  const past = new Date(target).getTime() < now
  const moment = (iso) => `${dayTitle(dayKey(iso), language)} · ${timeCairo(iso, language)}`
  const move = async () => {
    setSaving(true)
    await onSave(post, { scheduled_at: target })                    // الخطأ بيظهر برسالة من الشاشة
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="alertdialog" aria-modal="true" aria-label={t('content.move.title')} onClick={e => e.stopPropagation()} className="slide-in w-full max-w-sm space-y-3 rounded-2xl bg-surface-2 p-4 shadow-2xl">
        <h3 className="flex items-center gap-2 text-sm font-extrabold"><CalendarClock size={17} className="text-brand" />{t('content.move.title')}</h3>
        <p className="flex items-center gap-2 text-sm font-semibold"><platform.Icon size={15} style={{ color: platform.color }} className="shrink-0" /><span className="line-clamp-2 [overflow-wrap:anywhere]" dir="auto">{post.title}</span></p>
        <div className="space-y-1 text-center text-xs font-bold">
          <p className="rounded-xl bg-surface px-3 py-2 text-fg-muted line-through">{moment(post.scheduled_at)}</p>
          <ArrowDown size={14} className="mx-auto text-brand" />
          <p className="rounded-xl bg-brand/10 px-3 py-2 text-brand">{moment(target)}</p>
        </div>
        {past && <p className="text-[11px] font-bold text-danger">{t('content.move.past')}</p>}
        {post.status === 'failed' && <p className="text-[11px] font-semibold text-warning">{t('content.edit.failedNote')}</p>}
        <div className="flex gap-2">
          {past
            ? <button onClick={() => onEdit(post, day)} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white">{t('content.move.changeTime')}</button>
            : <button onClick={move} disabled={saving} className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-bold text-white disabled:opacity-40">{saving ? t('content.saving') : t('content.move.confirm')}</button>}
          <button onClick={onClose} className="rounded-xl bg-surface-3 px-5 py-2.5 text-sm font-semibold text-fg-muted">{t('content.cancel')}</button>
        </div>
      </div>
    </div>
  )
}

// صورة الغلاف من الجهاز: بنحوّل أي صورة لـJPEG بمقاس وحجم تقبله المنصات. الرفع بيحصل ساعة الحفظ بس
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, X } from 'lucide-react'
import { prepareCover } from './coverImage'

export default function CoverPicker({ cover, onChange, pickText, removeText }) {
  const { t } = useTranslation()
  const input = useRef(null)
  const [problem, setProblem] = useState(null)
  const [reading, setReading] = useState(false)

  const read = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''                      // عشان نفس الملف ينفع يتختار تاني
    if (!file) return
    setProblem(null); setReading(true)
    try { onChange(await prepareCover(file)) }
    catch (err) { setProblem(['type', 'big'].includes(err.message) ? err.message : 'read') }
    finally { setReading(false) }
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        {cover && <img src={cover.url} alt={t('content.cover.alt')} className="h-14 max-w-[88px] shrink-0 rounded-lg border border-surface-3 object-cover" />}
        <button type="button" onClick={() => input.current?.click()} disabled={reading}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-surface-3 px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand disabled:opacity-50">
          <ImagePlus size={13} /> {reading ? t('content.cover.reading') : cover ? t('content.cover.change') : pickText}
        </button>
        {cover && removeText && (
          <button type="button" onClick={() => { setProblem(null); onChange(null) }} className="flex items-center gap-1 text-[11px] font-semibold text-fg-subtle hover:text-danger">
            <X size={12} /> {removeText}
          </button>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={read} className="hidden" />
      </div>
      {problem && <p className="mt-1 text-[11px] font-semibold text-danger">{t(`content.cover.error.${problem}`)}</p>}
    </div>
  )
}

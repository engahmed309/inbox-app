// قسم صورة الغلاف: اسحب أو اختار من جهازك، وشوف هيتقص إزاي في كل مكان قبل ما تجدول
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, Upload, RefreshCw, Trash2, Check, AlertTriangle } from 'lucide-react'
import { platformOf } from './platforms'
import { coverMismatch, frameName } from './publishFormats'
import { useCoverFile } from './CoverPicker'
import { megabytes } from './contentUtils'
import Help from './help/Help'

// spots: الأماكن اللي الغلاف هيظهر فيها { key, platform, format, frame }
// removeText = null معناها الصورة دي مابتتشالش (مرفوعة على يوتيوب خلاص)
export default function CoverStudio({ cover, onChange, spots, removeText }) {
  const { t } = useTranslation()
  const { open, take, input, problem, reading } = useCoverFile(onChange)
  const [dragging, setDragging] = useState(false)
  // المقاس من الصورة نفسها: ينفع للصورة الجديدة وللمحفوظة من قبل
  const [measured, setMeasured] = useState({ url: null, width: 0, height: 0 })
  const size = cover && measured.url === cover.url ? measured : null

  const drop = {
    onDragOver: (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true) } },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) },
    onDrop: (e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer.files?.[0]) }
  }

  return (
    <section {...drop} aria-label={t('content.cover.title')}
      className={`rounded-2xl border bg-surface p-3 transition-colors ${dragging ? 'border-brand bg-brand/10' : 'border-surface-3'}`}>
      <div className="mb-2 flex items-center gap-2">
        <ImagePlus size={15} className="text-brand" />
        <h3 className="flex-1 text-xs font-extrabold">{t('content.cover.title')}</h3><Help id="publish.cover" inDialog />
        <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-semibold text-fg-muted">{t('content.cover.optional')}</span>
      </div>
      {input}

      {!cover ? (
        <button type="button" onClick={open} disabled={reading}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-surface-3 bg-gradient-to-b from-brand/10 to-transparent px-4 py-6 text-center hover:border-brand disabled:opacity-60">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-brand/30"><Upload size={19} /></span>
          <span className="text-xs font-bold">{reading ? t('content.cover.reading') : dragging ? t('content.cover.dropNow') : t('content.cover.drop')}</span>
          <span className="text-[10px] text-fg-subtle">{t('content.cover.types')}</span>
          <span className="text-[10px] text-fg-muted">{t('content.cover.none')}</span>
        </button>
      ) : (
        <div className="flex gap-3">
          <button type="button" onClick={open} title={t('content.cover.change')} className="relative flex h-40 w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black ring-1 ring-surface-3 hover:ring-brand">
            <img src={cover.url} alt={t('content.cover.alt')} onLoad={e => setMeasured({ url: cover.url, width: e.target.naturalWidth, height: e.target.naturalHeight })} className="max-h-full max-w-full object-contain" />
          </button>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={open} disabled={reading} className="flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"><RefreshCw size={12} />{reading ? t('content.cover.reading') : t('content.cover.change')}</button>
              {removeText && <button type="button" onClick={() => onChange(null)} className="flex items-center gap-1 rounded-lg bg-surface-3 px-3 py-1.5 text-[11px] font-bold text-fg-muted hover:text-danger"><Trash2 size={12} />{removeText}</button>}
              {size && <span className="text-[10px] text-fg-subtle"><bdi dir="ltr">{size.width}×{size.height}</bdi>{cover.blob ? <> · <bdi dir="ltr">{megabytes(cover.blob.size)}</bdi></> : null}</span>}
            </div>
            {spots.length > 0 && (
              <>
                <p className="text-[10px] font-bold text-fg-muted">{t('content.cover.crops')}</p>
                <ul className="flex flex-wrap items-end gap-2">
                  {spots.map(spot => {
                    const platform = platformOf(spot.platform)
                    const off = size && coverMismatch(size, spot.frame)
                    return (
                      <li key={spot.key} className="flex flex-col items-center gap-1">
                        <span className={`relative block overflow-hidden rounded-lg bg-black ring-2 ${off ? 'ring-warning' : 'ring-success/60'}`} style={{ height: spot.frame < 1 ? 72 : 44, aspectRatio: spot.frame }}>
                          <img src={cover.url} alt="" className="h-full w-full object-cover" />
                        </span>
                        <span className="flex items-center gap-1 text-[10px] font-semibold">
                          <platform.Icon size={10} style={{ color: platform.color }} />
                          <bdi dir="ltr">{frameName(spot.frame)}</bdi>
                          {size && (off ? <AlertTriangle size={10} className="text-warning" aria-label={t('content.cover.willCrop')} /> : <Check size={10} className="text-success" aria-label={t('content.cover.fits')} />)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                {size && spots.some(s => coverMismatch(size, s.frame)) && <p className="text-[10px] font-semibold text-warning">{t(spots.length > 1 ? 'content.cover.cropWarningMany' : 'content.cover.cropWarning')}</p>}
              </>
            )}
          </div>
        </div>
      )}
      {problem && <p className="mt-1.5 text-[11px] font-semibold text-danger">{t(`content.cover.error.${problem}`)}</p>}
    </section>
  )
}

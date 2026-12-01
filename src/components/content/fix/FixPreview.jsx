// معاينة حية: الفيديو الأصلي بيتخطى الأجزاء المقصوصة، والكتابة مرسومة فوقه بنفس الرسمة اللي هتتبعت للسيرفر
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Eye, EyeOff } from 'lucide-react'
import { drawOverlay, itemsAt, keyOf, outputSize, timeline, toOutput } from './fixDesign'

const FixPreview = forwardRef(function FixPreview({ src, state, cuts, parts, onVideo, fontReady }, ref) {
  const { t } = useTranslation()
  const video = useRef(null)
  const canvas = useRef(null)
  const [size, setSize] = useState(null)
  const [failed, setFailed] = useState(false)
  const [showCard, setShowCard] = useState(false)
  const live = useRef({})
  live.current = { state, cuts, parts, showCard }
  const drawn = useRef(null)
  const stopAt = useRef(null)

  useImperativeHandle(ref, () => ({
    time: () => video.current?.currentTime || 0,
    // تشغيل حتة: من ثانية لثانية
    play(from, to = null) {
      const el = video.current
      if (!el) return
      setShowCard(false)
      el.currentTime = Math.max(0, from)
      stopAt.current = to
      el.play().catch(() => {})
    }
  }), [])

  useEffect(() => { setFailed(false); setSize(null) }, [src])
  // أي تغيير في الاختيارات لازم يترسم من جديد
  useEffect(() => { drawn.current = null }, [state, showCard, fontReady, size])

  // خطوة واحدة: تخطي المقصوص ورسم الكتابة. بتتنادى مع كل فريم، ومع أحداث الفيديو نفسه كمان
  // (المتصفح بيوقف الفريمات لما الصفحة تبقى مخفية أو الموبايل يوفر طاقة)
  const tick = useRef(() => {})
  useEffect(() => {
    tick.current = () => {
      const el = video.current, target = canvas.current
      if (!el || !target || !size) return
      const { state: current, cuts: skipped, parts: kept, showCard: card } = live.current
      const time = el.currentTime
      if (!el.paused) {
        if (stopAt.current != null && time >= stopAt.current) { el.pause(); stopAt.current = null }
        const cut = skipped.find(([a, b]) => time >= a - 0.02 && time < b - 0.05)
        if (cut) {
          if (cut[1] >= el.duration - 0.1) el.pause()
          else el.currentTime = cut[1] + 0.01
          return
        }
      }
      const plan = timeline(current, kept)
      const items = card ? plan.items.filter(i => i.kind === 'card') : itemsAt(plan.items, toOutput(time, kept))
      const key = keyOf(items)
      if (key !== drawn.current) { drawOverlay(target, items); drawn.current = key }
    }
    let frame
    const loop = () => { frame = requestAnimationFrame(loop); tick.current() }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [size])
  // أي تغيير في الاختيارات يبان حتى لو الفيديو واقف
  useEffect(() => { tick.current() }, [state, showCard, fontReady, size])

  const loaded = () => {
    const el = video.current
    const next = outputSize(el.videoWidth, el.videoHeight)
    setSize(next)
    onVideo({ ...next, duration: el.duration })
  }

  const cutNow = size && cuts.length
  return (
    <div className="space-y-1.5">
      <div className="relative mx-auto max-h-[46vh] w-fit overflow-hidden rounded-2xl bg-black lg:max-h-[72vh]">
        {/* الفيديو هو اللي بيحدد مقاس الصندوق، والكتابة فوقه بنفس المقاس بالظبط */}
        <video ref={video} key={src} src={src} controls playsInline preload="metadata" onLoadedMetadata={loaded} onError={() => { setFailed(true); onVideo(null) }}
          onPlay={() => setShowCard(false)} onSeeking={() => { drawn.current = null }}
          onTimeUpdate={() => tick.current()} onSeeked={() => tick.current()} onPlaying={() => tick.current()}
          className="block max-h-[46vh] max-w-full lg:max-h-[72vh]" />
        {size && <canvas ref={canvas} width={size.width} height={size.height} className="pointer-events-none absolute inset-0 h-full w-full" />}
      </div>
      {failed && <p role="alert" className="text-center text-[11px] font-semibold text-danger">{t('content.fixer.noPreview')}</p>}
      {!failed && !size && <p className="text-center text-[11px] text-fg-subtle">{t('content.fixer.loadingVideo')}</p>}
      {size && (
        <div className="flex items-center justify-center gap-3">
          {state.endCard.on && (
            <button type="button" onClick={() => { video.current?.pause(); setShowCard(v => !v) }} className="flex items-center gap-1 text-[11px] font-bold text-brand">
              {showCard ? <EyeOff size={13} /> : <Eye size={13} />}{t(showCard ? 'content.fixer.hideCard' : 'content.fixer.showCard')}
            </button>
          )}
          {!!cutNow && <span className="text-[10px] text-fg-subtle">{t('content.fixer.previewSkips')}</span>}
        </div>
      )}
    </div>
  )
})

export default FixPreview

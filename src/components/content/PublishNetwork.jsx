// شبكة النشر: المصدر (Drive) ← Bridge ← المنصات. الخطوط بتترسم من أماكن الدواير الفعلية،
// فبتظبط لوحدها على الموبايل (رأسي) والكمبيوتر (أفقي) وفي الاتجاهين عربي/إنجليزي
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Clock } from 'lucide-react'
import { PLATFORMS, DriveIcon, isDraft } from './platforms'
import { currentTransfer, nextUp, duration, percent, num, dayTitle, dayKey, timeCairo } from './contentUtils'
import Help from './help/Help'

const BRAND = 'rgb(var(--color-brand))'

export default function PublishNetwork({ posts, sourceError, sourceOffline, health, language, now }) {
  const { t } = useTranslation()
  const boxRef = useRef(null)
  const nodes = useRef({})
  const [links, setLinks] = useState([])
  const [size, setSize] = useState({ w: 0, h: 0 })

  const setNode = (key) => (el) => { nodes.current[key] = el }

  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const origin = box.getBoundingClientRect()
    const rect = (key) => {
      const el = nodes.current[key]
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top, x: r.left - origin.left + r.width / 2, y: r.top - origin.top + r.height / 2 }
    }
    const source = rect('source'), sourceWrap = rect('sourceWrap'), hub = rect('hub'), hubWrap = rect('hubWrap')
    if (!source || !hub) return
    const vertical = hub.top > source.bottom
    const connect = (from, fromWrap, to) => {
      if (vertical) {
        const sy = fromWrap.bottom + 4, ey = to.top - 6, mid = (sy + ey) / 2
        return `M ${from.x} ${sy} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${ey}`
      }
      const dir = to.x > from.x ? 1 : -1
      const sx = dir > 0 ? from.right + 6 : from.left - 6, ex = dir > 0 ? to.left - 8 : to.right + 8, mid = (sx + ex) / 2
      return `M ${sx} ${from.y} C ${mid} ${from.y}, ${mid} ${to.y}, ${ex} ${to.y}`
    }
    const next = [{ key: 'drive', d: connect(source, sourceWrap, hub) }]
    for (const p of PLATFORMS) {
      const target = rect(p.key)
      if (target) next.push({ key: p.key, d: connect(hub, hubWrap, target) })
    }
    setSize({ w: origin.width, h: origin.height })
    setLinks(next)
  }, [])

  useLayoutEffect(() => { measure() }, [measure, language, posts.length])
  useEffect(() => {
    if (!boxRef.current) return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(boxRef.current)
    Object.values(nodes.current).forEach(el => el && observer.observe(el))
    document.fonts?.ready?.then(measure)
    return () => observer.disconnect()
  }, [measure])

  const transfer = currentTransfer(posts)
  // أي منصة ربطها واقع: العلامة فوق الشبكة ماتقولش "جاهزة"
  const anyDown = PLATFORMS.some(p => health?.items?.[p.key] && !health.items[p.key].ok)
  const upcoming = nextUp(posts, now)
  const of = (platform) => posts.filter(p => p.platform === platform)
  const hubText = { download: 'downloading', upload: 'sending', processing: 'theyProcess', publishing: 'publishingNow' }

  const linkState = (key) => {
    if (key === 'drive') return transfer?.phase === 'download' ? 'active' : sourceError ? 'broken' : 'idle'
    const platform = PLATFORMS.find(p => p.key === key)
    if (!platform.available) return 'off'
    if (down(key)) return 'broken'
    if (transfer && transfer.post.platform === key && transfer.phase !== 'download') return 'active'
    return of(key).some(x => x.status === 'uploaded') ? 'waiting' : 'idle'
  }

  const down = (key) => health?.items?.[key] && !health.items[key].ok
  const platformLine = (p) => {
    if (!p.available) return t('content.net.soon')
    if (down(p.key)) return <span className="font-bold text-danger">{t('content.health.down')}</span>
    if (transfer?.post.platform === p.key) {
      if (transfer.phase === 'upload') return `${t('content.net.uploading')} ${percent(transfer.percent, language)}`
      return t(transfer.phase === 'processing' ? 'content.net.processing' : transfer.phase === 'publishing' ? 'content.net.publishing' : 'content.net.preparing')
    }
    const mine = nextUp(of(p.key), now)
    if (mine) return `${t('content.net.next')} ${timeCairo(mine.scheduled_at, language)}`
    const done = of(p.key).filter(x => x.status === 'published').length
    return done ? `${t('content.status.published')}: ${num(done, language)}` : t('content.net.ready')
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-surface-3 bg-surface-2">
      <div className="pointer-events-none absolute inset-0 content-grid-bg" />
      <div className="relative flex items-center justify-between gap-2 px-4 pt-4 sm:px-6">
        <h2 className="text-sm font-bold">{t('content.net.title')}</h2><Help id="publish.network" />
        <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${sourceError || anyDown ? 'bg-danger/15 text-danger' : transfer ? 'bg-warning/15 text-warning' : 'bg-success/10 text-success'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${sourceError || anyDown ? 'bg-danger pulse-dot' : transfer ? 'bg-warning pulse-dot' : 'bg-success'}`} />
          {sourceError ? t(sourceOffline ? 'content.net.offline' : 'content.net.broken') : anyDown ? t('content.health.down') : transfer ? t('content.net.busy') : t('content.net.idle')}
        </span>
      </div>

      <div ref={boxRef} className="relative flex flex-col items-center gap-12 px-3 py-6 md:grid md:grid-cols-[1fr_1.1fr_1.15fr] md:gap-0 md:px-8 md:py-8">
        <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden="true">
          {links.map(link => <Link key={link.key} d={link.d} state={linkState(link.key)} color={link.key === 'drive' ? BRAND : PLATFORMS.find(p => p.key === link.key).color} />)}
        </svg>

        {/* المصدر */}
        <div ref={setNode('sourceWrap')} className="relative flex flex-col items-center text-center md:justify-self-start">
          <p className="mb-2 text-[10px] font-bold tracking-wide text-fg-subtle">{t('content.net.source')}</p>
          <Node refCallback={setNode('source')} size={72} color={sourceError ? 'rgb(var(--color-danger))' : '#4285F4'} glow={!!sourceError} ring={null}>
            <DriveIcon size={34} />
          </Node>
          <p className="mt-2 text-xs font-bold">Google Drive</p>
          {sourceError
            ? <p role="alert" className="max-w-[190px] break-words text-[11px] font-semibold text-danger">{sourceError}</p>
            : <p className="text-[11px] text-fg-muted">{t('content.net.allDrive')}</p>}
        </div>

        {/* المركز */}
        <div ref={setNode('hubWrap')} className="relative flex flex-col items-center text-center md:justify-self-center">
          <div className="relative">
            {transfer && <><span className="content-ripple" /><span className="content-ripple content-ripple-2" /></>}
            <Node refCallback={setNode('hub')} size={96} color={BRAND} glow ring={transfer?.phase === 'download' ? transfer.percent : null}>
              <img src="/icons/icon-192.png" alt="" className="h-14 w-14 rounded-2xl" />
            </Node>
            {transfer?.phase === 'download' && <Badge>{percent(transfer.percent, language)}</Badge>}
          </div>
          <p className="mt-2 text-sm font-bold">Bridge</p>
          <p className="max-w-[170px] text-[11px] text-fg-muted">
            {transfer ? t(`content.net.${hubText[transfer.phase]}`, { platform: PLATFORMS.find(p => p.key === transfer.post.platform)?.name }) : t('content.net.hubIdle')}
          </p>
        </div>

        {/* المنصات */}
        <div className="grid w-full grid-cols-4 gap-1 md:flex md:w-auto md:flex-col md:gap-4 md:justify-self-end">
          {PLATFORMS.map(p => {
            const active = linkState(p.key) === 'active'
            const queued = of(p.key).filter(x => ['scheduled', 'uploaded'].includes(x.status)).length
            return (
              <div key={p.key} title={down(p.key) ? health.items[p.key].error : undefined} className={`flex min-w-0 flex-col items-center gap-1.5 text-center md:w-56 md:flex-row md:gap-3 md:text-start ${p.available ? '' : 'opacity-45'}`}>
                <div className="relative shrink-0">
                  <Node refCallback={setNode(p.key)} size={54} color={down(p.key) ? 'rgb(var(--color-danger))' : p.color} dashed={!p.available} glow={active || down(p.key)}
                    ring={active ? transfer.percent : null} spin={active && transfer.percent == null}>
                    <p.Icon size={23} style={{ color: p.color }} />
                  </Node>
                  {active && transfer.percent != null && <Badge>{percent(transfer.percent, language)}</Badge>}
                  {!active && queued > 0 && <Badge tone="brand">{num(queued, language)}</Badge>}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{p.name}</p>
                  <p className="text-[10px] leading-tight text-fg-muted md:text-[11px]">{platformLine(p)}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <NowBar transfer={transfer} upcoming={upcoming} language={language} now={now} />
    </section>
  )
}

function Link({ d, state, color }) {
  if (state === 'off') return <path d={d} fill="none" stroke="rgb(var(--color-fg-subtle) / 0.45)" strokeWidth="1.5" strokeDasharray="2 7" strokeLinecap="round" />
  // المصدر مقطوع: خط أحمر واقف من غير حركة
  if (state === 'broken') return <path d={d} fill="none" stroke="rgb(var(--color-danger))" strokeWidth="2" strokeDasharray="4 9" strokeLinecap="round" />
  const active = state === 'active'
  const stroke = state === 'waiting' ? '#0ea5e9' : color
  return (
    <g>
      <path d={d} fill="none" stroke={stroke} strokeOpacity={active ? 0.22 : 0.12} strokeWidth={active ? 12 : 7} strokeLinecap="round" />
      <path d={d} fill="none" stroke={stroke} strokeOpacity={active ? 1 : 0.55} strokeWidth={active ? 2.5 : 1.8} strokeLinecap="round"
        className={active ? 'content-flow-fast' : 'content-flow'} />
      {active
        // الفيديو نفسه ماشي على الخط
        ? [0, 1, 2].map(i => (
          <g key={`${d}-${i}`} className="content-motion">
            <rect x="-11" y="-8" width="22" height="16" rx="5" fill={stroke} />
            <path d="M -3 -4 L 5 0 L -3 4 Z" fill="#fff" />
            <animateMotion dur="1.8s" begin={`${i * 0.6}s`} repeatCount="indefinite" path={d} />
          </g>
        ))
        : (
          <circle key={d} r="3.2" fill={stroke} className="content-motion">
            <animateMotion dur={state === 'waiting' ? '2.4s' : '4.5s'} repeatCount="indefinite" path={d} />
          </circle>
        )}
    </g>
  )
}

// دايرة العقدة، وحواليها حلقة النسبة لما يكون فيه رفع
function Node({ refCallback, size, color, ring, spin, glow, dashed, children }) {
  const outer = size + 10
  return (
    <div ref={refCallback} className="relative flex items-center justify-center rounded-full bg-surface shadow-lg"
      style={{ width: size, height: size, border: `2px ${dashed ? 'dashed' : 'solid'} ${dashed ? 'rgb(var(--color-fg-subtle) / 0.5)' : color}`, boxShadow: glow ? `0 0 26px -4px ${color}` : undefined }}>
      {children}
      {spin && <span aria-hidden="true" className="absolute animate-spin rounded-full border-[3px] border-transparent" style={{ width: outer + 2, height: outer + 2, left: -8, top: -8, borderTopColor: color, borderRightColor: color }} />}
      {ring != null && (
        <svg className="absolute -rotate-90" style={{ width: outer, height: outer, left: -7, top: -7 }} viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="47" fill="none" stroke="rgb(var(--color-surface-3))" strokeWidth="6" />
          <circle cx="50" cy="50" r="47" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" pathLength="100"
            strokeDasharray="100" strokeDashoffset={100 - Math.max(2, ring)} style={{ transition: 'stroke-dashoffset .9s ease' }} />
        </svg>
      )}
    </div>
  )
}

function Badge({ children, tone }) {
  return <span className={`absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow ${tone === 'brand' ? 'bg-brand' : 'bg-warning'}`}>{children}</span>
}

// الشريط تحت الشبكة: يا مراحل الرفع الشغال، يا العدّاد للفيديو الجاي
function NowBar({ transfer, upcoming, language, now }) {
  const { t } = useTranslation()
  if (transfer) {
    const { phase } = transfer
    const wePublish = transfer.post.platform !== 'youtube'
    const draft = isDraft(transfer.post)
    // busy = شغالة من غير نسبة (الشريط كله بيتحرك)
    const steps = [
      { label: t('content.net.stepDownload'), value: phase === 'download' ? transfer.percent : 100 },
      { label: t(wePublish ? 'content.net.stepPrepare' : 'content.net.stepUpload'), value: phase === 'upload' ? transfer.percent : phase === 'publishing' ? 100 : 0, busy: phase === 'processing' },
      { label: t(draft ? 'content.net.stepDraft' : transfer.post.privacy === 'public' ? 'content.net.stepPublic' : 'content.net.stepDone'), value: 0, busy: phase === 'publishing', note: timeCairo(transfer.post.scheduled_at, language) }
    ]
    return (
      <div className="relative border-t border-surface-3 bg-surface/80 px-4 py-3 sm:px-6" aria-live="polite">
        <p className="mb-2 truncate text-sm font-bold">{transfer.post.title}</p>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {steps.map(step => (
            <div key={step.label}>
              <div className="mb-1 flex items-center justify-between gap-1 text-[10px] font-semibold text-fg-muted sm:text-[11px]">
                <span className="truncate">{step.label}</span>
                {step.value >= 100 ? <Check size={13} className="shrink-0 text-success" /> : <span className="shrink-0" dir="auto">{step.note || (step.value ? percent(step.value, language) : '')}</span>}
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                <div className={`h-full rounded-full transition-all duration-700 ${!step.busy && step.value >= 100 ? 'bg-success' : 'bg-warning content-stripes'}`} style={{ width: `${step.busy ? 100 : step.value}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (upcoming) {
    return (
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-surface-3 bg-surface/80 px-4 py-3 sm:px-6">
        <Clock size={18} className="shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-fg-subtle">{t('content.net.nextVideo')}</p>
          <p className="truncate text-sm font-bold">{upcoming.title}</p>
          <p className="text-[11px] text-fg-muted">{dayTitle(dayKey(upcoming.scheduled_at), language)} · {timeCairo(upcoming.scheduled_at, language)}{upcoming.status === 'uploaded' ? ` · ${t('content.status.uploaded')}` : ''}</p>
        </div>
        <div className="rounded-2xl bg-brand/10 px-4 py-2 text-center">
          <p className="text-[10px] font-semibold text-brand">{t('content.net.in')}</p>
          <p className="text-sm font-extrabold text-brand">{duration(new Date(upcoming.scheduled_at).getTime() - now, language)}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="relative border-t border-surface-3 bg-surface/80 px-4 py-3 sm:px-6">
      <p className="text-xs text-fg-muted">{t('content.net.nothing')}</p>
    </div>
  )
}

// تقرير المراجع لفيديو واحد. النص كله جاي من المراجع، والعلامة الطبية بيحطها السيرفر كمان
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Copy, Check, ShieldAlert, Info, Wrench } from 'lucide-react'
import { platformOf } from '../platforms'
import { num } from '../contentUtils'
import Help from '../help/Help'
import FixStudio from '../fix/FixStudio'
import { VerdictBadge } from './VerdictBadge'

export { VerdictBadge }

const RISK = { high: 'bg-danger/15 text-danger', medium: 'bg-warning/15 text-warning', low: 'bg-surface-3 text-fg-muted' }

function CopyButton({ text }) {
  const { t } = useTranslation()
  const [done, setDone] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* المتصفح مانع النسخ: النص ظاهر ويتحدد بالإيد */ }
  }
  return <button type="button" onClick={copy} aria-label={t('content.reviewer.copy')} title={t('content.reviewer.copy')} className="shrink-0 rounded-lg p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-brand">{done ? <Check size={13} className="text-success" /> : <Copy size={13} />}</button>
}

const box = 'rounded-2xl border border-surface-3 bg-surface p-3'
const Section = ({ title, children }) => <section className={box}><h3 className="mb-2 text-xs font-extrabold">{title}</h3>{children}</section>
const Line = ({ text }) => <div className="flex items-start gap-1 rounded-lg bg-surface-2 py-1.5 pe-1 ps-3"><p className="min-w-0 flex-1 whitespace-pre-wrap text-xs leading-relaxed" dir="auto">{text}</p><CopyButton text={text} /></div>

export default function ReviewReport({ row, language, loadReview, onAgain, onClose, fixer, browse, board, onReviewed }) {
  const { t } = useTranslation()
  const [full, setFull] = useState(null)
  const [error, setError] = useState(null)
  const [fixing, setFixing] = useState(false)

  useEffect(() => {
    let alive = true
    loadReview(row.id).then(d => alive && setFull(d.review), err => alive && setError(err.message))
    return () => { alive = false }
  }, [row.id])                                                    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const r = full?.report
  const score = (key, value) => (
    <div className="rounded-xl border border-surface-3 bg-surface px-2 py-2 text-center">
      <p className="text-[10px] font-semibold text-fg-muted">{t(`content.reviewer.score.${key}`)}</p>
      <p className={`text-xl font-extrabold ${value >= 8 ? 'text-success' : value >= 5 ? 'text-fg' : 'text-danger'}`}><bdi>{num(value, language)}</bdi><span className="text-[11px] font-semibold text-fg-subtle"> / {num(10, language)}</span></p>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:items-stretch lg:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t('content.reviewer.report')} onClick={e => e.stopPropagation()}
        className="slide-in flex max-h-[94%] w-full flex-col overflow-hidden rounded-t-3xl bg-surface-2 shadow-2xl lg:max-h-full lg:max-w-xl lg:rounded-none">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <h2 className="min-w-0 flex-1 truncate text-sm font-bold" dir="auto">{row.file_name}</h2><Help id="reviewer.report" inDialog />
          <button onClick={onClose} aria-label={t('content.close')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-fg"><X size={18} /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}
          {!full && !error && <p className="py-8 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
          {r && (
            <>
              <VerdictBadge verdict={r.verdict} big />
              {r.doctor_required && (
                <p className="flex gap-2 rounded-2xl border border-danger/50 bg-danger/10 px-3 py-2.5 text-xs font-bold text-danger"><ShieldAlert size={16} className="shrink-0" />{t(r.verdict_changed_by_rule ? 'content.reviewer.doctorChanged' : 'content.reviewer.doctor')}</p>
              )}
              <p className="text-xs leading-relaxed" dir="auto">{r.summary}</p>
              {/* النسخة المتصلّحة نفسها مابتتصلحش تاني: التعديل من تقرير الأصل */}
              {fixer && !String(full.drive_file_id).startsWith('fix:') && (
                <button type="button" onClick={() => setFixing(true)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark"><Wrench size={16} />{t('content.fixer.open')}</button>
              )}
              <p className="flex gap-2 rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-fg-muted"><Info size={13} className="mt-0.5 shrink-0 text-brand" />
                <span>{t(r.basis.script_given ? 'content.reviewer.basisScript' : r.basis.transcript ? 'content.reviewer.basisHeard' : 'content.reviewer.basis', { frames: num(r.basis.frames, language), gap: num(r.basis.widest_gap_sec, language) })}
                  {r.basis.lessons && <> {t('content.reviewer.learned', { rules: num(r.basis.lessons.rules, language), results: num(r.basis.lessons.results, language) })}</>}
                  {r.basis.transcript_error && <span className="mt-1 block font-bold text-warning">{t('content.reviewer.transcriptFailed')} <bdi>{r.basis.transcript_error}</bdi></span>}</span>
              </p>
              <div className="grid grid-cols-3 gap-1.5">{score('hook', r.hook.score)}{score('attraction', r.attraction.score)}{score('clarity', r.clarity.score)}</div>

              <Section title={t('content.reviewer.fixes')}>
                <ol className="list-decimal space-y-1.5 ps-4 text-xs leading-relaxed">{r.fixes.map((fix, i) => <li key={i} dir="auto">{fix}</li>)}</ol>
              </Section>
              <Section title={t('content.reviewer.hook')}>
                <p className="mb-1 text-xs leading-relaxed text-fg-muted" dir="auto">{r.hook.seen}</p>
                <p className="mb-2 text-xs leading-relaxed" dir="auto">{r.hook.assessment}</p>
                <p className="mb-1 text-[11px] font-bold">{t('content.reviewer.alternatives')}</p>
                <div className="space-y-1">{r.hook.alternatives.map((a, i) => <Line key={i} text={a} />)}</div>
              </Section>

              {r.claims.length > 0 && (
                <Section title={t('content.reviewer.claims')}>
                  <ul className="space-y-2">
                    {r.claims.map((c, i) => (
                      <li key={i} className="space-y-1 border-t border-surface-3 pt-2 first:border-0 first:pt-0">
                        <p className="text-xs font-semibold" dir="auto">{c.claim}</p>
                        <p className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className={`rounded-full px-2 py-0.5 font-bold ${RISK[c.risk]}`}>{t(`content.reviewer.risk.${c.risk}`)}</span>
                          <span className="text-fg-subtle">{t(`content.reviewer.source.${c.source}`)}</span>
                          {c.needs_doctor && <span className="font-bold text-danger">{t('content.reviewer.needsDoctor')}</span>}
                        </p>
                        <p className="text-[10px] font-bold text-fg-muted">{t('content.reviewer.safer')}</p>
                        <Line text={c.safer_wording} />
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              <Section title={t('content.reviewer.policy')}>
                {r.policy.length === 0 ? <p className="text-xs text-fg-subtle">{t('content.reviewer.noPolicy')}</p> : (
                  <ul className="space-y-2">
                    {r.policy.map((p, i) => {
                      const platform = p.platform === 'meta_ads' ? null : platformOf(p.platform)
                      return (
                        <li key={i} className="space-y-1 border-t border-surface-3 pt-2 first:border-0 first:pt-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            {platform ? <><platform.Icon size={12} style={{ color: platform.color }} />{platform.name}</> : t('content.reviewer.metaAds')}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] ${RISK[p.risk]}`}>{t(`content.reviewer.risk.${p.risk}`)}</span>
                          </p>
                          <p className="text-xs leading-relaxed" dir="auto">{p.issue}</p>
                          <p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{p.evidence}</p>
                          <p className="text-[11px] font-semibold leading-relaxed" dir="auto">{t('content.reviewer.solution')} {p.fix}</p>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Section>

              <Section title={t('content.reviewer.attraction')}>
                <p className="mb-1 text-xs font-semibold" dir="auto">{r.attraction.audience}</p>
                <p className="text-xs leading-relaxed" dir="auto">{r.attraction.why}</p>
              </Section>
              <Section title={t('content.reviewer.clarity')}><p className="text-xs leading-relaxed" dir="auto">{r.clarity.note}</p></Section>
              <Section title={t('content.reviewer.cta')}>
                <p className="mb-2 text-xs leading-relaxed" dir="auto">{r.call_to_action.note}</p>
                <Line text={r.call_to_action.suggested} />
              </Section>
              <Section title={t('content.reviewer.markets')}>
                {['gulf', 'maghreb'].map(key => <div key={key} className="mb-2 last:mb-0"><p className="text-[11px] font-bold">{t(`content.reviewer.market.${key}`)}</p><p className="text-xs leading-relaxed" dir="auto">{r.markets[key]}</p></div>)}
              </Section>
              <Section title={t('content.reviewer.caption')}><Line text={r.caption_suggestion} /></Section>
              <Section title={t('content.reviewer.notChecked')}>
                <ul className="list-disc space-y-1 ps-4 text-[11px] leading-relaxed text-fg-muted">{r.not_checked.map((item, i) => <li key={i} dir="auto">{item}</li>)}</ul>
              </Section>
              {r.transcript && (
                <details className={box}>
                  <summary className="cursor-pointer text-xs font-extrabold">{t('content.reviewer.heard')}</summary>
                  <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-fg-muted" dir="auto">{r.transcript}</p>
                </details>
              )}
              <details className={box}>
                <summary className="cursor-pointer text-xs font-extrabold">{t('content.reviewer.onScreen')}</summary>
                <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-fg-muted" dir="auto">{r.on_screen_text}</p>
              </details>
              <div className="space-y-1 text-[10px] text-fg-subtle">
                <p>{t('content.reviewer.rules', { date: r.rules_version })} {(r.sources || []).map((s, i) => <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="me-2 text-brand hover:underline">{s.name}</a>)}</p>
                <p>{t('content.reviewer.cost', { value: num(Number(full.cost_usd), language), model: full.model })}</p>
              </div>
              <button type="button" onClick={() => onAgain(full)} className="w-full rounded-xl border border-surface-3 py-2.5 text-xs font-bold text-brand hover:bg-surface-3">{t('content.reviewer.again')}</button>
            </>
          )}
        </div>
      </div>
      {fixing && <FixStudio reviewId={row.id} report={r} fixer={fixer} browse={browse} board={board} getReview={loadReview} language={language} onReviewed={onReviewed} onClose={() => setFixing(false)} />}
    </div>
  )
}

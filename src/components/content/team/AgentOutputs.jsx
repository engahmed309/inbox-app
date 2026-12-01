// عرض نتيجة كل موظف
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Check, ExternalLink, ShieldAlert } from 'lucide-react'
import { platformOf } from '../platforms'
import ToCard from '../board/ToCard'

const box = 'rounded-2xl border border-surface-3 bg-surface p-3'
const Section = ({ title, children }) => <section className={box}><h4 className="mb-2 text-xs font-extrabold">{title}</h4>{children}</section>
const Bullets = ({ items, muted }) => <ul className={`list-disc space-y-1 ps-4 text-xs leading-relaxed ${muted ? 'text-fg-muted' : ''}`}>{items.map((item, i) => <li key={i} dir="auto">{item}</li>)}</ul>

function CopyButton({ text }) {
  const { t } = useTranslation()
  const [done, setDone] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* المتصفح مانع النسخ: النص ظاهر ويتحدد بالإيد */ }
  }
  return <button type="button" onClick={copy} aria-label={t('content.reviewer.copy')} title={t('content.reviewer.copy')} className="shrink-0 rounded-lg p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-brand">{done ? <Check size={13} className="text-success" /> : <Copy size={13} />}</button>
}
const Line = ({ text }) => <div className="flex items-start gap-1 rounded-lg bg-surface-2 py-1.5 pe-1 ps-3"><p className="min-w-0 flex-1 whitespace-pre-wrap text-xs leading-relaxed" dir="auto">{text}</p><CopyButton text={text} /></div>

export function DoctorNote({ text }) {
  return <p className="flex gap-2 rounded-2xl border border-danger/50 bg-danger/10 px-3 py-2.5 text-xs font-bold text-danger"><ShieldAlert size={16} className="shrink-0" />{text}</p>
}

export function ScriptOutput({ output }) {
  const { t } = useTranslation()
  const whole = [...output.scenes.map(s => `[${s.time}] ${s.say}\n(${t('content.team.onScreen')}: ${s.on_screen})`), `\n${output.call_to_action}`].join('\n')
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-fg-muted" dir="auto">{output.angle}</p>
      <Section title={t('content.team.hooks')}><div className="space-y-1">{output.hooks.map((h, i) => <Line key={i} text={h} />)}</div></Section>
      <section className={box}>
        <div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-extrabold">{t('content.team.scenes')}</h4><CopyButton text={whole} /></div>
        <ol className="space-y-2">
          {output.scenes.map((s, i) => (
            <li key={i} className="border-t border-surface-3 pt-2 first:border-0 first:pt-0">
              <p className="text-[10px] font-bold text-brand"><bdi dir="ltr">{s.time}</bdi></p>
              <p className="text-xs leading-relaxed" dir="auto">{s.say}</p>
              <p className="mt-0.5 text-[11px] text-fg-muted" dir="auto">{t('content.team.onScreen')}: {s.on_screen}</p>
            </li>
          ))}
        </ol>
      </section>
      {output.claims_to_check.length > 0 && (
        <Section title={t('content.team.claims')}>
          <ul className="space-y-2">{output.claims_to_check.map((c, i) => <li key={i} className="text-xs"><p className="font-semibold" dir="auto">{c.claim}</p><p className="text-[11px] text-fg-muted" dir="auto">{c.why}</p></li>)}</ul>
        </Section>
      )}
      <Section title={t('content.reviewer.cta')}><Line text={output.call_to_action} /></Section>
      <Section title={t('content.reviewer.caption')}><Line text={output.caption} /></Section>
      <Section title={t('content.team.filming')}><Bullets items={output.filming_notes} /></Section>
    </div>
  )
}

export function TrendOutput({ output }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed" dir="auto">{output.summary}</p>
      {output.topics.map((topic, i) => (
        <section key={i} className={box}>
          <p className="mb-1 flex flex-wrap items-center gap-2 text-sm font-bold" dir="auto">{topic.title}<span className="rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-semibold text-fg-muted">{t(`content.team.market.${topic.market}`)}</span></p>
          <p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{topic.why_now}</p>
          <p className="mt-1 text-xs leading-relaxed" dir="auto">{topic.angle}</p>
          <div className="mt-2"><Line text={topic.hook} /></div>
          <p className="mt-2 text-[11px] font-semibold leading-relaxed text-warning" dir="auto">{t('content.team.care')} {topic.medical_care}</p>
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
            {topic.sources.length === 0 ? <span className="font-bold text-danger">{t('content.team.noSource')}</span> : topic.sources.map((s, n) => <a key={n} href={s.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-brand hover:underline"><ExternalLink size={10} />{s.title}</a>)}
          </p>
          <ToCard index={i} />
        </section>
      ))}
      {output.calendar.length > 0 && (
        <Section title={t('content.team.calendar')}>
          <ul className="space-y-2">{output.calendar.map((c, i) => <li key={i} className="text-xs"><p className="font-semibold" dir="auto">{c.event} · <span className="text-fg-muted">{c.when}</span></p><p className="text-[11px] text-fg-muted" dir="auto">{c.idea}</p></li>)}</ul>
        </Section>
      )}
      <Section title={t('content.team.notVerified')}><Bullets items={output.not_verified} muted /></Section>
    </div>
  )
}

export function CompetitorsOutput({ output }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed" dir="auto">{output.summary}</p>
      <Section title={t('content.competitors.patterns')}>
        <ul className="space-y-2">
          {output.patterns.map((p, i) => (
            <li key={i} className="border-t border-surface-3 pt-2 text-xs first:border-0 first:pt-0">
              <p className="font-semibold leading-relaxed" dir="auto">{p.pattern}</p>
              <p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{t('content.competitors.example')} {p.example}</p>
              <p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{t('content.competitors.why')} {p.why_it_may_work}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t('content.competitors.ideas')}>
        <ul className="space-y-2">
          {output.ideas_for_us.map((idea, i) => {
            const platform = platformOf(idea.platform)
            return (
              <li key={i} className="border-t border-surface-3 pt-2 first:border-0 first:pt-0">
                <p className="flex items-start gap-1.5 text-xs leading-relaxed"><platform.Icon size={12} style={{ color: platform.color }} className="mt-1 shrink-0" /><span dir="auto">{idea.idea}</span></p>
                <div className="mt-1"><Line text={idea.hook} /></div>
              </li>
            )
          })}
        </ul>
      </Section>
      {output.avoid.length > 0 && <Section title={t('content.competitors.avoid')}><Bullets items={output.avoid} /></Section>}
      <Section title={t('content.team.gaps')}><Bullets items={output.not_known} muted /></Section>
    </div>
  )
}

export function HooksOutput({ output }) {
  const { t } = useTranslation()
  const videos = new Map((output.videos || []).map(v => [v.ref, v]))
  const rate = (value) => `${Math.round(value * 1000) / 10}%`
  // رقم الفيديو في القاعدة بيفتح الفيديو نفسه على إنستجرام
  const Ref = ({ id }) => {
    const video = videos.get(id)
    return video?.permalink
      ? <a href={video.permalink} target="_blank" rel="noopener noreferrer" title={video.caption} className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${video.group === 'kept' ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}><bdi dir="ltr">{id}</bdi></a>
      : <bdi className="text-[10px] text-fg-subtle">{id}</bdi>
  }
  return (
    <div className="space-y-3">
      {output.sample && <p className="rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-fg-muted">{t('content.hooks.basis', { kept: output.sample.kept, lost: output.sample.lost, pool: output.sample.pool, usual: rate(output.sample.usual_skip) })}</p>}
      <p className="text-xs leading-relaxed" dir="auto">{output.summary}</p>
      <Section title={t('content.hooks.rules')}>
        <ol className="space-y-2">
          {output.rules.map((r, i) => (
            <li key={i} className="border-t border-surface-3 pt-2 first:border-0 first:pt-0">
              <p className="text-xs font-bold leading-relaxed" dir="auto">{r.rule}</p>
              <p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{r.why}</p>
              <p className="mt-1 flex flex-wrap gap-1">{r.seen_in.map(id => <Ref key={id} id={id} />)}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section title={t('content.hooks.ideas')}>
        <ul className="space-y-3">
          {output.ideas.map((idea, i) => (
            <li key={i} className="border-t border-surface-3 pt-2 first:border-0 first:pt-0">
              <p className="mb-1 text-[11px] font-bold" dir="auto">{idea.topic}</p>
              <p className="text-[10px] text-fg-subtle">{t('content.hooks.say')}</p><Line text={idea.hook_spoken} />
              <p className="mt-1 text-[10px] text-fg-subtle">{t('content.team.onScreen')}</p><Line text={idea.on_screen} />
              <p className="mt-1 text-[11px] leading-relaxed text-fg-muted" dir="auto">{t('content.hooks.shot')} {idea.first_shot}</p>
              <ToCard index={i} />
            </li>
          ))}
        </ul>
      </Section>
      <details className={box}>
        <summary className="cursor-pointer text-xs font-extrabold">{t('content.hooks.videos')}</summary>
        <ul className="mt-2 space-y-2">
          {(output.videos || []).map(v => {
            const note = output.video_notes?.find(n => n.ref === v.ref)
            return (
              <li key={v.ref} className="border-t border-surface-3 pt-2 text-[11px] leading-relaxed">
                <p className="flex flex-wrap items-center gap-1.5"><Ref id={v.ref} /><span className="font-bold">{t(`content.hooks.group.${v.group}`)} · {t('content.perf.metric.skip_rate')} {rate(v.skip_rate)}</span></p>
                <p className="line-clamp-2 text-fg-muted" dir="auto">{v.caption}</p>
                {note && <p dir="auto">{note.first_seen} — <span className="text-fg-muted">{note.note}</span></p>}
              </li>
            )
          })}
        </ul>
      </details>
      <Section title={t('content.team.gaps')}><Bullets items={output.not_known} muted /></Section>
    </div>
  )
}

export function ClipsOutput({ output }) {
  const { t } = useTranslation()
  const sheet = output.clips.map((c, i) => `${i + 1}) ${c.from} → ${c.to} (${c.seconds}s) ${c.title}\n${t('content.team.onScreen')}: ${c.on_screen_hook}`).join('\n\n')
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed" dir="auto">{output.summary}</p>
      {output.clips.length === 0 ? <p className="text-xs text-fg-subtle">{t('content.clips.none')}</p> : (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-1.5">
          <span className="text-[11px] font-bold">{t('content.clips.sheet')}</span><CopyButton text={sheet} />
        </div>
      )}
      {output.clips.map((c, i) => (
        <section key={i} className={box}>
          <p className="flex flex-wrap items-center gap-2">
            <bdi dir="ltr" className="rounded-lg bg-brand/15 px-2 py-0.5 text-xs font-extrabold text-brand">{c.from} → {c.to}</bdi>
            <span className="text-[10px] text-fg-subtle">{t('content.clips.seconds', { value: c.seconds })}</span>
          </p>
          <h5 className="mt-1 text-sm font-bold" dir="auto">{c.title}</h5>
          {c.flag && <p className="mt-1 flex gap-1 text-[11px] font-bold text-danger"><ShieldAlert size={12} className="mt-0.5 shrink-0" />{t('content.clips.flagged')}</p>}
          <p className="mt-1 text-[11px] leading-relaxed text-fg-muted" dir="auto">{c.why}</p>
          <p className="mt-2 text-[10px] text-fg-subtle">{t('content.clips.first')}</p>
          <p className="text-xs leading-relaxed" dir="auto">«{c.first_line}»</p>
          <p className="mt-2 text-[10px] text-fg-subtle">{t('content.team.onScreen')}</p><Line text={c.on_screen_hook} />
          <p className="mt-1 text-[10px] text-fg-subtle">{t('content.reviewer.caption')}</p><Line text={c.caption} />
          <details className="mt-2">
            <summary className="cursor-pointer text-[11px] font-bold text-brand">{t('content.clips.excerpt')}</summary>
            <p className="mt-1 text-[11px] leading-relaxed text-fg-muted" dir="auto">{c.excerpt}</p>
          </details>
        </section>
      ))}
      <p className="text-[10px] text-fg-subtle">{t('content.clips.note')}</p>
      {output.not_known.length > 0 && <Section title={t('content.team.gaps')}><Bullets items={output.not_known} muted /></Section>}
    </div>
  )
}

export function ManagerOutput({ output }) {
  const { t } = useTranslation()
  const advice = (items) => <ul className="space-y-2">{items.map((item, i) => <li key={i} className="border-t border-surface-3 pt-2 text-xs first:border-0 first:pt-0"><p className="font-semibold leading-relaxed" dir="auto">{item.what}</p><p className="text-[11px] leading-relaxed text-fg-muted" dir="auto">{t('content.team.evidence')} {item.evidence}</p></li>)}</ul>
  return (
    <div className="space-y-3">
      <p className="rounded-2xl border border-brand/40 bg-brand/10 px-3 py-2.5 text-sm font-bold leading-relaxed" dir="auto">{output.headline}</p>
      <Section title={t('content.team.decisions')}><Bullets items={output.decisions_for_you} /></Section>
      <Section title={t('content.team.shootMore')}>{advice(output.shoot_more)}</Section>
      <Section title={t('content.team.stop')}>{advice(output.stop)}</Section>
      <Section title={t('content.team.weekPlan')}>
        <ul className="space-y-2">
          {output.week_plan.map((d, i) => {
            const platform = platformOf(d.platform)
            return (
              <li key={i} className="border-t border-surface-3 pt-2 first:border-0 first:pt-0">
                <p className="flex items-center gap-1.5 text-[11px] font-bold"><platform.Icon size={12} style={{ color: platform.color }} /><span dir="auto">{d.day}</span></p>
                <p className="text-xs leading-relaxed" dir="auto">{d.idea}</p>
                <div className="mt-1"><Line text={d.hook} /></div>
              </li>
            )
          })}
        </ul>
      </Section>
      <Section title={t('content.team.happened')}><Bullets items={output.what_happened} /></Section>
      <Section title={t('content.team.gaps')}><Bullets items={output.data_gaps} muted /></Section>
    </div>
  )
}

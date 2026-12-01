// تبويب «الدليل»: الفصول وبعدها مرجع كل أداة. كله من helpContent.js (ومنه هيطلع الـPDF)
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ExternalLink, TriangleAlert } from 'lucide-react'
import { HELP, CHAPTERS, REFERENCE, SOURCES, GUIDE_UPDATED } from './helpContent'
import { HelpBody } from './Help'

const anchor = (id) => `guide-${id.replace(/\./g, '-')}`

function Block({ block }) {
  if (block.h) return <h3 className="pt-1 text-xs font-extrabold text-brand">{block.h}</h3>
  if (block.p) return <p>{block.p}</p>
  if (block.note) return <p className="flex gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 font-semibold"><TriangleAlert size={14} className="mt-0.5 shrink-0 text-warning" /><span>{block.note}</span></p>
  const Tag = block.steps ? 'ol' : 'ul'
  return <Tag className={`${block.steps ? 'list-decimal' : 'list-disc'} space-y-1.5 ps-5`}>{(block.steps || block.list).map((item, i) => <li key={i}>{item}</li>)}</Tag>
}

export default function GuideView({ target }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(() => new Set(target?.id ? [target.id] : []))
  const top = useRef(null)
  // التنقل فوري: التمرير الناعم بيتقطع على الصفحات الطويلة
  const go = (id) => document.getElementById(anchor(id))?.scrollIntoView({ block: 'start' })
  // جاي من علامة «؟»: افتح الجزء المطلوب وروحله
  useEffect(() => {
    if (!target?.id) { top.current?.scrollIntoView({ block: 'start' }); return }
    setOpen(current => new Set(current).add(target.id))
    const timer = setTimeout(() => go(target.id), 60)
    return () => clearTimeout(timer)
  }, [target])
  const toggle = (id, value) => setOpen(current => { const next = new Set(current); if (value) next.add(id); else next.delete(id); return next })
  const everything = REFERENCE.flatMap(group => group.ids)
  const allOpen = everything.every(id => open.has(id))
  const card = 'scroll-mt-2 space-y-2.5 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4'

  return (
    <div ref={top} dir="rtl" className="mx-auto max-w-3xl space-y-3 text-start text-xs leading-relaxed">
      {i18n.language?.startsWith('en') && <p dir="ltr" className="text-[11px] text-fg-subtle">{t('content.help.arabicOnly')}</p>}
      <nav aria-label={t('content.help.toc')} className={card}>
        <h2 className="text-sm font-extrabold">{t('content.help.toc')}</h2>
        <div className="flex flex-wrap gap-1.5">
          {[...CHAPTERS.map(c => [c.id, c.title]), ['reference', t('content.help.reference')]].map(([id, title]) => (
            <button key={id} type="button" onClick={() => go(id)} className="rounded-full border border-surface-3 bg-surface px-3 py-1.5 text-[11px] font-bold hover:border-brand">{title}</button>
          ))}
        </div>
        <p className="text-[10px] text-fg-subtle">{t('content.help.updated', { date: GUIDE_UPDATED })}</p>
      </nav>

      {CHAPTERS.map((chapter, n) => (
        <section key={chapter.id} id={anchor(chapter.id)} className={card}>
          <h2 className="text-sm font-extrabold">{n + 1}. {chapter.title}</h2>
          {chapter.blocks.map((block, i) => <Block key={i} block={block} />)}
        </section>
      ))}

      <div id={anchor('reference')} className="scroll-mt-2 flex items-center justify-between gap-2 px-1 pt-2">
        <h2 className="text-sm font-extrabold">{t('content.help.reference')}</h2>
        <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(everything))} className="text-[11px] font-bold text-brand hover:underline">{t(allOpen ? 'content.help.closeAll' : 'content.help.openAll')}</button>
      </div>
      {REFERENCE.map(group => (
        <section key={group.title} className={card}>
          <h3 className="text-xs font-extrabold text-brand">{group.title}</h3>
          {group.ids.map(id => (
            <div key={id} id={anchor(id)} className={`scroll-mt-2 rounded-2xl border bg-surface ${target?.id === id ? 'border-brand' : 'border-surface-3'}`}>
              <button type="button" aria-expanded={open.has(id)} onClick={() => toggle(id, !open.has(id))} className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-xs font-bold">
                <span className="flex-1">{HELP[id].title}</span>
                <ChevronDown size={14} className={`shrink-0 text-fg-muted transition-transform ${open.has(id) ? 'rotate-180' : ''}`} />
              </button>
              {open.has(id) && <div className="border-t border-surface-3 px-3 py-2.5"><HelpBody entry={HELP[id]} /></div>}
            </div>
          ))}
        </section>
      ))}

      <section className={card}>
        <h2 className="text-xs font-extrabold">{t('content.help.sources')}</h2>
        <ul className="space-y-1">{SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><ExternalLink size={11} />{s.name}</a></li>)}</ul>
      </section>
    </div>
  )
}

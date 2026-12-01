// علامة «؟»: بتفتح شرح الجزء ده من helpContent.js. بتشتغل فوق أي نافذة تانية من غير ما تقفلها
import { createContext, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { CircleHelp, X, BookOpen } from 'lucide-react'
import { HELP } from './helpContent'

// openGuide(id) بيودّي لنفس الشرح جوه تبويب الدليل. فاضي = مفيش رابط
export const GuideLink = createContext(null)

export function HelpBody({ entry }) {
  const { t } = useTranslation()
  const lists = [['how', entry.how], ['best', entry.best], ['watch', entry.watch]]
  const lines = [['cost', entry.cost], ['who', entry.who]]
  return (
    <div dir="rtl" className="space-y-3 text-start text-xs font-normal leading-relaxed">
      <p>{entry.what}</p>
      {lists.map(([key, items]) => items?.length > 0 && (
        <div key={key}>
          <p className={`mb-1 font-extrabold ${key === 'watch' ? 'text-warning' : key === 'best' ? 'text-success' : 'text-brand'}`}>{t(`content.help.${key}`)}</p>
          <ul className="list-disc space-y-1 ps-4">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </div>
      ))}
      {lines.map(([key, value]) => value && <p key={key} className="rounded-xl bg-surface px-3 py-2"><b>{t(`content.help.${key}`)}: </b>{value}</p>)}
    </div>
  )
}

function HelpDialog({ id, inDialog, onClose }) {
  const { t } = useTranslation()
  const link = useContext(GuideLink)
  // جوه نافذة (جدولة، كارت…) مانعرضش الرابط عشان اللي اتكتب مايضيعش
  const openGuide = inDialog ? null : link
  const entry = HELP[id]
  // Escape يقفل الشرح بس، من غير ما يوصل للنافذة اللي تحته
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  // أحداث البورتال بتطلع لأبوه في React: لازم نوقفها هنا عشان النافذة اللي تحت ماتتقفلش
  return createPortal(
    <div data-help-dialog onClick={e => { e.stopPropagation(); onClose() }} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={entry.title} onClick={e => e.stopPropagation()} className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border border-surface-3 bg-surface-2 text-fg shadow-2xl sm:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-surface-3 px-4 py-3">
          <CircleHelp size={18} className="shrink-0 text-brand" />
          <h2 dir="rtl" className="min-w-0 flex-1 text-start text-sm font-extrabold">{entry.title}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label={t('content.help.close')} className="flex h-8 w-8 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3"><X size={16} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto px-4 py-3 pb-safe">
          <HelpBody entry={entry} />
          {openGuide && (
            <button type="button" onClick={() => { onClose(); openGuide(id) }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand py-2.5 text-xs font-bold text-brand"><BookOpen size={14} />{t('content.help.openGuide')}</button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

export default function Help({ id, label = false, inDialog = false, className = '' }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const entry = HELP[id]
  if (!entry) return null
  return (
    <>
      <button type="button" data-help={id} onClick={e => { e.preventDefault(); e.stopPropagation(); setOpen(true) }}
        aria-label={`${t('content.help.button')}: ${entry.title}`} title={t('content.help.button')}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-full text-brand hover:bg-brand/15 ${label ? 'border border-brand/50 px-2.5 py-1 text-[11px] font-bold' : 'h-7 w-7'} ${className}`}>
        <CircleHelp size={label ? 13 : 16} />{label && (label === true ? t('content.help.button') : label)}
      </button>
      {open && <HelpDialog id={id} inDialog={inDialog} onClose={() => setOpen(false)} />}
    </>
  )
}

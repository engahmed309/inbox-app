// قطع صغيرة مشتركة في صفحة إعدادات المحتوى
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// معزول من اتجاه النص (U+2066 … U+2069) عشان علامة الدولار تفضل في مكانها وسط الكلام العربي
export const money = (value, language) => `⁦${new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)}$⁩`

export const Card = ({ title, note, children }) => (
  <section className="space-y-3 rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4">
    {title && <header><h2 className="text-sm font-bold">{title}</h2>{note && <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted">{note}</p>}</header>}
    {children}
  </section>
)

export function Switch({ label, note, checked, disabled, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-xs font-bold">{label}</span>
        {note && <span className="mt-0.5 block text-[11px] leading-relaxed text-fg-muted">{note}</span>}
      </span>
      <span className="relative mt-0.5 shrink-0">
        <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} className="peer sr-only" />
        <span className="block h-6 w-11 rounded-full bg-surface-3 transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-disabled:opacity-50" />
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'start-[22px]' : 'start-0.5'}`} />
      </span>
    </label>
  )
}

// خانة مبلغ بزرار حفظ بيظهر لما القيمة تتغير. allowEmpty = من غير حد
export function CapInput({ label, value, allowEmpty = false, placeholder, onSave, busy }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(null)
  const current = value === null || value === undefined ? '' : String(value)
  const shown = draft ?? current
  const changed = draft !== null && draft !== current && (allowEmpty || draft !== '')
  const save = async (e) => {
    e.preventDefault()
    if (!changed) return
    if (await onSave(shown === '' ? null : Number(shown))) setDraft(null)
  }
  return (
    <form onSubmit={save} className="flex items-center gap-2">
      <span className="min-w-0 flex-1 text-xs font-semibold">{label}</span>
      <span className="relative">
        <input type="number" inputMode="decimal" min="0" max="1000" step="0.5" value={shown} onChange={e => setDraft(e.target.value)} placeholder={placeholder} aria-label={label}
          className="w-24 rounded-lg border border-surface-3 bg-surface py-1.5 ps-2 pe-6 text-xs text-fg outline-none focus:border-brand" />
        <span className="pointer-events-none absolute end-2 top-1.5 text-xs text-fg-subtle">$</span>
      </span>
      {changed && <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50">{t('content.settings.save')}</button>}
    </form>
  )
}

// شريط صرف مقابل حد. الحالة بأيقونة وكلام مش باللون لوحده
export function Meter({ label, spent, cap, language }) {
  const { t } = useTranslation()
  const ratio = cap > 0 ? spent / cap : spent > 0 ? 1 : 0
  const state = ratio >= 1 ? 'full' : ratio >= 0.8 ? 'near' : null
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="min-w-0 truncate font-semibold">{label}</span>
        <span className="shrink-0 tabular-nums"><b>{money(spent, language)}</b> <span className="text-fg-subtle">{t('content.settings.usage.of', { cap: money(cap, language) })}</span></span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded bg-surface-3"><div className={`h-full rounded ${state === 'full' ? 'bg-danger' : state === 'near' ? 'bg-warning' : 'bg-brand'}`} style={{ width: `${Math.min(100, Math.max(spent > 0 ? 2 : 0, ratio * 100))}%` }} /></div>
      {state && <p className={`mt-0.5 text-[10px] font-bold ${state === 'full' ? 'text-danger' : 'text-warning'}`}>{t(`content.settings.usage.${state}`)}</p>}
    </div>
  )
}

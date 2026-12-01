// هاشتاجات الحساب تحت الكابشن في شاشة الجدولة: مجموعات محفوظة بتشغّلها وتطفيها لكل منشور، ومدير المحتوى يعدّلها من هنا
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Hash, Check, Plus, Trash2, Pencil } from 'lucide-react'
import { platformOf } from './platforms'
import { parseTags, TAG_PLATFORMS, MAX_SET_TAGS } from './hashtags'
import Help from './help/Help'

const field = 'w-full rounded-xl border border-surface-3 bg-surface px-3 py-2 text-xs text-fg outline-none focus:border-brand'

const toDraft = (set) => ({ id: set.id, name: set.name, text: set.tags.map(tag => `#${tag}`).join(' '), platforms: set.platforms, auto: !!set.auto })
const blank = () => ({ name: '', text: '', platforms: [...TAG_PLATFORMS], auto: false })

export default function HashtagBox({ sets, isOn, onToggle, platforms, extra, igOver, canEdit, onSave }) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  if (!sets.length && !canEdit) return null
  const shown = sets.filter(set => set.platforms.some(p => platforms.includes(p)))

  const open = () => { setDraft(sets.map(toDraft)); setError(null); setEditing(true) }
  const change = (i, patch) => setDraft(list => list.map((item, k) => (k === i ? { ...item, ...patch } : item)))
  const togglePlatform = (i, key) => change(i, { platforms: draft[i].platforms.includes(key) ? draft[i].platforms.filter(p => p !== key) : [...draft[i].platforms, key] })

  const save = async () => {
    const next = draft.map(item => ({ ...(item.id ? { id: item.id } : {}), name: item.name.trim(), tags: parseTags(item.text), platforms: item.platforms, auto: item.auto }))
    if (next.some(item => !item.name || !item.tags.length || !item.platforms.length)) return setError(t('content.hashtags.needTags'))
    if (next.some(item => item.tags.length > MAX_SET_TAGS)) return setError(t('content.hashtags.tooMany'))
    setSaving(true); setError(null)
    try { await onSave(next); setEditing(false) }
    catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  return (
    <div className="mt-2 rounded-xl border border-surface-3 bg-surface p-2.5">
      <div className="mb-1.5 flex items-center gap-1.5">
        <Hash size={13} className="text-brand" />
        <span className="flex-1 text-[11px] font-bold text-fg-muted">{t('content.hashtags.title')}</span>
        <Help id="publish.hashtags" inDialog />
        {canEdit && !editing && <button type="button" onClick={open} className="flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"><Pencil size={11} />{t('content.hashtags.edit')}</button>}
      </div>

      {!editing && (
        <>
          {!shown.length && <p className="text-[11px] text-fg-subtle">{t('content.hashtags.none')}</p>}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('content.hashtags.title')}>
            {shown.map(set => {
              const on = isOn(set)
              return (
                <button key={set.id} type="button" onClick={() => onToggle(set)} aria-pressed={on} title={set.tags.map(tag => `#${tag}`).join(' ')}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${on ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted'}`}>
                  {on && <Check size={11} />}<bdi>{set.name}</bdi><span className="font-semibold opacity-70">{t('content.hashtags.count', { count: set.tags.length })}</span>
                </button>
              )
            })}
          </div>
          {extra.length > 0 && <p className="mt-1.5 break-words text-[11px] leading-relaxed text-fg-muted" dir="auto">{t('content.hashtags.will', { tags: extra.map(tag => `#${tag}`).join(' ') })}</p>}
          {igOver && <p className="mt-1 text-[11px] font-semibold text-danger">{t('content.hashtags.overIg')}</p>}
          {shown.length > 0 && <p className="mt-1 text-[10px] text-fg-subtle">{t('content.hashtags.hint')}</p>}
        </>
      )}

      {editing && (
        <div className="space-y-2.5">
          {draft.map((item, i) => (
            <div key={item.id || i} className="space-y-1.5 rounded-xl bg-surface-2 p-2">
              <div className="flex items-center gap-1.5">
                <input value={item.name} onChange={e => change(i, { name: e.target.value.slice(0, 40) })} placeholder={t('content.hashtags.name')} aria-label={t('content.hashtags.name')} dir="auto" className={field} />
                <button type="button" onClick={() => setDraft(list => list.filter((_, k) => k !== i))} aria-label={t('content.hashtags.remove')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-3 hover:text-danger"><Trash2 size={14} /></button>
              </div>
              <textarea value={item.text} onChange={e => change(i, { text: e.target.value })} rows={2} placeholder={t('content.hashtags.tags')} aria-label={t('content.hashtags.tags')} dir="auto" className={`${field} resize-y`} />
              <div className="flex flex-wrap items-center gap-1.5">
                {TAG_PLATFORMS.map(key => (
                  <button key={key} type="button" onClick={() => togglePlatform(i, key)} aria-pressed={item.platforms.includes(key)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${item.platforms.includes(key) ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-subtle'}`}>{platformOf(key).name}</button>
                ))}
                <label className="ms-auto flex cursor-pointer items-center gap-1.5 text-[11px] text-fg-muted">
                  <input type="checkbox" checked={item.auto} onChange={e => change(i, { auto: e.target.checked })} className="accent-[rgb(var(--color-brand))]" />{t('content.hashtags.auto')}
                </label>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setDraft(list => [...list, blank()])} className="flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"><Plus size={12} />{t('content.hashtags.add')}</button>
          {error && <p role="alert" className="text-[11px] font-semibold text-danger">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={saving} className="flex-1 rounded-xl bg-brand py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? t('content.hashtags.saving') : t('content.hashtags.save')}</button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-xl bg-surface-3 px-4 py-2 text-xs font-semibold text-fg-muted">{t('content.hashtags.done')}</button>
          </div>
        </div>
      )}
    </div>
  )
}

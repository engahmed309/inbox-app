// كولاب إنستجرام: لحد ٣ يوزرات بيتبعتلهم طلب مع المنشور (ريلز/بوست بس، مش ستوري)
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'

export const MAX_COLLABORATORS = 3
const USERNAME = /^[a-z0-9._]{1,30}$/

// النص اللي بيكتبه المستخدم ← قايمة يوزرات نضيفة. بنقبل @ ورابط البروفايل وفواصل ومسافات (نفس قواعد السيرفر)
export function parseCollaborators(text) {
  const names = []
  for (const item of String(text || '').split(/[\s,،;]+/)) {
    const name = item.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, '').toLowerCase()
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

// null = سليم، غير كده الرسالة
export function collaboratorsProblem(text, t) {
  const names = parseCollaborators(text)
  const bad = names.find(n => !USERNAME.test(n))
  if (bad) return t('content.collab.badName', { name: bad })
  if (names.length > MAX_COLLABORATORS) return t('content.collab.tooMany')
  return null
}

export default function CollaboratorsField({ value, onChange, field, label }) {
  const { t } = useTranslation()
  const problem = collaboratorsProblem(value, t)
  return (
    <label className="block">
      <span className={`${label} flex items-center gap-1`}><Users size={12} />{t('content.collab.label')}</span>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={t('content.collab.placeholder')} dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-invalid={!!problem} className={`${field} text-start`} />
      {problem
        ? <span role="alert" className="mt-1 block text-[11px] font-semibold text-danger">{problem}</span>
        : <span className="mt-1 block text-[11px] leading-relaxed text-fg-subtle">{t('content.collab.hint')}</span>}
    </label>
  )
}

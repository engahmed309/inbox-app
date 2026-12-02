// أدوات مشتركة لشاشات المنافسين (الاكتشافات، الخطة، الحسابات): تنسيق الأرقام وأسماء القواعد
import { useTranslation } from 'react-i18next'
import { compact } from '../performance/perfUtils'
import { num } from '../contentUtils'

export const REGIONS = ['gulf', 'maghreb', 'egypt', 'levant', 'intl']
export const LANGS = ['ar', 'en', 'fr', 'es', 'tr', 'id', 'pt', 'hi', 'other']
export const segment = (on) => `rounded-lg px-3 py-1.5 text-[11px] font-bold ${on ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`
export const field = 'rounded-lg border border-surface-3 bg-surface px-2 py-1.5 text-[11px] font-semibold text-fg outline-none focus:border-brand'
export const card = 'rounded-3xl border border-surface-3 bg-surface-2 p-3 sm:p-4'

// تنسيق قيمة المقياس: النسب بعلامتها
export function useFormat(language) {
  return (key, value) => {
    if (value === null || value === undefined) return '—'
    if (key === 'engagement_rate') return `${num(Number(value.toFixed(value < 1 ? 2 : 1)), language)}%`
    if (key === 'reach_ratio') return `${num(Number(value.toFixed(2)), language)}×`
    if (key === 'per_week') return num(value, language)
    return compact(value, language)
  }
}

// «×» بخانتين
export const times = (value, language) => `${num(Number(Number(value).toFixed(2)), language)}×`

// اسم قيمة قاعدة التجربة (افتتاحية / وقت / لهجة / موضوع / سلسلة / عدد)
export function useRuleLabel() {
  const { t } = useTranslation()
  const value = (rule) => {
    switch (rule?.type) {
      case 'opening': return t(`content.perf.group.openings.${rule.value}`)
      case 'hour': return t(`content.perf.group.hours.${rule.value}`)
      case 'dialect': return t(`content.competitors.dialect.${rule.value}`)
      case 'topic': return t(`content.perf.group.topics.${rule.value}`)
      case 'volume': return t('content.plan.volumeValue', { n: rule.value })
      default: return String(rule?.value || '')
    }
  }
  return { value, title: (rule) => `${t(`content.plan.ruleType.${rule?.type}`)}: ${value(rule)}` }
}

export const sameRule = (a, b) => a?.type === b?.type && String(a?.value) === String(b?.value)

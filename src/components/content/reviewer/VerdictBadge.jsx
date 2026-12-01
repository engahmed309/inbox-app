// شارة حكم المراجع: ينزل / ينزل بعد تعديل / محتاج تصوير تاني
import { useTranslation } from 'react-i18next'
import { CircleCheck, PencilLine, RotateCcw } from 'lucide-react'

const VERDICT = {
  publish: [CircleCheck, 'border-success/50 bg-success/10 text-success'],
  edit: [PencilLine, 'border-warning/50 bg-warning/10 text-warning'],
  reshoot: [RotateCcw, 'border-danger/50 bg-danger/10 text-danger']
}

export function VerdictBadge({ verdict, big }) {
  const { t } = useTranslation()
  const [Icon, color] = VERDICT[verdict] || VERDICT.edit
  return <span className={`inline-flex items-center gap-1 rounded-full border font-bold ${big ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-[10px]'} ${color}`}><Icon size={big ? 16 : 11} />{t(`content.reviewer.verdict.${verdict}`)}</span>
}

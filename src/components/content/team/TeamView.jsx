// فريق المحتوى: المدير، وكاتب الاسكريبت، وصياد الترند، ومحلل الجمهور
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, PenLine, Radar, Users } from 'lucide-react'
import AgentPanel from './AgentPanel'
import AudiencePanel from './AudiencePanel'

const MEMBERS = [['manager', ClipboardList], ['script', PenLine], ['trend', Radar], ['audience', Users]]

export default function TeamView({ language, team }) {
  const { t } = useTranslation()
  const [member, setMember] = useState('manager')
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label={t('content.perf.tab.team')}>
        {MEMBERS.map(([key, Icon]) => (
          <button key={key} role="tab" aria-selected={member === key} onClick={() => setMember(key)}
            className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2.5 sm:flex-row sm:gap-2 ${member === key ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand' : 'border-surface-3 bg-surface-2 hover:border-brand/50'}`}>
            <Icon size={17} /><span className="text-center text-[11px] font-bold leading-tight sm:text-xs">{t(`content.team.member.${key}`)}</span>
          </button>
        ))}
      </div>
      {member === 'audience' ? <AudiencePanel team={team} language={language} /> : <AgentPanel key={member} agent={member} team={team} language={language} />}
    </div>
  )
}

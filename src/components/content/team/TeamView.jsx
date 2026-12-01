// فريق المحتوى: المدير، وكاتب الاسكريبت، وصياد الترند، ومحلل الجمهور، ومدير النشر، وصائد الفرص، ومراقب المنافسين، ومعمل الهوك، ومصمم الغلاف، ومقطّع الحلقات
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, PenLine, Radar, Users, CalendarClock, Flame, Eye, FlaskConical, Image, Scissors } from 'lucide-react'
import AgentPanel from './AgentPanel'
import AudiencePanel from './AudiencePanel'
import PlannerPanel from './PlannerPanel'
import HunterPanel from './HunterPanel'
import CompetitorsPanel from './CompetitorsPanel'
import RuleScorePanel from './RuleScorePanel'
import Help from '../help/Help'

const MEMBERS = [['manager', ClipboardList], ['script', PenLine], ['trend', Radar], ['audience', Users], ['planner', CalendarClock], ['hunter', Flame], ['competitors', Eye], ['hooks', FlaskConical], ['cover', Image], ['clips', Scissors]]

export default function TeamView({ language, team, growth, browse, voice, board, rules, initialMember }) {
  const { t } = useTranslation()
  const [member, setMember] = useState(MEMBERS.some(([key]) => key === initialMember) ? initialMember : 'manager')
  const [topic, setTopic] = useState('')                   // موضوع جاي من صائد الفرص لكاتب الاسكريبت
  const open = (key) => { setTopic(''); setMember(key) }
  const write = (text) => { setTopic(text.slice(0, 300)); setMember('script') }
  const panel = member === 'audience' ? <AudiencePanel team={team} language={language} />
    : member === 'planner' ? <PlannerPanel growth={growth} language={language} />
      : member === 'hunter' ? <HunterPanel growth={growth} language={language} onWrite={write} />
        : member === 'competitors' ? <CompetitorsPanel team={team} growth={growth} language={language} />
          : <AgentPanel key={member} agent={member} team={team} language={language} initialTopic={topic} browse={browse} voice={voice} board={board} />
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="tablist" aria-label={t('content.perf.tab.team')}>
        {MEMBERS.map(([key, Icon]) => (
          <button key={key} role="tab" aria-selected={member === key} onClick={() => open(key)}
            className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2.5 lg:flex-row lg:gap-2 ${member === key ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand' : 'border-surface-3 bg-surface-2 hover:border-brand/50'}`}>
            <Icon size={17} /><span className="text-center text-[11px] font-bold leading-tight sm:text-xs">{t(`content.team.member.${key}`)}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-extrabold">{t(`content.team.member.${member}`)}</h2>
        <Help id={`member.${member}`} label={t('content.help.memberButton')} />
      </div>
      {member === 'hooks' && rules && <RuleScorePanel api={rules} language={language} />}
      {panel}
    </div>
  )
}

// الميعاد: واحد للكل، أو ميعاد لكل منشور (كل منصة لوحدها، والستوري لوحده)
import { useTranslation } from 'react-i18next'
import { CircleDashed } from 'lucide-react'
import { cairoInputToIso, isoToCairoInput } from '../../lib/cairoTime'
import { platformOf } from './platforms'
import { todayKey } from './contentUtils'

const field = 'min-w-0 rounded-xl border bg-surface px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'

function When({ value, onChange, now, label }) {
  const [date, time] = value.split('T')
  const past = new Date(cairoInputToIso(value) || 0).getTime() < now
  const border = past ? 'border-danger' : 'border-surface-3'
  return (
    <div className="grid grid-cols-2 gap-2">
      <input type="date" value={date} min={todayKey(now)} onChange={e => e.target.value && onChange(`${e.target.value}T${time}`)} dir="ltr" aria-label={label} className={`${field} ${border}`} />
      <input type="time" value={time} onChange={e => e.target.value && onChange(`${date}T${e.target.value}`)} dir="ltr" aria-label={label} className={`${field} ${border}`} />
    </div>
  )
}

// slots: { key, platform, format, when }
export default function ScheduleTimes({ slots, when, onWhen, split, onSplit, onTime, onTimes, now }) {
  const { t } = useTranslation()
  const quick = [[0, '20:00', 'tonight'], [1, '12:00', 'tomorrowNoon'], [1, '20:00', 'tomorrowNight']]
    .map(([days, clock, key]) => ({ key, value: `${todayKey(now + days * 86400000)}T${clock}` }))
    .filter(q => new Date(cairoInputToIso(q.value)).getTime() > now)
  const many = slots.length > 1
  const separate = split && many
  // أول واحد على الميعاد الأساسي، واللي بعده كل واحد بعد اللي قبله بساعة (بالترتيب اللي ظاهرين بيه)
  const spread = () => onTimes(Object.fromEntries(slots.map((slot, i) => [slot.key, isoToCairoInput(new Date(new Date(cairoInputToIso(when)).getTime() + i * 3600000).toISOString())])))
  const name = (slot) => `${platformOf(slot.platform).name}${slot.format ? ` · ${t(`content.format.${slot.format}`)}` : ''}`

  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-bold text-fg-muted">{t('content.when')}</span>
      {many && (
        <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-surface-3 p-1" role="group" aria-label={t('content.when')}>
          {[[false, 'one'], [true, 'each']].map(([value, key]) => (
            <button key={key} type="button" onClick={() => onSplit(value)} aria-pressed={split === value}
              className={`rounded-lg py-1.5 text-[11px] font-bold ${split === value ? 'bg-surface text-brand shadow' : 'text-fg-muted'}`}>{t(`content.times.${key}`)}</button>
          ))}
        </div>
      )}
      {!separate ? (
        <>
          <When value={when} onChange={onWhen} now={now} label={t('content.when')} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quick.map(q => <button key={q.key} type="button" onClick={() => onWhen(q.value)} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${when === q.value ? 'border-brand bg-brand/10 text-brand' : 'border-surface-3 text-fg-muted hover:border-brand/50'}`}>{t(`content.quick.${q.key}`)}</button>)}
          </div>
        </>
      ) : (
        <div className="space-y-2">
          {slots.map(slot => {
            const platform = platformOf(slot.platform)
            return (
              <div key={slot.key} className="rounded-xl border border-surface-3 bg-surface-2 p-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold">
                  <platform.Icon size={13} style={{ color: platform.color }} />{name(slot)}
                  {slot.format === 'story' && <CircleDashed size={11} className="text-brand" />}
                </p>
                <When value={slot.when} onChange={(value) => onTime(slot.key, value)} now={now} label={name(slot)} />
              </div>
            )
          })}
          <button type="button" onClick={spread} className="rounded-full border border-surface-3 px-3 py-1 text-[11px] font-semibold text-fg-muted hover:border-brand/50">{t('content.times.spread')}</button>
        </div>
      )}
    </div>
  )
}

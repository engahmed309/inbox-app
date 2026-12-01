// زرار «حوّلها لكارت» تحت أي فكرة طلّعها موظف AI. الفكرة اللي ليها كارت بيفتحه بدل ما يعمل نسخة
import { createContext, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { SquareKanban, LoaderCircle } from 'lucide-react'

// بيتملي من لوحة الموظف: { runId, kind, create }
export const CardSource = createContext(null)

export default function ToCard({ index = 0 }) {
  const source = useContext(CardSource)
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (!source) return null
  const make = async () => {
    setBusy(true); setError(null)
    try {
      const { task } = await source.create({ source: { kind: source.kind, run_id: source.runId, index } })
      navigate(`/content?tab=board&task=${task.id}`)
    } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <div className="mt-2">
      <button type="button" onClick={make} disabled={busy} className="flex items-center gap-1.5 rounded-lg border border-brand px-3 py-1.5 text-[11px] font-bold text-brand hover:bg-brand/10 disabled:opacity-50">
        {busy ? <LoaderCircle size={13} className="animate-spin" /> : <SquareKanban size={13} />}{t('content.board.toCard')}
      </button>
      {error && <p role="alert" className="mt-1 text-[11px] font-semibold text-danger">{error}</p>}
    </div>
  )
}

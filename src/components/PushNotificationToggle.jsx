import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabase'
import { pushSupported, syncPush, enablePushNow, disablePushNow } from '../lib/pushSubscription'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { Bell, BellOff, Volume2, VolumeX, X } from 'lucide-react'

// زرار تفعيل/إيقاف إشعارات الموبايل + ميوت الصوت — بيظهر لكل الموظفين جوا السايدبار
export default function PushNotificationToggle() {
  const { t } = useTranslation()
  const { agent } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [permission, setPermission] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied')
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(agent?.notify_sound_enabled ?? true)
  const wrapRef = useRef(null)

  const supported = pushSupported()

  useEffect(() => {
    setSoundEnabled(agent?.notify_sound_enabled ?? true)
  }, [agent?.notify_sound_enabled])

  // بنتأكد من الاشتراك مع كل فتح للتطبيق ورجوع له: لو ضاع بنرجّعه لوحدنا، ولو محتاج ضغطة بنقول
  const [lost, setLost] = useState(false)
  useEffect(() => {
    if (!supported || !agent?.id) return
    let alive = true
    const check = () => syncPush(agent.id).then(state => {
      if (!alive) return
      setSubscribed(state === 'on'); setLost(state === 'lost')
    }).catch(err => console.error('push check:', err.message))
    check()
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible) }
  }, [supported, agent?.id])

  useEffect(() => {
    const onClick = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const enablePush = async () => {
    if (!supported) { toast.error(t('pushToggle.notSupported')); return }
    setLoading(true)
    try {
      const state = await enablePushNow(agent.id)
      setPermission(Notification.permission)
      if (state !== 'on') { toast.error(t('pushToggle.permissionRequired')); return }
      setSubscribed(true); setLost(false)
      toast.success(t('pushToggle.enabledSuccess'))
    } catch (err) {
      toast.error(t('settings.common.errorWithMessage', { message: err.message }))
    } finally {
      setLoading(false)
    }
  }

  const disablePush = async () => {
    setLoading(true)
    try {
      await disablePushNow()
      setSubscribed(false); setLost(false)
      toast.success(t('pushToggle.disabledSuccess'))
    } catch (err) {
      toast.error(t('settings.common.errorWithMessage', { message: err.message }))
    } finally {
      setLoading(false)
    }
  }

  const toggleSound = async () => {
    const next = !soundEnabled
    setSoundEnabled(next)
    const { error } = await supabase.from('agents').update({ notify_sound_enabled: next }).eq('id', agent.id)
    if (error) { setSoundEnabled(!next); toast.error(t('chat.toast.genericErrorPrefix', { message: error.message })) }
  }

  return (
    <div ref={wrapRef}>
      <button onClick={() => setOpen(v => !v)} title={t('pushToggle.title')}
        className="w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg rounded-lg hover:bg-surface-3 transition-colors">
        {subscribed ? <Bell size={15} /> : <BellOff size={15} className={lost ? 'text-danger' : undefined} />}
      </button>
      {lost && !open && (
        <div role="alert" className="fixed inset-x-3 bottom-3 z-[70] mx-auto flex max-w-sm items-center gap-2 rounded-2xl border border-danger/60 bg-surface-2 p-3 shadow-2xl" style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <BellOff size={18} className="shrink-0 text-danger" />
          <p className="min-w-0 flex-1 text-xs font-semibold leading-relaxed text-fg">{t('pushToggle.lost')}</p>
          <button onClick={enablePush} disabled={loading} className="shrink-0 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{loading ? t('settings.common.ellipsis') : t('pushToggle.restore')}</button>
          <button onClick={() => setLost(false)} aria-label={t('pushToggle.later')} title={t('pushToggle.later')} className="shrink-0 p-1 text-fg-subtle hover:text-fg"><X size={14} /></button>
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm bg-surface border border-surface-3 rounded-2xl shadow-2xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-fg text-sm">{t('pushToggle.title')}</span>
              <button onClick={() => setOpen(false)} className="text-fg-muted hover:text-fg">
                <X size={16} />
              </button>
            </div>
            {!supported ? (
              <p className="text-xs text-fg-subtle">{t('pushToggle.notSupportedLong')}</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-fg">{t('pushToggle.title')}</span>
                  <button onClick={subscribed ? disablePush : enablePush} disabled={loading}
                    className={`text-[11px] px-2.5 py-1 rounded-full font-medium disabled:opacity-50 ${subscribed ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted'}`}>
                    {loading ? t('settings.common.ellipsis') : subscribed ? t('pushToggle.enabledBadge') : t('pushToggle.enableButton')}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-3">
                  <span className="flex items-center gap-1.5 text-sm text-fg">
                    {soundEnabled ? <Volume2 size={14} className="text-fg-muted" /> : <VolumeX size={14} className="text-fg-muted" />}
                    {t('pushToggle.soundLabel')}
                  </span>
                  <button onClick={toggleSound}
                    className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${soundEnabled ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted'}`}>
                    {soundEnabled ? t('pushToggle.soundOn') : t('pushToggle.soundOff')}
                  </button>
                </div>
                <p className="text-[11px] text-fg-subtle leading-relaxed">
                  {t('pushToggle.soundHint')}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// اشتراك إشعارات الموبايل: بنفتكر إن الموظف عاوزها على الجهاز ده، ولو الاشتراك ضاع (المتصفح سحبه، أو التطبيق
// اتصلّح من شاشة بيضا) بنرجّعه لوحدنا لو الإذن لسه موجود، وإلا بنقوله يضغط زرار واحد يرجّعه
import { API_URL, apiFetch } from './supabase'

const WANTED = 'bridge_push_wanted'          // رقم الموظف = عاوزها · 'off' = قفلها بإيده
const ENDPOINT = 'bridge_push_endpoint'      // آخر اشتراك اتسجل: عشان السيرفر يمسح القديم بدل ما يتراكم
const SYNCED = 'bridge_push_synced_at'
const RESYNC_MS = 12 * 3600 * 1000

const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, value) } catch { /* وضع خاص: بنكمل من غيره */ } }

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0))
}

async function vapidKey() {
  const res = await apiFetch(`${API_URL}/push/vapid-public-key`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
  return urlBase64ToUint8Array(data.publicKey)
}

// بنسجّل على السيرفر لو الاشتراك اتغير، أو عدّى نص يوم (لو السيرفر مسحه نرجّعه)
async function register(subscription, agentId, force) {
  const previous = read(ENDPOINT)
  if (!force && previous === subscription.endpoint && read(WANTED) === agentId && Date.now() - Number(read(SYNCED) || 0) < RESYNC_MS) return
  const res = await apiFetch(`${API_URL}/push/subscribe`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: subscription.toJSON(), replaces: previous && previous !== subscription.endpoint ? previous : undefined })
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`)
  write(ENDPOINT, subscription.endpoint); write(SYNCED, String(Date.now())); write(WANTED, agentId)
}

async function subscribe(reg) {
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await vapidKey() })
}

// من غير ما الموظف يضغط. بترجّع: on · off · lost (كانت شغالة وضاعت: محتاجة ضغطة) · unsupported
export async function syncPush(agentId) {
  if (!pushSupported()) return 'unsupported'
  const reg = await navigator.serviceWorker.ready
  const current = await reg.pushManager.getSubscription()
  const wanted = read(WANTED)
  if (wanted === 'off') return 'off'
  if (current) {
    await register(current, agentId).catch(err => console.error('push sync:', err.message))
    return 'on'
  }
  const granted = Notification.permission === 'granted'
  if (wanted === agentId && granted) {
    try { await register(await subscribe(reg), agentId, true); return 'on' }
    catch (err) { console.error('push restore:', err.message); return 'lost' }       // الآيفون بيطلب ضغطة
  }
  // مفيش علامة محفوظة والإذن موجود = كانت متفعّلة قبل التحديث ده: بنسأل، مابنرجّعهاش من غير ما يوافق
  return wanted === agentId || (!wanted && granted) ? 'lost' : 'off'
}

// بضغطة من الموظف
export async function enablePushNow(agentId) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'denied'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) || (await subscribe(reg))
  await register(sub, agentId, true)
  return 'on'
}

export async function disablePushNow() {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    await apiFetch(`${API_URL}/push/unsubscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
    await sub.unsubscribe()
  }
  write(WANTED, 'off')
}

// "شاشة بيضا" غالبًا معناها إن التطبيق المخزّن عند الموظف (service worker + كاش) لسه بيشاور على ملفات
// نسخة قديمة اتشالت من السيرفر بعد تحديث جديد. العلاج: نمسح كل الكاش ونحدّث الـ service worker ونعمل ريلود —
// الجلسة (تسجيل الدخول) في localStorage فمش بتتأثر. الحارس بيمنع لفّة ريلود لا نهائية: مرة كل دقيقة بالكتير.
// فك تسجيل الـ service worker بيمسح اشتراك الإشعارات، فمابنعملوش غير لو المحاولة الخفيفة مانفعتش في آخر ١٠ دقايق
export async function recoverApp({ force = false } = {}) {
  let hard = false
  try {
    const soft = Number(localStorage.getItem('inbox_soft_recover_at') || 0)
    hard = Date.now() - soft < 10 * 60000
  } catch { /* مش مشكلة */ }
  try {
    const last = Number(sessionStorage.getItem('inbox_recover_at') || 0)
    if (!force && Date.now() - last < 60000) return false
    sessionStorage.setItem('inbox_recover_at', String(Date.now()))
  } catch { /* مش مشكلة */ }
  try { localStorage.setItem('inbox_soft_recover_at', String(Date.now())) } catch { /* مش مشكلة */ }
  try {
    const regs = await navigator.serviceWorker?.getRegistrations?.()
    await Promise.all((regs || []).map(r => (hard ? r.unregister() : r.update().catch(() => {}))))
  } catch { /* مش مشكلة */ }
  try {
    const keys = await caches.keys()
    await Promise.all(keys.map(k => caches.delete(k)))
  } catch { /* مش مشكلة */ }
  window.location.reload()
  return true
}

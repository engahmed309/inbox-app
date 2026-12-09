// صلاحيات قسم المحتوى في الواجهة. المنع الحقيقي على السيرفر وفي القاعدة — ده بس عشان نخفي اللي مش مسموح
export const isContentStaff = (agent) => agent?.role === 'content'

// أدمن مقفول عليه الإعدادات: بيشتغل زي الأدمن في كل حاجة غير تغيير إعدادات أي فيتشر. المنع الحقيقي على السيرفر وفي القاعدة (settings_lock.sql)
export const settingsLocked = (agent) => agent?.role === 'admin' && agent.settings_locked === true
// تابات الإعدادات اللي بتفضل ظاهرة ليه: بيانات تشغيل يومية (مش إعدادات فيتشر)
export const LOCKED_ADMIN_TABS = ['lifecycle', 'tags', 'fields', 'quickreplies', 'segments']

// مشرف الأدمن اداله صلاحية محتوى: بيدخل القسم، وبيفضل عرض فقط في باقي البرنامج
export const hasContentGrant = (agent) => agent?.role === 'supervisor' && (agent.content_access?.manager === true || agent.content_access?.publish === true)

export function contentAccessOf(agent) {
  const admin = agent?.role === 'admin'
  const staff = isContentStaff(agent) || hasContentGrant(agent)
  const manage = admin || (staff && agent.content_access?.manager === true)
  // settings = إعدادات القسم (الصفحة، مفتاح الصوت): الأدمن المقفول عليه الإعدادات مالوش، لكن بيفضل أدمن في باقي القسم (مراجعة، نشر)
  return { enter: admin || staff, publish: manage || (staff && agent.content_access?.publish === true), manage, admin, settings: admin && !settingsLocked(agent) }
}

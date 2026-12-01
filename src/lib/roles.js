// صلاحيات قسم المحتوى في الواجهة. المنع الحقيقي على السيرفر وفي القاعدة — ده بس عشان نخفي اللي مش مسموح
export const isContentStaff = (agent) => agent?.role === 'content'

// مشرف الأدمن اداله صلاحية محتوى: بيدخل القسم، وبيفضل عرض فقط في باقي البرنامج
export const hasContentGrant = (agent) => agent?.role === 'supervisor' && (agent.content_access?.manager === true || agent.content_access?.publish === true)

export function contentAccessOf(agent) {
  const admin = agent?.role === 'admin'
  const staff = isContentStaff(agent) || hasContentGrant(agent)
  const manage = admin || (staff && agent.content_access?.manager === true)
  return { enter: admin || staff, publish: manage || (staff && agent.content_access?.publish === true), manage, admin }
}

// صلاحيات قسم المحتوى في الواجهة. المنع الحقيقي على السيرفر وفي القاعدة — ده بس عشان نخفي اللي مش مسموح
export const isContentStaff = (agent) => agent?.role === 'content'

export function contentAccessOf(agent) {
  const admin = agent?.role === 'admin'
  const staff = isContentStaff(agent)
  const manage = admin || (staff && agent.content_access?.manager === true)
  return { enter: admin || staff, publish: manage || (staff && agent.content_access?.publish === true), manage, admin }
}

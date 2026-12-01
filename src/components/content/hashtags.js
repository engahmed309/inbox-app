// هاشتاجات الحساب في شاشة النشر: مجموعات محفوظة بتتضاف لآخر الكابشن. نفس تنضيف السيرفر (lib/hashtags.js)
export const TAG_PLATFORMS = ['instagram', 'tiktok', 'facebook']
export const MAX_SET_TAGS = 30

export function parseTags(input) {
  const parts = Array.isArray(input) ? input : String(input ?? '').split(/[\s,،؛;]+/)
  const seen = new Set(), out = []
  for (const part of parts) {
    const tag = String(part).trim().replace(/^#+/, '').replace(/\s+/g, '_').replace(/[^\p{L}\p{M}\p{N}_]/gu, '').replace(/^_+|_+$/g, '').slice(0, 60)
    if (tag && !seen.has(tag.toLowerCase())) { seen.add(tag.toLowerCase()); out.push(tag) }
  }
  return out
}

// الهاشتاجات الموجودة في النص أصلًا (من غير #، بحروف صغيرة)
const present = (text) => new Set((String(text).match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).map(x => x.slice(1).toLowerCase()))

// المجموعات المشغّلة والتابعة للمنصة دي، بترتيبها، من غير تكرار
export function tagsFor(sets, isOn, platform) {
  const seen = new Set(), out = []
  for (const set of sets || []) {
    if (!isOn(set) || !set.platforms.includes(platform)) continue
    for (const tag of set.tags) if (!seen.has(tag.toLowerCase())) { seen.add(tag.toLowerCase()); out.push(tag) }
  }
  return out
}

// اللي لسه مش مكتوب في النص من الهاشتاجات دي
export function freshTags(text, tags) {
  const have = present(text)
  return tags.filter(tag => !have.has(tag.toLowerCase()))
}

// الكابشن + الهاشتاجات في آخره (اللي مكتوب بإيد الموظف مابيتكررش)
export function captionWith(text, tags) {
  const fresh = freshTags(text, tags)
  if (!fresh.length) return text
  const block = fresh.map(tag => `#${tag}`).join(' ')
  const base = String(text).trimEnd()
  return base ? `${base}\n\n${block}` : block
}

export const tagCount = (text) => (String(text).match(/#[^\s#]+/g) || []).length

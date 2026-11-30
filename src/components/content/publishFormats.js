// شكل النشر على كل منصة: الأنواع المتاحة وحدودها (نفس اللي السيرفر بيتأكد منه)، والمقترح، وتحذيرات المقاس
import { reelProblem, tiktokProblem, facebookProblem } from './platforms'

const MP4_MOV = ['video/mp4', 'video/quicktime']
const badType = (video) => video.mime_type && !MP4_MOV.includes(video.mime_type)
const outside = (video, min, max) => video.duration_seconds != null && (video.duration_seconds < min || video.duration_seconds > max)

function instagramStoryProblem(video) {
  if (badType(video)) return 'type'
  if (video.size > 100 * 1024 * 1024) return 'igStorySize'
  return outside(video, 3, 60) ? 'storyDuration' : null
}
const facebookStoryProblem = (video) => (outside(video, 3, 60) ? 'storyDuration' : facebookProblem(video))
const facebookVideoPostProblem = (video) => (badType(video) ? 'fbVideoType' : null)

// الأول في كل منصة هو الافتراضي
export const FORMATS = {
  instagram: { reel: reelProblem, reel_only: reelProblem, story: instagramStoryProblem },
  facebook: { reel: facebookProblem, story: facebookStoryProblem, video: facebookVideoPostProblem }
}

export function shapeOf(video) {
  if (!video?.width || !video?.height) return null
  if (video.height > video.width) return 'vertical'
  return video.height === video.width ? 'square' : 'horizontal'
}

// فيسبوك: الأفقي المقترح له "فيديو عادي"
export function suggestFormat(platform, video) {
  const rules = FORMATS[platform]
  if (!rules) return undefined
  const order = platform === 'facebook' && shapeOf(video) === 'horizontal' ? ['video', 'reel', 'story'] : Object.keys(rules)
  return order.find(key => !video || !rules[key](video)) || order[0]
}

// اختيار المستخدم لو لسه ينفع للفيديو ده، وغير كده المقترح
export function formatFor(platform, video, chosen) {
  const rules = FORMATS[platform]
  if (!rules) return undefined
  return chosen && (!video || !rules[chosen](video)) ? chosen : suggestFormat(platform, video)
}

// سبب إن المنصة كلها ماتنفعش للفيديو (مفيش ولا شكل ينفع)
export function platformProblem(platform, video) {
  if (platform === 'tiktok') return tiktokProblem(video)
  const rules = Object.values(FORMATS[platform] || {})
  return rules.length && rules.every(rule => rule(video)) ? rules[0](video) : null
}

// يوتيوب بيقرر لوحده: طولي أو مربع ولحد ٣ دقايق = Short
export function youtubeKind(video) {
  const shape = shapeOf(video)
  if (!shape || video.duration_seconds == null) return { kind: 'unknown' }
  if (shape === 'horizontal') return { kind: 'long', why: 'shape' }
  return video.duration_seconds <= 180 ? { kind: 'short' } : { kind: 'long', why: 'duration' }
}

// المكان طولي والفيديو لأ (يوتيوب والفيديو العادي على فيسبوك بيقبلوا أي مقاس)
export function shapeWarning(platform, format, video) {
  const shape = video ? shapeOf(video) : null
  if (!shape || shape === 'vertical' || platform === 'youtube' || format === 'video') return null
  return shape
}

export const takesCover = (platform, format, draft) => format !== 'story' && !(platform === 'tiktok' && draft)

// نسبة (العرض ÷ الطول) المناسبة للغلاف
export function coverFrame(platform, format, video) {
  if (platform === 'youtube') return video && youtubeKind(video).kind === 'short' ? 9 / 16 : 16 / 9
  if (format === 'video') return video?.width && video?.height ? video.width / video.height : 16 / 9
  return 9 / 16
}
export const coverMismatch = (cover, frame) => !!cover && Math.abs(cover.width / cover.height - frame) / frame > 0.12
export const frameName = (frame) => (frame < 0.9 ? '9:16' : frame > 1.1 ? '16:9' : '1:1')

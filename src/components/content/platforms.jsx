// المنصات في شبكة النشر. available=false = لسه مش مربوطة للنشر، فبتظهر باهتة ومكتوب عليها "قريبًا"
import { Youtube, Instagram, Facebook } from 'lucide-react'

export function TikTokIcon({ size = 20, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M14 4v11.2a4.3 4.3 0 1 1-4.3-4.3" />
      <path d="M14 4c.4 2.9 2.4 4.8 5.2 5" />
    </svg>
  )
}

export function DriveIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.3 3h7.4l7 12.1h-7.4z" fill="#FBBC04" />
      <path d="M8.3 3 1.3 15.1 5 21.5l7-12.1z" fill="#0F9D58" />
      <path d="M8.6 15.1h14.1L19 21.5H5z" fill="#4285F4" />
    </svg>
  )
}

export const PLATFORMS = [
  { key: 'youtube', name: 'YouTube', color: '#ff2d46', available: true, Icon: Youtube },
  { key: 'instagram', name: 'Instagram', color: '#e1306c', available: true, Icon: Instagram },
  { key: 'tiktok', name: 'TikTok', color: '#14b8c4', available: true, Icon: TikTokIcon },
  { key: 'facebook', name: 'Facebook', color: '#1877f2', available: true, Icon: Facebook }
]

// حدود ريلز إنستجرام (نفس اللي السيرفر بيتأكد منه). بيرجّع مفتاح السبب في content.blocked أو null
export const MAX_CAPTION = 2200
export function reelProblem(video) {
  if (video.mime_type && !['video/mp4', 'video/quicktime'].includes(video.mime_type)) return 'type'
  if (video.size > 300 * 1024 * 1024) return 'size'
  if (video.duration_seconds != null && (video.duration_seconds < 3 || video.duration_seconds > 900)) return 'duration'
  return null
}

// حدود تيك توك (نفس اللي السيرفر بيتأكد منه). بيرجّع مفتاح السبب في content.blocked أو null
export function tiktokProblem(video) {
  if (video.mime_type && !['video/mp4', 'video/quicktime', 'video/webm'].includes(video.mime_type)) return 'ttType'
  if (video.size > 1024 * 1024 * 1024) return 'ttSize'
  if (video.duration_seconds != null && (video.duration_seconds < 3 || video.duration_seconds > 600)) return 'ttDuration'
  if (video.width && video.height && Math.min(video.width, video.height) < 360) return 'ttSmall'
  return null
}

// حدود ريلز فيسبوك (نفس اللي السيرفر بيتأكد منه)
export function facebookProblem(video) {
  if (video.mime_type && !['video/mp4', 'video/quicktime'].includes(video.mime_type)) return 'fbType'
  if (video.duration_seconds != null && (video.duration_seconds < 3 || video.duration_seconds > 90)) return 'fbDuration'
  if (video.width && video.height && (Math.min(video.width, video.height) < 540 || Math.max(video.width, video.height) < 960)) return 'fbSmall'
  return null
}

// المنصات اللي "private" عليها معناها مسودة من غير نشر
export const isDraft = (post) => ['tiktok', 'facebook'].includes(post.platform) && post.privacy === 'private'

export const platformOf = (key) => PLATFORMS.find(p => p.key === key) || PLATFORMS[0]

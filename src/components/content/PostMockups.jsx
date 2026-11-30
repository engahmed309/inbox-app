// شاشات المعاينة: شكل تقريبي للبوست على كل منصة. من غير أي أرقام مشاهدات أو لايكات
// الشاشة بتتعرض LTR زي التطبيقات نفسها، والنص العربي بياخد اتجاهه لوحده (dir="auto")
import { useState } from 'react'
import { Heart, MessageCircle, Send, Bookmark, Share2, ThumbsUp, ThumbsDown, Music, Play, Film, X, MoreHorizontal, Search, Globe } from 'lucide-react'

const frameBox = 'relative mx-auto aspect-[9/16] w-full max-w-[250px] overflow-hidden rounded-[26px] border-4 border-neutral-800 bg-black text-white shadow-xl'

export function Avatar({ account, size = 28 }) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size }
  return account?.avatar_url && !failed
    ? <img src={account.avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} style={style} className="shrink-0 rounded-full object-cover" />
    : <span style={style} className="flex shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">{String(account?.name || '?').trim().slice(0, 1)}</span>
}

// الهاشتاج والمنشن بلون مميز زي ما بيظهروا
function Tagged({ text }) {
  return String(text || '').split(/([#@][^\s#@]+)/g).map((part, i) => (/^[#@]/.test(part) ? <span key={i} className="font-semibold text-sky-300">{part}</span> : part))
}

function NoPicture({ label }) {
  return <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-neutral-700 to-neutral-900 p-3 text-center text-[10px] text-neutral-300"><Film size={24} />{label}</span>
}

// وهو شغال: لقطة من الفيديو بمقاسه الحقيقي (الأفقي بيبان صغير في النص). من غير لقطة بنعرض الغلاف
function Playing({ frame, cover, empty }) {
  if (frame) return <img src={frame} alt="" className="absolute inset-0 h-full w-full object-contain" />
  if (cover) return <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
  return <NoPicture label={empty} />
}

// الصورة المصغرة (الشبكة ويوتيوب): الغلاف، ومن غيره المنصة بتختار لقطة. الاتنين بيتقصوا على مقاس المكان
function Thumb({ frame, cover, empty }) {
  const src = cover || frame
  return src ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <NoPicture label={empty} />
}

const SIDE = {
  instagram: [Heart, MessageCircle, Send, MoreHorizontal],
  facebook: [ThumbsUp, MessageCircle, Share2, MoreHorizontal],
  tiktok: [Heart, MessageCircle, Bookmark, Share2],
  youtube: [ThumbsUp, ThumbsDown, MessageCircle, Share2]
}

export function ReelScreen({ platform, account, text, frame, cover, empty }) {
  const youtube = platform === 'youtube'
  return (
    <div dir="ltr" className={frameBox}>
      <Playing frame={frame} cover={cover} empty={empty} />
      <span className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 to-transparent" />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent px-3 py-2.5 text-[11px] font-bold">
        {platform === 'tiktok' ? <span className="mx-auto flex gap-3"><span className="text-white/60">Following</span><span className="border-b-2 border-white pb-0.5">For You</span></span> : <><span>{youtube ? 'Shorts' : 'Reels'}</span><Search size={14} /></>}
      </div>
      <div className="absolute bottom-12 right-2 flex flex-col items-center gap-3.5 drop-shadow">
        {platform === 'tiktok' && <span className="rounded-full border border-white"><Avatar account={account} size={30} /></span>}
        {SIDE[platform].map((Icon, i) => <Icon key={i} size={20} />)}
        {(platform === 'instagram' || platform === 'tiktok') && <span className="flex h-7 w-7 items-center justify-center rounded-full border-4 border-neutral-800 bg-neutral-600"><Music size={11} /></span>}
      </div>
      <div className="absolute bottom-0 left-0 right-11 space-y-1.5 p-3">
        <div className="flex items-center gap-1.5">
          {platform !== 'tiktok' && <Avatar account={account} size={26} />}
          <span className="truncate text-[11px] font-bold" dir="auto">{(youtube && account?.handle) || account?.name}</span>
          {platform !== 'tiktok' && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${youtube ? 'bg-white text-black' : 'border border-white/70'}`}>{youtube ? 'Subscribe' : 'Follow'}</span>}
        </div>
        {text && <p className="line-clamp-2 whitespace-pre-wrap break-words text-[11px] leading-snug" dir="auto"><Tagged text={text} /></p>}
        {!youtube && <p className="flex items-center gap-1 truncate text-[9px] text-white/80"><Music size={9} className="shrink-0" /><span className="truncate" dir="auto">{account?.name} · Original audio</span></p>}
      </div>
    </div>
  )
}

export function StoryScreen({ platform, account, frame, cover, empty }) {
  return (
    <div dir="ltr" className={frameBox}>
      <Playing frame={frame} cover={cover} empty={empty} />
      <div className="absolute inset-x-0 top-0 space-y-2 bg-gradient-to-b from-black/60 to-transparent p-2.5">
        <div className="h-0.5 overflow-hidden rounded-full bg-white/30"><div className="h-full w-1/3 rounded-full bg-white" /></div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full ring-2 ring-pink-500"><Avatar account={account} size={26} /></span>
          <span className="truncate text-[11px] font-bold" dir="auto">{account?.name}</span>
          <span className="text-[10px] text-white/70">now</span>
          <span className="flex-1" />
          <X size={16} />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent p-2.5">
        <span className="flex-1 rounded-full border border-white/60 px-3 py-1.5 text-[10px] text-white/80">{platform === 'instagram' ? 'Send message' : 'Reply…'}</span>
        <Heart size={18} /><Send size={18} />
      </div>
    </div>
  )
}

const card = 'mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 text-white shadow-xl'

// بوست فيديو عادي على صفحة فيسبوك
export function FeedCard({ account, text, frame, cover, ratio, empty }) {
  const box = Math.min(16 / 9, Math.max(4 / 5, ratio || 16 / 9))
  return (
    <div dir="ltr" className={card}>
      <div className="flex items-center gap-2 p-2.5">
        <Avatar account={account} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold" dir="auto">{account?.name}</p>
          <p className="flex items-center gap-1 text-[10px] text-neutral-400">Just now · <Globe size={9} /></p>
        </div>
        <MoreHorizontal size={16} className="text-neutral-400" />
      </div>
      {text && <p className="line-clamp-4 whitespace-pre-wrap break-words px-2.5 pb-2 text-xs leading-relaxed" dir="auto"><Tagged text={text} /></p>}
      <div className="relative bg-black" style={{ aspectRatio: box }}>
        <Thumb frame={frame} cover={cover} empty={empty} />
        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60"><Play size={18} fill="currentColor" /></span>
      </div>
      <div className="grid grid-cols-3 py-2 text-[10px] font-semibold text-neutral-300">
        {[[ThumbsUp, 'Like'], [MessageCircle, 'Comment'], [Share2, 'Share']].map(([Icon, name]) => <span key={name} className="flex items-center justify-center gap-1"><Icon size={13} />{name}</span>)}
      </div>
    </div>
  )
}

// الفيديو العادي على يوتيوب: زي ما بيظهر في الصفحة الرئيسية والبحث
export function YoutubeCard({ account, title, description, frame, cover, length, empty }) {
  return (
    <div dir="ltr" className={card}>
      <div className="relative aspect-video bg-black">
        <Thumb frame={frame} cover={cover} empty={empty} />
        {length && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 text-[10px] font-bold">{length}</span>}
      </div>
      <div className="flex gap-2 p-2.5">
        <Avatar account={account} size={32} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-xs font-bold leading-snug" dir="auto">{title}</p>
          <p className="mt-0.5 truncate text-[10px] text-neutral-400" dir="auto">{account?.name} · just now</p>
        </div>
      </div>
      {description && <p className="line-clamp-2 whitespace-pre-wrap break-words border-t border-neutral-800 px-2.5 py-2 text-[10px] text-neutral-400" dir="auto"><Tagged text={description} /></p>}
    </div>
  )
}

// شكل الغلاف وسط باقي الفيديوهات: شبكة البروفايل ٣:٤، وتبويب الريلز والشورتس ٩:١٦
export function Grid({ kind, account, title, frame, cover, empty }) {
  const tall = kind !== 'profile'
  return (
    <div dir="ltr" className="mx-auto w-full max-w-[280px] overflow-hidden rounded-2xl border border-neutral-800 bg-black text-white shadow-xl">
      <div className="flex items-center gap-2 p-2.5">
        <Avatar account={account} size={30} />
        <p className="min-w-0 flex-1 truncate text-xs font-bold" dir="auto">{account?.name}</p>
      </div>
      <div className="grid grid-cols-3 gap-0.5">
        {Array.from({ length: tall ? 6 : 9 }, (_, i) => (
          <div key={i} className={`relative bg-neutral-800 ${tall ? 'aspect-[9/16]' : 'aspect-[3/4]'}`}>
            {i === 0 && (
              <>
                <Thumb frame={frame} cover={cover} empty={empty} />
                <span className="absolute inset-0 ring-2 ring-inset ring-brand" />
                <Play size={11} fill="currentColor" className="absolute bottom-1 left-1 drop-shadow" />
              </>
            )}
          </div>
        ))}
      </div>
      {kind === 'shorts' && <p className="line-clamp-2 break-words p-2.5 text-[11px] font-semibold" dir="auto">{title}</p>}
    </div>
  )
}

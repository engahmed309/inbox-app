import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase, API_URL, apiFetch } from '../lib/supabase'
import { getLifecycleStages, getChannels, getTags, getCustomFieldDefinitions, getQuickReplies } from '../lib/staticData'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import ContactSidebar from '../components/ContactSidebar'
import BookingPackageModal from '../components/BookingPackageModal'
import { isBookingStage, hasRecentSubscription } from '../lib/subscriptions'
import RequestAdminModal from '../components/RequestAdminModal'
import EmojiPicker from '../components/EmojiPicker'
import { logActivity } from '../lib/activityLog'
import { formatTime as localeFormatTime, formatDate as localeFormatDate, formatDateTime as localeFormatDateTime } from '../lib/locale'
import i18n from '../i18n'
import BackArrow from '../components/BackArrow'
import LinkifiedText from '../components/LinkifiedText'
import { copyText } from '../lib/clipboard'
import {
  Send, Paperclip, ChevronDown, Search, X,
  User, Check, CheckCheck, Facebook, Instagram, Phone, Mic, Trash2, UserCog, Clock, Ban, StickyNote, MessageSquareText, FolderOpen, Copy, Reply, Smile, Bot, Eye, Wand2, Megaphone, Music2, Smartphone, FileText, QrCode, Languages
} from 'lucide-react'

const STATUS_OPTS = [
  { key: 'open', labelKey: 'chat.status.open', color: 'bg-success' },
  { key: 'follow_up', labelKey: 'chat.status.followUp', color: 'bg-follow' },
  { key: 'closed', labelKey: 'chat.status.closed', color: 'bg-slate-500' },
]

const MAX_RECORD_SECONDS = 180 // ٣ دقايق أقصى مدة لتسجيل الرسالة الصوتية
const MESSAGES_PAGE_SIZE = 50 // بنجيب آخر ٥٠ رسالة بس، والأقدم بتتحمل عند الطلب بزرار "تحميل رسائل أقدم"

// فيسبوك وانستجرام وواتساب كلهم بيطبّقوا "نافذة الـ٢٤ ساعة": من آخر رسالة العميل بعتها، عندنا ٢٤ ساعة
// نرد فيها برسالة عادية — بعد كده الرد بيترفض (واتساب بيتطلب Template معتمد، فيسبوك/انستجرام بيمنعوا الرد خالص)
// نافذة الرد المسموحة بتختلف من منصة للتانية — ميتا/واتساب ٢٤ ساعة، وتيك توك ٤٨ ساعة
const MESSAGE_WINDOW_HOURS = 24
// whatsapp_qr مالوش قيد نافذة الـ٢٤ ساعة أصلاً — ده بالظبط سبب وجود القناة دي — فـ Infinity
// بتخلّي شرط isWindowExpired تحت دايمًا false ليها من غير أي شرط إضافي في أي مكان تاني
// تليجرام كمان مفيهوش نافذة خالص — البوت يقدر يبعت لأي حد بدأ معاه محادثة، في أي وقت
// تطبيق صحة وعافية: شات داخل التطبيق، مفيش نافذة رد
const PLATFORM_WINDOW_HOURS = { tiktok: 48, whatsapp_qr: Infinity, telegram: Infinity, seha_app: Infinity }
// كل قيمة هنا مفتاح ترجمة (مش نص جاهز) — بيتحل بـ t() وقت الاستخدام جوه الكومبوننت
const WINDOW_EXPIRED_KEYS = {
  tiktok: 'chat.windowExpired.tiktok',
  whatsapp: 'chat.windowExpired.whatsapp',
  instagram: 'chat.windowExpired.instagram',
  facebook: 'chat.windowExpired.facebook',
}
const PLATFORM_LABEL_KEYS = {
  facebook: 'chat.platformLabels.facebook',
  instagram: 'chat.platformLabels.instagram',
  whatsapp: 'chat.platformLabels.whatsapp',
  tiktok: 'chat.platformLabels.tiktok',
}

// الاسم اللي بيظهر للقناة: الاسم المختصر لو المستخدم حطه، وإلا لكل واتساب بنعرض اسم الـ WABA +
// آخر رقمين من الـ ID عشان نفرّق بين أرقام كتير بنفس الاسم، ولباقي المنصات بنرجع لاسم الحساب من ميتا
function getChannelLabel(ch) {
  if (!ch) return null
  if (ch.custom_name) return ch.custom_name
  if (ch.platform === 'whatsapp') {
    const last2 = String(ch.external_id || '').slice(-2)
    return `${ch.display_name || i18n.t('chat.channelLabel.whatsappFallback')} #${last2}`
  }
  return ch.display_name || null
}

function AgentAvatar({ agent, size = 20 }) {
  const [broken, setBroken] = useState(false)
  const name = agent?.name || ''
  const src = agent?.avatar_url
  if (src && !broken) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        style={{ width: size, height: size }}
        className="rounded-full object-cover flex-shrink-0 bg-surface-3"
        onError={() => setBroken(true)}
      />
    )
  }
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      className="rounded-full bg-brand/20 text-brand font-bold flex items-center justify-center flex-shrink-0"
    >
      {name ? name[0] : '?'}
    </span>
  )
}

function formatTime(dateStr) {
  return localeFormatTime(dateStr, { hour: '2-digit', minute: '2-digit' })
}

function formatDate(dateStr) {
  const d = new Date(dateStr)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return i18n.t('chat.formatDate.today')
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return i18n.t('chat.formatDate.yesterday')
  return localeFormatDate(d)
}

// اسم مؤقت مميّز لحد ما يتسجل اسم حقيقي (فيسبوك بيمنع جلب الاسم/الصورة لأغلب الحسابات)
function displayName(contact) {
  if (contact?.name) return contact.name
  if (contact?.platform_id) return i18n.t('chat.displayName.visitor', { id: contact.platform_id.slice(-4) })
  return i18n.t('chat.displayName.unknown')
}

export default function ChatScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { agent } = useAuth()
  const toast = useToast()
  const { t } = useTranslation()

  const [conv, setConv] = useState(null)
  const [contact, setContact] = useState(null)
  const [channelActive, setChannelActive] = useState(true)
  const [channelLabel, setChannelLabel] = useState(null)
  const [messages, setMessages] = useState([])
  const [assignLogs, setAssignLogs] = useState([])
  const [activityLogs, setActivityLogs] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [replyingTo, setReplyingTo] = useState(null) // الرسالة اللي الموظف بيرد عليها (ريبلاي)، لو فيه
  const [actionSheetMsg, setActionSheetMsg] = useState(null) // الرسالة اللي فتحنا لها قائمة نسخ/رد (اضغط مطول)
  // ترجمات الرسائل اللي الموظف طلبها: { [message_id]: { target, text } } + الرسالة اللي بتتترجم دلوقتي
  const [translations, setTranslations] = useState({})
  const [translatingId, setTranslatingId] = useState(null)
  const [showStatus, setShowStatus] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)
  const [agents, setAgents] = useState([])
  const [showAssign, setShowAssign] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [pendingFile, setPendingFile] = useState(null) // { file, url, previewUrl, type, name }
  const [lightbox, setLightbox] = useState(null) // { type: 'image'|'video', url }
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [showLibraryModal, setShowLibraryModal] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [libraryItems, setLibraryItems] = useState([])
  const [librarySearch, setLibrarySearch] = useState('')
  const [showRequestModal, setShowRequestModal] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)

  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const [showNoteBox, setShowNoteBox] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [sendingNote, setSendingNote] = useState(false)

  // بيكتب دلوقتي — { label: expiresAtMs } لأي حد فاتح نفس المحادثة (موظف تاني، الـ AI). كل إشارة
  // ليها صلاحية قصيرة (بتتجدد باستمرار طول ما هو بيكتب)، فلو حد قفل التاب فجأة من غير ما يبعت
  // إشارة "خلصت" هتختفي لوحدها من غير ما تفضل عالقة
  const [typingUsers, setTypingUsers] = useState({})
  // المحادثة معيّنة لموظف تاني والموظف الحالي مالوش صلاحية رؤية كل المحادثات — مفيش جلب رسايل ولا عرض
  const foreignRef = useRef(false)
  const typingChannelRef = useRef(null)
  const myTypingRef = useRef({ lastSentAt: 0, offTimeout: null })

  // القنوات المتصلة بمحادثة واتساب واحدة (كل الأرقام اللي العميل كلّم بيها) — لو أكتر من رقم لسه
  // في نافذة الـ٢٤ ساعة، الموظف يقدر يختار يرد من أنهي رقم بدل ما يبقى مقفول على آخر رقم رد بيه بس
  const [connectedChannels, setConnectedChannels] = useState([])
  const [selectedChannelId, setSelectedChannelId] = useState(null)

  const [showFollowUpModal, setShowFollowUpModal] = useState(false)
  const [followUpDateTime, setFollowUpDateTime] = useState('')
  const [followUpNote, setFollowUpNote] = useState('')
  const [savingFollowUp, setSavingFollowUp] = useState(false)

  const [lifecycles, setLifecycles] = useState([])
  const [showLifecycle, setShowLifecycle] = useState(false)

  const [quickReplies, setQuickReplies] = useState([])
  const [showQuickReplies, setShowQuickReplies] = useState(false)
  const [quickReplyFilter, setQuickReplyFilter] = useState('')

  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)

  const messagesEndRef = useRef(null)
  const messagesContainerRef = useRef(null)
  const messagesCountRef = useRef(0)
  const firstLoadDoneRef = useRef(false)
  const realtimeRef = useRef(null)
  // متفائلين بالـ Realtime لحد ما نتأكد عكس كده — بيتحدث في .subscribe() تحت، وبيتحكم في
  // معدل الـ polling الاحتياطي (شبكة أمان أسرع لما الاتصال يبقى معطّل، وأبطأ لما يكون شغال تمام)
  const realtimeHealthyRef = useRef(true)
  const fileInputRef = useRef(null)
  const tempIdRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const recordTimerRef = useRef(null)
  const textareaRef = useRef(null)

  // مربع الكتابة يفرد لحد ما وصل لـ٣-٤ سطور تقريباً وبعد كده يبقى فيه سكرول جواه بدل ما يكبر أكتر
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 104)}px`
  }, [text])

  // بنسكرول الحاوية نفسها بس (scrollTop) مش scrollIntoView، عشان الأخيرة ممكن
  // "تسرّب" السكرول لصفحة الموبايل كلها وتطيّر الهيدر بره الشاشة
  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      const el = messagesContainerRef.current
      if (el) el.scrollTop = el.scrollHeight
    }, 30)
  }, [])

  // ─── جيب الرسائل + سجل التعيين من الـ DB ────────────────────────────
  // بنجيب بس آخر MESSAGES_PAGE_SIZE رسالة (مش كل تاريخ المحادثة) وبندمجهم مع اللي محمّل قبل كده
  // (زي رسايل أقدم اتحملت بزرار "تحميل رسائل أقدم")، عشان محادثة طويلة العمر متتقلش كل ٤ ثواني كاملة
  // withLogs=false: بنسحب الرسايل بس (الاستقصاء كل ٤ ثواني بيجيب السجلين كل ١٦ ثانية بس — السجلات بتتغير نادرًا
  // وكانت بتضاعف عدد الطلبات ×٣ من غير فايدة). الأحداث اللحظية والفتح الأول بيجيبوهم عادي
  const fetchMessages = useCallback(async (scroll = true, withLogs = true) => {
    if (foreignRef.current) return
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(MESSAGES_PAGE_SIZE)

    const latest = (data || []).slice().reverse()
    if (!firstLoadDoneRef.current) {
      setHasMoreMessages(latest.length === MESSAGES_PAGE_SIZE)
      firstLoadDoneRef.current = true
    }

    setMessages(prev => {
      // شيل أي رسايل مؤقتة (temp) قبل الدمج — دي مجرد placeholder وقت الإرسال، ولازم تستبدل
      // بالرسالة الحقيقية اللي جايالنا دلوقتي، مش تتراكم جنبها
      const withoutTemps = prev.filter(m => !m._temp)
      const existingIds = new Set(withoutTemps.map(m => m.id))
      // الرسالة الموجودة بتتحدّث بنسختها الأحدث من الداتا بيز (رابط الملف، حالة التسليم...). قبل كده كانت
      // بتتساب زي ما اتحمّلت أول مرة، فرابط فويس اتصلّح بعدين كان بيفضل القديم المكسور على الشاشة المفتوحة
      const latestById = new Map(latest.map(m => [m.id, m]))
      const refreshed = withoutTemps.map(m => {
        const fresh = latestById.get(m.id)
        return fresh && (fresh.media_url !== m.media_url || fresh.status !== m.status || fresh.content !== m.content) ? { ...m, ...fresh } : m
      })
      const merged = [...refreshed, ...latest.filter(m => !existingIds.has(m.id))]
      merged.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      // اسكرول لو فيه رسايل جديدة فعلاً (مش كل مرة الـ polling بيجري)
      const hasNewOnes = merged.length > messagesCountRef.current
      messagesCountRef.current = merged.length
      if (scroll || hasNewOnes) scrollToBottom()
      return merged
    })

    if (!withLogs) return

    // آخر ٢٠٠ حدث كفاية جدًا لعرض التايم لاين — من غير حد أقصى كان بيتجاب السجل كامل من الأول
    // في كل مرة (بما فيها كل حدث لحظي/polling)، وده بيكبر للأبد لمحادثة اتفتحت/اتقفلت كتير
    const { data: logs } = await supabase
      .from('conversation_assignment_log')
      .select('*, assigned_to_agent:assigned_to(name), assigned_by_agent:assigned_by(name)')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(200)
    setAssignLogs((logs || []).slice().reverse())

    const { data: activity } = await supabase
      .from('conversation_activity_log')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(200)
    setActivityLogs((activity || []).slice().reverse())
  }, [id, scrollToBottom])

  useEffect(() => {
    messagesCountRef.current = 0 // محادثة جديدة، صفّر العداد عشان السكرول يشتغل صح
    firstLoadDoneRef.current = false
    setHasMoreMessages(false)
    setMessages([])
    setTranslations({})
    // الترجمات اللي اتطلبت قبل كده للمحادثة دي (من أي موظف) — آخر ترجمة لكل رسالة هي اللي بتظهر
    apiFetch(`${API_URL}/conversations/${id}/translations`).then(r => r.json()).then(d => {
      const map = {}
      for (const tr of d.translations || []) map[tr.message_id] = { target: tr.target, text: tr.translated_text }
      setTranslations(map)
    }).catch(() => {})
    // لو الموظف نقل بسرعة بين محادثتين قبل ما تحميل الأولى يخلص، رد الأولى المتأخر كان ممكن يكتب
    // فوق عرض المحادثة الثانية (اسم عميل غلط، رسايل غلط) — cancelled بيمنع أي setState من نداء قديم
    let cancelled = false
    const loadData = async () => {
      // Conversation + Contact
      const { data: convData } = await supabase
        .from('conversations')
        .select('*, contacts(*)')
        .eq('id', id)
        .single()
      if (cancelled) return
      if (convData) {
        // محادثة موظف تاني: منحمّلش رسايلها ولا نسجّل قراءة — الشاشة هتعرض رسالة "معيّنة لـ..." بس
        const seeAll = agent?.role === 'admin' || agent?.can_see_all_conversations
        foreignRef.current = !seeAll && !!convData.assigned_agent_id && convData.assigned_agent_id !== agent?.id
          && !(convData.ai_active && (agent?.can_see_ai_chats || agent?.can_reply_ai_chats))
          && !(convData.ai_comment_origin && (agent?.can_see_ai_comment_dms || agent?.can_reply_ai_comment_dms))
        setConv(convData)
        setContact(convData.contacts)
        if (foreignRef.current) return
      }

      // Agent name
      if (convData?.assigned_agent_id) {
        const { data: ag } = await supabase
          .from('agents').select('name, avatar_url').eq('id', convData.assigned_agent_id).single()
        if (cancelled) return
        if (ag) setConv(prev => ({ ...prev, agentName: ag.name, agentAvatarUrl: ag.avatar_url }))
      }

      // محادثة مقفولة ممكن تكون رسايلها متأرشفة (ساكتة من ٣ شهور): بنرجّعها للجدول الأساسي الأول (ثواني) وبعدين نجيبها
      if (convData?.status === 'closed') {
        try { await apiFetch(`${API_URL}/conversations/${id}/restore-history`, { method: 'POST' }) } catch { /* لو فشل بنعرض اللي موجود */ }
        if (cancelled) return
      }

      // Messages + Assignment log
      await fetchMessages(false)
      if (cancelled) return
      scrollToBottom(false)

      // ملحوظة: مبنعملش "mark as read" عالمي هنا — المحادثة تفضل غير مقروءة للكل لحد ما نرد فعلياً.
      // بس بمجرد ما الموظف ده يفتح الشات، نسجّل قراءته الشخصية (خاصة بيه بس)
      if (agent?.id) {
        // await ضروري هنا — كويري سوبابيز lazy، من غير await/.then() الطلب مبيتبعتش خالص للسيرفر
        const { error: readErr } = await supabase.from('conversation_reads')
          .upsert({ conversation_id: id, agent_id: agent.id, read_at: new Date().toISOString() })
        if (readErr) console.error('فشل تسجيل قراءة المحادثة:', readErr.message)
      }
      if (cancelled) return
      // إيصال قراءة فعلي على المنصة نفسها (تيك أزرق للعميل) — منفصل تمامًا عن القراءة الداخلية فوق
      apiFetch(`${API_URL}/conversations/${id}/mark-seen`, { method: 'POST' }).catch(() => {})

      // القنوات المتصلة بمحادثة الواتساب دي (كل رقم كلّم بيه العميل) — لتحديد رقم افتراضي وعرضها للموظف
      if (convData?.platform === 'whatsapp' || convData?.platform === 'whatsapp_qr') {
        try {
          const chRes = await apiFetch(`${API_URL}/conversations/${id}/channels`)
          const chData = await chRes.json()
          if (cancelled) return
          setConnectedChannels(chData.channels || [])
        } catch { if (!cancelled) setConnectedChannels([]) }
      } else {
        setConnectedChannels([])
      }
      if (cancelled) return
      setSelectedChannelId(convData?.channel_id || null)

      // Agents list (لأي agent يقدر يعيّن/يستلم محادثات) — بنستبعد صف الـ AI Agent نفسه، عشان
      // مربع "تعيين" ده لتحويل المحادثة لموظف بشري بس، مش وسيلة لتفعيل رد الـ AI
      const { data: ags } = await supabase.from('agents').select('id, name, is_online, status, avatar_url').neq('role', 'ai').neq('role', 'content').order('name')
      if (cancelled) return
      setAgents(ags || [])

      // Quick replies
      const qrs = await getQuickReplies().catch(() => [])
      if (cancelled) return
      setQuickReplies(qrs)

      // Lifecycle stages
      const lcs = await getLifecycleStages().catch(() => [])
      if (cancelled) return
      setLifecycles(lcs)
    }

    loadData()

    // ─── Realtime ─────────────────────────────────────────
    // الاشتراكات بقت بفلتر على السيرفر (المحادثة دي بس). من غير فلتر، Realtime كان بيفحص كل رسالة في النظام لكل موظف
    // فاتح محادثة — وده كان من أكبر أسباب تقل الداتابيز (١٩ أكتوبر). لو حدث فات وقت التبديل السريع، الاستقصاء تحت بيلحقه
    // (الفلتر اليدوي بالـ conversation_id لسه موجود كحماية إضافية)
    if (realtimeRef.current) realtimeRef.current.unsubscribe()
    realtimeRef.current = supabase
      .channel(`messages-${id}-${Date.now()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${id}`,
      }, (payload) => {
        const newMsg = payload.new
        if (newMsg.conversation_id !== id) return
        setMessages(prev => {
          // شيل أي temp messages وضيف الحقيقي
          const withoutTemps = prev.filter(m => !m._temp)
          if (withoutTemps.find(m => m.id === newMsg.id)) return withoutTemps
          // بالترتيب الزمني: رسايل قديمة راجعة من الأرشيف بتوصل كـ INSERT برضه، ومكانها مش آخر الشات
          return [...withoutTemps, newMsg].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        })
        scrollToBottom()
        // ملحوظة: مبنعملش mark as read هنا — تفضل غير مقروءة لحد ما نرد فعلياً
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${id}`,
      }, (payload) => {
        // بيغطي تحديث حالة التسليم/القراءة (sent/delivered/read) وأي تعديل تاني على رسالة موجودة
        const updated = payload.new
        if (updated.conversation_id !== id) return
        setMessages(prev => prev.map(m => m.id === updated.id ? { ...m, ...updated } : m))
      })
      // ملحوظة: مفيش اشتراك على conversation_assignment_log هنا — الجدول ده مش ضمن نشر Realtime أصلًا فالاشتراك
      // كان مابيشتغلش أبدًا. التعيين بيوصل عن طريق تحديث conversations فوق + الاستقصاء الدوري
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'conversation_activity_log',
        filter: `conversation_id=eq.${id}`,
      }, (payload) => {
        if (payload.new.conversation_id !== id) return
        fetchMessages(false)
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'conversations',
        filter: `id=eq.${id}`,
      }, (payload) => {
        if (payload.new.id !== id) return
        setConv(prev => prev ? { ...prev, ...payload.new } : prev)
      })
      .subscribe((status) => {
        // الـ Realtime أحياناً بيقفل الاتصال بصمت (شبكة موبايل، الجهاز نام، إلخ) من غير ما
        // React يعرف — لو حصل كده نجيب أي رسايل فاتت فوراً بدل ما نستنى الـ polling البطيء
        if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          realtimeHealthyRef.current = false
          fetchMessages(false)
        } else if (status === 'SUBSCRIBED') {
          realtimeHealthyRef.current = true
        }
      })

    // بث "بيكتب" — قناة منفصلة تمامًا عن رسايل الداتابيز فوق، مفيش أي حاجة بتتسجل هنا. أي حد
    // (موظف تاني أو الـ AI) فاتح نفس المحادثة بيشوف اللي بيكتبوا دلوقتي، وبيختفي تلقائي بعد ٤
    // ثواني من آخر إشارة وصلت (حماية لو إشارة "خلص" ضاعت)
    typingChannelRef.current = supabase
      .channel(`typing:${id}`)
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload.agentId && payload.agentId === agent?.id) return // متجاهلش إشارة نفسك
        setTypingUsers(prev => {
          const next = { ...prev }
          if (payload.typing) next[payload.label] = Date.now() + 4000
          else delete next[payload.label]
          return next
        })
      })
      .subscribe()

    const typingCleanup = setInterval(() => {
      setTypingUsers(prev => {
        const now = Date.now()
        const next = {}
        let changed = false
        Object.entries(prev).forEach(([label, expiresAt]) => {
          if (expiresAt > now) next[label] = expiresAt
          else changed = true
        })
        return changed ? next : prev
      })
    }, 1000)

    // لو التاب/التطبيق راح للخلفية (زي فتح تطبيق تاني تبعت منه) وبعدين رجع،
    // المتصفح ممكن يكون وقف اتصال الـ Realtime، فلما يرجع نجيب أي رسايل فاتت فوراً
    const handleVisibility = () => { if (!document.hidden) fetchMessages() }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)

    // شبكة الضمان جوه محادثة مفتوحة: كانت بتعتمد على realtimeHealthyRef عشان تقرر تستقصي كل ٦
    // ثواني (لو معطّل) أو كل ٤٥ ثانية بس (لو شكله شغال) — لكن ظهر إن سيرفر الـ Realtime بتاع
    // Supabase بيقفل اتصال الـ "tenant" ويعيد إنشاء replication slot جديد من الصفر كل شوية (وقت
    // معاودة الاتصال، شبكة متقطعة، إلخ)، وأي رسالة توصل بالظبط في اللحظة دي بتضيع من غير ما حالة
    // .subscribe() تتغيّر لـ CLOSED/ERROR من الأصل — يعني realtimeHealthyRef بيفضل true غلط، والاستقصاء
    // السريع مبيشتغلش، ويفضل الموظف مستني لحد ٤٥ ثانية (أو أكتر) وهو مش شايف رد العميل. دلوقتي:
    // استقصاء كل ٤ ثواني ثابت جوه أي محادثة مفتوحة (من غير أي شرط)، عشان أقصى تأخير ممكن يبقى ٤
    // ثواني حتى لو الـ Realtime فشل بصمت بالكامل
    // وبنفس الدورة بنتأكد مين المسؤول عن المحادثة دلوقتي: لو اتنقلت لموظف تاني وإحنا فاتحينها
    // (حصل: أريج ردت بعد ما اتعيّنت لرنا) الشاشة تتقفل بدل ما تفضل تقبل رد
    const refreshAssignment = async () => {
      const { data: c } = await supabase.from('conversations').select('assigned_agent_id').eq('id', id).maybeSingle()
      if (cancelled || !c) return
      setConv(prev => (prev && prev.assigned_agent_id !== c.assigned_agent_id ? { ...prev, assigned_agent_id: c.assigned_agent_id } : prev))
    }
    // الرسايل كل ٦ ثواني، والتعيين كل ١٨ ثانية (الـRealtime بيوصّل الجديد لحظيًا في العادة). ومفيش استقصاء خالص والتاب مش ظاهرة:
    // لما الموظف يرجع، handleVisibility فوق بتجيب اللي فات فورًا
    let pollTick = 0
    const pollInterval = setInterval(() => {
      if (document.hidden) return
      pollTick++
      fetchMessages(false, pollTick % 4 === 0)
      if (pollTick % 3 === 0) refreshAssignment()
    }, 6000)

    return () => {
      cancelled = true
      realtimeRef.current?.unsubscribe()
      typingChannelRef.current?.unsubscribe()
      clearInterval(typingCleanup)
      clearTimeout(myTypingRef.current.offTimeout)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
      clearInterval(pollInterval)
    }
  }, [id])

  // ─── التأكد إن قناة المحادثة دي (فيسبوك/انستجرام/واتساب) لسه متربطة ────
  // لو حد فصل القناة من الإعدادات (أو التوكن بقى منتهي) وإحنا واقفين في شات بتاعها،
  // نقفل مربع الكتابة ونوضح السبب بدل ما نسيب الموظف يبعت رسالة هتفشل من غير تفسير
  useEffect(() => {
    if (!conv?.platform) return
    let cancelled = false
    const checkChannel = async () => {
      try {
        const channels = await getChannels()   // مشتركة ومتخزّنة ١٠ دقايق — مش طلب كل دقيقة لكل محادثة مفتوحة
        if (cancelled) return
        // لو المحادثة دي مرتبطة برقم/قناة معينة، اتأكد من القناة دي بالظبط (مش أي قناة من نفس المنصة)
        const platformChannels = channels.filter(c => c.platform === conv.platform)
        const ch = conv.channel_id
          ? platformChannels.find(c => c.id === conv.channel_id)
          : platformChannels[0]
        setChannelActive(ch?.status === 'active')
        setChannelLabel(getChannelLabel(ch))
      } catch {
        // لو فشل الفحص نفسه (مشكلة شبكة مثلاً)، منقفلش المربع بناءً على معلومة مش أكيدة
      }
    }
    checkChannel()
    const interval = setInterval(checkChannel, 60000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [conv?.platform])

  // ─── تحميل رسايل أقدم (pagination) ─────────────────────────
  const loadOlderMessages = async () => {
    if (loadingOlder || messages.length === 0) return
    setLoadingOlder(true)
    const oldest = messages[0]?.created_at
    const container = messagesContainerRef.current
    const prevScrollHeight = container?.scrollHeight || 0

    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', id)
      .lt('created_at', oldest)
      .order('created_at', { ascending: false })
      .limit(MESSAGES_PAGE_SIZE)

    const older = (data || []).slice().reverse()
    setMessages(prev => [...older, ...prev])
    messagesCountRef.current += older.length
    setHasMoreMessages(older.length === MESSAGES_PAGE_SIZE)
    setLoadingOlder(false)

    // حافظ على مكان السكرول عشان الشاشة متقفزش لما نضيف رسايل قديمة فوق القائمة
    requestAnimationFrame(() => {
      if (container) container.scrollTop = container.scrollHeight - prevScrollHeight
    })
  }

  // ─── إرسال رسالة (نص و/أو ملف) ─────────────────────────────
  const uploadPendingFile = async (pf) => {
    if (pf.url) return pf.url // ملف جاهز من مكتبة الردود السريعة
    const safeName = pf.file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
    const path = `media/${id}/${Date.now()}_${safeName}`
    const { error } = await supabase.storage.from('inbox-media').upload(path, pf.file)
    if (error) throw error
    const { data: urlData } = supabase.storage.from('inbox-media').getPublicUrl(path)
    return urlData.publicUrl
  }

  const sendOne = async (content, content_type, media_url, replyToId) => {
    const res = await apiFetch(`${API_URL}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: id, content, content_type, media_url, agent_id: agent?.id,
        reply_to_message_id: replyToId || undefined,
        channel_id: (conv?.platform === 'whatsapp' || conv?.platform === 'whatsapp_qr') ? (selectedChannelId || undefined) : undefined
      })
    })
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(data?.error || t('chat.toast.sendFailed'))
    }
  }

  const sendMessage = async () => {
    const msgText = text.trim()
    const pf = pendingFile
    const replyToId = replyingTo?.id
    if (!msgText && !pf) return
    if (sending) return
    setSending(true)
    sendTyping(false)
    setText('')
    setPendingFile(null)
    setReplyingTo(null)

    const tempId = `temp-${Date.now()}`
    tempIdRef.current = tempId
    setMessages(prev => [...prev, {
      id: tempId,
      conversation_id: id,
      direction: 'outbound',
      content: msgText || pf?.name,
      content_type: pf ? pf.type : 'text',
      media_url: pf?.previewUrl,
      reply_to_message_id: replyToId || null,
      created_at: new Date().toISOString(),
      _temp: true,
    }])
    scrollToBottom()

    let textSent = false
    try {
      // النص والملف مع بعض بيتبعتوا كرسالتين متتاليتين (فيسبوك مايدعمش caption مع الملف) —
      // الريبلاي (لو فيه) بيتحط على أول رسالة بتتبعت بس
      if (msgText) { await sendOne(msgText, 'text', null, replyToId); textSent = true }
      if (pf) {
        const url = await uploadPendingFile(pf)
        await sendOne(pf.name || t('chat.common.file'), pf.type, url, msgText ? null : replyToId)
      }
      await fetchMessages()
      // اتردّ فعلاً، دلوقتي بس تتعلّم "مقروءة"
      const { error: unreadErr } = await supabase.from('conversations').update({ unread_count: 0 }).eq('id', id)
      if (unreadErr) console.error('فشل تصفير عداد غير المقروء بعد الرد:', unreadErr.message)
      else setConv(prev => prev ? { ...prev, unread_count: 0 } : prev)
    } catch (err) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      if (textSent) {
        // النص اتبعت فعلاً وسجّل في القاعدة — منرجعوش عشان مايتبعتش تاني، بس نرجّع الملف عشان يعيد المحاولة بيه بس
        await fetchMessages()
        setPendingFile(pf)
        toast.error(t('chat.toast.textSentFileFailed', { error: err.message || t('chat.common.unknownError') }))
      } else {
        setText(msgText)
        setPendingFile(pf)
        toast.error(t('chat.toast.sendFailedWithReason', { error: err.message || t('chat.common.unknownError') }))
      }
    } finally {
      setSending(false)
    }
  }

  const copyMessage = async (msg) => {
    if (await copyText(msg.content || '')) toast.success(t('chat.toast.messageCopied'))
    else toast.error(t('chat.toast.copyFailed'))
  }

  const startReply = (msg) => {
    setReplyingTo(msg)
    setActionSheetMsg(null)
    textareaRef.current?.focus()
  }

  const translateMessage = async (msg, target) => {
    setActionSheetMsg(null)
    setTranslatingId(msg.id)
    try {
      const res = await apiFetch(`${API_URL}/messages/${msg.id}/translate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('chat.translation.error'))
      setTranslations(prev => ({ ...prev, [msg.id]: { target, text: data.translation } }))
    } catch (err) {
      toast.error(err.message || t('chat.translation.error'))
    } finally {
      setTranslatingId(null)
    }
  }

  const sendNote = async () => {
    const noteContent = noteText.trim()
    if (!noteContent || sendingNote) return
    setSendingNote(true)
    try {
      const res = await apiFetch(`${API_URL}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: id, content: noteContent, agent_id: agent?.id })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('chat.toast.noteAddFailed'))
      setNoteText('')
      setShowNoteBox(false)
      await fetchMessages(false)
    } catch (err) {
      toast.error(t('chat.toast.genericErrorPrefix', { message: err.message }))
    } finally {
      setSendingNote(false)
    }
  }

  const changeStatus = async (s) => {
    // "متابعة" محتاجة معاد ترجع فيه — بنفتح مودال بدل ما نغيّر الحالة على طول
    if (s === 'follow_up') {
      setShowStatus(false)
      openFollowUpModal()
      return
    }
    const oldLabel = t(currentStatus.labelKey)
    const oldStatus = conv?.status
    setConv(prev => ({ ...prev, status: s, follow_up_at: null }))
    setShowStatus(false)
    // لو خرجنا من "متابعة" لحالة تانية يدوي، لازم نلغي أي معاد كان متحدد قبل كده
    const { error } = await supabase.from('conversations').update({ status: s, follow_up_at: null }).eq('id', id)
    if (error) {
      setConv(prev => ({ ...prev, status: oldStatus }))
      toast.error(t('chat.toast.statusChangeFailed'))
      return
    }
    const newLabel = t(STATUS_OPTS.find(o => o.key === s)?.labelKey || s)
    if (oldLabel !== newLabel) logActivity(id, agent?.id, t('chat.activity.statusChanged', { from: oldLabel, to: newLabel }))
    // قفل المحادثة بيفضي مساحة عند الموظف، جرب توزّع أي محادثة مستنية
    if (s === 'closed') {
      apiFetch(`${API_URL}/rebalance`, { method: 'POST' }).catch(() => {})
      // وبنسأل العميل يقيّم الخدمة. السيرفر بيتجاهلها لو فيه طلب تقييم مستني رد بالفعل
      apiFetch(`${API_URL}/conversations/${id}/request-rating`, { method: 'POST' }).catch(() => {})
    }
  }

  // بيحسب افتراضي معقول (بعد ساعة من دلوقتي) عشان يبقى فيه قيمة جاهزة في المودال بدل مربع فاضي
  const defaultFollowUpDateTime = () => {
    const d = new Date(Date.now() + 60 * 60 * 1000)
    d.setSeconds(0, 0)
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 16)
  }

  const openFollowUpModal = () => {
    setFollowUpDateTime(defaultFollowUpDateTime())
    setFollowUpNote('')
    setShowFollowUpModal(true)
  }

  const confirmFollowUp = async () => {
    if (!followUpDateTime) { toast.error(t('chat.toast.followUpDateRequired')); return }
    const followUpAt = new Date(followUpDateTime)
    if (followUpAt.getTime() <= Date.now()) { toast.error(t('chat.toast.followUpMustBeFuture')); return }

    setSavingFollowUp(true)
    const oldLabel = t(currentStatus.labelKey)
    const { error } = await supabase.from('conversations')
      .update({ status: 'follow_up', follow_up_at: followUpAt.toISOString() })
      .eq('id', id)
    if (error) {
      setSavingFollowUp(false)
      toast.error(t('chat.toast.followUpSaveFailed'))
      return
    }
    setConv(prev => ({ ...prev, status: 'follow_up', follow_up_at: followUpAt.toISOString() }))

    const readableTime = localeFormatDateTime(followUpAt, { dateStyle: 'medium', timeStyle: 'short' })
    const followUpLabel = t('chat.status.followUp')
    if (oldLabel !== followUpLabel) logActivity(id, agent?.id, t('chat.activity.statusChangedFollowUp', { from: oldLabel, to: followUpLabel, time: readableTime }))

    if (followUpNote.trim()) {
      try {
        const res = await apiFetch(`${API_URL}/notes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversation_id: id, content: t('chat.followUpNote.prefix', { time: readableTime, note: followUpNote.trim() }), agent_id: agent?.id })
        })
        if (!res.ok) throw new Error()
        await fetchMessages(false)
      } catch {
        toast.error(t('chat.toast.followUpNoteSaveFailed'))
      }
    }

    setSavingFollowUp(false)
    setShowFollowUpModal(false)
    toast.success(t('chat.toast.followUpSaved', { time: readableTime }))
  }

  // مرحلة «تم الحجز»/«تجديد الاشتراك»: اختيار الباقة إجباري الأول (بيسجّل الاشتراك). لو لسه مسجّل باقة من دقايق نكمّل على طول
  const [bookingPrompt, setBookingPrompt] = useState(null)   // { stageId }
  const changeLifecycle = async (stageId) => {
    const stage = lifecycles.find(l => l.id === stageId)
    if (isBookingStage(stage) && contact?.id && !(await hasRecentSubscription(contact.id))) {
      setShowLifecycle(false)
      setBookingPrompt({ stageId })
      return
    }
    await applyLifecycle(stageId)
  }
  const onBookingDone = async (updatedContact) => {
    const stageId = bookingPrompt.stageId
    setBookingPrompt(null)
    if (updatedContact) setContact(prev => prev ? { ...prev, ...updatedContact } : prev)
    await applyLifecycle(stageId)
  }

  const applyLifecycle = async (stageId) => {
    const oldLabel = currentLifecycle?.name || t('chat.common.noStage')
    const oldStageId = contact?.lifecycle_stage_id
    setContact(prev => prev ? { ...prev, lifecycle_stage_id: stageId || null } : prev)
    setShowLifecycle(false)
    const { error } = await supabase.from('contacts').update({ lifecycle_stage_id: stageId || null }).eq('id', contact.id)
    if (error) {
      setContact(prev => prev ? { ...prev, lifecycle_stage_id: oldStageId } : prev)
      toast.error(t('chat.toast.lifecycleChangeFailed'))
      return
    }
    const newLabel = lifecycles.find(l => l.id === stageId)?.name || t('chat.common.noStage')
    if (oldLabel !== newLabel) logActivity(id, agent?.id, t('chat.activity.lifecycleChanged', { from: oldLabel, to: newLabel }))
  }

  const assignAgent = async (agentId) => {
    const { error } = await supabase.from('conversations').update({ assigned_agent_id: agentId }).eq('id', id)
    if (error) { toast.error(t('chat.toast.assignFailed')); return }
    const { error: logErr } = await supabase.from('conversation_assignment_log').insert({
      conversation_id: id, assigned_to: agentId, assigned_by: agent?.id
    })
    if (logErr) console.error('فشل تسجيل التعيين في السجل:', logErr.message)
    const ag = agents.find(a => a.id === agentId)
    setConv(prev => ({ ...prev, agentName: ag?.name, agentAvatarUrl: ag?.avatar_url, assigned_agent_id: agentId }))
    setShowAssign(false)
    fetchMessages(false)
  }

  // استلام المحادثة من الـ AI Agent — بيوقف رد الـ AI التلقائي ويفتح مربع الكتابة للموظف البشري
  const takeOverFromAi = async () => {
    const { error } = await supabase.from('conversations').update({ ai_active: false }).eq('id', id)
    if (error) { toast.error(t('chat.toast.takeOverFailed')); return }
    setConv(prev => ({ ...prev, ai_active: false }))
    const takesOwnership = agent?.id && (!conv?.assigned_agent_id || (conv.assigned_agent_id !== agent.id && agent.can_reply_ai_chats && !canSeeAll))
    if (takesOwnership) {
      const { error: assignErr } = await supabase.from('conversations').update({ assigned_agent_id: agent.id }).eq('id', id)
      if (assignErr) { toast.error(t('chat.toast.assignFailed')); return }
      const { error: logErr } = await supabase.from('conversation_assignment_log').insert({ conversation_id: id, assigned_to: agent.id, assigned_by: agent?.id })
      if (logErr) console.error('فشل تسجيل التعيين في السجل:', logErr.message)
      setConv(prev => ({ ...prev, assigned_agent_id: agent.id, agentName: agent.name, agentAvatarUrl: agent.avatar_url }))
    }
    toast.success(t('chat.toast.takeOverSuccess'))
  }

  // عكس الـ takeover — يرجّع التحكم للـ AI تاني بعد ما موظف كان استلمها
  const assignToAi = async () => {
    const { error } = await supabase.from('conversations').update({ ai_active: true }).eq('id', id)
    if (error) { toast.error(t('chat.toast.assignAiFailed')); return }
    setConv(prev => ({ ...prev, ai_active: true }))
    toast.success(t('chat.toast.assignAiSuccess'))
  }

  // زرار "عصاية سحرية" — الـ AI بيقترح رد بناءً على المحادثة، والموظف يعدّله ويبعته أو يتجاهله
  const [suggesting, setSuggesting] = useState(false)
  const suggestReply = async () => {
    setSuggesting(true)
    try {
      const res = await apiFetch(`${API_URL}/ai/suggest-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: id })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('chat.toast.suggestFailed'))
      onTextChange(data.suggestion || '')
      textareaRef.current?.focus()
    } catch (err) {
      toast.error(t('chat.toast.genericErrorPrefix', { message: err.message }))
    } finally {
      setSuggesting(false)
    }
  }

  // ─── اختيار ملف من الجهاز (بريفيو قبل الإرسال) ─────────────────
  const handleFile = (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    const type = file.type.startsWith('image') ? 'image' : file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : 'file'
    if (isTiktok && type !== 'image') {
      toast.error(t('chat.toast.tiktokImageOnlyFull'))
      return
    }
    setPendingFile({ file, url: null, previewUrl: URL.createObjectURL(file), type, name: file.name })
  }

  const removePendingFile = () => {
    if (pendingFile?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(pendingFile.previewUrl)
    setPendingFile(null)
  }

  // ─── مكتبة الملفات (ملفات الردود السريعة بس — صور/فيديو/PDF، من غير الردود النصية) ─────────────
  const openLibrary = async () => {
    setShowAttachMenu(false)
    setShowLibraryModal(true)
    const { data } = await supabase
      .from('quick_replies')
      .select('*')
      .not('file_url', 'is', null)
      .in('file_type', ['image', 'video', 'file'])
      .order('name')
    setLibraryItems(data || [])
  }

  const pickFromLibrary = (item) => {
    if (isTiktok && item.file_type !== 'image') {
      toast.error(t('chat.toast.tiktokImageOnlyShort'))
      return
    }
    setPendingFile({ file: null, url: item.file_url, previewUrl: item.file_url, type: item.file_type, name: item.name })
    setShowLibraryModal(false)
  }

  const filteredLibraryItems = useMemo(() => {
    const q = librarySearch.toLowerCase()
    return libraryItems.filter(i => !q || i.name.toLowerCase().includes(q))
  }, [libraryItems, librarySearch])

  // ─── تسجيل الرسائل الصوتية ─────────────────────────────
  // بنسجل WebM دايماً (الصيغة الأوثق دعماً من كل المتصفحات)، وتحويلها لصيغة
  // متوافقة مع إنستجرام (m4a) بيتم على السيرفر وقت الإرسال
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      audioChunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data) }
      recorder.start()
      mediaRecorderRef.current = recorder
      setIsRecording(true)
      setRecordSeconds(0)
      recordTimerRef.current = setInterval(() => setRecordSeconds(s => s + 1), 1000)
    } catch {
      toast.error(t('chat.toast.micPermissionRequired'))
    }
  }

  // أوقف التسجيل تلقائي لو وصل للحد الأقصى، عشان موظف مايسبش التسجيل شغال بالغلط لفترة طويلة
  useEffect(() => {
    if (isRecording && recordSeconds >= MAX_RECORD_SECONDS) {
      stopRecording(true)
      toast.info(t('chat.toast.maxRecordReached'))
    }
  }, [recordSeconds, isRecording])

  // لو الموظف قفل الشات أو انتقل لصفحة تانية وهو لسه بيسجل، اقفل الميكروفون فوراً (متسبوش الترخيص شغال في الخلفية)
  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.stream.getTracks().forEach(t => t.stop())
        recorder.stop()
      }
      clearInterval(recordTimerRef.current)
    }
  }, [])

  const stopRecording = (send) => {
    const recorder = mediaRecorderRef.current
    if (!recorder) return
    clearInterval(recordTimerRef.current)
    recorder.onstop = () => {
      recorder.stream.getTracks().forEach(t => t.stop())
      setIsRecording(false)
      if (!send) return
      const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
      const file = new File([blob], `voice_${Date.now()}.webm`, { type: 'audio/webm' })
      setPendingFile({ file, url: null, previewUrl: URL.createObjectURL(blob), type: 'audio', name: t('chat.composer.voiceMessageName') })
    }
    recorder.stop()
  }

  // ─── الردود السريعة (اكتب / في الرسالة) ─────────────────────
  const onTextChange = (v) => {
    setText(v)
    const slashIdx = v.lastIndexOf('/')
    if (slashIdx !== -1 && (slashIdx === 0 || /\s/.test(v[slashIdx - 1])) && !v.slice(slashIdx).includes(' ')) {
      setQuickReplyFilter(v.slice(slashIdx + 1))
      setShowQuickReplies(true)
    } else {
      setShowQuickReplies(false)
    }
    sendTyping(v.trim().length > 0)
  }

  // بيبعت إشارة "بيكتب" — داخليًا (لأي حد فاتح نفس المحادثة) وللعميل نفسه على المنصة (لو مدعومة).
  // متردّدة (throttled) عشان مانضربش الـ API/الـ Realtime مع كل حرف — إشارة "بدأ" كل ٥ ثواني بس
  // طول ما لسه بيكتب، وإشارة "خلص" واحدة بعد ٣ ثواني سكوت أو لما يبعت فعليًا
  const sendTyping = (isTyping) => {
    const ref = myTypingRef.current
    clearTimeout(ref.offTimeout)
    if (isTyping) {
      const now = Date.now()
      if (now - ref.lastSentAt > 5000) {
        ref.lastSentAt = now
        const label = agent?.name || t('chat.common.agentFallback')
        typingChannelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { typing: true, label, agentId: agent?.id } })
        apiFetch(`${API_URL}/conversations/${id}/typing`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ typing: true })
        }).catch(() => {})
      }
      ref.offTimeout = setTimeout(() => sendTyping(false), 3000)
    } else {
      ref.lastSentAt = 0
      const label = agent?.name || t('chat.common.agentFallback')
      typingChannelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { typing: false, label, agentId: agent?.id } })
      apiFetch(`${API_URL}/conversations/${id}/typing`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ typing: false })
      }).catch(() => {})
    }
  }

  // بيحط الإيموجي مكان الكيرسور بالظبط بدل ما يضيفه في آخر النص دايماً
  const insertEmoji = (emoji) => {
    const el = textareaRef.current
    const start = el?.selectionStart ?? text.length
    const end = el?.selectionEnd ?? text.length
    const newText = text.slice(0, start) + emoji + text.slice(end)
    setText(newText)
    setShowEmojiPicker(false)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  const pickQuickReply = (qr) => {
    const slashIdx = text.lastIndexOf('/')
    const before = slashIdx !== -1 ? text.slice(0, slashIdx) : text
    setText(before + (qr.text || ''))
    if (qr.file_url) {
      setPendingFile({ file: null, url: qr.file_url, previewUrl: qr.file_url, type: qr.file_type, name: qr.name })
    }
    setShowQuickReplies(false)
    textareaRef.current?.focus()
  }

  const filteredQuickReplies = useMemo(() => {
    const q = quickReplyFilter.toLowerCase()
    return quickReplies.filter(qr => qr.name.toLowerCase().includes(q)).slice(0, 8)
  }, [quickReplies, quickReplyFilter])

  // اسم الموظف اللي بعت كل رسالة outbound، عشان لو المحادثة اتنقلت بين موظفين نقدر نتراك مين قال إيه
  const agentsMap = useMemo(() => {
    const map = {}
    agents.forEach(a => { map[a.id] = a.name })
    return map
  }, [agents])

  const currentStatus = STATUS_OPTS.find(s => s.key === conv?.status) || STATUS_OPTS[0]
  const currentLifecycle = lifecycles.find(l => l.id === contact?.lifecycle_stage_id)
  const isWindowExpired = conv?.last_inbound_at
    ? (Date.now() - new Date(conv.last_inbound_at).getTime()) / 3600000 > (PLATFORM_WINDOW_HOURS[conv.platform] || MESSAGE_WINDOW_HOURS)
    : conv?.platform === 'whatsapp' // لسه ما كلمناش خالص على واتساب الرسمي — لازم قالب معتمد لأول رسالة
  const PlatformIcon = conv?.platform === 'instagram' ? Instagram : conv?.platform === 'whatsapp' ? Phone : conv?.platform === 'whatsapp_qr' ? QrCode : conv?.platform === 'tiktok' ? Music2 : conv?.platform === 'telegram' ? Send : conv?.platform === 'seha_app' ? Smartphone : Facebook
  // تيك توك بيقبل نص وصور بس في الـ Business Messaging API — لا فيديو ولا صوت ولا ملفات،
  // فبنخفي أزرار الحاجات دي بدل ما الموظف يبعتها ويكتشف إنها فشلت (أو الأسوأ: توصل كنص فيه اسم الملف)
  const isTiktok = conv?.platform === 'tiktok'
  // تطبيق صحة وعافية: ردود نصية فقط (تعاقدهم مابيقبلش مرفقات ولا صوت) — بنقفل زرار المرفقات والمايك
  const isSehaApp = conv?.platform === 'seha_app'

  // خريطة id → رسالة، عشان نقدر نعرض معاينة سريعة للرسالة الأصلية لما رسالة تانية ترد عليها
  const messagesById = useMemo(() => {
    const map = {}
    messages.forEach(m => { map[m.id] = m })
    return map
  }, [messages])

  // ─── دمج الرسائل وسجل التعيين في تايم لاين واحد ─────────────
  const timeline = useMemo(() => {
    const msgItems = messages
      .filter(m => !searchQuery || (m.content || '').toLowerCase().includes(searchQuery.toLowerCase()))
      .map(m => ({ ...m, _kind: 'message' }))
    const logItems = searchQuery ? [] : assignLogs.map(l => ({ ...l, _kind: 'assignment' }))
    const activityItems = searchQuery ? [] : activityLogs.map(l => ({ ...l, _kind: 'activity' }))
    return [...msgItems, ...logItems, ...activityItems].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  }, [messages, assignLogs, activityLogs, searchQuery])

  // كان بيتحسب من غير useMemo، يعني بيتعاد حساب تجميع الرسايل كلها بالتاريخ مع كل إعادة رسم للشاشة —
  // بما فيها كل ضغطة زرار وانت بتكتب رد. بيتحسب تاني بس لو الـ timeline نفسه اتغيّر فعلاً
  const groupedMessages = useMemo(() => timeline.reduce((groups, item) => {
    const date = formatDate(item.created_at)
    if (!groups[date]) groups[date] = []
    groups[date].push(item)
    return groups
  }, {}), [timeline])

  // الموظف العادي مايشوفش ولا يرد على محادثة معيّنة لموظف تاني (الأدمن ومن عنده "رؤية كل المحادثات" بس)
  const canSeeAll = agent?.role === 'admin' || !!agent?.can_see_all_conversations
  // محادثة الذكاء الاصطناعي بيردّ عليها: الموظف اللي الأدمن سمح له يشوفها (أو يستلمها) مش "غريبة" عليه
  const seesAiChats = !!(agent?.can_see_ai_chats || agent?.can_reply_ai_chats)
  const canTakeOverAi = canSeeAll || !conv?.assigned_agent_id || conv?.assigned_agent_id === agent?.id || !!agent?.can_reply_ai_chats
  const seesAiDms = !!(agent?.can_see_ai_comment_dms || agent?.can_reply_ai_comment_dms)
  const isForeign = !!conv && !canSeeAll && !!conv.assigned_agent_id && conv.assigned_agent_id !== agent?.id && !(conv.ai_active && seesAiChats) && !(conv.ai_comment_origin && seesAiDms)
  // محادثة معيّنة لزميل وأنا شايفها بس (بسماح من الأدمن) من غير صلاحية رد: نقفل مربع الكتابة بدل ما الرد يترفض من السيرفر
  const isSupervisor = agent?.role === 'supervisor'
  const viewOnlyForeign = isSupervisor || (!!conv && !canSeeAll && !!conv.assigned_agent_id && conv.assigned_agent_id !== agent?.id)
    && !(conv.ai_active && agent?.can_reply_ai_chats) && !(conv.ai_comment_origin && agent?.can_reply_ai_comment_dms)
  foreignRef.current = isForeign
  const [ownerName, setOwnerName] = useState('')
  const [requestingTransfer, setRequestingTransfer] = useState(false)
  useEffect(() => {
    const aid = conv?.assigned_agent_id
    if (!aid) { setOwnerName(''); return }
    let live = true
    supabase.from('agents').select('name, avatar_url').eq('id', aid).single().then(({ data }) => {
      if (!live || !data) return
      setOwnerName(data.name)
      setConv(prev => (prev && prev.assigned_agent_id === aid ? { ...prev, agentName: data.name, agentAvatarUrl: data.avatar_url } : prev))
    })
    return () => { live = false }
  }, [conv?.assigned_agent_id])

  const requestTransferForThisChat = async () => {
    setRequestingTransfer(true)
    try {
      const res = await apiFetch(`${API_URL}/notifications/transfer-request`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: id, from_agent_id: agent?.id })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('conversations.transfer.requestError'))
      toast.success(t('conversations.transfer.requestSent'))
    } catch (err) {
      toast.error(t('chat.toast.genericErrorPrefix', { message: err.message }))
    }
    setRequestingTransfer(false)
  }

  if (isForeign) {
    return (
      <div className="h-full flex flex-col bg-surface overflow-hidden">
        <div className="flex-shrink-0 flex items-center gap-3 px-4 pt-4 pb-3 bg-surface-2 border-b border-surface-3">
          <button onClick={() => navigate(-1)} className="text-fg-muted hover:text-fg"><BackArrow /></button>
          <p className="font-semibold text-sm text-fg truncate">{displayName(contact)}</p>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-surface-3 flex items-center justify-center"><User size={26} className="text-fg-muted" /></div>
          <p className="text-fg font-medium">{t('chat.foreign.title', { name: ownerName || '…' })}</p>
          <p className="text-sm text-fg-subtle max-w-xs">{t('chat.foreign.body')}</p>
          <button onClick={requestTransferForThisChat} disabled={requestingTransfer}
            className="px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-medium disabled:opacity-50">
            {t('chat.foreign.requestTransfer')}
          </button>
          <button onClick={() => navigate(-1)} className="text-sm text-fg-muted">{t('chat.foreign.back')}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-surface overflow-hidden">
      {/* Header */}
      <div className="sticky top-0 z-20 flex-shrink-0 flex flex-col gap-2 px-4 pt-4 pb-3 bg-surface-2 border-b border-surface-3">
        {/* الصف الأول: رجوع + صورة/اسم العميل + بحث + Lifecycle */}
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-fg-muted hover:text-fg flex-shrink-0">
            <BackArrow />
          </button>

          <div onClick={() => setShowSidebar(true)} className="flex items-center gap-2 flex-1 min-w-0 text-start cursor-pointer">
            {contact?.profile_pic ? (
              <img src={contact.profile_pic} className="w-9 h-9 rounded-full object-cover flex-shrink-0" alt="" loading="lazy"
                onError={e => e.target.style.display = 'none'} />
            ) : (
              <div className="w-9 h-9 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-fg-muted" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-semibold text-sm text-fg truncate">{displayName(contact)}</p>
                {contact?.is_blocked && (
                  <span className="flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-danger text-white flex-shrink-0">
                    <Ban size={9} /> {t('chat.header.blockedBadge')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <PlatformIcon size={11} className="text-fg-muted" />
                {!contact?.name && (
                  <span className="text-xs text-fg-muted truncate">{t('chat.header.addNamePrompt')}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button onClick={() => { setShowSearch(v => !v); setSearchQuery('') }}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${showSearch ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted hover:text-fg'}`}>
              <Search size={14} />
            </button>

            <div className="relative" onClick={e => e.stopPropagation()}>
              <button onClick={() => setShowLifecycle(v => !v)}
                className="flex items-center gap-1 text-[10px] font-medium px-1.5 py-1.5 rounded-full text-white max-w-[90px]"
                style={{ background: currentLifecycle?.color || '#64748B' }}>
                <span className="truncate">{currentLifecycle ? `${currentLifecycle.icon ? currentLifecycle.icon + ' ' : ''}${currentLifecycle.name}` : t('chat.common.noStage')}</span> <ChevronDown size={9} className="flex-shrink-0" />
              </button>
              {showLifecycle && (
                <div className="absolute end-0 top-full mt-1 bg-surface-2 border border-surface-3 rounded-xl shadow-xl z-50 min-w-[160px] overflow-hidden max-h-64 overflow-y-auto">
                  <button onClick={() => changeLifecycle(null)}
                    className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full flex-shrink-0 bg-slate-500" />
                    {t('chat.common.noStage')}
                  </button>
                  {lifecycles.map(l => (
                    <button key={l.id} onClick={() => changeLifecycle(l.id)}
                      className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: l.color }} />
                      {l.icon && `${l.icon} `}{l.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* الصف الثاني: تعيين الموظف + حالة المحادثة */}
        <div className="flex items-center gap-1.5">
          <div className="relative">
            <button onClick={() => { setShowAssign(!showAssign); setShowStatus(false) }}
              className="px-2.5 py-1.5 text-xs bg-surface-3 rounded-lg text-fg-muted hover:text-fg max-w-[140px] truncate">
              {conv?.agentName || t('chat.common.unassigned')}
            </button>
            {showAssign && (
              <div className="absolute start-0 top-full mt-1 bg-surface-2 border border-surface-3 rounded-xl shadow-xl z-50 min-w-[150px] overflow-hidden">
                {agents.map(ag => (
                  <button key={ag.id} onClick={() => assignAgent(ag.id)}
                    className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start">
                    <span className="relative flex-shrink-0">
                      <AgentAvatar agent={ag} size={18} />
                      <span className={`absolute -bottom-0.5 -end-0.5 w-2 h-2 rounded-full border border-surface-2 ${ag.status === 'busy' ? 'bg-follow' : ag.is_online ? 'bg-success' : 'bg-slate-500'}`} />
                    </span>
                    {ag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!conv?.ai_active && (
            <button onClick={assignToAi} title={t('chat.header.returnToAiTitle')}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-brand/10 text-brand rounded-lg hover:bg-brand/20 flex-shrink-0">
              <Bot size={12} /> AI
            </button>
          )}

          <div className="relative">
            <button onClick={() => { setShowStatus(!showStatus); setShowAssign(false) }}
              title={conv?.status === 'follow_up' && conv?.follow_up_at ? t('chat.header.followUpReturnsAt', { time: localeFormatDateTime(conv.follow_up_at, { dateStyle: 'medium', timeStyle: 'short' }) }) : undefined}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white ${currentStatus.color}`}>
              {t(currentStatus.labelKey)}
              {conv?.status === 'follow_up' && conv?.follow_up_at && (
                <span className="opacity-90">⏰ {localeFormatDateTime(conv.follow_up_at, { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'numeric' })}</span>
              )}
              <ChevronDown size={11} />
            </button>
            {showStatus && (
              <div className="absolute start-0 top-full mt-1 bg-surface-2 border border-surface-3 rounded-xl shadow-xl z-50 overflow-hidden">
                {STATUS_OPTS.map(s => (
                  <button key={s.key} onClick={() => changeStatus(s.key)}
                    className="flex items-center gap-2 w-full px-4 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap">
                    <span className={`w-2 h-2 rounded-full ${s.color}`} />
                    {t(s.labelKey)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showSearch && (
        <div className="flex-shrink-0 px-3 py-2 bg-surface-2 border-b border-surface-3">
          <div className="relative">
            <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input autoFocus value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('chat.search.placeholder')}
              className="w-full bg-surface-3 rounded-xl py-2 px-4 ps-9 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand" />
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-3"
        onClick={() => { setShowStatus(false); setShowAssign(false) }}>
        {hasMoreMessages && !searchQuery && (
          <div className="flex justify-center mb-3">
            <button onClick={loadOlderMessages} disabled={loadingOlder}
              className="text-xs text-brand font-medium px-3 py-1.5 rounded-full bg-surface-2 hover:bg-surface-3 transition-colors disabled:opacity-50">
              {loadingOlder ? t('chat.messages.loading') : t('chat.messages.loadOlder')}
            </button>
          </div>
        )}
        {!hasMoreMessages && !searchQuery && conv?.ad_referral && (
          <div className="flex justify-start mb-3">
            <div className="max-w-[85%] sm:max-w-sm bg-surface-2 border border-surface-3 rounded-2xl overflow-hidden">
              <p className="text-[11px] text-fg-subtle px-3 pt-2 flex items-center gap-1">
                <Megaphone size={11} /> {t('chat.messages.adReferral')}
              </p>
              {conv.ad_referral.image_url && (
                <img src={conv.ad_referral.image_url} alt="" className="w-full max-h-48 object-cover" />
              )}
              <div className="p-3 space-y-1">
                {conv.ad_referral.headline && <p className="text-sm text-fg font-medium">{conv.ad_referral.headline}</p>}
                {conv.ad_referral.body && <p className="text-xs text-fg-muted">{conv.ad_referral.body}</p>}
                {conv.ad_referral.source_url && (
                  <a href={conv.ad_referral.source_url} target="_blank" rel="noreferrer" className="text-[11px] text-brand hover:underline block truncate">
                    {conv.ad_referral.source_url}
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
        {Object.entries(groupedMessages).map(([date, items]) => (
          <div key={date}>
            <div className="flex items-center gap-2 my-3">
              <div className="flex-1 h-px bg-surface-3" />
              <span className="text-xs text-fg-subtle px-2">{date}</span>
              <div className="flex-1 h-px bg-surface-3" />
            </div>
            <div className="space-y-1">
              {items.map((item, i) => item._kind === 'assignment' ? (
                <AssignmentEvent key={item.id} log={item} />
              ) : item._kind === 'activity' ? (
                <ActivityEvent key={item.id} log={item} agentsMap={agentsMap} />
              ) : (
                <MessageBubble key={item.id} msg={item} prev={items[i - 1]?._kind === 'message' ? items[i - 1] : null}
                  onMediaClick={setLightbox} agentsMap={agentsMap}
                  repliedMsg={item.reply_to_message_id ? messagesById[item.reply_to_message_id] : null}
                  canReply={conv?.platform === 'whatsapp' && !item._temp}
                  onLongPress={() => setActionSheetMsg(item)}
                  onSwipeReply={() => startReply(item)}
                  translation={translations[item.id]} translating={translatingId === item.id} />
              ))}
            </div>
          </div>
        ))}
        {timeline.length === 0 && searchQuery && (
          <p className="text-center text-fg-subtle text-sm mt-8">{t('chat.search.noResults', { query: searchQuery })}</p>
        )}
        <div ref={messagesEndRef} className="h-2" />
      </div>

      {/* Input */}
      <div className="flex-shrink-0 px-3 py-3 bg-surface-2 border-t border-surface-3 relative">
        <div className={`flex items-center gap-1.5 mb-2 ${isSupervisor ? 'hidden' : ''}`}>
          <button onClick={() => setShowNoteBox(v => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${showNoteBox ? 'bg-follow text-white' : 'bg-surface-3 text-fg-muted hover:text-fg'}`}>
            <StickyNote size={13} /> {t('chat.composer.internalNoteButton')}
          </button>
          <button onClick={() => { setShowQuickReplies(v => !v); setQuickReplyFilter('') }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${showQuickReplies ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted hover:text-fg'}`}>
            <MessageSquareText size={13} /> {t('chat.composer.quickRepliesButton')}
          </button>
        </div>
        {showNoteBox && (
          <div className="mb-2 bg-follow/10 border border-follow/30 rounded-xl p-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-follow mb-1.5">
              <StickyNote size={12} /> {t('chat.composer.internalNoteHint')}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendNote() } }}
                placeholder={t('chat.composer.internalNotePlaceholder')}
                rows={2}
                autoFocus
                className="flex-1 bg-surface-3 rounded-lg px-3 py-2 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-follow resize-none"
              />
              <button onClick={sendNote} disabled={!noteText.trim() || sendingNote}
                className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-follow hover:brightness-110 text-white rounded-lg transition-colors disabled:opacity-40">
                {sendingNote
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Send size={14} />
                }
              </button>
            </div>
          </div>
        )}
        {showEmojiPicker && <EmojiPicker onPick={insertEmoji} />}
        {showQuickReplies && (
          <div className="absolute bottom-full inset-x-3 mb-1 bg-surface-2 border border-surface-3 rounded-xl shadow-xl z-50 max-h-64 overflow-hidden flex flex-col">
            <div className="p-2 border-b border-surface-3 flex-shrink-0">
              <div className="relative">
                <Search size={12} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
                <input autoFocus value={quickReplyFilter} onChange={e => setQuickReplyFilter(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Escape') setShowQuickReplies(false) }}
                  placeholder={t('chat.composer.quickReplySearchPlaceholder')}
                  className="w-full bg-surface-3 rounded-lg py-1.5 px-3 ps-7 text-xs text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand" />
              </div>
            </div>
            <div className="overflow-y-auto">
              {filteredQuickReplies.length > 0 ? filteredQuickReplies.map(qr => (
                <button key={qr.id} onClick={() => pickQuickReply(qr)}
                  className="flex flex-col items-start w-full px-3 py-2.5 hover:bg-surface-3 text-start border-b border-surface-3 last:border-0">
                  <span className="text-sm text-fg font-medium">/{qr.name}</span>
                  {qr.text && <span className="text-xs text-fg-muted truncate w-full">{qr.text}</span>}
                </button>
              )) : (
                <p className="text-xs text-fg-subtle text-center py-4">{t('chat.composer.noQuickReplies')}</p>
              )}
            </div>
            {agent?.role !== 'admin' && (
              <button onClick={() => { setShowQuickReplies(false); setShowRequestModal(true) }}
                className="flex items-center gap-1.5 justify-center w-full px-3 py-2 text-xs text-brand hover:bg-surface-3 border-t border-surface-3 flex-shrink-0">
                <Send size={11} /> {t('chat.composer.requestQuickReply')}
              </button>
            )}
          </div>
        )}

        {isRecording ? (
          <div className="flex items-center gap-2">
            <button onClick={() => stopRecording(false)}
              className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-danger hover:bg-surface-3 rounded-xl transition-colors">
              <Trash2 size={18} />
            </button>
            <div className="flex-1 flex items-center gap-2 bg-surface-3 rounded-xl px-4 py-2.5 text-sm text-fg">
              <span className="w-2 h-2 rounded-full bg-danger pulse-dot" />
              {t('chat.composer.recording')} {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:{String(recordSeconds % 60).padStart(2, '0')}
            </div>
            <button onClick={() => stopRecording(true)}
              className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-brand hover:bg-brand-dark text-white rounded-xl transition-colors">
              <Send size={16} />
            </button>
          </div>
        ) : !channelActive ? (
          <div className="flex items-center gap-2.5 bg-danger/10 rounded-xl px-4 py-3 text-sm text-danger">
            <Ban size={18} className="flex-shrink-0" />
            <span>{t('chat.composer.channelDisconnected', { platform: t(PLATFORM_LABEL_KEYS[conv?.platform] || 'chat.platformLabels.facebook') })}</span>
          </div>
        ) : viewOnlyForeign ? (
          <div className="flex items-center gap-2.5 bg-surface-3 rounded-xl px-4 py-3 text-sm text-fg-muted">
            <Eye size={18} className="flex-shrink-0" />
            <span>{isSupervisor ? 'حساب مشرف: عرض فقط — مينفعش ترد أو تعدّل في المحادثة' : t('chat.composer.viewOnlyNotice', { name: ownerName || '…' })}</span>
          </div>
        ) : contact?.is_blocked ? (
          <div className="flex items-center gap-2.5 bg-danger/10 rounded-xl px-4 py-3 text-sm text-danger">
            <Ban size={18} className="flex-shrink-0" />
            <span>{t('chat.composer.contactBlocked')}</span>
          </div>
        ) : conv?.ai_active ? (
          <div className="flex items-center gap-2.5 bg-brand/10 rounded-xl px-4 py-3 text-sm text-fg">
            <Bot size={18} className="flex-shrink-0 text-brand" />
            <span className="flex-1">{t('chat.composer.aiRespondingNotice')}</span>
            {canTakeOverAi ? (
              <button onClick={takeOverFromAi}
                className="flex-shrink-0 px-3 py-1.5 bg-brand rounded-lg text-xs text-white font-medium hover:brightness-110">
                {t('chat.composer.takeOverButton')}
              </button>
            ) : (
              <span className="flex-shrink-0 text-[11px] text-fg-subtle">{t('chat.composer.aiViewOnly')}</span>
            )}
          </div>
        ) : isWindowExpired ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5 bg-surface-3 rounded-xl px-4 py-3 text-sm text-fg-muted">
              <Clock size={18} className="flex-shrink-0 text-follow" />
              <span>{t(WINDOW_EXPIRED_KEYS[conv?.platform] || WINDOW_EXPIRED_KEYS.facebook)}</span>
            </div>
            {/* الواتساب هو الوحيد اللي عنده قوالب معتمدة تشتغل بعد انتهاء النافذة */}
            {conv?.platform === 'whatsapp' && (
              <button onClick={() => setShowTemplates(true)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold bg-brand text-white hover:bg-brand-dark transition-colors">
                <FileText size={15} /> {t('chat.composer.sendApprovedTemplate')}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {replyingTo && (
              <div className="flex items-center gap-2 bg-surface-3 rounded-xl px-3 py-2 border-s-2 border-brand">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-brand-light">
                    {replyingTo.direction === 'outbound' ? t('chat.common.you') : displayName(contact)}
                  </p>
                  <p className="text-xs text-fg-muted truncate">
                    {replyingTo.content_type === 'text' ? replyingTo.content : `📎 ${replyingTo.content || t('chat.common.file')}`}
                  </p>
                </div>
                <button onClick={() => setReplyingTo(null)} className="text-fg-muted hover:text-danger flex-shrink-0">
                  <X size={16} />
                </button>
              </div>
            )}
            {pendingFile && (
              <div className="flex items-center gap-2 bg-surface-3 rounded-xl px-3 py-2">
                {pendingFile.type === 'image' ? (
                  <img src={pendingFile.previewUrl} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" alt="" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-surface-2 flex items-center justify-center flex-shrink-0 text-lg">
                    {pendingFile.type === 'video' ? '🎥' : pendingFile.type === 'audio' ? '🎵' : '📎'}
                  </div>
                )}
                <span className="flex-1 text-xs text-fg-muted truncate">{pendingFile.name}</span>
                <button onClick={removePendingFile} className="text-fg-muted hover:text-danger flex-shrink-0">
                  <X size={16} />
                </button>
              </div>
            )}
            {/* العميل ده كلّم من أكتر من رقم واتساب — اختار ترد من أنهي رقم منهم (لسه في نافذة الـ٢٤ ساعة) */}
            {(conv?.platform === 'whatsapp' || conv?.platform === 'whatsapp_qr') && connectedChannels.filter(c => Date.now() - new Date(c.last_inbound_at).getTime() < 24 * 3600 * 1000).length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                <span className="text-[11px] text-fg-subtle flex-shrink-0">{t('chat.composer.replyFrom')}</span>
                {connectedChannels
                  .filter(c => Date.now() - new Date(c.last_inbound_at).getTime() < 24 * 3600 * 1000)
                  .map(c => (
                    <button key={c.channel_id} onClick={() => setSelectedChannelId(c.channel_id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap flex-shrink-0 ${selectedChannelId === c.channel_id ? 'bg-brand text-white' : 'bg-surface-3 text-fg-muted'}`}>
                      {c.channels?.custom_name || c.channels?.display_name || t('chat.common.number')}
                    </button>
                  ))}
              </div>
            )}
            {Object.keys(typingUsers).length > 0 && (
              <p className="text-[11px] text-brand px-1 animate-pulse">
                {t('chat.composer.typingIndicator', { names: Object.keys(typingUsers).join('، '), count: Object.keys(typingUsers).length })}
              </p>
            )}
            <div className="flex items-end gap-2">
              <input type="file" ref={fileInputRef} onChange={handleFile} className="hidden"
                accept={isTiktok ? 'image/*' : 'image/*,video/*,audio/*,.pdf,.doc,.docx'} />
              <div className="relative flex-shrink-0">
                <button onClick={() => setShowAttachMenu(v => !v)}
                  disabled={isSehaApp}
                  title={isSehaApp ? t('chat.composer.sehaTextOnlyTitle') : isTiktok ? t('chat.composer.tiktokImagesOnlyTitle') : undefined}
                  className="w-10 h-10 flex items-center justify-center text-fg-muted hover:text-fg rounded-xl hover:bg-surface-3 transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                  <Paperclip size={18} />
                </button>
                {showAttachMenu && (
                  <div className="absolute bottom-full start-0 mb-1 bg-surface-2 border border-surface-3 rounded-xl shadow-xl z-50 min-w-[160px] overflow-hidden">
                    <button onClick={openLibrary}
                      className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap">
                      <FolderOpen size={14} className="text-fg-muted" /> {t('chat.composer.fromLibrary')}
                    </button>
                    <button onClick={() => { setShowAttachMenu(false); fileInputRef.current?.click() }}
                      className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap">
                      <Paperclip size={14} className="text-fg-muted" /> {t('chat.composer.fromDevice')}
                    </button>
                    {/* القوالب مفيدة جوه الـ٢٤ ساعة كمان (تذكير بموعد مثلاً)، مش بس لما النافذة تقفل */}
                    {conv?.platform === 'whatsapp' && (
                      <button onClick={() => { setShowAttachMenu(false); setShowTemplates(true) }}
                        className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-surface-3 text-sm text-start whitespace-nowrap border-t border-surface-3">
                        <FileText size={14} className="text-fg-muted" /> {t('chat.composer.approvedTemplateMenuItem')}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button onClick={() => setShowEmojiPicker(v => !v)}
                className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl transition-colors ${showEmojiPicker ? 'bg-brand text-white' : 'text-fg-muted hover:text-fg hover:bg-surface-3'}`}>
                <Smile size={18} />
              </button>
              <button onClick={suggestReply} disabled={suggesting} title={t('chat.composer.suggestReplyTitle')}
                className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl text-fg-muted hover:text-brand hover:bg-surface-3 transition-colors disabled:opacity-40">
                {suggesting ? <div className="w-4 h-4 border-2 border-brand border-t-transparent rounded-full animate-spin" /> : <Wand2 size={18} />}
              </button>
              <textarea
                ref={textareaRef}
                value={text}
                onChange={e => onTextChange(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setShowQuickReplies(false) }}
                onFocus={() => {
                  // بنكرر السكرول بعد شوية كمان، عشان أنيميشن فتح الكيبورد بياخد وقت أطول من الـ٣٠ مللي
                  // ثانية العادية، فلو سكرولنا مرة واحدة بس هيبقى قبل ما الكيبورد يخلص يفتح فعلياً
                  scrollToBottom()
                  setTimeout(scrollToBottom, 350)
                }}
                placeholder={t('chat.composer.placeholder')}
                rows={1}
                className="flex-1 bg-surface-3 rounded-xl px-4 py-2.5 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand resize-none overflow-y-auto min-h-[42px]"
                style={{ maxHeight: '104px' }}
              />
              {text.trim() || pendingFile ? (
                <button onClick={sendMessage} disabled={sending}
                  className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-brand hover:bg-brand-dark text-white rounded-xl transition-colors disabled:opacity-40">
                  {sending
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Send size={16} />
                  }
                </button>
              ) : isTiktok || isSehaApp ? (
                // تيك توك وتطبيق صحة وعافية مابيدعموش رسايل صوتية خالص — بنخفي الزرار بدل ما الموظف يسجل ويكتشف إنها فشلت
                null
              ) : (
                <button onClick={startRecording}
                  className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-fg-muted hover:text-fg rounded-xl hover:bg-surface-3 transition-colors">
                  <Mic size={18} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {showSidebar && (
        <ContactSidebar contact={contact} conv={conv} channelLabel={channelLabel}
          onClose={() => setShowSidebar(false)} onUpdate={setContact}
          onDeleted={() => navigate('/')} />
      )}

      {lightbox && <Lightbox item={lightbox} onClose={() => setLightbox(null)} />}

      {bookingPrompt && contact && (
        <BookingPackageModal contact={contact} stageName={lifecycles.find(l => l.id === bookingPrompt.stageId)?.name || ''}
          onClose={() => setBookingPrompt(null)} onDone={onBookingDone} />
      )}

      {showTemplates && (
        <SendTemplateModal
          conversationId={id}
          channelId={selectedChannelId || conv?.channel_id}
          agentId={agent?.id}
          onClose={() => setShowTemplates(false)}
          onSent={() => { setShowTemplates(false); fetchMessages() }}
        />
      )}

      {showLibraryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setShowLibraryModal(false)}>
          <div className="w-full max-w-md h-[70vh] bg-surface-2 rounded-2xl shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-surface-3 flex-shrink-0">
              <div className="flex items-center gap-2">
                <FolderOpen size={16} className="text-brand" />
                <span className="font-semibold text-fg text-sm">{t('chat.library.title')}</span>
              </div>
              <button onClick={() => setShowLibraryModal(false)} className="text-fg-muted hover:text-fg"><X size={18} /></button>
            </div>
            <div className="p-3 border-b border-surface-3 flex-shrink-0">
              <div className="relative">
                <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
                <input autoFocus value={librarySearch} onChange={e => setLibrarySearch(e.target.value)}
                  placeholder={t('chat.library.searchPlaceholder')}
                  className="w-full bg-surface-3 rounded-xl py-2 px-4 ps-9 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 gap-2 content-start">
              {filteredLibraryItems.map(item => (
                <button key={item.id} onClick={() => pickFromLibrary(item)}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-surface-3 transition-colors">
                  {item.file_type === 'image' ? (
                    <img src={item.file_url} loading="lazy" className="w-full aspect-square rounded-lg object-cover bg-surface-3" alt="" />
                  ) : (
                    <div className="w-full aspect-square rounded-lg bg-surface-3 flex items-center justify-center text-2xl">
                      {item.file_type === 'video' ? '🎥' : '📎'}
                    </div>
                  )}
                  <span className="text-xs text-fg-muted truncate w-full text-center">{item.name}</span>
                </button>
              ))}
              {filteredLibraryItems.length === 0 && (
                <p className="col-span-3 text-center text-fg-subtle text-sm py-8">
                  {t('chat.library.empty')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {showRequestModal && (
        <RequestAdminModal type="quick_reply" onClose={() => setShowRequestModal(false)} />
      )}

      {actionSheetMsg && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60" onClick={() => setActionSheetMsg(null)}>
          <div className="w-full sm:max-w-xs bg-surface-2 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} onClick={e => e.stopPropagation()}>
            <button onClick={() => { copyMessage(actionSheetMsg); setActionSheetMsg(null) }}
              className="flex items-center gap-3 w-full px-4 py-3.5 hover:bg-surface-3 text-sm text-fg text-start">
              <Copy size={16} className="text-fg-muted" /> {t('chat.actionSheet.copy')}
            </button>
            {conv?.platform === 'whatsapp' && (
              <button onClick={() => startReply(actionSheetMsg)}
                className="flex items-center gap-3 w-full px-4 py-3.5 hover:bg-surface-3 text-sm text-fg text-start border-t border-surface-3">
                <Reply size={16} className="text-fg-muted" /> {t('chat.actionSheet.reply')}
              </button>
            )}
            {actionSheetMsg.content && ['text', undefined, null].includes(actionSheetMsg.content_type) && (
              <>
                {['egyptian', 'msa', 'english'].map(target => (
                  <button key={target} onClick={() => translateMessage(actionSheetMsg, target)}
                    className="flex items-center gap-3 w-full px-4 py-3.5 hover:bg-surface-3 text-sm text-fg text-start border-t border-surface-3">
                    <Languages size={16} className="text-fg-muted" /> {t(`chat.translation.to.${target}`)}
                  </button>
                ))}
                {translations[actionSheetMsg.id] && (
                  <button onClick={() => { setTranslations(prev => { const n = { ...prev }; delete n[actionSheetMsg.id]; return n }); setActionSheetMsg(null) }}
                    className="flex items-center gap-3 w-full px-4 py-3.5 hover:bg-surface-3 text-sm text-fg-muted text-start border-t border-surface-3">
                    <X size={16} /> {t('chat.translation.hide')}
                  </button>
                )}
              </>
            )}
            <button onClick={() => setActionSheetMsg(null)}
              className="flex items-center justify-center w-full px-4 py-3.5 text-sm text-fg-muted border-t border-surface-3">
              {t('chat.common.cancel')}
            </button>
          </div>
        </div>
      )}

      {showFollowUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => !savingFollowUp && setShowFollowUpModal(false)}>
          <div className="w-full max-w-sm bg-surface-2 rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 px-4 py-3.5 border-b border-surface-3">
              <Clock size={16} className="text-follow" />
              <span className="font-semibold text-fg text-sm">{t('chat.followUpModal.title')}</span>
            </div>
            <div className="p-4 space-y-3.5">
              <div>
                <label className="block text-xs text-fg-muted mb-1">{t('chat.followUpModal.reopenLabel')}</label>
                <input type="datetime-local" value={followUpDateTime} onChange={e => setFollowUpDateTime(e.target.value)}
                  min={defaultFollowUpDateTime()}
                  className="w-full bg-surface-3 rounded-xl px-3 py-2.5 text-sm text-fg focus:outline-none focus:ring-1 focus:ring-brand" />
              </div>
              <div>
                <label className="block text-xs text-fg-muted mb-1">{t('chat.followUpModal.noteLabel')}</label>
                <textarea value={followUpNote} onChange={e => setFollowUpNote(e.target.value)}
                  placeholder={t('chat.followUpModal.notePlaceholder')}
                  rows={3}
                  className="w-full bg-surface-3 rounded-xl px-3 py-2.5 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand resize-none" />
              </div>
            </div>
            <div className="flex items-center gap-2 p-4 border-t border-surface-3">
              <button onClick={() => setShowFollowUpModal(false)} disabled={savingFollowUp}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-surface-3 text-fg-muted hover:text-fg transition-colors disabled:opacity-50">
                {t('chat.common.cancel')}
              </button>
              <button onClick={confirmFollowUp} disabled={savingFollowUp}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-follow text-white hover:brightness-110 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {savingFollowUp ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : t('chat.followUpModal.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// تعليق الصورة/الفيديو (الكلام اللي اتبعت مع الملف في نفس الرسالة، زي رد مسار أو تعليق عميل). الملفات
// اللي بيرفعها الموظف من الشات بتتخزن باسمها في content (صورة.jpg) فبنخفي ده عشان اسم الملف مايظهرش
// كأنه تعليق
const FILENAME_RE = /^\S+\.(jpe?g|png|gif|webp|heic|bmp|mp4|mov|3gp|avi|mkv|webm)$/i
const PLACEHOLDERS = new Set(['ملف', 'file', 'File'])
function captionOf(msg) {
  const c = (msg.content || '').trim()
  return c && !FILENAME_RE.test(c) && !PLACEHOLDERS.has(c) ? c : ''
}

function AssignmentEvent({ log }) {
  const { t } = useTranslation()
  const toName = log.assigned_to_agent?.name || t('chat.common.unassigned')
  const byName = log.assigned_by_agent?.name
  return (
    <div className="flex justify-center my-2">
      <span className="flex items-center gap-1.5 text-xs text-fg-muted bg-surface-2 px-3 py-1.5 rounded-full">
        <UserCog size={11} />
        {byName
          ? <>{t('chat.timeline.assignedManualPrefix')} <b className="text-fg">{toName}</b> {t('chat.timeline.assignedManualBy')} <b className="text-fg">{byName}</b></>
          : <>{t('chat.timeline.autoAssignedPrefix')} <b className="text-fg">{toName}</b></>}
        <span className="text-fg-subtle">· {formatTime(log.created_at)}</span>
      </span>
    </div>
  )
}

function ActivityEvent({ log, agentsMap }) {
  const { t } = useTranslation()
  const agentName = agentsMap?.[log.agent_id] || t('chat.common.agentFallback')
  return (
    <div className="flex justify-center my-2">
      <span className="flex items-center gap-1.5 text-xs text-fg-muted bg-surface-2 px-3 py-1.5 rounded-full text-center">
        <b className="text-fg">{agentName}</b> {log.description}
        <span className="text-fg-subtle">· {formatTime(log.created_at)}</span>
      </span>
    </div>
  )
}

// المسافة اللي لازم تتسحب لحد ما نعتبرها "سحب لتفعيل الرد" فعلي، مش مجرد لمسة عرضية
const SWIPE_REPLY_THRESHOLD = 56

function MessageBubble({ msg, prev, onMediaClick, agentsMap, repliedMsg, canReply, onLongPress, onSwipeReply, translation, translating }) {
  const { t } = useTranslation()
  const [dragX, setDragX] = useState(0)
  const dragInfo = useRef({ startX: 0, startY: 0, dragging: false, longPressTimer: null, longPressFired: false })

  const clearLongPress = () => {
    if (dragInfo.current.longPressTimer) clearTimeout(dragInfo.current.longPressTimer)
    dragInfo.current.longPressTimer = null
  }

  const handlePointerDown = (e) => {
    if (msg.content_type === 'note') return
    const point = e.touches ? e.touches[0] : e
    dragInfo.current.startX = point.clientX
    dragInfo.current.startY = point.clientY
    dragInfo.current.dragging = false
    dragInfo.current.longPressFired = false
    clearLongPress()
    dragInfo.current.longPressTimer = setTimeout(() => {
      dragInfo.current.longPressFired = true
      setDragX(0)
      onLongPress?.()
    }, 450)
  }

  const handlePointerMove = (e) => {
    if (!dragInfo.current.longPressTimer && !dragInfo.current.dragging) return
    const point = e.touches ? e.touches[0] : e
    const dx = point.clientX - dragInfo.current.startX
    const dy = point.clientY - dragInfo.current.startY

    if (!dragInfo.current.dragging) {
      // حركة عمودية أوضح من الأفقي = سكرول عادي، سيبها تمشي عادي وألغي أي حاجة تانية
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        clearLongPress()
        return
      }
      if (Math.abs(dx) > 8) {
        dragInfo.current.dragging = true
        clearLongPress()
      }
    }

    if (dragInfo.current.dragging && canReply) {
      setDragX(Math.max(0, Math.min(dx, SWIPE_REPLY_THRESHOLD + 20)))
    }
  }

  const handlePointerUp = () => {
    clearLongPress()
    if (dragInfo.current.dragging && canReply && dragX >= SWIPE_REPLY_THRESHOLD) {
      onSwipeReply?.()
    }
    dragInfo.current.dragging = false
    setDragX(0)
  }

  // ملاحظة داخلية — بتتحط جوه المحادثة زي أي رسالة بالترتيب الزمني بالظبط، بس بشكل مميز
  // (لون مختلف، من غير محاذاة يمين/شمال) عشان الموظفين يفرقوها فورًا من رسالة حقيقية للعميل
  if (msg.content_type === 'note') {
    const authorName = agentsMap?.[msg.sent_by_agent_id] || t('chat.common.agentFallback')
    return (
      <div className="flex justify-center mb-2 px-2">
        <div className="max-w-[90%] w-full bg-follow/15 border border-follow/30 rounded-xl px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-follow mb-1">
            <StickyNote size={11} /> {authorName} · {t('chat.note.badge')}
            <span className="text-fg-subtle font-normal ms-auto">{formatTime(msg.created_at)}</span>
          </div>
          <LinkifiedText text={msg.content} className="block text-sm text-fg whitespace-pre-wrap break-words" />
        </div>
      </div>
    )
  }

  const isOut = msg.direction === 'outbound'
  const isTemp = msg._temp

  // اسم الموظف اللي بعت الرسالة دي — بيظهر لما يتغيّر عن اللي قبله عشان نتراك لو المحادثة اتنقلت بين موظفين
  const senderName = isOut ? agentsMap?.[msg.sent_by_agent_id] : null
  const showSender = senderName && (!prev || prev.sent_by_agent_id !== msg.sent_by_agent_id)

  return (
    <div className={`flex flex-col mb-1 ${isOut ? 'items-end' : 'items-start'}`}>
      {showSender && !isTemp && (
        <span className="flex items-center gap-1 text-[11px] text-brand-light mb-0.5 px-1">
          <User size={10} /> {senderName}
        </span>
      )}
      <div className="relative max-w-[78%]"
        style={{ transform: dragX ? `translateX(${dragX}px)` : undefined, transition: dragX ? 'none' : 'transform 0.15s' }}
        onTouchStart={handlePointerDown} onTouchMove={handlePointerMove} onTouchEnd={handlePointerUp}
        onMouseDown={handlePointerDown} onMouseMove={handlePointerMove} onMouseUp={handlePointerUp} onMouseLeave={handlePointerUp}
        onContextMenu={e => { e.preventDefault(); onLongPress?.() }}>
        {dragX > 0 && (
          <div className="absolute top-1/2 -translate-y-1/2 text-brand" style={{ right: '100%', marginRight: 6 }}>
            <Reply size={16} className={dragX >= SWIPE_REPLY_THRESHOLD ? 'opacity-100' : 'opacity-40'} />
          </div>
        )}
        <div className={`px-3.5 py-2.5 text-sm transition-opacity select-none
          ${isOut ? 'msg-out text-white' : 'msg-in text-fg'}
          ${isTemp ? 'opacity-50' : 'opacity-100 slide-in'}`}>
          {repliedMsg && (
            <div className={`mb-1.5 ps-2 border-s-2 rounded-sm ${isOut ? 'border-white/50' : 'border-brand'} bg-black/10`}>
              <p className={`text-xs font-medium ${isOut ? 'text-white/90' : 'text-brand-light'} truncate px-1.5 pt-1`}>
                {repliedMsg.direction === 'outbound' ? t('chat.common.you') : t('chat.common.customer')}
              </p>
              <p className={`text-xs truncate px-1.5 pb-1 ${isOut ? 'text-white/70' : 'text-fg-muted'}`}>
                {repliedMsg.content_type === 'text' ? repliedMsg.content : `📎 ${repliedMsg.content || t('chat.common.file')}`}
              </p>
            </div>
          )}
          {msg.content_type === 'image' && msg.media_url ? (
            <>
              <img src={msg.media_url} alt="" loading="lazy" onClick={() => onMediaClick({ type: 'image', url: msg.media_url })}
                className="rounded-lg max-w-full max-h-48 object-cover cursor-pointer" />
              {captionOf(msg) && <LinkifiedText text={captionOf(msg)} className="whitespace-pre-wrap break-words mt-1.5" />}
            </>
          ) : msg.content_type === 'sticker' && msg.media_url ? (
            <img src={msg.media_url} alt="" loading="lazy" onClick={() => onMediaClick({ type: 'image', url: msg.media_url })}
              className="max-w-[100px] max-h-[100px] object-contain cursor-pointer" />
          ) : msg.content_type === 'video' && msg.media_url ? (
            <>
              <video src={msg.media_url} controls preload="none" onClick={e => { e.preventDefault(); onMediaClick({ type: 'video', url: msg.media_url }) }}
                className="rounded-lg max-w-full max-h-48 cursor-pointer" />
              {captionOf(msg) && <LinkifiedText text={captionOf(msg)} className="whitespace-pre-wrap break-words mt-1.5" />}
            </>
          ) : msg.content_type === 'audio' && msg.media_url ? (
            <audio src={msg.media_url} controls className="max-w-full" style={{ height: 36 }} />
          ) : msg.content_type === 'file' && msg.media_url ? (
            <a href={msg.media_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-brand-light underline">
              📎 {msg.content}
            </a>
          ) : (
            <LinkifiedText text={msg.content} className="whitespace-pre-wrap break-words" />
          )}
          {/* ترجمة طلبها الموظف — للموظفين بس، مش بتتبعت للعميل */}
          {translating && (
            <span className="flex items-center gap-1.5 mt-1.5 pt-1.5 border-t border-white/15 text-[11px] opacity-70">
              <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" /> {t('chat.translation.loading')}
            </span>
          )}
          {translation && (
            <div className="mt-1.5 pt-1.5 border-t border-white/20">
              <span className="flex items-center gap-1 text-[10px] opacity-70 mb-0.5"><Languages size={10} /> {t(`chat.translation.label.${translation.target}`)}</span>
              <LinkifiedText text={translation.text} className="whitespace-pre-wrap break-words text-[13px]" />
            </div>
          )}
          {/* القالب بيتخزن كنص عادي، فمن غير العلامة دي مافيش أي فرق ظاهر بينه وبين رسالة مكتوبة */}
          {msg.template_name && (
            <span className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-white/15 text-[10px] opacity-70">
              <FileText size={10} /> {t('chat.bubble.templateLabel', { name: msg.template_name })}
            </span>
          )}
        </div>
        {msg.reaction_emoji && (
          <span className={`absolute -bottom-2.5 bg-surface-2 border border-surface-3 rounded-full px-1 text-xs shadow ${isOut ? 'end-1' : 'start-1'}`}>
            {msg.reaction_emoji}
          </span>
        )}
      </div>
      {/* وقت كل رسالة (بالدقيقة) تحت فقاعتها — مش وقت واحد لكل مجموعة رسايل — عشان الأدمن يقدر
          يحسب الموظف اتأخر قد إيه بين رسالة العميل وردّه. الفشل لازم يبان بوضوح: الموظف محتاج يعرف
          إن الرسالة موصلتش عشان يتصرف، مش يفتكرها وصلت لأن شكلها زي أي رسالة مبعوتة */}
      <span className={`text-[11px] mt-0.5 px-1 flex items-center gap-1 ${
        isOut && msg.status === 'failed' ? 'text-danger' : isOut && msg.status === 'read' ? 'text-brand' : 'text-fg-subtle'}`}>
        {isTemp ? <span className="animate-pulse">...</span> : (
          <>
            <span>{formatTime(msg.created_at)}</span>
            {isOut && (msg.status === 'failed'
              ? <><Ban size={11} className="inline shrink-0" /> <span>{t('chat.bubble.sendFailedStatus')}{msg.status_reason ? `: ${msg.status_reason}` : ''}</span></>
              : msg.status === 'delivered' || msg.status === 'read' ? <CheckCheck size={12} className="inline" />
              : <Check size={12} className="inline" />)}
          </>
        )}
      </span>
    </div>
  )
}

// إرسال قالب واتساب معتمد — بيظهر بس لما تعدي نافذة الـ٢٤ ساعة، لأنه الطريقة الوحيدة المسموحة ساعتها.
// بنعرض القوالب المعتمدة بس (اللي لسه تحت المراجعة أو مرفوضة ميتا هترفض إرسالها)
function SendTemplateModal({ conversationId, channelId, agentId, onClose, onSent }) {
  const toast = useToast()
  const { t } = useTranslation()
  const [numbers, setNumbers] = useState([])
  const [activeChannelId, setActiveChannelId] = useState(channelId || null)
  const [templates, setTemplates] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [params, setParams] = useState([])
  const [sending, setSending] = useState(false)
  // القالب اللي هيدره صورة/فيديو/ملف محتاج ملف فعلي يتبعت معاه في كل رسالة (العيّنة وقت إنشاء
  // القالب كانت للمراجعة بس عند ميتا) — الملف إما من الجهاز (بيترفع هنا زي أي مرفق عادي) أو من
  // مكتبة ملفات الردود السريعة الموجودة بالفعل (رابط جاهز، من غير رفع تاني)
  // headerFile: { source: 'device', file: File } | { source: 'library', url, name }
  const [headerFile, setHeaderFile] = useState(null)
  const [headerUploading, setHeaderUploading] = useState(false)
  const [showHeaderLibrary, setShowHeaderLibrary] = useState(false)
  const [libraryItems, setLibraryItems] = useState(null) // null = لسه محملتش

  // القوالب بتتعمل على مستوى كل رقم لوحده، فالموظف لازم يقدر يختار الرقم اللي هيبعت منه —
  // مش بس رقم المحادثة الحالي. بنجيب كل أرقام الواتساب النشطة مش اللي كلّمت العميل بس
  useEffect(() => {
    apiFetch(`${API_URL}/channels`)
      .then(r => r.json())
      .then(d => {
        const wa = (d.channels || []).filter(c => c.platform === 'whatsapp' && c.status === 'active')
        setNumbers(wa)
        if (!activeChannelId && wa.length) setActiveChannelId(wa[0].id)
      })
      .catch(() => { /* لو فشلت، هنكمل برقم المحادثة الحالي */ })
  }, [])

  useEffect(() => {
    if (!activeChannelId) { setError(t('chat.toast.noWhatsappNumber')); return }
    setTemplates(null)
    setSelected(null)
    setParams([])
    setError('')
    apiFetch(`${API_URL}/channels/${activeChannelId}/templates`)
      .then(r => r.json())
      .then(d => {
        if (d.error) throw new Error(d.error)
        setTemplates((d.templates || []).filter(t => t.status === 'APPROVED'))
      })
      .catch(err => setError(err.message))
  }, [activeChannelId])

  const bodyOf = (tpl) => tpl?.components?.find(c => c.type === 'BODY')?.text || ''
  const headerOf = (tpl) => tpl?.components?.find(c => c.type === 'HEADER')
  const varCount = selected ? (bodyOf(selected).match(/\{\{\d+\}\}/g) || []).length : 0
  const headerFormat = selected ? headerOf(selected)?.format : null
  const needsHeaderFile = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat)
  const headerAccept = headerFormat === 'IMAGE' ? 'image/*' : headerFormat === 'VIDEO' ? 'video/*' : '.pdf,.doc,.docx,.xls,.xlsx'
  // نوع الميديا في مكتبة الردود السريعة مختلف تسميته عن شكل الهيدر عند ميتا
  const LIBRARY_TYPE_FOR_HEADER = { IMAGE: 'image', VIDEO: 'video', DOCUMENT: 'file' }
  const filteredLibraryItems = (libraryItems || []).filter(i => i.file_type === LIBRARY_TYPE_FOR_HEADER[headerFormat])
  // معاينة حية بنفس منطق السيرفر — الموظف يشوف الرسالة النهائية قبل ما يبعتها
  const preview = selected ? bodyOf(selected).replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] || `{{${n}}}`) : ''

  const openHeaderLibrary = async () => {
    setShowHeaderLibrary(true)
    if (libraryItems === null) {
      const { data } = await supabase.from('quick_replies').select('id, name, file_url, file_type')
        .not('file_url', 'is', null).order('name')
      setLibraryItems(data || [])
    }
  }

  const send = async () => {
    if (varCount > 0 && params.filter(p => p?.trim()).length < varCount) {
      toast.error(t('chat.toast.fillVariablesFirst'))
      return
    }
    if (needsHeaderFile && !headerFile) {
      toast.error(t('chat.template.headerFileRequired'))
      return
    }
    setSending(true)
    try {
      let headerMediaUrl = null, headerMediaFilename = null
      if (needsHeaderFile && headerFile?.source === 'library') {
        headerMediaUrl = headerFile.url
        // اسم عنصر المكتبة (زي "قواعد المتابعة والإرشادات") من غير امتداد — بنستنتج الامتداد من
        // رابط الملف نفسه ونضيفه، عشان العميل يشوف اسم واضح بدل "Untitled" مش امتداد الرابط الخام
        const ext = headerFile.url.split('?')[0].split('.').pop()?.toLowerCase()
        const hasExt = ext && ext.length <= 5 && headerFile.name.toLowerCase().endsWith(`.${ext}`)
        headerMediaFilename = hasExt ? headerFile.name : `${headerFile.name}${ext ? `.${ext}` : ''}`
      } else if (needsHeaderFile && headerFile?.source === 'device') {
        setHeaderUploading(true)
        const safeName = headerFile.file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
        const path = `media/${conversationId}/${Date.now()}_${safeName}`
        const { error: upErr } = await supabase.storage.from('inbox-media').upload(path, headerFile.file)
        setHeaderUploading(false)
        if (upErr) throw upErr
        const { data: urlData } = supabase.storage.from('inbox-media').getPublicUrl(path)
        headerMediaUrl = urlData.publicUrl
        headerMediaFilename = headerFile.file.name
      }
      const res = await apiFetch(`${API_URL}/reply-template`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId, template_name: selected.name,
          language: selected.language, parameters: params.slice(0, varCount),
          agent_id: agentId, channel_id: activeChannelId,
          header_media_url: headerMediaUrl || undefined,
          header_media_filename: headerMediaFilename || undefined
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('chat.toast.templateSendFailed'))
      toast.success(t('chat.toast.templateSent'))
      onSent()
    } catch (err) {
      toast.error(t('chat.toast.genericErrorPrefix', { message: err.message }))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/60" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}
        className="bg-surface-2 rounded-t-2xl lg:rounded-2xl w-full lg:w-[420px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-3 sticky top-0 bg-surface-2">
          <p className="text-sm font-semibold text-fg">{selected ? selected.name : t('chat.template.chooseTitle')}</p>
          <button onClick={selected ? () => { setSelected(null); setParams([]); setHeaderFile(null) } : onClose}
            className="w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg rounded-lg hover:bg-surface-3">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {numbers.length > 1 && !selected && (
            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">{t('chat.template.sendFromNumber')}</label>
              <select value={activeChannelId || ''} onChange={e => setActiveChannelId(e.target.value)}
                className="w-full bg-surface-3 rounded-xl px-3 py-2 text-sm text-fg focus:outline-none">
                {numbers.map(n => (
                  <option key={n.id} value={n.id}>
                    {n.custom_name || n.display_name || n.external_id}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-fg-subtle mt-1">{t('chat.template.perNumberHint')}</p>
            </div>
          )}

          {error ? (
            <p className="text-xs text-danger bg-danger/5 rounded-lg px-3 py-2">{error}</p>
          ) : templates === null ? (
            <div className="flex justify-center py-4">
              <div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            </div>
          ) : templates.length === 0 ? (
            <p className="text-xs text-fg-muted bg-surface-3/50 rounded-lg px-3 py-2.5 leading-relaxed">
              {t('chat.template.noneApproved')}
            </p>
          ) : !selected ? (
            templates.map(tpl => (
              <button key={tpl.id || tpl.name} onClick={() => { setSelected(tpl); setParams([]); setHeaderFile(null) }}
                className="w-full text-start bg-surface-3/50 hover:bg-surface-3 rounded-xl px-3 py-2.5 transition-colors">
                <p className="text-xs font-medium text-fg">{tpl.name}</p>
                <p className="text-[11px] text-fg-muted mt-1 leading-relaxed line-clamp-2">{bodyOf(tpl)}</p>
              </button>
            ))
          ) : (
            <>
              {needsHeaderFile && (
                <div>
                  <p className="text-xs font-semibold text-fg mb-1.5">{t('chat.template.headerFileLabel', { format: t(`chat.template.headerFormat.${headerFormat}`) })}</p>
                  {headerFile ? (
                    <div className="flex items-center gap-2 bg-surface-3 rounded-xl px-3 py-2.5 text-sm text-fg">
                      {headerFile.source === 'library' ? <FolderOpen size={15} className="text-fg-muted flex-shrink-0" /> : <Paperclip size={15} className="text-fg-muted flex-shrink-0" />}
                      <span className="flex-1 truncate">{headerFile.source === 'library' ? headerFile.name : headerFile.file.name}</span>
                      <button onClick={() => setHeaderFile(null)} className="text-fg-subtle hover:text-danger flex-shrink-0"><X size={14} /></button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={openHeaderLibrary}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-surface-3 hover:bg-surface-3/70 rounded-xl px-3 py-2.5 text-xs text-fg">
                        <FolderOpen size={14} className="text-fg-muted" /> {t('chat.composer.fromLibrary')}
                      </button>
                      <label className="flex-1 flex items-center justify-center gap-1.5 bg-surface-3 hover:bg-surface-3/70 rounded-xl px-3 py-2.5 text-xs text-fg cursor-pointer">
                        <Paperclip size={14} className="text-fg-muted" /> {t('chat.composer.fromDevice')}
                        <input type="file" accept={headerAccept} className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) setHeaderFile({ source: 'device', file: f }) }} />
                      </label>
                    </div>
                  )}
                  {!headerFile && <p className="text-[11px] text-danger mt-1">{t('chat.template.headerFileRequired')}</p>}
                </div>
              )}
              {varCount > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-fg">{t('chat.template.fillVariables')}</p>
                  {Array.from({ length: varCount }, (_, i) => (
                    <input key={i} value={params[i] || ''} autoFocus={i === 0}
                      onChange={e => { const next = [...params]; next[i] = e.target.value; setParams(next) }}
                      placeholder={t('chat.template.valuePlaceholder', { n: i + 1 })}
                      className="w-full bg-surface-3 rounded-xl px-3 py-2 text-sm text-fg placeholder-fg-subtle focus:outline-none focus:ring-1 focus:ring-brand" />
                  ))}
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-fg mb-1.5">{t('chat.template.preview')}</p>
                <div className="bg-brand/10 rounded-xl px-3 py-2.5">
                  <p className="text-sm text-fg whitespace-pre-wrap leading-relaxed">{preview}</p>
                </div>
              </div>
              <button onClick={send} disabled={sending}
                className="w-full py-2.5 rounded-xl text-sm font-semibold bg-brand text-white disabled:opacity-40 flex items-center justify-center gap-2">
                {sending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    {headerUploading && <span>{t('chat.template.uploadingFile')}</span>}
                  </>
                ) : <><Send size={15} /> {t('chat.template.send')}</>}
              </button>
            </>
          )}
        </div>
      </div>
    </div>

    {showHeaderLibrary && (
      <div className="fixed inset-0 z-[60] flex items-end lg:items-center justify-center bg-black/60" onClick={() => setShowHeaderLibrary(false)}>
        <div onClick={e => e.stopPropagation()}
          className="bg-surface-2 rounded-t-2xl lg:rounded-2xl w-full lg:w-[380px] max-h-[70vh] overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-4 border-b border-surface-3 sticky top-0 bg-surface-2">
            <p className="text-sm font-semibold text-fg">{t('chat.library.title')}</p>
            <button onClick={() => setShowHeaderLibrary(false)}
              className="w-8 h-8 flex items-center justify-center text-fg-muted hover:text-fg rounded-lg hover:bg-surface-3">
              <X size={16} />
            </button>
          </div>
          <div className="p-3 space-y-1.5">
            {libraryItems === null ? (
              <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" /></div>
            ) : filteredLibraryItems.length === 0 ? (
              <p className="text-xs text-fg-subtle text-center py-6">{t('chat.template.noLibraryFiles', { format: t(`chat.template.headerFormat.${headerFormat}`) })}</p>
            ) : filteredLibraryItems.map(item => (
              <button key={item.id} onClick={() => { setHeaderFile({ source: 'library', url: item.file_url, name: item.name }); setShowHeaderLibrary(false) }}
                className="w-full text-start flex items-center gap-2 bg-surface-3/50 hover:bg-surface-3 rounded-xl px-3 py-2.5 transition-colors">
                <FolderOpen size={14} className="text-fg-muted flex-shrink-0" />
                <span className="text-xs text-fg truncate">{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )}
    </>
  )
}

function Lightbox({ item, onClose }) {
  return (
    <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center" onClick={onClose}>
      <button onClick={onClose}
        className="absolute top-4 end-4 w-10 h-10 flex items-center justify-center text-white bg-white/10 hover:bg-white/20 rounded-full transition-colors">
        <X size={20} />
      </button>
      {item.type === 'image' ? (
        <img src={item.url} alt="" className="max-w-[95vw] max-h-[90vh] object-contain" onClick={e => e.stopPropagation()} />
      ) : (
        <video src={item.url} controls autoPlay className="max-w-[95vw] max-h-[90vh]" onClick={e => e.stopPropagation()} />
      )}
    </div>
  )
}

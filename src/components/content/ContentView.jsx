// تخطيط شاشة نشر المحتوى (عرض بس — البيانات والطلبات في screens/ContentScreen.jsx)
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clapperboard, Plus, RefreshCw, AlertTriangle, History, Clock, Unplug, Settings } from 'lucide-react'
import BackArrow from '../BackArrow'
import PublishNetwork from './PublishNetwork'
import PublishCalendar from './PublishCalendar'
import DayDetails from './DayDetails'
import EventList from './EventList'
import ScheduleModal from './ScheduleModal'
import EditModal from './EditModal'
import MoveDialog from './MoveDialog'
import PerformanceView from './performance/PerformanceView'
import ReviewView from './performance/ReviewView'
import ReviewerView from './reviewer/ReviewerView'
import TeamView from './team/TeamView'
import GrowthView from './growth/GrowthView'
import { platformOf } from './platforms'
import { ContentAccess } from './access'
import StaffBar from './StaffBar'
import UsageView from './settings/UsageView'
import BoardView from './board/BoardView'
import Help, { GuideLink } from './help/Help'
import GuideView from './help/GuideView'
import LibraryView from './library/LibraryView'
const TABS = ['publish', 'library', 'board', 'team', 'reviewer', 'growth', 'performance', 'review', 'usage', 'guide']
const linkOf = (search) => {
  const params = new URLSearchParams(search || '')
  return { tab: TABS.includes(params.get('tab')) ? params.get('tab') : null, member: params.get('member'), task: params.get('task'), folder: params.get('folder') }
}
import { STATUS, dayKey, todayKey, dayTitle, timeCairo, nextUp, allEvents, num } from './contentUtils'

export default function ContentView({ posts, browse, sourceError, sourceOffline, health, loading, disabled, error, busyId, language, now, onBack, onRefresh, refreshing, onCancel, onRetry, onSubmit, onUploadCover, onEdit, loadVideo, accounts, loadThumbnail, hashtags, performance, reviewer, fixer, team, growth, voice, board, rules, link, access = { publish: true, manage: true, admin: true, settings: true }, staff, loadUsage, onSettings }) {
  const { t } = useTranslation()
  const today = todayKey(now)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(today)
  const [platform, setPlatform] = useState(null)
  const [showCancelled, setShowCancelled] = useState(false)
  const [openDay, setOpenDay] = useState(null)              // اليوم المفتوح تفاصيله
  const [scheduling, setScheduling] = useState(null)       // اليوم اللي هنبدأ بيه، أو null = النافذة مقفولة
  const [editing, setEditing] = useState(null)             // { id, day? } المنشور اللي بيتعدل
  const [moving, setMoving] = useState(null)               // { id, day } المنشور اللي اتسحب ليوم تاني
  // مراجعة الدكتور للأدمن. «الاستهلاك» تبويب لمدير المحتوى بس (الأدمن عنده في صفحة الإعدادات)
  const visible = (key) => (key === 'review' ? access.admin : key === 'usage' ? access.manage && !access.admin : key === 'library' ? access.publish : true)
  const tabs = TABS.filter(visible)
  const allowed = (key) => (key && visible(key) ? key : null)
  const [tab, setTab] = useState(() => allowed(linkOf(link?.search).tab) || 'publish')
  // ضغطة على تنبيه وإنت جوه الشاشة بتنقلك للتبويب
  useEffect(() => { const wanted = allowed(linkOf(link?.search).tab); if (wanted) setTab(wanted) }, [link?.key])   // eslint-disable-line react-hooks/exhaustive-deps
  const queueCounts = performance?.review.queue?.counts
  // «افتح الدليل» من علامة «؟»: n بيتغير كل مرة عشان نروح لنفس الجزء تاني
  const [guideTarget, setGuideTarget] = useState(null)
  const openGuide = (id) => { setGuideTarget(current => ({ id, n: (current?.n || 0) + 1 })); setTab('guide') }
  // التبويب المختار يبان في شريط التبويبات على الموبايل
  const tabBar = useRef(null)
  useEffect(() => { tabBar.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [tab])
  // قرار اتحفظ: نحدّث العدادات وقايمة المراجعة
  const reviewSaved = () => performance.loadReview()
  // بنقرا المنشور من القايمة الحية عشان لو حالته اتغيرت والنافذة مفتوحة
  const byId = (id) => posts.find(p => p.id === id)
  const edit = (post, onDay) => { setMoving(null); setEditing({ id: post.id, day: onDay }) }

  const upcoming = posts.filter(p => ['scheduled', 'uploading', 'uploaded'].includes(p.status)).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).slice(0, 5)
  const failed = posts.filter(p => p.status === 'failed')
  const broken = Object.entries(health?.items || {}).filter(([, item]) => !item.ok)
  const nameOf = (key) => (key === 'drive' ? 'Google Drive' : platformOf(key).name)
  const recent = allEvents(posts).slice(0, 8)
  const showDay = (key) => { setSelected(key); setMonth(key.slice(0, 7)); setOpenDay(key) }
  const showPost = (post) => showDay(dayKey(post.scheduled_at))
  const panel = 'rounded-3xl border border-surface-3 bg-surface-2 p-3'

  return (
    <ContentAccess.Provider value={access}>
    <GuideLink.Provider value={openGuide}>
    <div className="flex h-full flex-col bg-surface text-fg">
      <header className="shrink-0 border-b border-surface-3 bg-surface-2 pt-safe">
        {staff && <StaffBar name={staff.name} role={staff.role} onSignOut={staff.onSignOut} />}
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-3 py-3 sm:gap-2 sm:px-4">
          {!staff && <button onClick={onBack} aria-label={t('content.back')} className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3 hover:text-fg"><BackArrow size={18} /></button>}
          <span className="hidden h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand sm:flex"><Clapperboard size={18} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold">{t('content.title')}</h1>
            <p className="truncate text-[11px] text-fg-subtle">{t('content.subtitle')}</p>
          </div>
          <button onClick={onRefresh} disabled={refreshing} aria-busy={refreshing || undefined} title={t('content.refresh')} aria-label={t('content.refresh')} className={`flex h-9 w-9 items-center justify-center rounded-xl hover:bg-surface-3 hover:text-fg ${refreshing ? 'text-brand' : 'text-fg-muted'}`}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} /></button>
          {access.settings && <button onClick={onSettings} title={t('content.settings.title')} aria-label={t('content.settings.title')} className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted hover:bg-surface-3 hover:text-fg"><Settings size={17} /></button>}
          {!disabled && access.publish && <button onClick={() => setScheduling(today)} className="flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand/30 hover:bg-brand-dark"><Plus size={15} /> {t('content.schedule')}</button>}
        </div>
        <nav ref={tabBar} className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 sm:px-4" role="tablist" aria-label={t('content.title')}>
          {tabs.map(key => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => { setGuideTarget(null); setTab(key) }}
              className={`flex flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-[11px] font-bold sm:flex-none sm:px-5 sm:text-xs ${tab === key ? 'bg-brand/15 text-brand' : 'text-fg-muted hover:bg-surface-3'}`}>
              {t(`content.perf.tab.${key}`)}
              {key === 'review' && queueCounts?.waiting_high > 0 && <span className="rounded-full bg-danger px-1.5 text-[10px] font-bold text-white">{num(queueCounts.waiting_high, language)}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-4 p-3 sm:p-4">
          {disabled && <p className="py-10 text-center text-sm text-fg-muted">{t('content.disabled')}</p>}
          {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-center text-sm text-danger">{error}</p>}
          {loading && <p className="py-4 text-center text-sm text-fg-subtle">{t('content.loading')}</p>}
          {!disabled && tab !== 'guide' && <div className="-mb-2 flex justify-end"><Help id={`tab.${tab}`} label /></div>}
          {tab === 'guide' && <GuideView target={guideTarget} />}
          {tab === 'library' && <LibraryView key={link?.key} admin={access.settings} canSeeLog={access.admin} initialFolder={linkOf(link?.search).folder} />}
          {!disabled && tab === 'board' && <BoardView key={link?.key} api={board} browse={browse} language={language} initialTask={linkOf(link?.search).task} />}
          {!disabled && tab === 'team' && <TeamView key={link?.key} language={language} team={team} growth={growth} browse={browse} voice={voice} board={board} rules={rules} initialMember={linkOf(link?.search).member} />}
          {!disabled && tab === 'growth' && <GrowthView language={language} growth={growth} />}
          {!disabled && tab === 'usage' && <UsageView load={loadUsage} language={language} />}
          {!disabled && tab === 'reviewer' && <ReviewerView language={language} browse={browse} reviewer={reviewer} voice={voice} fixer={fixer} board={board} />}
          {!disabled && tab === 'performance' && (
            <PerformanceView language={language} loadPerformance={performance.loadPerformance} loadTotal={performance.loadTotal} loadPost={performance.loadPost}
              saveReview={async (id, body) => { const saved = await performance.saveReview(id, body); reviewSaved(); return saved }}
              waiting={access.admin ? queueCounts : null} onOpenReview={() => setTab('review')} version={performance.version} />
          )}
          {!disabled && tab === 'review' && (
            <ReviewView queue={performance.review.queue} error={performance.review.error} loading={performance.review.loading} language={language}
              loadPost={performance.loadPost} saveReview={performance.saveReview} onSaved={reviewSaved} />
          )}
          {!disabled && !loading && tab === 'publish' && (
            <>
              {broken.length > 0 && (
                <div role="alert" className="space-y-1 rounded-2xl border border-danger/50 bg-danger/10 px-4 py-3 text-danger">
                  <p className="flex items-center gap-2 text-xs font-bold"><Unplug size={16} className="shrink-0" />{t('content.health.banner')}</p>
                  {broken.map(([key, item]) => <p key={key} className="break-words ps-6 text-[11px]"><b>{nameOf(key)}:</b> <bdi>{item.error}</bdi></p>)}
                  <p className="ps-6 text-[10px] opacity-80">{t('content.health.checkedAt', { time: timeCairo(health.checked_at, language) })}</p>
                </div>
              )}
              {failed.length > 0 && (
                <button onClick={() => showPost(failed[0])} className="flex w-full items-center gap-2 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-start text-xs font-semibold text-danger">
                  <AlertTriangle size={16} className="shrink-0" /><span className="flex-1">{t('content.failedBanner', { value: num(failed.length, language) })}</span><span className="underline">{t('content.show')}</span>
                </button>
              )}
              <PublishNetwork posts={posts} sourceError={sourceError || health?.items?.drive?.error} sourceOffline={sourceOffline} health={health} language={language} now={now} />
              <PublishCalendar posts={posts} language={language} today={today} month={month} onMonth={setMonth} selected={selected} onOpenDay={showDay}
                platform={platform} onPlatform={setPlatform} showCancelled={showCancelled} onShowCancelled={setShowCancelled}
                onMove={access.publish ? (post, onDay) => setMoving({ id: post.id, day: onDay }) : null} />
              <div className="grid items-start gap-4 lg:grid-cols-2">
                <section className={panel}>
                  <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-bold"><Clock size={15} className="text-brand" />{t('content.upcoming')}<Help id="publish.upcoming" /></h2>
                  {upcoming.length === 0 && <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.net.nothing')}</p>}
                  <ol className="space-y-1">
                    {upcoming.map(p => {
                      const item = platformOf(p.platform)
                      return (
                        <li key={p.id}>
                          <button onClick={() => showPost(p)} className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-start hover:bg-surface-3 ${nextUp(posts, now)?.id === p.id ? 'bg-brand/5' : ''}`}>
                            <span className={`h-9 w-1 shrink-0 rounded-full ${STATUS[p.status].dot}`} />
                            <item.Icon size={16} style={{ color: item.color }} className="shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">{p.title}</span>
                              <span className="block truncate text-[10px] text-fg-subtle">{dayTitle(dayKey(p.scheduled_at), language)} · {timeCairo(p.scheduled_at, language)}{p.created_by_name ? ` · ${t('content.byName', { name: p.created_by_name })}` : ''}</span>
                            </span>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS[p.status].pill}`}>{t(`content.status.${p.status}`)}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </section>
                <section className={panel}>
                  <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-bold"><History size={15} className="text-brand" />{t('content.activity')}<Help id="publish.activity" /></h2>
                  {recent.length === 0 ? <p className="rounded-2xl border border-dashed border-surface-3 px-3 py-6 text-center text-xs text-fg-subtle">{t('content.day.noLog')}</p>
                    : <EventList events={recent} language={language} showPost withDate onOpen={showPost} />}
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      {openDay && (
        <DayDetails day={openDay} today={today} posts={posts} language={language} busyId={busyId} onDay={showDay} onClose={() => { if (!scheduling && !editing) setOpenDay(null) }}
          onSchedule={access.publish ? setScheduling : null} onCancel={access.publish ? onCancel : null} onRetry={access.publish ? onRetry : null} onEdit={access.publish ? edit : null} />
      )}

      {editing && byId(editing.id) && (
        <EditModal post={byId(editing.id)} posts={posts} day={editing.day} language={language} now={now} onClose={() => setEditing(null)}
          onSave={onEdit} onUploadCover={onUploadCover} loadVideo={loadVideo} accounts={accounts} loadThumbnail={loadThumbnail} />
      )}
      {moving && byId(moving.id) && (
        <MoveDialog post={byId(moving.id)} day={moving.day} language={language} now={now} onClose={() => setMoving(null)} onSave={onEdit} onEdit={edit} />
      )}

      {scheduling && (
        <ScheduleModal posts={posts} browse={browse} health={health} language={language} now={now} day={scheduling} onClose={() => setScheduling(null)}
          onUploadCover={onUploadCover} accounts={accounts} loadThumbnail={loadThumbnail} reviewer={reviewer} growth={growth} team={team} hashtags={hashtags}
          onSubmit={async (payload) => {
            const ok = await onSubmit(payload)
            if (ok) { setScheduling(null); showPost(payload[0]) }
            return ok
          }} />
      )}
    </div>
    </GuideLink.Provider>
    </ContentAccess.Provider>
  )
}

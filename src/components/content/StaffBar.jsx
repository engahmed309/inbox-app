// شريط موظف المحتوى: اسمه، وجرس تنبيهات المحتوى، وإشعارات الموبايل، والمظهر واللغة، والخروج.
// موظف المحتوى مابيشوفش شاشة المحادثات، فالأدوات دي لازم تبقى هنا
import { useTranslation } from 'react-i18next'
import { LogOut, Sun, Moon } from 'lucide-react'
import NotificationBell from '../NotificationBell'
import PushNotificationToggle from '../PushNotificationToggle'
import { useTheme } from '../../contexts/ThemeContext'
import { useLanguage } from '../../contexts/LanguageContext'

export default function StaffBar({ name, role, onSignOut }) {
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const { language, toggleLanguage } = useLanguage()
  const tool = 'flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-3 hover:text-fg'
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-1 border-b border-surface-3 px-3 py-1.5 sm:px-4">
      <p className="min-w-0 flex-1 truncate text-[11px] font-semibold"><bdi>{name}</bdi> <span className="font-normal text-fg-subtle">· {t(`content.staff.${role}`)}</span></p>
      <button type="button" onClick={toggleTheme} className={tool} aria-label={t('content.staff.theme')} title={t('content.staff.theme')}>{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
      <button type="button" onClick={toggleLanguage} className={`${tool} text-[11px] font-bold`} title={t('conversations.sidebar.languageTitle')}>{language === 'ar' ? 'EN' : 'ع'}</button>
      <PushNotificationToggle />
      <NotificationBell inline />
      <button type="button" onClick={() => window.confirm(t('content.staff.confirmSignOut')) && onSignOut()} className={`${tool} hover:text-danger`} aria-label={t('content.staff.signOut')} title={t('content.staff.signOut')}><LogOut size={15} /></button>
    </div>
  )
}

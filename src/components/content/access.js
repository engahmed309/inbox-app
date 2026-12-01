// صلاحيات المستخدم الحالي لكل شاشات قسم المحتوى
import { createContext, useContext } from 'react'

export const ContentAccess = createContext({ publish: true, manage: true, admin: true })
export const useContentAccess = () => useContext(ContentAccess)

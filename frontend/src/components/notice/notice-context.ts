import { createContext, useContext } from 'react'

export type NoticeTone = 'success' | 'error'

export type Notify = (message: string, tone?: NoticeTone) => void

export const NoticeContext = createContext<Notify | null>(null)

export function useNotify(): Notify {
  const notify = useContext(NoticeContext)
  if (notify === null) {
    throw new Error('useNotify must be used within a NoticeProvider.')
  }
  return notify
}

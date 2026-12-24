import { CircleCheck, TriangleAlert } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { NoticeContext, type NoticeTone } from './notice-context'

const NOTICE_DURATION_MS = 3000

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ id: number; message: string; tone: NoticeTone } | null>(null)

  const notify = useCallback((message: string, tone: NoticeTone = 'success') => {
    setNotice((current) => ({ id: (current?.id ?? 0) + 1, message, tone }))
  }, [])

  useEffect(() => {
    if (notice === null) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4"
      >
        {notice !== null && (
          <div className="flex items-center gap-2 rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-card shadow-lg">
            {notice.tone === 'error' ? <TriangleAlert className="size-4" /> : <CircleCheck className="size-4" />}
            {notice.message}
          </div>
        )}
      </div>
    </NoticeContext.Provider>
  )
}

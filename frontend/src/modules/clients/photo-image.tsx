import { useRef } from 'react'
import { cn } from '@/lib/utils'
import type { SessionPhoto } from './session-photos-api'

type PhotoImageProps = { photo: SessionPhoto; name: string; className: string; onExpired: () => void }

/** A private photo; when it does not open, its link may have expired. Use it with the photo's id as its key. */
export function PhotoImage({ photo, name, className, onExpired }: PhotoImageProps) {
  // Asked only once: if a new link does not open either, the link was not the problem.
  const askedAgain = useRef(false)
  return (
    <img
      src={photo.url}
      alt={name}
      loading="lazy"
      className={cn('bg-muted', className)}
      onLoad={() => {
        askedAgain.current = false
      }}
      onError={() => {
        if (askedAgain.current) return
        askedAgain.current = true
        onExpired()
      }}
    />
  )
}

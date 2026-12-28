import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { initials } from '@/lib/initials'

type UserIdentityProps = {
  name: string
  detail?: string
}

export function UserIdentity({ name, detail }: UserIdentityProps) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className="size-8">
        <AvatarFallback className="bg-secondary text-xs font-medium text-secondary-foreground">
          {initials(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 text-left">
        <div className="truncate font-medium">{name}</div>
        {detail !== undefined && <div className="truncate text-xs text-muted-foreground">{detail}</div>}
      </div>
    </div>
  )
}

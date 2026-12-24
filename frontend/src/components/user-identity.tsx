import { Avatar, AvatarFallback } from '@/components/ui/avatar'

function initials(name: string): string {
  return name
    .split(' ')
    .filter((part) => part !== '')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}

type UserIdentityProps = {
  name: string
  detail: string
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
        <div className="truncate text-xs text-muted-foreground">{detail}</div>
      </div>
    </div>
  )
}

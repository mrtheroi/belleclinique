import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSidebar } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export function SidebarEdgeToggle() {
  const { state, toggleSidebar, isMobile } = useSidebar()
  if (isMobile) {
    return null
  }

  const expanded = state === 'expanded'
  const label = expanded ? 'Cerrar menú' : 'Abrir menú'
  const Icon = expanded ? ChevronLeft : ChevronRight

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={label}
          aria-expanded={expanded}
          className={cn(
            'absolute -right-1.5 z-20 flex size-7 items-center justify-center rounded-full border border-input bg-card text-primary shadow-sm hover:bg-primary hover:text-primary-foreground',
            expanded ? 'top-7' : 'top-[62px]',
          )}
        >
          <Icon className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

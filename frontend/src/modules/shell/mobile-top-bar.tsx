import { Menu } from 'lucide-react'
import emblem from '@/assets/brand/belle-clinique-emblem.png'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'

export function MobileTopBar() {
  const { isMobile, toggleSidebar } = useSidebar()
  if (!isMobile) {
    return null
  }

  return (
    <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b bg-card px-4 py-2">
      <Button variant="ghost" size="icon" className="-ml-2" aria-label="Abrir menú" onClick={toggleSidebar}>
        <Menu />
      </Button>
      <img src={emblem} alt="" className="h-auto w-[30px] shrink-0" />
      <span className="text-brand-name whitespace-nowrap">Belle Clinique</span>
    </header>
  )
}

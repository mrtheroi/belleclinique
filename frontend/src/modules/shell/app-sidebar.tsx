import { Link, useMatchRoute } from '@tanstack/react-router'
import { useId } from 'react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import emblem from '@/assets/brand/belle-clinique-emblem.png'
import type { User } from '@/modules/auth/auth-api'
import { AccountMenu } from './account-menu'
import { type ModuleGroup, visibleModuleGroups } from './modules'
import { SidebarEdgeToggle } from './sidebar-edge-toggle'

type AppSidebarProps = {
  user: User
  onSignOut: () => void
}

export function AppSidebar({ user, onSignOut }: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader className="px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:flex-col">
          <img
            src={emblem}
            alt="Belle Clinique"
            className="h-auto w-9 shrink-0 group-data-[collapsible=icon]:w-8"
          />
          <span className="text-brand-name flex-1 whitespace-nowrap group-data-[collapsible=icon]:hidden">
            Belle Clinique
          </span>
          <SidebarEdgeToggle />
        </div>
      </SidebarHeader>
      <SidebarContent role="navigation" aria-label="Módulos">
        {visibleModuleGroups(user).map((group) => (
          <ModuleMenuGroup key={group.label} group={group} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <AccountMenu user={user} onSignOut={onSignOut} />
      </SidebarFooter>
    </Sidebar>
  )
}

function ModuleMenuGroup({ group }: { group: ModuleGroup }) {
  const labelId = useId()
  const matchRoute = useMatchRoute()
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarGroup role="group" aria-labelledby={labelId}>
      <SidebarGroupLabel id={labelId} className="text-muted-foreground">
        {group.label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.modules.map(({ title, to, icon: Icon }) => (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                asChild
                tooltip={title}
                isActive={Boolean(matchRoute({ to, fuzzy: to !== '/' }))}
              >
                <Link to={to} onClick={() => setOpenMobile(false)}>
                  <Icon />
                  <span>{title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

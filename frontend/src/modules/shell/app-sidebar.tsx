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
} from '@/components/ui/sidebar'
import emblem from '@/assets/brand/belle-clinique-emblem.png'
import clinicName from '@/assets/brand/belle-clinique-name.png'
import type { User } from '@/modules/auth/auth-api'
import { AccountMenu } from './account-menu'
import { MODULE_GROUPS, type ModuleGroup } from './modules'

type AppSidebarProps = {
  user: User
  onSignOut: () => void
}

export function AppSidebar({ user, onSignOut }: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-3 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <img
            src={emblem}
            alt="Belle Clinique"
            className="size-9 shrink-0 object-contain group-data-[collapsible=icon]:size-[30px]"
          />
          <img src={clinicName} alt="" className="h-auto w-[164px] group-data-[collapsible=icon]:hidden" />
        </div>
      </SidebarHeader>
      <SidebarContent role="navigation" aria-label="Módulos">
        {MODULE_GROUPS.map((group) => (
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
                <Link to={to}>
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

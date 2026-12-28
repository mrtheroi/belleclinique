import type { LinkProps } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  ChartColumn,
  ClipboardPlus,
  House,
  Package,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'

/** Who sees a module: everyone, only Administración, or roles with the view permission of all it shows. */
export type ModuleAccess =
  | { kind: 'everyone' }
  | { kind: 'administration' }
  | { kind: 'permission'; module: string; alsoNeeds?: string }

export type AppModule = {
  title: string
  to: NonNullable<LinkProps['to']>
  icon: LucideIcon
  access: ModuleAccess
  /** Left out for a specialist, who has the same patients in another module. */
  notForSpecialists?: true
}

export type ModuleGroup = {
  label: string
  modules: AppModule[]
}

export const MODULE_GROUPS: ModuleGroup[] = [
  {
    label: 'Operación',
    modules: [
      { title: 'Inicio', to: '/', icon: House, access: { kind: 'everyone' } },
      { title: 'Agenda', to: '/agenda', icon: CalendarDays, access: { kind: 'permission', module: 'appointments' } },
      { title: 'Pacientes', to: '/pacientes', icon: Users, access: { kind: 'permission', module: 'clients' } },
      {
        title: 'Expedientes',
        to: '/expedientes',
        icon: ClipboardPlus,
        access: { kind: 'permission', module: 'records', alsoNeeds: 'clients' },
        notForSpecialists: true,
      },
    ],
  },
  {
    label: 'Negocio',
    modules: [
      { title: 'Ventas y caja', to: '/ventas', icon: Wallet, access: { kind: 'permission', module: 'sales' } },
      { title: 'Inventario', to: '/inventario', icon: Package, access: { kind: 'permission', module: 'inventory' } },
      { title: 'Reportes', to: '/reportes', icon: ChartColumn, access: { kind: 'permission', module: 'reports' } },
    ],
  },
  {
    label: 'Configuración',
    modules: [
      { title: 'Servicios', to: '/servicios', icon: Sparkles, access: { kind: 'permission', module: 'services' } },
      { title: 'Usuarios', to: '/usuarios', icon: UserCog, access: { kind: 'administration' } },
      { title: 'Roles y permisos', to: '/roles', icon: ShieldCheck, access: { kind: 'administration' } },
    ],
  },
]

/** The menu groups this user can see, without empty groups. */
export function visibleModuleGroups(user: { role: string | null; permissions: string[] }): ModuleGroup[] {
  const canSee = ({ access, notForSpecialists }: AppModule): boolean => {
    if (notForSpecialists && user.role === 'Especialista') return false
    if (access.kind === 'everyone' || user.role === 'Administración') return true
    if (access.kind === 'administration') return false
    return [access.module, access.alsoNeeds].every(
      (module) => module === undefined || user.permissions.includes(`${module}.view`),
    )
  }
  return MODULE_GROUPS.map((group) => ({ ...group, modules: group.modules.filter(canSee) })).filter(
    (group) => group.modules.length > 0,
  )
}

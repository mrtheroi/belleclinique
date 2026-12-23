import type { LinkProps } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  ChartColumn,
  ClipboardPlus,
  House,
  Package,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'

export type AppModule = {
  title: string
  to: NonNullable<LinkProps['to']>
  icon: LucideIcon
}

export type ModuleGroup = {
  label: string
  modules: AppModule[]
}

export const MODULE_GROUPS: ModuleGroup[] = [
  {
    label: 'Operación',
    modules: [
      { title: 'Inicio', to: '/', icon: House },
      { title: 'Agenda', to: '/agenda', icon: CalendarDays },
      { title: 'Clientes', to: '/clientes', icon: Users },
      { title: 'Expedientes', to: '/expedientes', icon: ClipboardPlus },
    ],
  },
  {
    label: 'Negocio',
    modules: [
      { title: 'Ventas y caja', to: '/ventas', icon: Wallet },
      { title: 'Inventario', to: '/inventario', icon: Package },
      { title: 'Reportes', to: '/reportes', icon: ChartColumn },
    ],
  },
  {
    label: 'Configuración',
    modules: [
      { title: 'Usuarios', to: '/usuarios', icon: UserCog },
      { title: 'Roles y permisos', to: '/roles', icon: ShieldCheck },
    ],
  },
]

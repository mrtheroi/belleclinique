import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ACTIONS, type Action, type PermissionModule } from './roles-api'

const ACTION_COLUMNS: Record<Action, string> = { view: 'Ver', create: 'Crear', update: 'Editar', delete: 'Eliminar' }
const ACTION_NAMES: Record<Action, string> = { view: 'ver', create: 'crear', update: 'editar', delete: 'eliminar' }

/** Inicio is always visible to everyone, so its only box is checked and locked. */
const HOME: PermissionModule = { module: 'home', label: 'Inicio', description: 'Resumen del día', actions: ['view'] }

type PermissionsTableProps = {
  modules: PermissionModule[]
  permissions: string[]
  editable: boolean
  onChange: (permission: string, granted: boolean) => void
}

export function PermissionsTable({ modules, permissions, editable, onChange }: PermissionsTableProps) {
  return (
    <Card className="py-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Módulo</TableHead>
            {ACTIONS.map((action) => (
              <TableHead key={action} className="w-28 text-center">
                {ACTION_COLUMNS[action]}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[HOME, ...modules].map((module) => {
            const isHome = module === HOME
            return (
              <TableRow key={module.module}>
                <TableCell className="py-3 pl-4">
                  <div className="font-medium">{module.label}</div>
                  <div className="text-xs text-muted-foreground">{module.description}</div>
                </TableCell>
                {ACTIONS.map((action) => (
                  <TableCell key={action} className="px-2">
                    <div className="flex h-6 items-center justify-center">
                      {module.actions.includes(action) ? (
                        <Checkbox
                          aria-label={`${module.label}: ${ACTION_NAMES[action]}`}
                          checked={isHome || permissions.includes(`${module.module}.${action}`)}
                          disabled={isHome || !editable}
                          onCheckedChange={(checked) => onChange(`${module.module}.${action}`, checked === true)}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">No aplica</span>
                      )}
                    </div>
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

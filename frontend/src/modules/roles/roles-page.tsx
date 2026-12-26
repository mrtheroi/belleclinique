import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, Stethoscope } from 'lucide-react'
import { useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { PageHeader } from '@/components/page-header'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { ScreenLoadError } from '@/components/system/screen-load-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PermissionsTable } from './permissions-table'
import { permissionCatalogQuery, rolesQuery, setPermission, withPermissionChange } from './roles-api'

type PermissionChange = { roleId: string; permission: string; granted: boolean }

const PERMISSION_CHANGE_KEY = ['role-permission-change']

export function RolesPage() {
  const { data: roles, error: rolesError } = useQuery(rolesQuery)
  const { data: modules, error: modulesError } = useQuery(permissionCatalogQuery)
  const [selectedName, setSelectedName] = useState('Asistente')
  const selected = roles?.find((role) => role.name === selectedName)
  const queryClient = useQueryClient()
  const notify = useNotify()

  const change = useMutation({
    mutationKey: PERMISSION_CHANGE_KEY,
    // One change at a time: two grants of the same module would otherwise race to add its view permission.
    scope: { id: 'role-permission-change' },
    mutationFn: ({ roleId, permission, granted }: PermissionChange) => setPermission(roleId, permission, granted),
    onMutate: async ({ roleId, permission, granted }: PermissionChange) => {
      await queryClient.cancelQueries({ queryKey: rolesQuery.queryKey })
      queryClient.setQueryData(rolesQuery.queryKey, (current) =>
        current?.map((role) =>
          role.id === roleId
            ? { ...role, permissions: withPermissionChange(role.permissions, permission, granted) }
            : role,
        ),
      )
    },
    onSuccess: (updated) => {
      // Another click is still being saved: its answer, which includes this one, will settle the table.
      if (queryClient.isMutating({ mutationKey: PERMISSION_CHANGE_KEY }) === 1) {
        queryClient.setQueryData(rolesQuery.queryKey, (current) =>
          current?.map((role) => (role.id === updated.id ? updated : role)),
        )
      }
      notify('Permiso actualizado')
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: rolesQuery.queryKey })
      notify(SAVE_FAILED_MESSAGE, 'error')
    },
  })

  const loadError = rolesError ?? modulesError
  if (loadError !== null) {
    return <ScreenLoadError title="Roles y permisos" error={loadError} />
  }

  return (
    <>
      <PageHeader
        title="Roles y permisos"
        subtitle="Los cambios se aplican al momento en el menú y los botones de cada persona."
      />
      {roles !== undefined && (
        <Tabs value={selectedName} onValueChange={setSelectedName}>
          <TabsList>
            {roles.map((role) => (
              <TabsTrigger key={role.id} value={role.name}>
                {role.name} ({role.users_count})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {selected !== undefined && !selected.editable && (
        <Alert>
          <ShieldCheck />
          <AlertTitle>Administración siempre tiene acceso completo</AlertTitle>
          <AlertDescription>Así nadie puede quedarse sin forma de entrar a esta pantalla.</AlertDescription>
        </Alert>
      )}
      {selected?.name === 'Especialista' && (
        <Alert>
          <Stethoscope />
          <AlertTitle>Una especialista solo ve lo suyo</AlertTitle>
          <AlertDescription>
            En Agenda ve sus propias citas; en Pacientes y Expedientes, solo a quien tiene a su cargo. Si atiende a
            alguien más, ve su expediente el día de la cita, hasta que termina. Estos permisos deciden qué puede hacer
            ahí.
          </AlertDescription>
        </Alert>
      )}
      {selected !== undefined && modules !== undefined && (
        <PermissionsTable
          modules={modules}
          permissions={selected.permissions}
          editable={selected.editable}
          onChange={(permission, granted) => change.mutate({ roleId: selected.id, permission, granted })}
        />
      )}
    </>
  )
}

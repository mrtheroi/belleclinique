import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { SAVE_FAILED_MESSAGE } from '@/components/system/messages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { validationErrors } from '@/lib/validation-errors'
import {
  addItem,
  correctItem,
  type InventoryItem,
  inventoryQuery,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  type ItemFields,
  type ItemType,
} from './inventory-api'

/** Adds an article, or corrects the one given. Its stock only changes with movements. */
export function ItemDialog({ item, onClose }: { item: InventoryItem | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [name, setName] = useState(item?.name ?? '')
  const [type, setType] = useState<ItemType | ''>(item?.type ?? '')
  const [unit, setUnit] = useState(item?.unit ?? '')
  const [minimum, setMinimum] = useState(item === null ? '' : String(item.minimum))
  const [price, setPrice] = useState(item?.price == null ? '' : String(item.price))
  const save = useMutation({
    networkMode: 'always',
    mutationFn: (fields: ItemFields) => (item === null ? addItem(fields) : correctItem(item.id, fields)),
    onSuccess: (saved) => {
      onClose()
      notify(item === null ? `${saved.name} se agregó al inventario` : 'Artículo actualizado')
    },
    // Also when it fails: it may have been saved and only the answer lost.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: inventoryQuery.queryKey }),
  })
  const errors: Partial<Record<keyof ItemFields, string>> = validationErrors(save.error)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate({
      name: name.trim(),
      type: type === '' ? null : type,
      unit: unit.trim(),
      minimum: minimum.trim() === '' ? null : Number(minimum),
      price: type !== 'retail' || price.trim() === '' ? null : Number(price),
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item === null ? 'Nuevo artículo' : 'Editar artículo'}</DialogTitle>
          <DialogDescription>
            {item === null
              ? 'Después registra una entrada para sumar su existencia.'
              : 'Su existencia cambia solo con movimientos.'}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
          {save.error !== null && Object.keys(errors).length === 0 && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{SAVE_FAILED_MESSAGE}</AlertDescription>
            </Alert>
          )}
          <fieldset disabled={save.isPending} className="grid gap-4">
            <Field data-invalid={errors.name !== undefined}>
              <FieldLabel htmlFor="item-name">Nombre</FieldLabel>
              <Input
                id="item-name"
                aria-invalid={errors.name !== undefined}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <FieldError>{errors.name}</FieldError>
            </Field>
            <Field data-invalid={errors.type !== undefined}>
              <FieldLabel htmlFor="item-type">Tipo</FieldLabel>
              <Select value={type} onValueChange={(value) => setType(value as ItemType)}>
                <SelectTrigger id="item-type" aria-invalid={errors.type !== undefined}>
                  <SelectValue placeholder="Elige un tipo" />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_TYPES.map((each) => (
                    <SelectItem key={each} value={each}>
                      {ITEM_TYPE_LABELS[each]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{errors.type}</FieldError>
            </Field>
            <div className="grid grid-cols-2 items-start gap-4">
              <Field data-invalid={errors.unit !== undefined}>
                <FieldLabel htmlFor="item-unit">Unidad</FieldLabel>
                <Input
                  id="item-unit"
                  placeholder="piezas, viales, cajas"
                  aria-invalid={errors.unit !== undefined}
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                />
                <FieldError>{errors.unit}</FieldError>
              </Field>
              <Field data-invalid={errors.minimum !== undefined}>
                <FieldLabel htmlFor="item-minimum">Mínimo</FieldLabel>
                <Input
                  id="item-minimum"
                  type="number"
                  min={0}
                  aria-invalid={errors.minimum !== undefined}
                  value={minimum}
                  onChange={(event) => setMinimum(event.target.value)}
                />
                <FieldError>{errors.minimum}</FieldError>
              </Field>
            </div>
            {type === 'retail' && (
              <Field data-invalid={errors.price !== undefined}>
                <FieldLabel htmlFor="item-price">Precio de venta (pesos)</FieldLabel>
                <Input
                  id="item-price"
                  type="number"
                  min={0}
                  step="any"
                  aria-invalid={errors.price !== undefined}
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
                <p className="text-sm text-muted-foreground">Sin precio no se ofrece en Ventas.</p>
                <FieldError>{errors.price}</FieldError>
              </Field>
            )}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {item === null ? 'Guardar artículo' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

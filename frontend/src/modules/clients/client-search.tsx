import { Search } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export function ClientSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Buscar por nombre o teléfono"
        placeholder="Buscar por nombre o teléfono"
        className="w-72 pl-8"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export function NobodyFound({ term }: { term: string }) {
  return (
    <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
      Nadie coincide con “{term}”. Revisa el nombre o prueba con el teléfono.
    </Card>
  )
}

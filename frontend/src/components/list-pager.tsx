import { Button } from '@/components/ui/button'

type ListPagerProps = {
  label: string
  currentPage: number
  lastPage: number
  onPageChange: (page: number) => void
}

export function ListPager({ label, currentPage, lastPage, onPageChange }: ListPagerProps) {
  if (lastPage <= 1) return null

  return (
    <nav aria-label={label} className="flex items-center justify-end gap-3 text-sm text-muted-foreground">
      <span>
        Página {currentPage} de {lastPage}
      </span>
      <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>
        Anterior
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={currentPage >= lastPage}
        onClick={() => onPageChange(currentPage + 1)}
      >
        Siguiente
      </Button>
    </nav>
  )
}

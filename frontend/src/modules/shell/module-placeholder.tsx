export function ModulePlaceholder({ title }: { title: string }) {
  return (
    <section className="grid gap-2">
      <h1 className="text-page-title">{title}</h1>
      <p className="text-muted-foreground">Este módulo todavía está en construcción.</p>
    </section>
  )
}

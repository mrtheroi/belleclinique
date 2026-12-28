/** The text of a consent as the server wrote it: its title, then one paragraph after another. */
export function ConsentText({ text }: { text: string }) {
  const [title, ...paragraphs] = text.split('\n\n')
  return (
    <div className="grid gap-3 rounded-md border border-border bg-muted/40 p-4 text-sm leading-relaxed">
      <h3 className="font-medium">{title}</h3>
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  )
}

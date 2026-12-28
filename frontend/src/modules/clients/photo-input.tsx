type PhotoInputProps = { label: string; disabled: boolean; onChoose: (file: File) => void }

/** The file field behind a drawn button: on a phone or a tablet it also offers the camera. */
export function PhotoInput({ label, disabled, onChoose }: PhotoInputProps) {
  return (
    <input
      type="file"
      accept="image/*"
      aria-label={label}
      disabled={disabled}
      className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
      onChange={(event) => {
        const file = event.target.files?.[0]
        // Emptied so that choosing the same file again counts as a change.
        event.target.value = ''
        if (file !== undefined) onChoose(file)
      }}
    />
  )
}

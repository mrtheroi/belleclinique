import { Eraser } from 'lucide-react'
import { type PointerEvent, useRef } from 'react'
import { Button } from '@/components/ui/button'

const WIDTH = 600
const HEIGHT = 150

type SignaturePadProps = {
  onChange: (signature: string | null) => void
  /** While the drawing is being saved, so what is on screen stays what was sent. */
  disabled?: boolean
}

/** «Firma del paciente»: drawn with the finger, a pen or the mouse; hands over the drawing as a PNG. */
export function SignaturePad({ onChange, disabled = false }: SignaturePadProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const drawn = useRef(false)

  const at = (event: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = event.currentTarget.getBoundingClientRect()
    return [
      ((event.clientX - box.left) * WIDTH) / (box.width || WIDTH),
      ((event.clientY - box.top) * HEIGHT) / (box.height || HEIGHT),
    ]
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">Firma del paciente</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={() => {
            canvas.current?.getContext('2d')?.clearRect(0, 0, WIDTH, HEIGHT)
            drawn.current = false
            onChange(null)
          }}
        >
          <Eraser />
          Borrar
        </Button>
      </div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        aria-label="Área de firma"
        className="h-36 w-full touch-none rounded-md border border-dashed border-input bg-muted"
        onPointerDown={(event) => {
          if (disabled) return
          drawing.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
          const pen = event.currentTarget.getContext('2d')
          if (pen === null) return
          pen.lineWidth = 2.5
          pen.lineCap = 'round'
          pen.strokeStyle = getComputedStyle(event.currentTarget).color
          pen.beginPath()
          pen.moveTo(...at(event))
        }}
        onPointerMove={(event) => {
          if (!drawing.current) return
          const pen = event.currentTarget.getContext('2d')
          pen?.lineTo(...at(event))
          pen?.stroke()
          drawn.current = true
        }}
        onPointerUp={(event) => {
          if (!drawing.current) return
          drawing.current = false
          if (drawn.current) onChange(event.currentTarget.toDataURL('image/png'))
        }}
      />
    </div>
  )
}

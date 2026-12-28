import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNotify } from '@/components/notice/notice-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { validationErrors } from '@/lib/validation-errors'
import { ConsentText } from './consent-text'
import { type ConsentDetails, type ConsentKind, consentsQuery, previewConsent, signConsent } from './consents-api'
import { SignaturePad } from './signature-pad'

const KINDS = { procedure: 'Procedimiento', photos: 'Toma y uso de fotografías', product: 'Colocación de producto' }
const USES = {
  clinical: 'Solo fines clínicos y de expediente',
  promotional: 'También con fines promocionales (redes sociales, sitio web)',
}
const FACES = { shown: 'Sí', hidden: 'No, se debe cubrir o difuminar' }

const EMPTY = { procedure: '', use: '', face: '', treatment: '', product: '', zones: '' }

function detailsOf(kind: ConsentKind, values: typeof EMPTY): ConsentDetails {
  const { procedure, use, face, treatment, product, zones } = values
  if (kind === 'procedure') return { kind, procedure }
  if (kind === 'photos') return { kind, use, face }
  return { kind, treatment, product, zones }
}

type SignConsentDialogProps = {
  clientId: string
  /** The consent to sign, or nothing to choose one. */
  kind?: ConsentKind | undefined
  onClose: () => void
}

/** Fills in a consent, shows its text to the patient and takes the signature. */
export function SignConsentDialog({ clientId, kind: fixedKind, onClose }: SignConsentDialogProps) {
  const queryClient = useQueryClient()
  const notify = useNotify()
  const [kind, setKind] = useState<ConsentKind>(fixedKind ?? 'procedure')
  const [values, setValues] = useState(EMPTY)
  const [signature, setSignature] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const details = detailsOf(kind, values)

  // Without a connection they fail and say so; by default they would wait for it in silence, with the dialog locked.
  const preview = useMutation({ networkMode: 'always', mutationFn: () => previewConsent(clientId, details) })
  const sign = useMutation({
    networkMode: 'always',
    mutationFn: (signed: { text_hash: string; signature: string }) =>
      signConsent(clientId, details, { ...signed, confirmed: true }),
    onSuccess: (consent) => {
      const { queryKey } = consentsQuery(clientId)
      // Shown from the answer, in case the list cannot be asked again.
      queryClient.setQueryData(queryKey, (consents) =>
        consents === undefined ? undefined : [consent, ...consents.filter(({ id }) => id !== consent.id)],
      )
      notify('Consentimiento firmado')
      onClose()
    },
    // Also when it fails: it may have been saved and only the answer lost.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: consentsQuery(clientId).queryKey }),
  })
  const text = preview.data
  const busy = preview.isPending || sign.isPending

  const errors: Record<string, string | undefined> = validationErrors(preview.error)
  const signErrors = Object.values(validationErrors(sign.error))
  const failure =
    text === undefined
      ? (errors.kind ??
        (preview.error !== null && Object.keys(errors).length === 0
          ? 'No pudimos preparar el consentimiento. Inténtalo de nuevo.'
          : undefined))
      : sign.error === null
        ? undefined
        : signErrors.length > 0
          ? signErrors.join(' ')
          : 'No pudimos guardar el consentimiento. Inténtalo de nuevo.'

  function handleRead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    preview.mutate()
  }

  /** What was signed was the text on screen: another text takes another signature. */
  function correct() {
    preview.reset()
    sign.reset()
    setSignature(null)
    setConfirmed(false)
  }

  const input = (field: 'procedure' | 'treatment' | 'product' | 'zones', label: string, placeholder: string) => (
    <Field data-invalid={errors[field] !== undefined}>
      <FieldLabel htmlFor={`consent-${field}`}>{label}</FieldLabel>
      <Input
        id={`consent-${field}`}
        placeholder={placeholder}
        aria-invalid={errors[field] !== undefined}
        value={values[field]}
        onChange={(event) => setValues({ ...values, [field]: event.target.value })}
      />
      <FieldError>{errors[field]}</FieldError>
    </Field>
  )

  return (
    // While it is being saved the dialog stays: closing it would hide whether it was.
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl"
        // Neither a touch outside nor Escape may lose the signature.
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => text !== undefined && event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{fixedKind === undefined ? 'Nuevo consentimiento' : KINDS[fixedKind]}</DialogTitle>
          <DialogDescription>
            {text === undefined
              ? 'Completa los datos para preparar el texto que leerá el paciente.'
              : 'Lean el texto con calma antes de firmar.'}
          </DialogDescription>
        </DialogHeader>
        {failure !== undefined && (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        {text === undefined ? (
          <form className="grid gap-4" noValidate onSubmit={handleRead}>
            <fieldset disabled={busy} className="grid gap-4">
              {fixedKind === undefined && (
                <Choices
                  legend="Consentimiento"
                  options={KINDS}
                  value={kind}
                  onChange={(chosen) => {
                    setKind(chosen as ConsentKind)
                    preview.reset()
                  }}
                />
              )}
              {kind === 'procedure' && input('procedure', 'Procedimiento por realizar', 'Toxina botulínica')}
              {kind === 'photos' && (
                <>
                  <Choices
                    legend="¿Para qué autoriza las fotografías?"
                    options={USES}
                    value={values.use}
                    error={errors.use}
                    onChange={(use) => setValues({ ...values, use })}
                  />
                  <Choices
                    legend="¿Autoriza que se muestre su rostro completo?"
                    options={FACES}
                    value={values.face}
                    error={errors.face}
                    onChange={(face) => setValues({ ...values, face })}
                  />
                </>
              )}
              {kind === 'product' && (
                <>
                  {input('treatment', 'Tratamiento', 'Relleno de labios')}
                  {input('product', 'Producto', 'Ácido hialurónico')}
                  {input('zones', 'Zona a tratar', 'Labios')}
                </>
              )}
            </fieldset>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                Leer consentimiento
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <ConsentText text={text.text} />
            <SignaturePad disabled={busy} onChange={setSignature} />
            <label className="flex items-start gap-3 text-sm">
              <Checkbox
                className="mt-0.5"
                disabled={busy}
                checked={confirmed}
                onCheckedChange={(checked) => setConfirmed(checked === true)}
              />
              El paciente leyó el consentimiento y firma libre y voluntariamente.
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={correct}>
                Corregir datos
              </Button>
              <Button
                type="button"
                disabled={busy || signature === null || !confirmed}
                onClick={() => signature !== null && sign.mutate({ text_hash: text.text_hash, signature })}
              >
                Firmar consentimiento
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

type ChoicesProps = {
  legend: string
  options: Record<string, string>
  value: string
  error?: string | undefined
  onChange: (value: string) => void
}

function Choices({ legend, options, value, error, onChange }: ChoicesProps) {
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className="mb-0">
        {legend}
      </FieldLegend>
      <RadioGroup aria-label={legend} aria-invalid={error !== undefined} value={value} onValueChange={onChange}>
        {Object.entries(options).map(([option, label]) => (
          <label key={option} className="flex items-center gap-3 text-sm">
            <RadioGroupItem value={option} aria-invalid={error !== undefined} />
            {label}
          </label>
        ))}
      </RadioGroup>
      <FieldError>{error}</FieldError>
    </FieldSet>
  )
}

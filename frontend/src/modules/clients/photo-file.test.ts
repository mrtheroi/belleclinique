import { toJpeg } from './photo-file'

const file = new File(['x'], 'foto.heic')

function stubImage(width: number, height: number) {
  const open = vi.fn(async () => ({ width, height, close: vi.fn() }))
  vi.stubGlobal('createImageBitmap', open)
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D)
  const sizes: number[][] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement, type) {
    sizes.push([this.width, this.height])
    return `data:${type};base64,X`
  })
  return { open, drawImage, sizes }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it.each([
  ['shrinks a large photo keeping its shape', 3000, 4000, [1500, 2000]],
  ['shrinks one lying on its side', 4000, 3000, [2000, 1500]],
  ['leaves a small one at its size', 600, 800, [600, 800]],
])('%s', async (_name, width, height, expected) => {
  const { open, drawImage, sizes } = stubImage(width, height)

  await expect(toJpeg(file)).resolves.toBe('data:image/jpeg;base64,X')
  // Upright, as the phone took it.
  expect(open).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' })
  expect(sizes).toEqual([expected])
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, ...expected)
})

it('refuses a file the browser cannot open', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('unsupported')))

  await expect(toJpeg(file)).rejects.toThrow()
})

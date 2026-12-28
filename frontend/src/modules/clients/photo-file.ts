/** As much as the server takes, and enough to compare two photos. */
const MAX_SIDE = 2000

/** The photo upright, no larger than needed and as a JPEG data URL; it fails when the browser cannot open the file. */
export async function toJpeg(file: File): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const pen = canvas.getContext('2d')
  if (pen === null) throw new Error('This browser cannot draw the photo')
  pen.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.88)
}

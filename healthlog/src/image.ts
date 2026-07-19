const MAX_DIMENSION = 1280
const JPEG_QUALITY = 0.8

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('無法讀取圖片'))
    img.src = url
  })
}

/**
 * Downscale to ≤1280px and re-encode as JPEG so a 4MB camera photo stores
 * as a few hundred KB. Falls back to the original blob if decoding fails or
 * compression wouldn't make it smaller (e.g. tiny images).
 */
export async function compressImage(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight),
    )
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, width, height)

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    )
    if (!compressed || compressed.size >= file.size) return file
    return compressed
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}

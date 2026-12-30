import type { Grid, center } from './grid'

export function pixels(source: HTMLImageElement, maxWidth: number, maxHeight: number) {
  const scale = Math.min(1, maxWidth / source.naturalWidth, maxHeight / source.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(source.naturalWidth * scale)
  canvas.height = Math.round(source.naturalHeight * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

export function enlarge(grid: Grid, from: ImageData, to: ImageData): Grid {
  const sx = to.width / from.width,
    sy = to.height / from.height
  return {
    x: (grid.x + 0.5) * sx - 0.5,
    y: (grid.y + 0.5) * sy - 0.5,
    dx: grid.dx * sx,
    dy: grid.dy * sy,
    tilt: grid.tilt && { ...grid.tilt, xy: grid.tilt.xy * sx, yx: grid.tilt.yx * sy },
  }
}

export async function decode(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

// Retain only the inner artwork of a new souvenir.
export function thumbnail(image: ImageData, { x, y, dx, dy, xy, yx }: ReturnType<typeof center>) {
  const diameter = Math.ceil(Math.max(Math.hypot(dx, xy), Math.hypot(dy, yx)))
  const source = document.createElement('canvas')
  source.width = source.height = diameter
  source.getContext('2d')!.putImageData(image, Math.round(diameter / 2 - x), Math.round(diameter / 2 - y))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  const ctx = canvas.getContext('2d')!
  ctx.beginPath()
  ctx.arc(20, 20, 20, 0, Math.PI * 2)
  ctx.clip()
  const scale = 40 / (0.6 * (dx * dy - xy * yx))
  ctx.setTransform(scale * dy, -scale * yx, -scale * xy, scale * dx, 20, 20)
  ctx.drawImage(source, -diameter / 2, -diameter / 2)
  return canvas.toDataURL()
}


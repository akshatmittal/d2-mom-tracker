import { maxSlots, type Grid } from './grid'

// Small 5x7 glyphs for the optional progress ratio above the grid. A poor read
// is discarded, and the counter never silently overrides the icon colors.
const digits = [
  '01110 11011 10001 10001 10001 11011 01110',
  '00110 11010 00010 00010 00010 00010 00010',
  '01110 10001 00001 00010 00100 01000 11111',
  '11110 00001 00001 01110 00001 00001 11110',
  '00010 00110 01010 10010 11111 00010 00010',
  '11111 10000 10000 11110 00001 00001 11110',
  '00111 01000 10000 11110 10001 10001 01110',
  '11111 00001 00010 00010 00100 00100 01000',
  '01110 10001 10001 01110 10001 10001 01110',
  '01110 10001 10001 01111 00001 00010 11100',
].map((s) => s.replaceAll(' ', ''))

function runs(length: number, test: (i: number) => boolean) {
  const ranges = []
  for (let i = 0; i < length; i++) {
    if (!test(i)) continue
    const start = i
    while (i + 1 < length && test(i + 1)) i++
    ranges.push({ start, size: i - start + 1 })
  }
  return ranges
}

export function readCounter(image: ImageData, grid: Grid) {
  const x = Math.max(0, Math.round(grid.x - grid.dx * 0.58))
  const y = Math.max(0, Math.round(grid.y - grid.dy * 1.35))
  const w = Math.round(grid.dx * 4.5)
  const h = Math.round(grid.y - grid.dy * 0.7) - y
  if (h < 7 || grid.dx < 37) return null
  const channel = (u: number, v: number) => image.data[4 * ((y + v) * image.width + x + u) + 1]
  const ink = new Uint8Array(w * h)
  for (let v = 0; v < h; v++) {
    let background = 0
    for (let u = 0; u < w; u++) background += channel(u, v)
    for (let u = 0; u < w; u++) ink[v * w + u] = Number(channel(u, v) > background / w + 29)
  }
  const lines = runs(h, (v) => ink.subarray(v * w, (v + 1) * w).some(Boolean))
  for (const line of lines) {
    if (line.size < 0.13 * grid.dy || line.size > 0.32 * grid.dy) continue
    const pixels = (u: number, v: number) => ink[(line.start + v) * w + u]
    const chars = runs(w, (u) => {
      for (let v = 0; v < line.size; v++) if (pixels(u, v)) return true
      return false
    })
    if (chars.length < 5) continue
    let text = ''
    for (const { start, size } of chars) {
      const rows = runs(line.size, (v) => {
        for (let u = 0; u < size; u++) if (pixels(start + u, v)) return true
        return false
      })
      const top = rows[0].start,
        height = rows.at(-1)!.start + rows.at(-1)!.size - top
      if (height < 0.125 * grid.dy || size > 0.18 * grid.dx) {
        text += '?'
        continue
      }
      const errors = digits.map(() => 0)
      for (let v = 0; v < height; v++) {
        for (let u = 0; u < size; u++) {
          const index = Math.floor(((v + 0.5) * 7) / height) * 5 + Math.floor(((u + 0.5) * 5) / size)
          const on = pixels(start + u, top + v)
          for (let i = 0; i < 10; i++) errors[i] += Math.abs(Number(digits[i][index]) - on)
        }
      }
      const min = Math.min(...errors)
      text += min / (height * size) > 0.36 ? '?' : errors.indexOf(min)
    }
    const slash = text.length - 4
    const total = Number(text.slice(-3))
    if (!Number.isInteger(total) || total < 100 || total > maxSlots) continue
    if (slash < 1) continue
    let start = slash - 1
    while (start > 0 && chars[start].start - chars[start - 1].start - chars[start - 1].size < 0.058 * grid.dx)
      start--
    const match = text.slice(start, slash).match(/^(\d{1,3})$/)
    if (match && Number(match[1]) <= total) return { collected: Number(match[1]), total }
  }
  return null
}


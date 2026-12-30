import { detectGrid, type Grid } from './grid'
import { match } from './match'
import { enlarge } from './images'

export type Request = {
  full: ImageData
  small: ImageData
  atlas: ImageData
  local: (ImageData | null)[]
  photo: boolean
  grid?: Grid
  size?: number
}

function scan(data: Request, photo: boolean, grid?: Grid) {
  const { full, small, atlas } = data
  let fit: Grid
  if (grid && (data.size || !grid.tilt)) {
    fit = grid
  } else {
    const hint = grid?.tilt ? enlarge(grid, full, small) : undefined
    const auto = detectGrid(small, photo, hint)
    if (!auto) throw new Error('No complete grid found. Set the corners below.')
    fit = enlarge(auto, small, full)
  }
  const result = match(full, atlas, fit, data.local, data.size, photo)
  if (result.quality < 0.59) throw new Error('The icons were unclear. Check the grid alignment.')
  return { grid: fit, result }
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  // Uploads and clipboard images can also be photos. Retry a weak
  // flat fit or an apparent all-colored grid with camera correction.
  let best: ReturnType<typeof scan> | undefined
  let error = ''
  const { grid, photo } = data
  const attempts = photo && (!grid || grid.tilt) ? [true] : [false, true]
  for (const perspective of attempts) {
    try {
      const fit = perspective && !grid?.tilt && !data.size ? undefined : grid
      const candidate = scan(data, photo || perspective, fit)
      const { quality, boundary, matches } = candidate.result
      if (!best || quality >= best.result.quality - 0.01) best = candidate
      if (quality >= 0.8 && boundary < matches.length) break
    } catch (e) {
      error = (e as Error).message
    }
  }
  self.postMessage(best ?? { error })
}


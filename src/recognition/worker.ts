/*!
MIT License

Copyright (c) 2026 Elandig

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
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


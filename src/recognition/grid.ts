export type Point = { x: number; y: number }
export type Grid = Point & { dx: number; dy: number; tilt?: { xy: number; yx: number; g: number; h: number } }
export const columns = 12
export const maxSlots = 384
const fullRows = 15
const coreRows = fullRows - 1
const core = columns * coreRows

// Project two rows from their outer icon centers, clockwise from top left.
// Manual calibration uses the first and last complete rows.
export function photoGrid([a, b, c, d]: Point[], span = fullRows - 1): Grid | null {
  const bx = b.x - c.x,
    by = b.y - c.y,
    dx = d.x - c.x,
    dy = d.y - c.y
  const sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y
  const det = bx * dy - by * dx
  if (det >= 0) return null
  const g = (sx * dy - sy * dx) / det
  const h = (bx * sy - by * sx) / det
  if (Math.abs(g) + Math.abs(h) > 0.55 || b.x - a.x < 110 || d.y - a.y < 10 * span) return null
  return {
    x: a.x,
    y: a.y,
    dx: ((b.x - a.x) * (1 + g)) / 11,
    dy: ((d.y - a.y) * (1 + h)) / span,
    tilt: { xy: ((d.x - a.x) * (1 + h)) / span, yx: ((b.y - a.y) * (1 + g)) / 11, g: g / 11, h: h / span },
  }
}

export function center(grid: Grid, i: number) {
  return project(grid, i % columns, Math.floor(i / columns))
}

function project(grid: Grid, u: number, v: number) {
  const { xy, yx, g, h } = grid.tilt ?? { xy: 0, yx: 0, g: 0, h: 0 }
  const z = 1 + g * u + h * v
  const x = (u * grid.dx + v * xy) / z,
    y = (u * yx + v * grid.dy) / z
  return {
    x: grid.x + x,
    y: grid.y + y,
    dx: (grid.dx - g * x) / z,
    dy: (grid.dy - h * y) / z,
    xy: (xy - h * x) / z,
    yx: (yx - g * y) / z,
  }
}

// Edge normals of a circle meet at its center. Vote for both polarities so
// light rims, dark rims and uncollected icons contribute equally.
function circlePeaks({ width: w, height: h, data }: ImageData, maxRadius: number) {
  const gray = new Float32Array(w * h)
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2]) / 4
  }
  const pos = new Int32Array(w * h)
  const nx = new Float32Array(w * h),
    ny = new Float32Array(w * h)
  let n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let i = y * w + 1; i < (y + 1) * w - 1; i++) {
      const gx =
        2 * (gray[i + 1] - gray[i - 1]) +
        gray[i - w + 1] -
        gray[i - w - 1] +
        gray[i + w + 1] -
        gray[i + w - 1]
      const gy =
        2 * (gray[i + w] - gray[i - w]) +
        gray[i + w + 1] -
        gray[i - w + 1] +
        gray[i + w - 1] -
        gray[i - w - 1]
      const m = Math.sqrt(gx * gx + gy * gy)
      if (m < 38) continue
      pos[n] = i
      nx[n] = gx / m
      ny[n++] = gy / m
    }
  }

  const votes = new Uint16Array(w * h),
    heat = new Float32Array(w * h)
  const radius = new Uint8Array(w * h)
  for (let r = 4; r <= maxRadius; r++) {
    votes.fill(0)
    for (let j = 0; j < n; j++) {
      const offset = Math.round(r * nx[j]) + w * Math.round(r * ny[j])
      votes[pos[j] + offset]++
      votes[pos[j] - offset]++
    }
    for (let i = w * r; i < w * (h - r); i++) {
      const support =
        votes[i - w - 1] +
        votes[i - w] +
        votes[i - w + 1] +
        votes[i - 1] +
        votes[i] +
        votes[i + 1] +
        votes[i + w - 1] +
        votes[i + w] +
        votes[i + w + 1]
      const value = (support - 13) / (r + 6)
      if (value > heat[i]) {
        heat[i] = value
        radius[i] = r
      }
    }
  }

  const peaks = []
  for (let i = 3 * w; i < (h - 3) * w; i++) {
    if (heat[i] < 0.9) continue
    let best = true
    for (let a = -2; a <= 2 && best; a++) {
      for (let b = -2; b <= 2; b++) {
        const j = i + a * w + b
        if (heat[j] > heat[i] || (heat[j] === heat[i] && j < i)) best = false
      }
    }
    if (best) peaks.push({ x: i % w, y: Math.floor(i / w), r: radius[i], value: Math.min(7, heat[i]) })
  }
  return peaks.sort((a, b) => b.value - a.value).slice(0, 3000)
}

// Use all the circle centers to correct small errors in the four anchors.
// Solve the two projection equations per inlier by least squares.
function refinePhoto(grid: Grid, peaks: ReturnType<typeof circlePeaks>, tolerance = 0.21): Grid {
  const sums = Array.from({ length: 8 }, () => new Float64Array(9))
  function add(row: number[]) {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 9; j++) sums[i][j] += row[i] * row[j]
    }
  }
  let n = 0
  for (let i = 0; i < 180; i++) {
    const pt = center(grid, i)
    const p = peaks.find(
      (p) =>
        Math.abs(p.x - pt.x) < pt.dx * tolerance &&
        Math.abs(p.y - pt.y) < pt.dy * tolerance &&
        p.r > pt.dx * 0.23 &&
        p.r < pt.dx * 0.52,
    )
    if (!p) continue
    const u = i % columns,
      v = Math.floor(i / columns)
    add([1, u, v, 0, 0, 0, -u * p.x, -v * p.x, p.x])
    add([0, 0, 0, 1, u, v, -u * p.y, -v * p.y, p.y])
    n++
  }
  if (n < 65) return grid
  for (let i = 0; i < 8; i++) {
    const pivot = sums[i][i]
    if (Math.abs(pivot) < 1e-8) return grid
    for (let k = i; k < 9; k++) sums[i][k] /= pivot
    for (let j = 0; j < 8; j++) {
      if (j === i) continue
      const factor = sums[j][i]
      for (let k = i; k < 9; k++) sums[j][k] -= factor * sums[i][k]
    }
  }
  const [x, a, b, y, d, e, g, h] = sums.map((row) => row[8])
  const fit = { x, y, dx: a - x * g, dy: e - y * h, tilt: { xy: b - x * h, yx: d - y * g, g, h } }
  // Tighten the fit after the initial correction so artwork edges and
  // nearby text don't pull the grid away from the circular rims.
  return tolerance > 0.1 ? refinePhoto(fit, peaks, 0.09) : fit
}

// A photo can lose entire corners. Use any two well-separated rows
// to estimate the perspective, then find the top of the grid.
function detectPhoto(peaks: ReturnType<typeof circlePeaks>, heat: Float32Array, width: number) {
  const anchors = peaks.slice(0, 650)
  const rows = []
  function support(x: number, y: number) {
    const col = Math.round(x)
    if (col < 0 || col >= width) return 0
    return heat[Math.round(y) * width + col] ?? 0
  }
  for (const left of anchors) {
    for (const right of anchors) {
      const run = right.x - left.x,
        rise = right.y - left.y
      if (run < 120 || Math.abs(rise) > run * 0.32) continue
      if (Math.min(left.r, right.r) < (0.2 * run) / 11 || Math.max(left.r, right.r) > (0.55 * run) / 10)
        continue
      // A blurred corner may have no peak. Try the adjacent column as
      // an anchor and extrapolate one slot past either end of the row.
      for (const span of [11, 10]) {
        const dx = run / span,
          dy = rise / span
        if (dx < 12) continue
        let score = left.value + right.value
        for (let i = 1; i < span; i++) {
          let best = 0
          for (let j = -4; j <= 4; j++) {
            const u = i + j * 0.1
            best = Math.max(best, support(left.x + dx * u, left.y + dy * u))
          }
          score += best
        }
        if (score <= 12) continue
        if (span === 11) {
          rows.push({ left, right, dx, score })
        } else {
          rows.push({ left: { x: left.x - dx, y: left.y - dy }, right, dx, score })
          rows.push({ left, right: { x: right.x + dx, y: right.y + dy }, dx, score })
        }
      }
    }
  }
  rows.sort((a, b) => b.score - a.score)
  const height = heat.length / width
  // Keep the search from filling up with overlapping guesses for a
  // single high-contrast row.
  const lines: typeof rows = []
  for (const row of rows) {
    const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < row.dx * 0.35
    if (!lines.some((line) => near(row.left, line.left) && near(row.right, line.right))) lines.push(row)
    if (lines.length === 600) break
  }
  const minSpan = 9
  const tops = lines.filter((r) => height - r.left.y >= r.dx * minSpan).slice(0, 180)
  const bottoms = lines.filter((r) => r.left.y >= r.dx * minSpan).slice(0, 100)
  let winner: Grid | null = null,
    best = core * 0.65
  const scores = new Float32Array(2 * fullRows - minSpan)
  for (const top of tops) {
    for (const bottom of bottoms) {
      const pitch = (top.dx + bottom.dx) / 2
      const length = (bottom.left.y + bottom.right.y - top.left.y - top.right.y) / (2 * pitch)
      if (length < minSpan - 1 || length > fullRows + 1 || Math.abs(top.left.x - bottom.left.x) > pitch * 5)
        continue
      const corners = [top.left, top.right, bottom.right, bottom.left]
      // Perspective can change the apparent spacing by a row.
      const estimate = Math.round(length)
      for (let span = Math.max(minSpan, estimate - 1); span <= Math.min(fullRows - 1, estimate + 1); span++) {
        const grid = photoGrid(corners, span)
        if (!grid) continue
        // Score all possible rows once, including the row above the grid.
        // Penalize candidate grids with more icons beyond the side edges.
        const extra = fullRows - 1 - span
        for (let i = 0; i <= fullRows + extra; i++) {
          const row = i - extra - 1
          let score = 0
          for (let col = -1; col <= columns; col++) {
            const pt = project(grid, col, row)
            score += support(pt.x, pt.y) * (col === -1 || col === columns ? -1 : 1)
          }
          scores[i] = score
        }
        // Slide the window of complete rows over both anchors.
        for (let i = 0; i <= extra; i++) {
          let score = -scores[i]
          for (let j = 1; j <= fullRows; j++) score += scores[i + j]
          if (score <= best) continue
          const first = i - extra
          const last = first + fullRows - 1
          const fit = photoGrid([
            project(grid, 0, first),
            project(grid, columns - 1, first),
            project(grid, columns - 1, last),
            project(grid, 0, last),
          ])
          if (!fit) continue
          best = score
          winner = fit
        }
      }
    }
  }
  return winner
}

export function detectGrid(image: ImageData, photo = false, hint?: Grid): Grid | null {
  const { width: w, height: h } = image
  const maxPitch = Math.min(w / (columns - 0.5), h / (coreRows - 0.5))
  const peaks = circlePeaks(image, Math.ceil(maxPitch * 0.49))
  if (hint) return refinePhoto(hint, peaks)
  if (peaks.length < 60) return null

  // Allow for subpixel rounding and larger errors on blurry camera previews.
  const heat = new Float32Array(w * h)
  for (const { x, y, value, r } of peaks) {
    const blur = Math.max(2, Math.ceil(r * (photo ? 0.68 : 0.34)))
    for (let j = -blur; j <= blur; j++) {
      for (let i = -blur; i <= blur; i++) {
        const k = (y + j) * w + x + i
        heat[k] = Math.max(heat[k], value * (1 - (i * i + j * j) / (blur * blur)))
      }
    }
  }

  if (photo) {
    const fit = detectPhoto(peaks, heat, w)
    if (fit) return refinePhoto(fit, peaks)
  }
  let best = 0,
    grid: Grid | null = null
  const offsets = new Int32Array(core)
  // Any of the upper-left four circles can anchor a trial, even if a tooltip
  // or cursor obscures the first slot. Prefer the top edge of longer grids.
  for (let pitch = 13; pitch <= maxPitch; pitch += 0.2) {
    for (let i = 0; i < offsets.length; i++) {
      offsets[i] = Math.round((i % 12) * pitch) + w * Math.round(Math.floor(i / 12) * pitch)
    }
    for (const peak of peaks) {
      if (peak.r < pitch * 0.2 || peak.r > pitch * 0.53) continue
      for (const anchor of [0, 1, 12, 13]) {
        const x = peak.x - Math.round((anchor % 12) * pitch)
        const y = peak.y - Math.round(Math.floor(anchor / 12) * pitch)
        if (x < pitch * 0.2 || y < pitch * 0.2 || x + 11.2 * pitch >= w || y + (coreRows - 0.8) * pitch >= h)
          continue
        let score = 0
        const base = y * w + x
        for (let i = 0; i < core; i++) score += heat[base + offsets[i]]
        if (y >= pitch) {
          const above = base - w * Math.round(pitch)
          for (let i = 0; i < columns; i++) score -= heat[above + offsets[i]]
        }
        if (score > best) {
          best = score
          grid = { x, y, dx: pitch, dy: pitch }
        }
      }
    }
  }
  if (!grid || best < core * 0.48) return null

  // Refit both axes independently using all inliers.
  for (let iteration = 0; iteration < 2; iteration++) {
    let n = 0,
      sx = 0,
      sy = 0,
      sc = 0,
      sr = 0,
      scc = 0,
      srr = 0,
      scx = 0,
      sry = 0
    const used = new Set<number>()
    for (const p of peaks) {
      const c = Math.round((p.x - grid.x) / grid.dx)
      const r = Math.round((p.y - grid.y) / grid.dy)
      const i = r * 12 + c
      if (c < 0 || c >= 12 || r < 0 || i >= core || used.has(i)) continue
      const pt = center(grid, i)
      if (Math.hypot(p.x - pt.x, p.y - pt.y) > grid.dx * 0.13) continue
      used.add(i)
      n++
      sx += p.x
      sy += p.y
      sc += c
      sr += r
      scc += c * c
      srr += r * r
      scx += c * p.x
      sry += r * p.y
    }
    if (n < 65) return null
    const dx = (n * scx - sc * sx) / (n * scc - sc * sc)
    const dy = (n * sry - sr * sy) / (n * srr - sr * sr)
    grid = { dx, dy, x: (sx - dx * sc) / n, y: (sy - dy * sr) / n }
  }
  return grid
}

// A rim or the artwork edge should be visible in most directions. Count
// contiguous slots independently of the catalogue and optional text counter.
export function gridSize(image: ImageData, grid: Grid) {
  let total = 0
  for (let i = 0; i < maxSlots; i++) {
    const slot = center(grid, i)
    const { x, y } = slot
    if (x < 0 || y < 0 || x >= image.width || y + slot.dy * 0.31 >= image.height - 1) break
    let edges = 0
    for (let a = 0; a < 24; a++) {
      const cos = Math.cos((a * Math.PI) / 12),
        sin = Math.sin((a * Math.PI) / 12)
      const dx = slot.dx * cos + slot.xy * sin
      const dy = slot.dy * sin + slot.yx * cos
      let min = 255,
        max = 0
      for (let r = 0.23; r < 0.45; r += 0.02) {
        const u = Math.round(x + r * dx),
          v = Math.round(y + r * dy)
        if (u < 0 || u >= image.width || v < 0 || v >= image.height) continue
        const light = image.data[(v * image.width + u) * 4 + 1]
        min = Math.min(min, light)
        max = Math.max(max, light)
      }
      if (max - min >= 14) edges++
    }
    if (edges >= 14) total = i + 1
    if (i - total >= 2 && i >= core) break
  }
  return total
}


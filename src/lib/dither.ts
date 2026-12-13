export type Rgba = readonly [r: number, g: number, b: number, a: number]

export type DitherOptions = {
  /** Colors from t = 0 to t = 1. Two or more. */
  palette: readonly Rgba[]
  /** `linear` runs along `angle` (degrees, 0 = left → right); `radial` runs from the center out. */
  mode: "linear" | "radial"
  angle?: number
}

// 4×4 ordered-dither thresholds, centered in (0, 1).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)

export function hex(color: string, alpha = 1): Rgba {
  const n = parseInt(color.replace("#", ""), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, Math.round(alpha * 255)]
}

export const TRANSPARENT: Rgba = [0, 0, 0, 0]

/** Position along the gradient for pixel (x, y), in [0, 1]. */
export function gradientT(x: number, y: number, w: number, h: number, mode: DitherOptions["mode"], angle = 0) {
  const u = w > 1 ? x / (w - 1) : 0.5
  const v = h > 1 ? y / (h - 1) : 0.5
  if (mode === "radial") return Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2)
  const rad = (angle * Math.PI) / 180
  const [cx, cy] = [Math.cos(rad), Math.sin(rad)]
  const lo = Math.min(0, cx) + Math.min(0, cy)
  const hi = Math.max(0, cx) + Math.max(0, cy)
  return hi === lo ? 0 : (u * cx + v * cy - lo) / (hi - lo)
}

/** RGBA pixels of a gradient quantized to the palette with ordered dithering. */
export function ditherPixels(w: number, h: number, { palette, mode, angle }: DitherOptions) {
  const out = new Uint8ClampedArray(w * h * 4)
  const segments = palette.length - 1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const scaled = gradientT(x, y, w, h, mode, angle) * segments
      const i = Math.min(segments - 1, Math.floor(scaled))
      const pick = scaled - i > BAYER[(y % 4) * 4 + (x % 4)] ? palette[i + 1] : palette[i]
      out.set(pick, (y * w + x) * 4)
    }
  }
  return out
}

import { describe, expect, it } from "vitest"

import { ditherPixels, gradientT, hex } from "./dither"

const pixelAt = (px: Uint8ClampedArray, w: number, x: number, y: number) => [...px.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]

describe("dither", () => {
  it("parses hex colors", () => {
    expect(hex("#ff2ea6")).toEqual([255, 46, 166, 255])
  })

  it("runs a linear gradient along the angle", () => {
    expect(gradientT(0, 0, 10, 10, "linear", 0)).toBe(0)
    expect(gradientT(9, 0, 10, 10, "linear", 0)).toBe(1)
    expect(gradientT(0, 9, 10, 10, "linear", 90)).toBe(1)
  })

  it("is the first color at the start and the last at the end", () => {
    const black = hex("#000000")
    const white = hex("#ffffff")
    const px = ditherPixels(16, 1, { palette: [black, white], mode: "linear", angle: 0 })
    expect(pixelAt(px, 16, 0, 0)).toEqual([...black])
    expect(pixelAt(px, 16, 15, 0)).toEqual([...white])
  })

  it("mixes the two colors evenly halfway along", () => {
    const white = [255, 255, 255, 255]
    const px = ditherPixels(17, 4, { palette: [hex("#000000"), hex("#ffffff")], mode: "linear", angle: 0 })
    const middle = [0, 1, 2, 3].map((y) => pixelAt(px, 17, 8, y))
    expect(middle.filter((p) => p.join() === white.join())).toHaveLength(2)
  })
})

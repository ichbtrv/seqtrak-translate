"use client"

import { useEffect, useRef } from "react"

import { type DitherOptions, ditherPixels, hex, type Rgba, TRANSPARENT } from "@/lib/dither"
import { cn } from "@/lib/utils"

/** Canvas palette. Brighter than the CSS text tokens: these are pixels, not type. */
export const INK = {
  white: hex("#ffffff"),
  pink: hex("#ffd3ee"),
  signal: hex("#ff2ea6"),
  data: hex("#3047ff"),
  clear: TRANSPARENT,
} satisfies Record<string, Rgba>

type Props = DitherOptions & {
  /** Size of one dither pixel in CSS pixels. */
  pixel?: number
  className?: string
}

/** A gradient drawn as ordered-dither pixels. Redraws when its box resizes. */
export function Dither({ palette, mode, angle = 0, pixel = 3, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const key = `${palette.map((c) => c.join(",")).join("|")}:${mode}:${angle}:${pixel}`

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const draw = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth / pixel))
      const h = Math.max(1, Math.round(canvas.clientHeight / pixel))
      if (canvas.width === w && canvas.height === h && canvas.dataset.key === key) return
      canvas.width = w
      canvas.height = h
      canvas.dataset.key = key
      ctx.putImageData(new ImageData(ditherPixels(w, h, { palette, mode, angle }), w, h), 0, 0)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
    // `key` captures palette, mode, angle and pixel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return <canvas ref={ref} aria-hidden className={cn("block size-full [image-rendering:pixelated]", className)} />
}

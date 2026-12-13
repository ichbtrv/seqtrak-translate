import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm border font-mono text-[11px] font-medium tracking-[0.1em] whitespace-nowrap uppercase transition-[background-color,border-color,color,transform] duration-100 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-input bg-panel text-foreground hover:border-foreground/35 hover:bg-accent",
        primary: "border-foreground bg-foreground text-background hover:bg-foreground/85",
        signal: "border-signal bg-signal/15 text-signal shadow-[0_0_16px_-4px_var(--signal)]",
        ghost: "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
      },
      size: {
        default: "h-7 px-2.5",
        lg: "h-9 px-4",
        icon: "size-7",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }

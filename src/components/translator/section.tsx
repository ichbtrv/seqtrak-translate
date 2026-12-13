import { cn } from "@/lib/utils"

export function Section({
  index,
  title,
  aside,
  children,
  className,
}: {
  index: string
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("min-w-0", className)} aria-labelledby={`section-${index}`}>
      <header className="mb-4 grid grid-cols-[3rem_1fr_auto] items-baseline border-t border-foreground/25 pt-2.5">
        <span className="font-mono text-sm text-muted-foreground tabular-nums">{index}</span>
        <h2 id={`section-${index}`} className="text-[15px] font-medium tracking-tight">{title}</h2>
        {aside && <div className="flex items-center gap-3">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

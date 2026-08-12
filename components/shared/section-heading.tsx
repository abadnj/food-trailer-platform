import { cn } from "@/lib/utils"

/**
 * Consistent section heading for the public site: optional eyebrow label,
 * heading and supporting copy, with an optional trailing action slot.
 *
 * `as` keeps the heading level correct for the surrounding document outline —
 * a page has one h1, sections below it use h2.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  as: Heading = "h2",
  align = "left",
  tone = "default",
  className,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
  as?: "h1" | "h2" | "h3"
  align?: "left" | "center"
  tone?: "default" | "inverse"
  className?: string
}) {
  const centered = align === "center"
  const inverse = tone === "inverse"

  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-4",
        centered && "flex-col items-center justify-center text-center",
        className
      )}
    >
      <div className={cn(centered && "max-w-2xl")}>
        {eyebrow && (
          <p
            className={cn(
              "text-sm font-semibold uppercase tracking-widest",
              inverse ? "text-orange-400" : "text-orange-600"
            )}
          >
            {eyebrow}
          </p>
        )}
        <Heading
          className={cn(
            "mt-2 text-2xl font-bold tracking-tight sm:text-3xl",
            Heading === "h1" && "text-3xl sm:text-4xl lg:text-5xl"
          )}
        >
          {title}
        </Heading>
        {description && (
          <p
            className={cn(
              "mt-3 max-w-2xl text-base",
              inverse ? "text-stone-300" : "text-muted-foreground"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

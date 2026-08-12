import { cn } from "@/lib/utils"

/**
 * Dark industrial hero band used at the top of the homepage and marketing
 * pages. The warm radial wash stands in for photography until real imagery is
 * available, and keeps text contrast predictable in the meantime.
 */
export function HeroSection({
  eyebrow,
  title,
  description,
  actions,
  stats,
  size = "default",
  className,
}: {
  eyebrow?: string
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  stats?: { label: string; value: string }[]
  size?: "default" | "compact"
  className?: string
}) {
  return (
    <section className={cn("relative overflow-hidden bg-stone-950 text-stone-50", className)}>
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 55%, rgba(234,88,12,0.55), transparent 45%), radial-gradient(circle at 82% 18%, rgba(234,179,8,0.32), transparent 42%)",
        }}
        aria-hidden
      />
      {/* Subtle diagonal hatch for an equipment-yard feel rather than flat SaaS. */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, #fff 0 1px, transparent 1px 12px)",
        }}
        aria-hidden
      />

      <div
        className={cn(
          "relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
          size === "compact" ? "py-14 sm:py-16" : "py-20 sm:py-28"
        )}
      >
        {eyebrow && (
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-400">
            {eyebrow}
          </p>
        )}
        <h1
          className={cn(
            "mt-4 max-w-3xl font-bold tracking-tight",
            size === "compact"
              ? "text-3xl sm:text-4xl"
              : "text-4xl sm:text-5xl lg:text-6xl"
          )}
        >
          {title}
        </h1>
        {description && (
          <div className="mt-6 max-w-2xl text-lg text-stone-300">{description}</div>
        )}
        {actions && <div className="mt-9 flex flex-wrap gap-3">{actions}</div>}

        {stats && stats.length > 0 && (
          <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-6 border-t border-stone-800 pt-8 sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-xs uppercase tracking-wider text-stone-500">
                  {stat.label}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-stone-100">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

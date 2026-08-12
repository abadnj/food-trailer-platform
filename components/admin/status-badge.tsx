import { cn } from "@/lib/utils"
import { formatEnumLabel } from "@/lib/utils/format"
import { Badge } from "@/components/ui/badge"

type Tone = "neutral" | "success" | "warning" | "danger" | "info"

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200",
  success: "bg-emerald-100 text-emerald-800 border-emerald-200",
  warning: "bg-amber-100 text-amber-800 border-amber-200",
  danger: "bg-red-100 text-red-800 border-red-200",
  info: "bg-blue-100 text-blue-800 border-blue-200",
}

const STATUS_TONES: Record<string, Tone> = {
  // Trailers
  available: "success",
  for_sale: "info",
  hold: "warning",
  reserved: "warning",
  rented: "info",
  maintenance: "warning",
  inspection: "warning",
  cleaning: "warning",
  transport: "info",
  sold: "neutral",
  inactive: "neutral",
  retired: "neutral",
  // Customers
  active: "success",
  lead: "info",
  blocked: "danger",
  archived: "neutral",
  // Leads
  new: "info",
  contacted: "warning",
  qualified: "success",
  unqualified: "neutral",
  converted: "success",
  lost: "danger",
  // Quotes
  draft: "neutral",
  requested: "info",
  preparing: "warning",
  sent: "info",
  viewed: "info",
  accepted: "success",
  rejected: "danger",
  expired: "neutral",
  // Availability blocks
  cancelled: "neutral",
}

export function StatusBadge({
  status,
  className,
}: {
  status: string | null | undefined
  className?: string
}) {
  if (!status) return <span className="text-muted-foreground">—</span>

  const tone = STATUS_TONES[status] ?? "neutral"

  return (
    <Badge
      variant="outline"
      className={cn(TONE_CLASSES[tone], "font-medium", className)}
    >
      {formatEnumLabel(status)}
    </Badge>
  )
}

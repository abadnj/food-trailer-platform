import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export interface Column<T> {
  key: string
  header: string
  /** Renders the cell in the desktop table and the card body on mobile. */
  cell: (row: T) => React.ReactNode
  /** Hide this column on small desktop widths. */
  hideBelow?: "sm" | "md" | "lg" | "xl"
  className?: string
}

const HIDE_CLASSES: Record<string, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
}

/**
 * Responsive admin table: a real table on large screens, stacked cards on
 * small ones — admin tables should never become an unusable horizontal
 * scroll on a phone.
 */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  emptyState,
  rowHref,
  cardTitle,
}: {
  columns: Column<T>[]
  rows: T[]
  emptyState: React.ReactNode
  rowHref?: (row: T) => string
  /** Heading shown on the mobile card for each row. */
  cardTitle: (row: T) => React.ReactNode
}) {
  if (rows.length === 0) return <>{emptyState}</>

  return (
    <>
      {/* Desktop */}
      <div className="hidden overflow-x-auto rounded-lg border bg-background lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    column.hideBelow && HIDE_CLASSES[column.hideBelow],
                    column.className
                  )}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} className={rowHref ? "cursor-pointer" : undefined}>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={cn(
                      column.hideBelow && HIDE_CLASSES[column.hideBelow],
                      column.className
                    )}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile / tablet cards */}
      <ul className="grid gap-3 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border bg-background p-4">
            <div className="font-medium">{cardTitle(row)}</div>
            <dl className="mt-3 grid gap-2 text-sm">
              {columns.slice(1).map((column) => (
                <div key={column.key} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{column.header}</dt>
                  <dd className="text-right">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}

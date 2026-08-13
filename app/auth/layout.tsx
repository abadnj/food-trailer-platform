import Link from "next/link"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <Link href="/" className="mb-8 text-xl font-bold tracking-tight">
        Lone Star Food Trailers
      </Link>
      <main className="w-full max-w-sm">{children}</main>
    </div>
  )
}

import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import { Toaster } from "@/components/ui/sonner"

import "./globals.css"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Lone Star Food Trailers — Rent. Buy. Build.",
    template: "%s | Lone Star Food Trailers",
  },
  description:
    "Food trailer rentals, sales and custom manufacturing. Rent a fully equipped mobile kitchen, buy a trailer, or build your dream rig.",
  // Every other page sets its own canonical; without this the home page — the
  // one most likely to be reached with tracking parameters — has none.
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Lone Star Food Trailers",
    url: siteUrl,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  )
}

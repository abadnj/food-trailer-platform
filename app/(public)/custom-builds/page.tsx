import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Check, Factory, Hammer, Ruler, Wrench } from "lucide-react"

import { BUILD_OPTION_GROUPS, BUILD_PROCESS } from "@/lib/content/custom-builds"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { HeroSection } from "@/components/layout/hero-section"
import { PolicyNotice } from "@/components/shared/policy-notice"
import { SectionHeading } from "@/components/shared/section-heading"

import { CustomBuildForm } from "./custom-build-form"

export const metadata: Metadata = {
  title: "Custom Food Trailer Manufacturing",
  description:
    "Custom food trailer design and manufacturing: sizes and layouts, kitchen equipment, electrical, plumbing, refrigeration, cooking systems, hood and fire suppression.",
  alternates: { canonical: "/custom-builds" },
  openGraph: {
    title: "Custom Food Trailer Manufacturing",
    description:
      "Code-compliant custom food trailers built around how you actually cook.",
    url: "/custom-builds",
  },
}

export default function CustomBuildsPage() {
  return (
    <>
      {/* 1. Hero */}
      <HeroSection
        eyebrow="Custom manufacturing"
        title="Built for your menu, from the frame up"
        description={
          <p>
            We design and fabricate commercial food trailers around the way your
            kitchen actually runs — cook line, utilities, service window and
            compliance engineered together, in one shop.
          </p>
        }
        actions={
          <>
            <Button size="lg" asChild>
              <Link href="#inquiry">
                Start Your Build
                <ArrowRight className="ml-1 size-4" aria-hidden />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 bg-transparent text-stone-100 hover:bg-stone-800 hover:text-stone-50"
              asChild
            >
              <Link href="/rentals">Rent While You Wait</Link>
            </Button>
          </>
        }
      />

      {/* 2. What we build */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="What we build"
              title="Our shop, your rig"
              description="Every build starts with a conversation about your menu, your ticket times and how your team moves in a confined kitchen."
            />
            <div className="mt-5 space-y-4 leading-relaxed text-muted-foreground">
              <p>
                We fabricate in-house — frame, body, systems and finish-out.
                That means one team accountable for the whole trailer, and a
                shop that still knows your unit years later when it needs
                service.
              </p>
              <p>
                Builds are engineered to meet health department and fire code
                requirements, and delivered with the documentation your
                inspectors ask for.
              </p>
            </div>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                {
                  icon: Ruler,
                  text: "Layout designed around your workflow, not a stock floor plan",
                },
                {
                  icon: Hammer,
                  text: "Frame, body and finish-out fabricated in our own shop",
                },
                {
                  icon: Wrench,
                  text: "Electrical, gas, plumbing and suppression installed and tested",
                },
                {
                  icon: Factory,
                  text: "Documentation prepared for health and fire inspection",
                },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-2">
                  <item.icon
                    className="mt-0.5 size-4 shrink-0 text-orange-600"
                    aria-hidden
                  />
                  {item.text}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border bg-muted/40 p-6">
            <h2 className="font-semibold">How a project typically runs</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Scope</dt>
                <dd className="text-right font-medium">
                  Design, fabrication, systems, QA
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Payment</dt>
                <dd className="text-right font-medium">
                  Staged against milestones
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Updates</dt>
                <dd className="text-right font-medium">
                  Progress photos per milestone
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Handover</dt>
                <dd className="text-right font-medium">
                  Walkthrough + documentation
                </dd>
              </div>
            </dl>
            <PolicyNotice className="mt-5">
              Typical timelines, price ranges and deposit schedule depend on
              current shop capacity and equipment lead times. We&apos;ll confirm
              yours in your written estimate rather than quoting a range here.
            </PolicyNotice>
          </div>
        </div>
      </section>

      {/* 3-10. Configuration and equipment options */}
      <section className="border-y bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Capabilities"
            title="What we can specify"
            description="Options we work through during design. Availability and code compliance are confirmed for your specific build and jurisdiction."
          />
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {BUILD_OPTION_GROUPS.map((group) => (
              <Card key={group.id} id={group.id} className="scroll-mt-28">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold">{group.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {group.intro}
                  </p>
                  <ul className="mt-4 grid gap-2">
                    {group.options.map((option) => (
                      <li key={option} className="flex items-start gap-2 text-sm">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-orange-600"
                          aria-hidden
                        />
                        <span>{option}</span>
                      </li>
                    ))}
                  </ul>
                  {group.note && (
                    <p className="mt-4 rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                      {group.note}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Manufacturing process */}
      <section className="bg-stone-950 text-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Process"
            title="How a build comes together"
            description="Seven stages, each with something documented at the end of it."
            tone="inverse"
          />

          {/* Compact stage overview */}
          <ol className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
            {BUILD_PROCESS.map((step, index) => (
              <li key={step.name} className="flex items-center gap-2">
                <span className="rounded-full border border-stone-700 bg-stone-900 px-3 py-1 font-medium text-stone-200">
                  {step.name}
                </span>
                {index < BUILD_PROCESS.length - 1 && (
                  <ArrowRight
                    className="size-3.5 text-stone-600"
                    aria-hidden
                  />
                )}
              </li>
            ))}
          </ol>

          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {BUILD_PROCESS.map((step, index) => (
              <li key={step.name}>
                <span
                  className="flex size-9 items-center justify-center rounded-full bg-orange-600 text-sm font-semibold text-white"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <h3 className="mt-3 font-semibold">{step.name}</h3>
                <p className="mt-2 text-sm text-stone-400">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 12. Custom build request */}
      <section id="inquiry" className="scroll-mt-24 border-t bg-muted/40">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            title="Start your custom build"
            description="Tell us about the trailer you have in mind. We'll follow up within one business day to schedule a design consultation."
          />
          <div className="mt-8">
            <Suspense fallback={<Skeleton className="h-[560px] w-full" />}>
              <CustomBuildForm />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  )
}

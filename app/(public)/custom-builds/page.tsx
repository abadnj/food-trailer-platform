import { Suspense } from "react"
import type { Metadata } from "next"
import {
  ClipboardList,
  Factory,
  FileCheck2,
  Flame,
  Hammer,
  PencilRuler,
  Truck,
  Zap,
} from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/shared/page-header"

import { CustomBuildForm } from "./custom-build-form"

export const metadata: Metadata = {
  title: "Custom Food Trailer Manufacturing",
  description:
    "Custom food trailer design and manufacturing — hood systems, fire suppression, plumbing and equipment packages built around your menu.",
  alternates: { canonical: "/custom-builds" },
  openGraph: {
    title: "Custom Food Trailer Manufacturing",
    description:
      "Code-compliant custom food trailers built around how you actually cook.",
    url: "/custom-builds",
  },
}

const processSteps = [
  {
    icon: ClipboardList,
    title: "1. Discovery",
    description:
      "We start with your menu, volume and service model — then work backward to the equipment and layout that fit.",
  },
  {
    icon: PencilRuler,
    title: "2. Design & quote",
    description:
      "You get a floor plan, equipment list, electrical and plumbing spec, and a fixed written quote with a schedule.",
  },
  {
    icon: Hammer,
    title: "3. Fabrication",
    description:
      "Frame, body, insulation and finish-out built in our shop with progress photos at each milestone.",
  },
  {
    icon: Zap,
    title: "4. Systems & equipment",
    description:
      "Electrical, gas, plumbing, hood and fire suppression installed and pressure-tested to code.",
  },
  {
    icon: FileCheck2,
    title: "5. Inspection & documentation",
    description:
      "Final QA plus the spec documentation your health department and fire marshal will ask for.",
  },
  {
    icon: Truck,
    title: "6. Handover",
    description:
      "Full operational walkthrough, maintenance guidance and ongoing support from a shop that knows your rig.",
  },
]

const capabilities = [
  {
    title: "Sizes & layouts",
    items: [
      "10–32 ft bumper-pull and gooseneck",
      "Single, tandem and triple axle configurations",
      "Concession windows, walk-up and drive-through service",
      "Rear, side and ramp door configurations",
    ],
  },
  {
    title: "Cooking & equipment",
    items: [
      "Fryers, flat tops, charbroilers and ranges",
      "Convection ovens, smokers and tilt skillets",
      "Reach-in, under-counter and walk-in style refrigeration",
      "Espresso, blender and beverage stations",
    ],
  },
  {
    title: "Systems",
    items: [
      "30A/50A/100A electrical service and generator integration",
      "Type I hood systems with fire suppression",
      "Fresh water, wastewater and on-demand water heating",
      "Propane systems with regulated dual-tank setups",
    ],
  },
  {
    title: "Finish & branding",
    items: [
      "Stainless, FRP and diamond-plate finish options",
      "LED lighting packages and rooftop AC",
      "Full vehicle wraps and menu board integration",
      "Awnings, serving counters and prep windows",
    ],
  },
]

export default function CustomBuildsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Custom manufacturing"
        title="Built for your menu, from the frame up"
        description="Code-compliant custom food trailers designed around how you actually cook — not a catalog template."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Factory className="size-6 text-orange-600" aria-hidden />
              Our shop, your rig
            </h2>
            <div className="mt-4 space-y-4 leading-relaxed text-muted-foreground">
              <p>
                Every custom build starts with a conversation about your menu,
                your ticket times and the way your team actually moves in a
                kitchen. Layout follows workflow — not the other way around.
              </p>
              <p>
                We fabricate in-house: frame, body, systems and finish-out. That
                means one team accountable for the whole trailer, and a shop
                that still knows your rig years later when something needs
                service.
              </p>
              <p>
                Builds are engineered to pass health department and fire code
                inspection, and delivered with the documentation your
                inspectors ask for.
              </p>
            </div>
          </div>
          <div className="rounded-xl border bg-muted/40 p-6">
            <h3 className="flex items-center gap-2 font-semibold">
              <Flame className="size-5 text-orange-600" aria-hidden />
              Typical project
            </h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Timeline</dt>
                <dd className="font-medium">8–16 weeks</dd>
              </div>
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Typical range</dt>
                <dd className="font-medium">$45,000 – $150,000</dd>
              </div>
              <div className="flex justify-between gap-4 border-b pb-2">
                <dt className="text-muted-foreground">Deposit</dt>
                <dd className="font-medium">Staged payment schedule</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Includes</dt>
                <dd className="text-right font-medium">
                  Design, fabrication, systems, QA
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Ranges are indicative. Your written quote is fixed to the agreed
              specification.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-stone-950 text-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How a build comes together
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {processSteps.map((step) => (
              <div key={step.title}>
                <step.icon className="size-7 text-orange-400" aria-hidden />
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-stone-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          What we can build
        </h2>
        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          {capabilities.map((group) => (
            <div key={group.title} className="rounded-lg border p-6">
              <h3 className="font-semibold">{group.title}</h3>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {group.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-orange-600" aria-hidden>
                      •
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="inquiry" className="border-t bg-muted/40">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Start your custom build
          </h2>
          <p className="mt-2 text-muted-foreground">
            Tell us about the trailer you have in mind. We&apos;ll follow up within
            one business day to schedule a design consultation.
          </p>
          <div className="mt-8">
            <Suspense fallback={<Skeleton className="h-[500px] w-full" />}>
              <CustomBuildForm />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  )
}

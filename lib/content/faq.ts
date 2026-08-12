/**
 * FAQ content, kept out of the page component so the company can edit copy
 * without touching layout.
 *
 * Anything that depends on a policy we haven't been given is phrased as
 * configurable rather than stated as fact — no invented liability limits,
 * deposit amounts, mileage allowances or legal requirements.
 */
export interface FaqItem {
  question: string
  answer: string
}

export interface FaqCategory {
  id: string
  name: string
  items: FaqItem[]
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: "renting",
    name: "Renting",
    items: [
      {
        question: "How do I reserve a trailer?",
        answer:
          "Choose a trailer, check your dates on its page, then submit a quote request. We confirm availability and send you a written quote, usually within one business day. A reservation is confirmed once the agreement is signed and the deposit is received.",
      },
      {
        question: "What is the minimum rental period?",
        answer:
          "Each trailer lists its own minimum rental duration on its detail page, because it varies by unit. The rate you see is the published daily rate; weekly and monthly rates apply automatically to longer bookings.",
      },
      {
        question: "What's included with a rental?",
        answer:
          "Everything listed in the equipment section of that trailer's page, plus a full operational walkthrough at pickup or delivery and phone support for the duration of your rental. You supply propane, consumables and smallwares unless your quote says otherwise.",
      },
      {
        question: "Can I extend a rental that's already underway?",
        answer:
          "Usually, if the trailer isn't already promised to someone else. Contact us as early as you can and we'll check the calendar and confirm the extension in writing.",
      },
      {
        question: "Can I see the trailer before booking?",
        answer:
          "Yes. Yard visits are available by appointment so you can walk the unit and confirm it fits your service before you commit.",
      },
    ],
  },
  {
    id: "pricing",
    name: "Pricing",
    items: [
      {
        question: "How is the rental price calculated?",
        answer:
          "From the trailer's published daily, weekly and monthly rates, based on your rental duration. Longer bookings automatically use the better rate. Any seasonal or promotional adjustment is applied when we prepare your quote.",
      },
      {
        question: "Is the price shown on the website final?",
        answer:
          "No. Prices on the site are estimates to help you plan. Your written quote is the authoritative figure and confirms the total including any fees, delivery and applicable tax.",
      },
      {
        question: "What additional fees should I expect?",
        answer:
          "Commonly a cleaning fee and, if you're not collecting the trailer yourself, delivery. Any fee that applies to your booking is itemized on your quote before you sign — we don't add charges after the fact.",
      },
      {
        question: "Do you offer discounts for long-term rentals?",
        answer:
          "Yes. Weekly and monthly rates are lower per day than the daily rate, and extended bookings may qualify for further reduction. Ask when you request your quote.",
      },
    ],
  },
  {
    id: "deposits",
    name: "Deposits",
    items: [
      {
        question: "Is a security deposit required?",
        answer:
          "Yes. Each trailer's page lists the deposit for that unit. It's refundable and held for the duration of the rental.",
      },
      {
        question: "When is my deposit returned?",
        answer:
          "After the trailer is returned and inspected. Anything deducted for damage, missing equipment or excessive cleaning is itemized and explained; the balance is refunded to your original payment method.",
      },
      {
        question: "What could reduce my deposit refund?",
        answer:
          "Damage beyond normal wear, missing or broken equipment, returning the unit excessively dirty or with grease left in place, or a late return. The specific terms are set out in your rental agreement.",
      },
    ],
  },
  {
    id: "delivery",
    name: "Delivery",
    items: [
      {
        question: "Do you deliver, or do I collect the trailer?",
        answer:
          "Either. Delivery is available across our service area, or you can tow the trailer yourself if you have a properly rated vehicle and hitch.",
      },
      {
        question: "How is delivery priced?",
        answer:
          "By zone, based on driving distance from our yard. Current zones and their pricing are shown on our delivery areas page. Deliveries beyond the listed zones are quoted individually.",
      },
      {
        question: "What does the delivery site need?",
        answer:
          "Level ground, enough clear access for a full-size truck and trailer to manoeuvre and turn around, and somebody on site to receive the walkthrough. Tell us about tight access in advance so we can plan.",
      },
      {
        question: "Is pickup at the end included in delivery pricing?",
        answer:
          "Yes. The delivery pricing shown covers the round trip, including collecting the trailer at the end of your rental.",
      },
    ],
  },
  {
    id: "insurance",
    name: "Insurance",
    items: [
      {
        question: "Do I need my own insurance to rent?",
        answer:
          "Yes. You'll need liability coverage for your operation, and auto coverage that extends to a towed trailer if you're collecting it yourself. Our insurance requirements page explains what we ask for.",
      },
      {
        question: "What coverage limits do you require?",
        answer:
          "Required coverage lines and limits are set by company policy and confirmed with your rental agreement, so you have them in writing before you commit. Contact us and we'll send the current requirements for your booking.",
      },
      {
        question: "How do I send you proof of insurance?",
        answer:
          "Today, email your certificate to us or have your broker send it directly and we'll confirm receipt. Secure document upload through your account is planned for a future release.",
      },
      {
        question: "I don't have coverage yet — can I still book?",
        answer:
          "You can start the quote process, but coverage has to be in place before the trailer leaves our yard. Short-term policies are widely available; ask us and we can point you toward brokers other operators have used.",
      },
    ],
  },
  {
    id: "driver-requirements",
    name: "Driver Requirements",
    items: [
      {
        question: "What licence do I need to tow one of your trailers?",
        answer:
          "Most of our trailers tow on a standard driver's licence with an appropriately rated tow vehicle. Requirements depend on the trailer's loaded weight and your local rules, so we confirm the specifics for your unit before pickup.",
      },
      {
        question: "What tow vehicle do I need?",
        answer:
          "One rated for the trailer's loaded weight — each trailer page lists its GVWR — with the correct hitch and ball size, a working 7-pin light connection, and a brake controller where the unit requires one.",
      },
      {
        question: "Do you check my setup at pickup?",
        answer:
          "Yes. We verify the hitch, lights and weight rating before the trailer leaves. If the setup isn't safe we won't release the unit, so it's worth confirming your vehicle's rating ahead of time.",
      },
      {
        question: "Can somebody else collect the trailer for me?",
        answer:
          "Only if they're named on the rental agreement and meet the same licence and insurance requirements. Let us know in advance so we can add them.",
      },
    ],
  },
  {
    id: "trailer-equipment",
    name: "Trailer Equipment",
    items: [
      {
        question: "How do I know exactly what equipment a trailer has?",
        answer:
          "Every trailer page lists its features and itemizes its equipment, including make and model where we have it. If something you need isn't listed, ask before booking rather than assuming.",
      },
      {
        question: "Are the trailers health-inspection ready?",
        answer:
          "Our trailers are built and maintained with commercial kitchen requirements in mind, and we can provide specification documentation your inspector may ask for. Obtaining your own permits remains your responsibility.",
      },
      {
        question: "Does the trailer come with propane or a generator?",
        answer:
          "Tanks are supplied empty unless your quote says otherwise, and you fill them. Some units require an external power source; each trailer page notes whether a generator is needed, and generator rental can be added to your quote.",
      },
      {
        question: "What if equipment fails during my rental?",
        answer:
          "Call us straight away. We keep a fabrication and service shop in-house, so we can troubleshoot by phone and get someone to you or swap equipment where the situation allows.",
      },
    ],
  },
  {
    id: "sales",
    name: "Sales",
    items: [
      {
        question: "Are your trailers for sale ready to operate?",
        answer:
          "Yes. Sale units are inspected and serviced before handover, and each listing itemizes the equipment included so you know exactly what you're buying.",
      },
      {
        question: "Can I inspect a trailer before purchasing?",
        answer:
          "We encourage it. Book a walkthrough at our yard and go through the unit and its equipment with us before making a decision.",
      },
      {
        question: "Do you offer financing?",
        answer:
          "We work with equipment financing partners and can point you in the right direction. Mention financing interest in your purchase quote request and we'll follow up with options.",
      },
      {
        question: "Is the sale price negotiable, and what does it include?",
        answer:
          "Listed prices exclude tax, title and transport. Your written quote states exactly what's included for your purchase.",
      },
    ],
  },
  {
    id: "custom-manufacturing",
    name: "Custom Manufacturing",
    items: [
      {
        question: "How long does a custom build take?",
        answer:
          "It depends on size, equipment lead times and finish-out. We provide a schedule with your estimate, and you get progress updates at each milestone rather than silence until delivery.",
      },
      {
        question: "What does a custom build cost?",
        answer:
          "It varies widely with size, equipment package and finish. Share your requirements and budget range and we'll scope a build that fits, then hold the quote to the agreed specification.",
      },
      {
        question: "Can you match a specific layout or piece of equipment?",
        answer:
          "Usually. We design around your workflow and can specify particular equipment where it's available. If something isn't practical or code-compliant we'll say so early and suggest alternatives.",
      },
      {
        question: "Will my custom trailer pass inspection?",
        answer:
          "We build to health department and fire code requirements and deliver the documentation your inspectors typically request. Local requirements vary, so we confirm the applicable code for your jurisdiction during design.",
      },
      {
        question: "Can I rent while my custom trailer is being built?",
        answer:
          "Yes, and many customers do exactly that to start trading sooner. Ask us about bridging a rental until your build is delivered.",
      },
    ],
  },
]

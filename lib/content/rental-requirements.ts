/**
 * Rental requirements content.
 *
 * Every section separates what we can state factually from what depends on
 * company policy. Anything in `policy` is drafted placeholder wording that the
 * business must review and replace — no invented limits, amounts or legal terms.
 */
export interface RequirementSection {
  id: string
  title: string
  summary: string
  points: string[]
  policy?: string
}

export const RENTAL_REQUIREMENT_SECTIONS: RequirementSection[] = [
  {
    id: "eligibility",
    title: "Eligibility",
    summary:
      "Who can rent, and what we confirm before a trailer leaves the yard.",
    points: [
      "A signed rental agreement is required for every booking.",
      "Government-issued photo identification for the renter of record.",
      "A business name and contact details where the trailer will be operated commercially.",
      "Anyone collecting or operating the trailer must be named on the agreement.",
    ],
    policy:
      "Minimum renter age and any business-registration or trading-history requirements are set by company policy. Confirm the current criteria before publishing.",
  },
  {
    id: "drivers-licence",
    title: "Driver's licence",
    summary:
      "What we check when you're collecting and towing the trailer yourself.",
    points: [
      "A valid, current driver's licence for each named driver.",
      "Licence class appropriate to the trailer's loaded weight and your local regulations.",
      "We confirm the requirement for your specific unit before pickup — each trailer page lists its GVWR.",
    ],
    policy:
      "Whether a driving-record check is required, and any restrictions on recently issued or provisional licences, are policy decisions still to be confirmed.",
  },
  {
    id: "insurance",
    title: "Insurance",
    summary: "Coverage that protects you, your customers and the trailer.",
    points: [
      "Liability coverage for your food service operation.",
      "Auto coverage extending to a towed trailer when you collect it yourself.",
      "A certificate of insurance provided before the trailer is released.",
    ],
    policy:
      "Required coverage lines, minimum limits and additional-insured wording are set by company policy and confirmed with your rental agreement. See the insurance requirements page.",
  },
  {
    id: "deposits",
    title: "Deposits",
    summary: "A refundable security deposit is held for every rental.",
    points: [
      "The deposit amount is listed on each trailer's page, because it varies by unit.",
      "It is held for the duration of the rental and refunded after the return inspection.",
      "Any deduction is itemized and explained rather than applied silently.",
    ],
    policy:
      "Payment timing, accepted payment methods and the refund processing window are policy items to confirm.",
  },
  {
    id: "pickup",
    title: "Pickup",
    summary: "Collecting the trailer from our yard.",
    points: [
      "Pickups are scheduled by appointment so someone is available to walk you through the unit.",
      "We verify your tow vehicle, hitch and lighting connection before release.",
      "You receive a full operational walkthrough covering equipment, gas and shutdown.",
      "An unsafe towing setup means the trailer stays in the yard — please confirm your vehicle's rating in advance.",
    ],
    policy:
      "Published yard hours and any after-hours or weekend pickup arrangements need confirming.",
  },
  {
    id: "delivery",
    title: "Delivery",
    summary: "We deliver, position and set up on site.",
    points: [
      "Delivery is priced by zone based on driving distance from our yard.",
      "The site needs level ground and clear access for a full-size truck and trailer.",
      "Someone must be on site to receive the walkthrough.",
      "Listed delivery pricing covers the round trip, including end-of-rental collection.",
    ],
    policy:
      "Rescheduling windows, waiting-time charges and failed-delivery terms are policy items to confirm.",
  },
  {
    id: "towing",
    title: "Trailer towing",
    summary: "What your vehicle needs if you're towing the trailer yourself.",
    points: [
      "A tow vehicle rated for the trailer's loaded weight — GVWR is on every trailer page.",
      "The correct hitch type and ball size; each trailer lists bumper-pull or gooseneck.",
      "A working 7-pin electrical connection for lights and brakes.",
      "A functioning brake controller where the trailer requires one.",
      "Propane tanks closed and secured during transport.",
    ],
  },
  {
    id: "electrical",
    title: "Electrical requirements",
    summary: "Power the trailer needs to run its equipment.",
    points: [
      "Each trailer page lists its electrical service — commonly 30A or 50A.",
      "Some units require an external power source or a generator; the listing states which.",
      "Generator rental can be added to your quote where a unit needs one.",
      "Confirm your venue's available power before your event — a mismatch is the most common day-one problem.",
    ],
  },
  {
    id: "water",
    title: "Water and wastewater",
    summary: "Fresh water and wastewater capacity, and how they're handled.",
    points: [
      "Fresh water and wastewater capacities are listed per trailer.",
      "Trailers are supplied clean and empty unless your quote states otherwise.",
      "You are responsible for filling fresh water and for lawful wastewater disposal.",
      "Wastewater must not be discharged to storm drains or onto the ground.",
    ],
    policy:
      "Whether we offer on-site fill or pump-out as an add-on service is still to be confirmed.",
  },
  {
    id: "propane",
    title: "Propane",
    summary: "Gas supply for cooking equipment.",
    points: [
      "Propane configuration is listed per trailer, including tank size and count.",
      "Tanks are supplied empty unless your quote says otherwise; you fill them.",
      "Follow the gas startup and shutdown procedure covered in your walkthrough.",
      "Tanks must be closed during transport and when the trailer is unattended.",
    ],
    policy:
      "Whether tanks are supplied filled, and how partial returns are handled, are policy items to confirm.",
  },
  {
    id: "equipment",
    title: "Equipment use and care",
    summary: "Using the kitchen and keeping it serviceable.",
    points: [
      "All included equipment is itemized on the trailer's page.",
      "No modification, drilling or permanent fixing to the trailer or its equipment.",
      "Report a fault as soon as it happens — we keep a service shop in-house and can often resolve it mid-rental.",
      "Fryer oil and grease must be disposed of properly, never into drains or on site.",
    ],
  },
  {
    id: "returns",
    title: "Returns",
    summary: "Bringing the trailer back in the condition you received it.",
    points: [
      "Return at the agreed date and time; late returns can affect the next customer's booking.",
      "Equipment cleaned, surfaces wiped down, and grease and waste removed.",
      "Wastewater emptied and disposed of lawfully.",
      "We inspect the trailer with you where possible, and the deposit is released afterwards.",
    ],
    policy:
      "Late-return charges, the cleaning standard applied and any grace period are policy items to confirm.",
  },
]

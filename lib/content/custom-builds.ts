/**
 * Custom manufacturing content — capability categories and process steps.
 *
 * These describe configuration options we can discuss during design. They are
 * deliberately capability statements rather than guarantees: exact equipment
 * availability, lead times and code compliance are confirmed per project.
 */
export interface OptionGroup {
  id: string
  title: string
  intro: string
  options: string[]
  note?: string
}

export const BUILD_OPTION_GROUPS: OptionGroup[] = [
  {
    id: "sizes",
    title: "Trailer sizes & configurations",
    intro:
      "Layout follows workflow. We start from your menu and ticket times, then size the trailer around the line rather than the other way around.",
    options: [
      "Compact units for tight pitches and single-operator service",
      "Mid-size units balancing cook line and prep space",
      "Large units for multi-station, high-volume production",
      "Bumper-pull and gooseneck hitch configurations",
      "Single, tandem and triple axle setups",
      "Concession window, walk-up and drive-through service layouts",
      "Rear, side and ramp door configurations",
      "Porch, awning and covered service extensions",
    ],
  },
  {
    id: "kitchen-equipment",
    title: "Kitchen equipment options",
    intro:
      "We specify equipment around throughput, not catalog defaults, and lay it out so your team isn't crossing paths mid-service.",
    options: [
      "Stainless prep tables and shelving to fit the space",
      "Steam tables and hot holding cabinets",
      "Slicers, mixers and food processors",
      "Under-counter and overhead storage",
      "Hand sinks positioned to code",
      "Three-compartment warewashing sinks",
      "Sheet pan racks and dry storage",
    ],
  },
  {
    id: "electrical",
    title: "Electrical options",
    intro:
      "Electrical is the most common cause of day-one failures, so we size the service to the real connected load with headroom.",
    options: [
      "30A, 50A and higher-amperage service configurations",
      "Single- and split-phase panel layouts",
      "Onboard generator integration with transfer switching",
      "Shore power inlets with weatherproof connections",
      "Dedicated circuits for high-draw appliances",
      "LED interior and exterior lighting packages",
      "GFCI protection at wet locations",
      "12V systems, battery banks and solar-ready wiring",
    ],
    note: "We provide the electrical specification your inspector will ask for, including panel schedule and connected load.",
  },
  {
    id: "plumbing",
    title: "Plumbing options",
    intro:
      "Fresh water in, wastewater out, sized so you aren't refilling mid-shift.",
    options: [
      "Fresh water tanks sized to your service length",
      "Wastewater tanks meeting the required capacity margin",
      "On-demand and tank water heaters",
      "Three-compartment sinks with drainboards",
      "Dedicated hand wash sinks",
      "Mop and utility sinks",
      "Water pumps, filtration and winterization provisions",
      "External fill and drain connections",
    ],
  },
  {
    id: "refrigeration",
    title: "Refrigeration",
    intro:
      "Cold storage matched to your prep cycle and the ambient conditions you actually work in.",
    options: [
      "Under-counter refrigerators and freezers",
      "Reach-in single and double-door units",
      "Refrigerated prep tables and sandwich units",
      "Chest freezers for bulk frozen storage",
      "Walk-in style cold storage in larger builds",
      "Refrigerated display and merchandising cases",
      "Ice machines and ice storage bins",
    ],
  },
  {
    id: "cooking-systems",
    title: "Cooking systems",
    intro:
      "The cook line is specified from your menu, with the recovery rates your volume demands.",
    options: [
      "Flat top griddles in a range of widths",
      "Single and multi-basket fryers",
      "Charbroilers and radiant broilers",
      "Open-burner ranges with standard and convection ovens",
      "Convection and pizza deck ovens",
      "Smokers and rotisseries",
      "Tilt skillets and braising pans",
      "Steamers, kettles and rice cookers",
      "Griddle and fryer battery combinations for peak throughput",
    ],
  },
  {
    id: "hood-fire-suppression",
    title: "Hood & fire suppression",
    intro:
      "Ventilation and suppression are engineered together and sized to the appliances underneath them — this is where corner-cutting fails inspection.",
    options: [
      "Type I hoods for grease-producing appliances",
      "Type II hoods for steam and heat removal",
      "Make-up air provisions for balanced ventilation",
      "Wet chemical fire suppression systems",
      "Automatic gas shutoff on suppression activation",
      "Fire extinguishers mounted to code",
      "Grease filters, catch trays and cleanout access",
      "Hood lighting integrated into the canopy",
    ],
    note: "Suppression systems are installed and certified, and we provide the documentation your fire marshal requires.",
  },
  {
    id: "serving-configuration",
    title: "Serving window & configuration",
    intro:
      "How customers meet your food shapes throughput as much as the cook line does.",
    options: [
      "Single and multiple serving windows",
      "Concession window sizes with slide or lift operation",
      "Serving counters and shelf extensions",
      "Order and pickup window separation for faster lines",
      "Roll-up doors and awning windows",
      "Menu board mounting and integrated lighting",
      "Point-of-sale counter space and cable routing",
      "Customer-facing finish, wraps and graphics",
    ],
  },
]

export interface ProcessStep {
  name: string
  description: string
}

export const BUILD_PROCESS: ProcessStep[] = [
  {
    name: "Consultation",
    description:
      "We talk through your menu, volume, service model and the constraints of the pitches you'll work.",
  },
  {
    name: "Requirements",
    description:
      "We turn that into a documented equipment list, layout direction and utility requirements.",
  },
  {
    name: "Estimate",
    description:
      "You receive a written estimate against the agreed specification, with a build schedule.",
  },
  {
    name: "Design",
    description:
      "Floor plan, elevations, electrical and plumbing specs are finalized and signed off before we cut metal.",
  },
  {
    name: "Build",
    description:
      "Frame, body, insulation, systems and equipment are fabricated and installed in our shop, with progress updates at each milestone.",
  },
  {
    name: "Inspection",
    description:
      "Systems are pressure-tested and commissioned, the unit goes through final QA, and we prepare your compliance documentation.",
  },
  {
    name: "Delivery",
    description:
      "Full operational walkthrough, maintenance guidance and handover — with a shop that still knows your rig afterwards.",
  },
]

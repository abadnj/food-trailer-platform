import { describe, expect, it } from "vitest"

import {
  calculateQuoteTotals,
  lineTotal,
  round2,
  type QuoteLineItem,
} from "@/lib/quotes/totals"
import {
  QUOTE_STATUSES,
  classifyTransition,
  selectableStatuses,
  type QuoteStatus,
} from "@/lib/quotes/status"

function item(overrides: Partial<QuoteLineItem>): QuoteLineItem {
  return {
    item_type: "rental",
    quantity: 1,
    unit_price: 0,
    discount: 0,
    tax: 0,
    ...overrides,
  }
}

describe("round2", () => {
  it("rounds to two decimal places", () => {
    expect(round2(1.005)).toBe(1.01)
    expect(round2(0.1 + 0.2)).toBe(0.3)
    expect(round2(907.4999999)).toBe(907.5)
  })
})

describe("lineTotal", () => {
  it("multiplies quantity by unit price", () => {
    expect(lineTotal(item({ quantity: 3, unit_price: 275 }))).toBe(825)
  })

  it("subtracts the line discount", () => {
    expect(lineTotal(item({ quantity: 3, unit_price: 275, discount: 100 }))).toBe(725)
  })

  it("never returns a negative total even with an oversized discount", () => {
    expect(lineTotal(item({ quantity: 1, unit_price: 50, discount: 500 }))).toBe(0)
  })

  it("handles fractional quantities", () => {
    expect(lineTotal(item({ quantity: 1.5, unit_price: 100 }))).toBe(150)
  })
})

describe("calculateQuoteTotals", () => {
  it("returns zeros for an empty quote", () => {
    const totals = calculateQuoteTotals([])
    expect(totals).toEqual({
      subtotal: 0,
      discountTotal: 0,
      taxTotal: 0,
      feesTotal: 0,
      total: 0,
    })
  })

  it("sums rental lines into the subtotal", () => {
    const totals = calculateQuoteTotals([
      item({ item_type: "rental", quantity: 3, unit_price: 275 }),
    ])
    expect(totals.subtotal).toBe(825)
    expect(totals.total).toBe(825)
  })

  it("separates fee lines from the subtotal", () => {
    const totals = calculateQuoteTotals([
      item({ item_type: "rental", quantity: 3, unit_price: 275 }),
      item({ item_type: "fee", unit_price: 175 }),
      item({ item_type: "delivery", unit_price: 100 }),
    ])

    expect(totals.subtotal).toBe(825)
    expect(totals.feesTotal).toBe(275)
    expect(totals.total).toBe(1100)
  })

  it("treats equipment lines as fees", () => {
    const totals = calculateQuoteTotals([
      item({ item_type: "equipment", unit_price: 45, quantity: 3 }),
    ])
    expect(totals.feesTotal).toBe(135)
    expect(totals.subtotal).toBe(0)
  })

  it("subtracts discount lines from the payable total", () => {
    const totals = calculateQuoteTotals([
      item({ item_type: "rental", quantity: 1, unit_price: 1000 }),
      item({ item_type: "discount", unit_price: 150 }),
    ])

    expect(totals.subtotal).toBe(1000)
    expect(totals.discountTotal).toBe(150)
    expect(totals.total).toBe(850)
  })

  it("does not double-subtract a per-line discount", () => {
    // The discount is already inside the line total; it must not come off twice.
    const totals = calculateQuoteTotals([
      item({ item_type: "rental", quantity: 1, unit_price: 1000, discount: 100 }),
    ])

    expect(totals.subtotal).toBe(900)
    expect(totals.discountTotal).toBe(100)
    expect(totals.total).toBe(900)
  })

  it("adds per-line tax without taxing the deposit", () => {
    const totals = calculateQuoteTotals(
      [item({ item_type: "rental", unit_price: 1000, tax: 82.5 })],
      500
    )

    expect(totals.taxTotal).toBe(82.5)
    // 1000 + 82.50 tax + 500 refundable deposit
    expect(totals.total).toBe(1582.5)
  })

  it("adds the deposit to the payable total", () => {
    const withoutDeposit = calculateQuoteTotals([
      item({ item_type: "rental", unit_price: 800 }),
    ])
    const withDeposit = calculateQuoteTotals(
      [item({ item_type: "rental", unit_price: 800 })],
      750
    )

    expect(withDeposit.total - withoutDeposit.total).toBe(750)
  })

  it("never returns a negative total when discounts exceed charges", () => {
    const totals = calculateQuoteTotals([
      item({ item_type: "rental", unit_price: 100 }),
      item({ item_type: "discount", unit_price: 500 }),
    ])
    expect(totals.total).toBe(0)
  })

  it("produces the full realistic quote shape", () => {
    const totals = calculateQuoteTotals(
      [
        item({ item_type: "rental", quantity: 1, unit_price: 1500 }),
        item({ item_type: "fee", unit_price: 175 }),
        item({ item_type: "delivery", unit_price: 100 }),
        item({ item_type: "discount", unit_price: 100 }),
      ],
      750
    )

    expect(totals.subtotal).toBe(1500)
    expect(totals.feesTotal).toBe(275)
    expect(totals.discountTotal).toBe(100)
    // (1500 + 275 - 100) + 0 tax + 750 deposit
    expect(totals.total).toBe(2425)
  })
})

describe("classifyTransition", () => {
  it("treats an unchanged status as unchanged", () => {
    expect(classifyTransition("sent", "sent").kind).toBe("unchanged")
  })

  it("allows the normal forward path", () => {
    const path: [QuoteStatus, QuoteStatus][] = [
      ["draft", "requested"],
      ["requested", "preparing"],
      ["preparing", "sent"],
      ["sent", "viewed"],
      ["viewed", "accepted"],
      ["accepted", "converted"],
    ]
    for (const [from, to] of path) {
      expect(classifyTransition(from, to).kind, `${from} -> ${to}`).toBe("allowed")
    }
  })

  it("allows rejection and expiry from a sent quote", () => {
    expect(classifyTransition("sent", "rejected").kind).toBe("allowed")
    expect(classifyTransition("sent", "expired").kind).toBe("allowed")
  })

  it("guards moving an accepted quote back to draft", () => {
    const verdict = classifyTransition("accepted", "draft")
    expect(verdict.kind).toBe("needs_confirmation")
    if (verdict.kind === "needs_confirmation") {
      expect(verdict.reason).toMatch(/accepted/i)
    }
  })

  it("guards reopening a rejected or expired quote", () => {
    expect(classifyTransition("rejected", "preparing").kind).toBe(
      "needs_confirmation"
    )
    expect(classifyTransition("expired", "sent").kind).toBe("needs_confirmation")
  })

  it("blocks every move away from converted", () => {
    for (const status of QUOTE_STATUSES) {
      if (status === "converted") continue
      const verdict = classifyTransition("converted", status)
      expect(verdict.kind, `converted -> ${status}`).toBe("blocked")
    }
  })

  it("blocks jumping straight from draft to converted", () => {
    expect(classifyTransition("draft", "converted").kind).toBe("blocked")
  })

  it("blocks converting a rejected quote", () => {
    expect(classifyTransition("rejected", "converted").kind).toBe("blocked")
  })

  it("gives a reason for every non-allowed verdict", () => {
    for (const from of QUOTE_STATUSES) {
      for (const to of QUOTE_STATUSES) {
        const verdict = classifyTransition(from, to)
        if (verdict.kind === "blocked" || verdict.kind === "needs_confirmation") {
          expect(verdict.reason.length, `${from} -> ${to}`).toBeGreaterThan(10)
        }
      }
    }
  })
})

describe("selectableStatuses", () => {
  it("always includes the current status", () => {
    for (const status of QUOTE_STATUSES) {
      const options = selectableStatuses(status).map((option) => option.status)
      expect(options, status).toContain(status)
    }
  })

  it("excludes blocked targets", () => {
    const options = selectableStatuses("draft").map((option) => option.status)
    expect(options).not.toContain("converted")
  })

  it("offers only the current status for a converted quote", () => {
    expect(selectableStatuses("converted")).toEqual([
      { status: "converted", guarded: false },
    ])
  })

  it("flags guarded options so the UI can warn", () => {
    const options = selectableStatuses("accepted")
    const draft = options.find((option) => option.status === "draft")
    const converted = options.find((option) => option.status === "converted")

    expect(draft?.guarded).toBe(true)
    expect(converted?.guarded).toBe(false)
  })
})

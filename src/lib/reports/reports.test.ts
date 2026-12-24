import { describe, expect, it, vi } from "vitest";
import { expenseSchema } from "./expense-schema";
import { addMonths, daysAgo, indiaDate, isDate, monthBounds, monthOf, monthsUpTo, parseMonth } from "./period";
import { byMonth, linesInMonth, ofType, scanRate, totals, type SaleLine } from "./sales";
import { userStatus } from "./status";

const line = (p: Partial<SaleLine>): SaleLine => ({ kind: "order", date: "2026-12-05", id: "x", ref: "#1", who: "a@example.com", types: ["master"], cards: 1, amount: 1000, ...p });

describe("months in India time", () => {
  it("puts a payment at 11 pm on 31 December in December, and 6 am on 1 January in January", () => {
    expect(monthOf(Date.parse("2026-12-31T17:29:00Z"))).toBe("2026-12");
    expect(monthOf(Date.parse("2026-12-31T18:31:00Z"))).toBe("2027-01");
  });
  it("gives a month's bounds from India midnight to India midnight", () => {
    const [start, end] = monthBounds("2026-12");
    expect(new Date(start).toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(new Date(end).toISOString()).toBe("2026-12-31T18:30:00.000Z");
    expect(indiaDate(start)).toBe("2026-12-01");
    expect(indiaDate(end - 1)).toBe("2026-12-31");
  });
  it("steps across years and lists months oldest first", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(monthsUpTo("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
  it("ignores a month in the address that is not a month", () => {
    const now = Date.parse("2026-12-24T06:00:00Z");
    expect(parseMonth("2026-07", now)).toBe("2026-07");
    for (const bad of ["2026-13", "2026-7", "x", "2026-07-01", undefined]) expect(parseMonth(bad, now)).toBe("2026-12");
  });
  it("only accepts real dates", () => {
    expect(isDate("2028-02-29")).toBe(true);
    expect(isDate("2026-02-29")).toBe(false);
    expect(isDate("2026-04-31")).toBe(false);
  });
  it("says how long ago the last scan was, by calendar day", () => {
    const now = Date.parse("2026-12-24T06:00:00Z");
    expect(daysAgo(now - 60_000, now)).toBe("Today");
    expect(daysAgo(Date.parse("2026-12-23T17:00:00Z"), now)).toBe("Yesterday");
    expect(daysAgo(Date.parse("2026-11-12T06:00:00Z"), now)).toBe("42 days ago");
  });
});

describe("sales totals (guide page 30)", () => {
  const lines = [
    line({ amount: 1499, cards: 1 }),
    line({ id: "o2", ref: "#2", amount: 2999, cards: 2, types: ["magic"] }),
    line({ id: "o2", ref: "#2", kind: "refund", date: "2026-12-20", amount: -2999, cards: -2, types: ["magic"] }),
    line({ kind: "transfer", id: "t1", ref: "Transfer 1", amount: 4500, cards: 50, types: ["common", "master"] }),
  ];
  const expenses = [
    { date: "2026-12-02", amount: 1200 },
    { date: "2026-12-30", amount: 300 },
  ];

  it("adds paid orders and sold transfers, takes off refunds, then expenses", () => {
    expect(totals(lines, expenses)).toEqual({ sales: 1499 + 2999 + 4500, refunds: 2999, net: 1499 + 4500, cardsSold: 51, expenses: 1500, profit: 1499 + 4500 - 1500 });
  });
  it("can lose money", () => {
    expect(totals([], [{ date: "2026-12-01", amount: 800 }]).profit).toBe(-800);
  });
  it("groups by month for the chart", () => {
    const more = [...lines, line({ id: "o3", date: "2026-11-30", amount: 700 })];
    expect(byMonth(more, [...expenses, { date: "2026-11-01", amount: 100 }], ["2026-10", "2026-11", "2026-12"])).toEqual([
      { month: "2026-10", sales: 0, expenses: 0, profit: 0 },
      { month: "2026-11", sales: 700, expenses: 100, profit: 600 },
      { month: "2026-12", sales: 5999, expenses: 1500, profit: 4499 },
    ]);
    expect(linesInMonth(more, "2026-11")).toHaveLength(1);
  });
  it("filters by card type, keeping mixed transfers", () => {
    expect(ofType(lines, "master").map((l) => l.id)).toEqual(["x", "t1"]);
    expect(ofType(lines, "magic").map((l) => l.kind)).toEqual(["order", "refund"]);
    expect(ofType(lines, undefined)).toHaveLength(4);
  });
  it("divides scans by active cards", () => {
    expect(scanRate(45, 10)).toBe(4.5);
    expect(scanRate(10, 3)).toBe(3.3);
    expect(scanRate(5, 0)).toBe(0);
  });
});

describe("expense entries", () => {
  const parse = expenseSchema("2026-12-24").safeParse;
  const ok = { date: "2026-12-10", category: "printing", amount: "₹1,250", note: " 500 cards " };

  it("accepts whole rupees with commas or a ₹ sign", () => {
    expect(parse(ok)).toMatchObject({ success: true, data: { amount: 1250, note: "500 cards", category: "printing" } });
  });
  it("refuses bad amounts, dates and categories", () => {
    for (const amount of ["", "0", "12.50", "-5", "1e5", "abc", "1000000000"]) expect(parse({ ...ok, amount }).success, amount).toBe(false);
    for (const date of ["2026-12-25", "2023-12-31", "2026-02-30", "10/12/2026"]) expect(parse({ ...ok, date }).success, date).toBe(false);
    expect(parse({ ...ok, category: "bribes" }).success).toBe(false);
    expect(parse({ ...ok, note: "x".repeat(201) }).success).toBe(false);
  });
});

describe("users screen status", () => {
  it("follows the guide's rule", () => {
    expect(userStatus("customer", { owned: 3, held: 0, scans30: 286 })).toBe("active");
    expect(userStatus("customer", { owned: 1, held: 0, scans30: 0 })).toBe("inactive");
    expect(userStatus("client", { owned: 0, held: 50, scans30: 0 })).toBe("with_client");
    expect(userStatus("customer", { owned: 0, held: 0, scans30: 0 })).toBe("no_cards");
    expect(userStatus("admin", { owned: 5, held: 0, scans30: 9 })).toBe("admin");
  });
});

describe("CSV export", () => {
  it("keeps negative amounts as numbers but still blocks formulas", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
    vi.stubEnv("APP_URL", "https://tapfx.example.com");
    vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
    const { toCsv } = await import("@/lib/cards/csv");
    expect(toCsv([["-1250", "=HYPERLINK(1)", "-2+3", "+919876543210", "@x"]])).toBe(`"-1250","'=HYPERLINK(1)","'-2+3","'+919876543210","'@x"\r\n`);
  });
});

import { expect, test } from "bun:test";
process.env.DATABASE_PATH ??= ":memory:";
const { chosenToday, chooseToday, easter, lookOn, LOOKS, today, upcoming } = await import("../src/days.ts");

const on = (date: string) => lookOn(Date.parse(`${date}T12:00Z`));

test("Holidays with a fixed date have their look, and the days around them are plain", () => {
  expect(["2027-01-01", "2027-01-07", "2027-03-06", "2027-05-01", "2027-07-01", "2027-09-21", "2027-12-25", "2027-12-26"].map(on))
    .toEqual(["newyear", "constitution", "independence", "mayday", "republic", "founders", "christmas", "christmas"]);
  expect(["2026-12-28", "2027-01-02", "2027-03-05", "2027-08-04", "2027-09-22", "2027-12-24"].map(on)).toEqual(Array(6).fill(null));
});

test("Easter, Eid and Farmers' Day move every year", () => {
  expect([2024, 2025, 2026, 2027].map((y) => new Date(easter(y)).toISOString().slice(0, 10))).toEqual(["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28"]);
  expect(["2027-03-25", "2027-03-26", "2027-03-29", "2027-03-30"].map(on)).toEqual([null, "easter", "easter", null]);
  expect(["2025-12-05", "2026-12-04", "2027-12-03", "2027-12-10"].map(on)).toEqual(["farmers", "farmers", "farmers", null]);
  expect(["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-05-16", "2027-05-17"].map(on)).toEqual([null, "eid", "eid", null, "eid", null]);
});

test("The day changes at midnight in Ghana", () => {
  expect(lookOn(Date.parse("2027-03-05T23:59:59Z"))).toBeNull();
  expect(lookOn(Date.parse("2027-03-06T00:00:00Z"))).toBe("independence");
  expect(today(Date.parse("2027-03-26T09:00Z"))?.greeting).toBe("Good Friday");
});

test("An admin's choice wins, but only until midnight", () => {
  const tomorrow = Date.now() + 86_400_000;
  chooseToday("eid");
  expect(today()?.id).toBe("eid");
  expect(chosenToday(tomorrow)).toBeNull();
  chooseToday("plain");
  expect(today()).toBeNull();
  chooseToday("constructor");
  expect(chosenToday()).toBeNull();
});

test("Every look has its picture, small and large, and the same colour in the style sheet", async () => {
  const css = await Bun.file("public/style.css").text();
  for (const [id, [, , paint]] of Object.entries(LOOKS)) {
    expect(css).toContain(`[data-day="${id}"] { --day: ${paint}; }`);
    for (const file of [id, `${id}-small`]) expect(await Bun.file(`public/yard/${file}.webp`).exists()).toBe(true);
  }
  expect(upcoming(3, Date.parse("2026-12-28")).map((d) => d.id)).toEqual(["newyear", "constitution", "independence"]);
});

test("Each network has its yard, its taxi and a pile for every size of order", async () => {
  const names = ["mtn", "telecel", "bigtime", "at"].flatMap((net) =>
    [net, `${net}-small`, `taxi-${net}`, ...[1, 2, 3, 4, 5].map((n) => `pile-${net}-${n}`)]);
  for (const name of [...names, "road", "store", "code", "ride", "home", "goat"])
    expect([name, await Bun.file(`public/yard/${name}.webp`).exists()]).toEqual([name, true]);
});

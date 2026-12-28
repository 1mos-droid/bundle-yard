import { getSetting, setSetting } from "./db.ts";
import { DAY, now } from "./lib.ts";

/** How the shop looks on public holidays. art/ draws the pictures in public/yard, and style.css has the same colours. */
export const LOOKS = {
  newyear: ["New Year", "Happy New Year", "#1d1750"], constitution: ["Constitution Day", "Happy Constitution Day", "#1a7486"],
  independence: ["Independence Day", "Happy Independence Day", "#0a7d44"], eid: ["Eid", "Eid Mubarak", "#17405f"],
  easter: ["Easter", "Happy Easter", "#b48ae6"], mayday: ["May Day", "Happy May Day", "#ff7a35"],
  republic: ["Republic Day", "Happy Republic Day", "#d2203a"], founders: ["Founders' Day", "Happy Founders' Day", "#e08a4a"],
  farmers: ["Farmers' Day", "Happy Farmers' Day", "#9ccb4b"], christmas: ["Christmas", "Merry Christmas", "#0f6a45"],
} as const;
export type LookId = keyof typeof LOOKS;
export type Look = { id: LookId; greeting: string; paint: string };

// Holidays that the law fixes to a date, since Act 1142 of 2025. Ghana keeps GMT all year, so UTC dates are its dates.
const FIXED: Record<string, LookId> = {
  "01-01": "newyear", "01-07": "constitution", "03-06": "independence", "05-01": "mayday",
  "07-01": "republic", "09-21": "founders", "12-25": "christmas", "12-26": "christmas",
};
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Easter Sunday in the Gregorian calendar, by the method of Meeus, Jones and Butcher. */
export function easter(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", timeZone: "UTC" });
/** Eid-ul-Fitr with Shaqq Day after it, and Eid-ul-Adha. The moon decides, so the real day can be one off. */
function isEid(ms: number) {
  const part = (type: string) => Number(hijri.formatToParts(ms).find((p) => p.type === type)!.value);
  const day = part("day"), month = part("month");
  return (month === 10 && day <= 2) || (month === 12 && day === 10);
}

/** What the calendar says for a day, or null for an ordinary one. */
export function lookOn(ms: number): LookId | null {
  const date = new Date(ms), day = Date.parse(dateOf(ms));
  if (isEid(day)) return "eid";
  const fromEaster = (day - easter(date.getUTCFullYear())) / DAY;
  if (fromEaster >= -2 && fromEaster <= 1) return "easter"; // Good Friday to Easter Monday
  if (date.getUTCMonth() === 11 && date.getUTCDay() === 5 && date.getUTCDate() <= 7) return "farmers"; // the first Friday
  return FIXED[dateOf(ms).slice(5)] ?? null;
}

/** An admin's choice for one day wins, because the government moves holidays and the moon moves Eid. */
export function chosenToday(ms = now()): LookId | "plain" | null {
  const [date, id] = (getSetting("look") ?? "").split(" ");
  return date === dateOf(ms) ? (id as LookId | "plain") : null;
}
export const chooseToday = (id: string) =>
  setSetting("look", id === "plain" || Object.hasOwn(LOOKS, id) ? `${dateOf(now())} ${id}` : "");

export function today(ms = now()): Look | null {
  const id = chosenToday(ms) ?? lookOn(ms);
  if (!id || id === "plain") return null;
  const goodFriday = id === "easter" && Date.parse(dateOf(ms)) === easter(new Date(ms).getUTCFullYear()) - 2 * DAY;
  return { id, greeting: goodFriday ? "Good Friday" : LOOKS[id][1], paint: LOOKS[id][2] };
}

/** The first day of each of the next few holidays. */
export function upcoming(count: number, ms = now()): { id: LookId; at: number }[] {
  const found: { id: LookId; at: number }[] = [];
  for (let at = Date.parse(dateOf(ms)) + DAY, last = lookOn(ms); found.length < count; at += DAY) {
    const id = lookOn(at);
    if (id && id !== last) found.push({ id, at });
    last = id;
  }
  return found;
}

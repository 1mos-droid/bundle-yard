/** An error whose message is safe and useful to show to the person using the site. */
export class UserError extends Error {}

export const now = () => Date.now();
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** All money is held as whole pesewas. */
export function toPesewas(value: unknown): number {
  const text = String(value).trim();
  if (!/^\d{1,7}(\.\d+)?$/.test(text)) throw new UserError("Enter an amount in cedis, for example 12.50.");
  return Math.round(Number(text) * 100);
}
export const cedis = (pesewas: number) => (pesewas / 100).toFixed(2);
export const ghs = (pesewas: number) => `${pesewas < 0 ? "-" : ""}GHS ${cedis(Math.abs(pesewas))}`;
export const volume = (mb: number) => (mb >= 1000 ? `${mb / 1000}GB` : `${mb}MB`);

/** Accepts 024 000 0000, 233240000000 or +233240000000 and returns 0240000000. */
export function parsePhone(input: string): string {
  const digits = input.replace(/[\s()+-]/g, "").replace(/^233(?=\d{9}$)/, "0");
  if (!/^0[25]\d{8}$/.test(digits)) throw new UserError("Enter a 10-digit Ghana mobile number, for example 0240000000.");
  return digits;
}

const PREFIXES: [family: string, prefixes: string[]][] = [
  ["MTN", ["024", "025", "053", "054", "055", "059"]],
  ["TELECEL", ["020", "050"]],
  ["AT", ["026", "027", "056", "057"]],
];
export const networkFamily = (network: string) =>
  PREFIXES.find(([family]) => network.toUpperCase().startsWith(family))?.[0] ?? "";
export const matchesNetwork = (phone: string, network: string) =>
  PREFIXES.find(([family]) => family === networkFamily(network))?.[1].includes(phone.slice(0, 3)) ?? false;

export function parseEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError("Enter a valid email address.");
  return email;
}

export function randomCode(length: number): string {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // 32 characters, so the modulo is unbiased
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => alphabet[b % 32]).join("");
}

export const hmacHex = (algorithm: "sha256" | "sha512", secret: string, body: string) =>
  new Bun.CryptoHasher(algorithm, secret).update(body).digest("hex");

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

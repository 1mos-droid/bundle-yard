import { PAYSTACK_SECRET_KEY, PAYSTACK_URL } from "./config.ts";
import { hmacHex, safeEqual } from "./lib.ts";

async function call(path: string, body?: unknown) {
  const res = await fetch(`${PAYSTACK_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const data: any = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok && data?.status === true, message: String(data?.message ?? res.status), data: data?.data };
}

export async function startPayment(p: { ref: string; email: string; amount: number; returnUrl: string }): Promise<string> {
  const res = await call("/transaction/initialize", {
    reference: p.ref, email: p.email, amount: p.amount, currency: "GHS", callback_url: p.returnUrl,
  });
  if (!res.ok || typeof res.data?.authorization_url !== "string") throw new Error(`Paystack initialize: ${res.message}`);
  return res.data.authorization_url;
}

/** Returns the amount paid in pesewas, or null while there is no successful GHS payment. */
export async function paidAmount(ref: string): Promise<number | null> {
  const res = await call(`/transaction/verify/${encodeURIComponent(ref)}`);
  if (!res.ok) {
    if (res.status === 400 || res.status === 404) return null; // no such transaction yet
    throw new Error(`Paystack verify: ${res.message}`);
  }
  const t = res.data;
  return t.status === "success" && t.currency === "GHS" && t.reference === ref ? Number(t.amount) : null;
}

export async function refund(ref: string): Promise<void> {
  const res = await call("/refund", { transaction: ref });
  if (!res.ok && !/fully (reversed|refunded)/i.test(res.message)) throw new Error(`Paystack refund: ${res.message}`);
}

export const validSignature = (body: string, signature: string) =>
  PAYSTACK_SECRET_KEY !== "" && safeEqual(hmacHex("sha512", PAYSTACK_SECRET_KEY, body), signature);

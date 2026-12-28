import { MYZTA_API_KEY, MYZTA_URL } from "./config.ts";
import { hmacHex, MINUTE, safeEqual, toPesewas } from "./lib.ts";

async function call(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = await fetch(`${MYZTA_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Accept: "application/json",
      "x-api-key": MYZTA_API_KEY,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  const data: any = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data };
}

function expectOk(path: string, res: Awaited<ReturnType<typeof call>>) {
  if (!res.ok) throw new Error(`Myztadata ${path}: ${res.status} ${res.data?.message ?? res.data?.error ?? ""}`);
  return res.data;
}

/** The documentation lists some of these words in one spelling and some not at all, so capitals don't count. */
const is = (value: unknown, word: string) => String(value).trim().toLowerCase() === word.toLowerCase();

export async function fetchNetworks() {
  const rows: any[] = expectOk("fetch-networks", await call("fetch-networks"));
  return rows.map((n) => ({
    id: Number(n.id), name: String(n.name), description: String(n.description ?? ""), active: is(n.status, "ACTIVE"),
  }));
}

export async function fetchPackages() {
  const res = await call("fetch-data-packages");
  if (res.status === 404) return []; // documented as "No active packages found."
  const rows: any[] = expectOk("fetch-data-packages", res);
  return rows.flatMap((p) => {
    try {
      return [{
        id: Number(p.id),
        networkId: Number(p.network_id),
        text: `${p.name ?? ""} ${p.description ?? ""}`,
        mb: Math.round(Number(p.volume) * 1000),
        cost: toPesewas(p.console_price),
        inStock: is(p.status, "In Stock"),
      }];
    } catch { // one unreadable price mustn't stop the others from updating
      console.error(`Myztadata package ${p.id} left out: its price is ${p.console_price}`);
      return [];
    }
  });
}

export async function fetchBalance(): Promise<number> {
  const data = expectOk("check-console-balance", await call("check-console-balance"));
  return toPesewas(data.userConsoleWalletBalance);
}

export type BuyResult =
  | { kind: "placed"; code: string }
  | { kind: "duplicate" }
  | { kind: "rejected"; reason: string }
  | { kind: "unknown"; reason: string };

/**
 * `key` is both the idempotency key and the unique order reference, so sending the same key again can never
 * place a second order. Only "rejected" means that nothing was bought.
 */
export async function buy(o: { key: string; phone: string; networkId: number; mb: number; ported: boolean }): Promise<BuyResult> {
  try {
    const res = await call("buy-other-package", {
      method: "POST",
      headers: { "Idempotency-Key": o.key },
      body: {
        recipient_msisdn: o.phone, network_id: o.networkId, shared_bundle: o.mb,
        external_api_ref: o.key, ...(o.ported ? { ported: true } : {}),
      },
    });
    const reason = `${res.status} ${res.data?.message ?? res.data?.error ?? "no message"}`;
    if (res.ok && res.data?.success === true && typeof res.data.transaction_code === "string")
      return { kind: "placed", code: res.data.transaction_code };
    if ([400, 409].includes(res.status) && /duplicate/i.test(reason)) return { kind: "duplicate" };
    // A conflict, timeout or server error doesn't tell us whether the order exists. 429 is safe to repeat later.
    if (res.ok || res.status >= 500 || [408, 409, 429].includes(res.status)) return { kind: "unknown", reason };
    return { kind: "rejected", reason };
  } catch (error) {
    return { kind: "unknown", reason: String(error) };
  }
}

export async function fetchOrderStatus(code: string): Promise<string | null> {
  const data = expectOk("fetch-other-network-transaction",
    await call("fetch-other-network-transaction", { method: "POST", body: { transaction_id: code } }));
  return data?.order_items?.[0]?.status ?? null;
}

export async function registerWebhook(url: string): Promise<string | undefined> {
  return expectOk("webhook", await call("webhook", { method: "PUT", body: { url } })).webhook_secret;
}

export function validSignature(secret: string, timestamp: string, body: string, signature: string) {
  return safeEqual(hmacHex("sha256", secret, `${timestamp}.${body}`), signature);
}

let cached: { value: number; at: number } | undefined;
/** Cached briefly: the route allows 20 requests a minute. */
export async function balance(): Promise<number> {
  if (!cached || Date.now() - cached.at > MINUTE / 4) cached = { value: await fetchBalance(), at: Date.now() };
  return cached.value;
}

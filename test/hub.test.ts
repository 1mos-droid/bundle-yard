import { beforeAll, beforeEach, expect, test } from "bun:test";
import { createHmac } from "node:crypto";

// Stand-ins for both services. Each keeps just enough state to behave like the real API.
const supplier = {
  balance: "500.00", mode: "ok" as "ok" | "reject" | "down" | "drop" | "duplicate", lookup: true,
  orders: new Map<string, { code: string; status: string }>(), calls: [] as any[], stock: "In Stock", cost: "10",
};
const pay = { paid: new Map<string, { amount: number; currency: string }>(), refunds: [] as string[], refundOk: true, amounts: new Map<string, number>() };

const fake = Bun.serve({ port: 0, async fetch(req) {
  const path = new URL(req.url).pathname;
  const body: any = req.method === "GET" ? null : await req.json();
  if (path === "/m/fetch-networks") return Response.json([
    { id: 3, name: "MTN", description: "90 Days", status: "ACTIVE" }, { id: 2, name: "TELECEL", description: null, status: "FROZEN" },
    { id: 5, name: "MTN AFA", description: null, status: "ACTIVE" }, { id: 7, name: "INACTIVE MTN XPRESS", description: null, status: "ACTIVE" }]);
  if (path === "/m/fetch-data-packages") return Response.json([
    { id: 1, network_id: 3, volume: 1, console_price: supplier.cost, status: supplier.stock },
    { id: 2, network_id: 2, volume: 10, console_price: "37", status: "In Stock" },
    { id: 9, network_id: 3, volume: 0.001, console_price: "10.5", status: "In Stock" },
    { id: 12, network_id: 7, volume: 1, console_price: "4", status: "In Stock" },
    { id: 13, network_id: 3, name: "MTN Mashup", description: "881 MTN minutes, 88 SMS", volume: 7.89, console_price: "103", status: "In Stock" },
    { id: 14, network_id: 3, volume: 2, console_price: null, status: "In Stock" }]);
  if (path === "/m/check-console-balance") return Response.json({ userConsoleWalletBalance: supplier.balance });
  if (path === "/m/fetch-other-network-transaction") {
    const found = [...supplier.orders.values()].find((o) => o.code === body.transaction_id);
    return found && supplier.lookup ? Response.json({ order_items: [{ status: found.status }] }) : Response.json({ message: "none" }, { status: 404 });
  }
  if (path === "/m/buy-other-package") {
    supplier.calls.push({ ...body, key: req.headers.get("idempotency-key") });
    if (supplier.mode === "reject") return Response.json({ success: false, message: "Insufficient balance." }, { status: 400 });
    if (supplier.mode === "duplicate") return Response.json({ success: false, message: "Duplicate Order Code." }, { status: 409 });
    if (supplier.mode === "down") return new Response("bad gateway", { status: 502 });
    const old = supplier.orders.get(body.external_api_ref);
    const order = old ?? { code: `txn_${supplier.orders.size + 1}`, status: "PLACED" };
    supplier.orders.set(body.external_api_ref, order);
    if (supplier.mode === "drop") return new Response("timeout", { status: 504 }); // placed, but the reply is lost
    return Response.json({ success: true, transaction_code: order.code });
  }
  if (path === "/p/transaction/initialize") {
    pay.amounts.set(body.reference, body.amount);
    return Response.json({ status: true, data: { authorization_url: `https://checkout.paystack.com/${body.reference}` } });
  }
  if (path.startsWith("/p/transaction/verify/")) {
    const ref = path.split("/").at(-1)!, p = pay.paid.get(ref);
    return Response.json({ status: true, data: p ? { status: "success", reference: ref, ...p } : { status: "abandoned", reference: ref } });
  }
  if (path === "/p/refund") {
    if (!pay.refundOk) return Response.json({ status: false, message: "Insufficient funds" }, { status: 400 });
    pay.refunds.push(body.transaction);
    return Response.json({ status: true, data: {} });
  }
  return new Response("?", { status: 404 });
} });

const probe = Bun.serve({ port: 0, fetch: () => new Response() });
const PORT = probe.port!;
await probe.stop(true);
const BASE = `http://localhost:${PORT}`;
Object.assign(process.env, {
  BASE_URL: BASE, PORT: String(PORT), DATABASE_PATH: ":memory:", MYZTA_API_KEY: "k", PAYSTACK_SECRET_KEY: "sk_test",
  MYZTA_URL: `http://localhost:${fake.port}/m`, PAYSTACK_URL: `http://localhost:${fake.port}/p`,
});
const { db, run, get, setSetting } = await import("../src/db.ts");
const catalogue = await import("../src/catalogue.ts");
const orders = await import("../src/orders.ts");
const accounts = await import("../src/accounts.ts");
const { validSignature } = await import("../src/myzta.ts");
const lib = await import("../src/lib.ts");
await import("../src/server.ts");

const post = (path: string, data: Record<string, string>, cookie = "", origin = BASE) =>
  fetch(BASE + path, { method: "POST", redirect: "manual", headers: { Origin: origin, Cookie: cookie, Referer: BASE + "/x" }, body: new URLSearchParams(data) });
const view = async (path: string, cookie = "") => (await fetch(BASE + path, { redirect: "manual", headers: { Cookie: cookie } })).text();
const sessionOf = (res: Response) => res.headers.getSetCookie().find((c) => c.startsWith("session="))!.split(";")[0]!;
const buyer = { package: "1", phone: "024 000 0000", email: "a@b.co", network: "3" };
const tick = async () => { run("UPDATE orders SET next_check_at = 0 WHERE next_check_at IS NOT NULL"); await orders.processOrders(); };

async function order(path = "/buy", extra = {}) {
  const res = await post(path, { ...buyer, ...extra });
  expect(res.status).toBe(303);
  return res.headers.get("location")!.split("/").at(-1)!;
}
async function paidOrder(path = "/buy") {
  const ref = await order(path);
  pay.paid.set(ref, { amount: pay.amounts.get(ref)!, currency: "GHS" });
  await orders.confirmPayment(ref);
  return ref;
}
/** Skips the checkout page, which takes 20 orders from one address and then asks for a break. */
async function paidDirectly() {
  const { order: { ref } } = await orders.createOrder({ packageId: 1, phone: "0240000000", email: "a@b.co", ported: false }, null);
  pay.paid.set(ref, { amount: pay.amounts.get(ref)!, currency: "GHS" });
  await orders.confirmPayment(ref);
  return ref;
}
const event = (key: string, status: string) => {
  const body = JSON.stringify({ event: "console.order.updated", transaction_code: "txn_w", item: { external_api_ref: key, status } });
  const sign = (secret: string) => createHmac("sha256", secret).update(`1710000000.${body}`).digest("hex");
  return (secret = "hook") => fetch(`${BASE}/webhooks/myztadata`, { method: "POST", body, headers: { "x-myztadata-timestamp": "1710000000", "x-myztadata-signature": sign(secret) } });
};

let seller = "", admin = "", sellerId = 0;
beforeAll(async () => {
  await catalogue.syncCatalogue();
  setSetting("webhook_secret", "hook");
  const res = await post("/register", { store: "Ama's <Data>", name: "Ama", phone: "0241112222", email: "ama@x.co", password: "password1" });
  expect(res.headers.get("location")).toBe("/seller");
  seller = sessionOf(res);
  sellerId = get<{ id: number }>("SELECT id FROM users WHERE slug = 'ama-s-data'")!.id;
  await accounts.createAdmin("boss@x.co", "password2");
  admin = sessionOf(await post("/login", { email: "boss@x.co", password: "password2" }));
});
beforeEach(() => {
  supplier.mode = "ok"; supplier.lookup = true; supplier.calls.length = 0; pay.refundOk = true;
  run("UPDATE orders SET status = 'expired', next_check_at = NULL WHERE status IN ('awaiting_payment','paid','processing')");
});

test("documented Myztadata signature vector", () => {
  const body = '{"event":"console.order.accepted","transaction_code":"txn_test"}';
  expect(validSignature("secret-key", "1710000000", body, "1a09209cf82350e0a3d29af3ae12b81772fa5d020d771829636dee1ba8c91065")).toBe(true);
  expect(validSignature("secret-key", "1710000001", body, "1a09209cf82350e0a3d29af3ae12b81772fa5d020d771829636dee1ba8c91065")).toBe(false);
});

test("phone numbers and money are parsed strictly", () => {
  expect(lib.parsePhone("+233 24 000 0000")).toBe("0240000000");
  for (const bad of ["024000000", "0340000000", "abc", "02400000000"]) expect(() => lib.parsePhone(bad)).toThrow();
  expect(lib.toPesewas("8.50")).toBe(850);
  for (const bad of ["-1", "1e5", "", "NaN", "1,000"]) expect(() => lib.toPesewas(bad)).toThrow();
});

test("catalogue leaves out AFA, minutes, unreadable prices and retired networks, and paused networks can't be bought", async () => {
  expect(catalogue.networks().map((n) => n.name)).toEqual(["MTN", "TELECEL"]);
  const list = catalogue.offers(null);
  expect(list.map((o) => [o.id, o.inStock, o.price])).toEqual([[1, true, 1100], [2, false, 4070]]);
  expect((await post("/buy", { ...buyer, package: "2", phone: "0200000000" })).status).toBe(422);
});

test("a paid order is bought once, tracked, and delivered", async () => {
  const ref = await order();
  await tick();
  expect(orders.findOrder(ref)!.status).toBe("awaiting_payment");
  expect(supplier.calls).toHaveLength(0);
  pay.paid.set(ref, { amount: 1100, currency: "GHS" });
  await Promise.all([orders.confirmPayment(ref), orders.confirmPayment(ref), fetch(`${BASE}/orders/${ref}`)]);
  await tick(); await tick();
  expect(supplier.calls).toEqual([{ recipient_msisdn: "0240000000", network_id: 3, shared_bundle: 1000, external_api_ref: `${ref}-1`, key: `${ref}-1` }]);
  supplier.orders.get(`${ref}-1`)!.status = "DELIVERED";
  await tick();
  expect(orders.findOrder(ref)!.status).toBe("delivered");
  expect(await view(`/orders/${ref}`)).toContain("Delivered");
});

test("the wrong amount or currency never buys a bundle", async () => {
  const short = await order(), foreign = await order();
  pay.paid.set(short, { amount: 1, currency: "GHS" });
  pay.paid.set(foreign, { amount: 1100, currency: "NGN" });
  await orders.confirmPayment(short); await orders.confirmPayment(foreign); await tick();
  expect(orders.findOrder(short)!.status).toBe("failed");
  expect(orders.findOrder(foreign)!.status).toBe("awaiting_payment");
  expect(supplier.calls).toHaveLength(0);
});

test("a lost reply is retried with the same key, so it can't buy twice", async () => {
  const ref = await paidOrder();
  const before = supplier.orders.size;
  supplier.mode = "drop"; await tick();
  supplier.mode = "down"; await tick();
  expect(orders.findOrder(ref)!.status).toBe("paid");
  supplier.mode = "ok"; await tick();
  expect(new Set(supplier.calls.map((c) => c.key))).toEqual(new Set([`${ref}-1`]));
  expect(supplier.orders.size).toBe(before + 1);
  expect(orders.findOrder(ref)!.status).toBe("processing");
});

test("a rejected order waits for an admin, who can resend or refund it", async () => {
  const again = await paidOrder();
  supplier.mode = "reject"; await tick();
  expect(orders.findOrder(again)!.status).toBe("failed");
  expect((await post(`/admin/orders/${again}/retry`, {}, seller)).status).toBe(403);
  supplier.mode = "ok";
  await post(`/admin/orders/${again}/retry`, {}, admin); await tick();
  expect(supplier.calls.at(-1).key).toBe(`${again}-2`);
  expect(orders.findOrder(again)!.status).toBe("processing");

  const back = await paidOrder();
  supplier.mode = "reject"; await tick();
  pay.refundOk = false;
  await post(`/admin/orders/${back}/refund`, {}, admin);
  expect(orders.findOrder(back)!.status).toBe("refunding");
  await post(`/admin/orders/${back}/retry`, {}, admin); // must not resend once a refund has started
  expect(orders.findOrder(back)!.status).toBe("refunding");
  pay.refundOk = true;
  await post(`/admin/orders/${back}/refund`, {}, admin);
  await post(`/admin/orders/${back}/refund`, {}, admin);
  expect(orders.findOrder(back)!.status).toBe("refunded");
  expect(pay.refunds).toEqual([back]);
});

test("checkout refuses what the wallet can't cover, counting orders already paid for", async () => {
  await paidOrder();
  const cached = Date.now;
  Date.now = () => cached() + 60_000; // step past the balance cache
  supplier.balance = "19.99";
  const res = await post("/buy", buyer);
  Date.now = () => cached() + 120_000;
  supplier.balance = "500.00";
  expect(res.status).toBe(422);
  expect(await res.text()).toContain("haven&#x27;t taken any payment");
  await order();
  Date.now = cached;
});

test("a number from another network needs confirmation", async () => {
  const res = await post("/buy", { ...buyer, phone: "0200000000" });
  expect(res.status).toBe(422);
  expect(await res.text()).toContain('name="ported"');
  const ref = await order("/buy", { phone: "0200000000", ported: "1" });
  expect(orders.findOrder(ref)!.ported).toBe(1);
});

test("webhooks need a valid signature, and late events don't undo a delivery", async () => {
  const ref = await paidOrder(); await tick();
  expect((await event(`${ref}-1`, "DELIVERED")("wrong")).status).toBe(401);
  expect(orders.findOrder(ref)!.status).toBe("processing");
  await event(`${ref}-2`, "FAILED")(); // not the current attempt
  expect(orders.findOrder(ref)!.status).toBe("processing");
  await event(`${ref}-1`, "DELIVERED")();
  await event(`${ref}-1`, "PLACED")();
  expect(orders.findOrder(ref)!.status).toBe("delivered");

  const unpaid = await order();
  await event(`${unpaid}-1`, "DELIVERED")();
  expect(orders.findOrder(unpaid)!.status).toBe("awaiting_payment");

  const body = JSON.stringify({ event: "charge.success", data: { reference: unpaid } });
  const send = (sig: string) => fetch(`${BASE}/webhooks/paystack`, { method: "POST", body, headers: { "x-paystack-signature": sig } });
  expect((await send("nope")).status).toBe(401);
  pay.paid.set(unpaid, { amount: 1100, currency: "GHS" });
  expect((await send(createHmac("sha512", "sk_test").update(body).digest("hex"))).status).toBe(200);
  expect(orders.findOrder(unpaid)!.status).toBe("paid");
});

test("an order the supplier never settles reaches an admin after a day, and can still complete", async () => {
  const ref = await paidOrder(); await tick(); await tick();
  expect(orders.findOrder(ref)!.status).toBe("processing");
  run("UPDATE orders SET paid_at = paid_at - ? WHERE ref = ?", 25 * lib.HOUR, ref);
  await tick();
  expect(orders.findOrder(ref)!.status).toBe("failed");
  await event(`${ref}-1`, "DELIVERED")();
  expect(orders.findOrder(ref)!.status).toBe("delivered");
});

test("an order the supplier can't look up still reaches an admin after a day", async () => {
  const ref = await paidDirectly(); await tick();
  supplier.lookup = false;
  await tick();
  expect(orders.findOrder(ref)!.status).toBe("processing");
  run("UPDATE orders SET paid_at = paid_at - ? WHERE ref = ?", 25 * lib.HOUR, ref);
  await tick();
  expect(orders.findOrder(ref)!.status).toBe("failed");
});

test("an unverified order goes to an admin at once, but never undoes a delivery", async () => {
  const ref = await paidDirectly(); await tick();
  await event(`${ref}-1`, "UNVERIFIED")();
  expect(orders.findOrder(ref)).toMatchObject({ status: "failed", provider_status: "UNVERIFIED" });
  await event(`${ref}-1`, "DELIVERED")(); await event(`${ref}-1`, "UNVERIFIED")();
  expect(orders.findOrder(ref)!.status).toBe("delivered");
});

test("a duplicate is never sent again by itself", async () => {
  const ref = await paidDirectly();
  supplier.mode = "duplicate"; await tick(); await tick();
  expect(supplier.calls).toHaveLength(1);
  expect(orders.findOrder(ref)!.status).toBe("failed");
});

test("seller prices, profit, reversal and withdrawal all add up", async () => {
  expect(catalogue.offer(1, sellerId)).toMatchObject({ base: 1050, floor: 1080 });
  await post("/seller/prices", { p1: "10.70" }, seller);
  expect(catalogue.offer(1, sellerId)!.price).toBe(1100);
  await post("/seller/prices", { p1: "15.00" }, seller);
  expect(catalogue.offer(1, null)!.price).toBe(1100);

  const ref = await paidOrder("/s/ama-s-data/buy"); await tick();
  expect(orders.findOrder(ref)!.price).toBe(1500);
  expect(accounts.sellerBalance(sellerId)).toBe(0);
  const profit = 1500 - 1050 - 30;
  await event(`${ref}-1`, "DELIVERED")(); await event(`${ref}-1`, "COMPLETED")();
  expect(accounts.sellerBalance(sellerId)).toBe(profit);
  await event(`${ref}-1`, "REFUNDED")();
  expect(accounts.sellerBalance(sellerId)).toBe(0);
  await post(`/admin/orders/${ref}/delivered`, {}, admin);
  expect(accounts.sellerBalance(sellerId)).toBe(profit);

  for (let i = 0; i < 3; i++) { const r = await paidOrder("/s/ama-s-data/buy"); await tick(); await event(`${r}-1`, "DELIVERED")(); }
  expect(accounts.sellerBalance(sellerId)).toBe(4 * profit);
  const ask = { amount: "10.00", network: "MTN MoMo", number: "0241112222", name: "Ama" };
  await Promise.all([post("/seller/withdraw", ask, seller), post("/seller/withdraw", ask, seller)]);
  expect(accounts.sellerBalance(sellerId)).toBe(4 * profit - 1000); // the second request exceeds what's left
  const id = accounts.sellerWithdrawals(sellerId)[0]!.id;
  expect((await post(`/admin/withdrawals/${id}/declined`, {}, seller)).status).toBe(403);
  await post(`/admin/withdrawals/${id}/declined`, {}, admin); await post(`/admin/withdrawals/${id}/declined`, {}, admin);
  expect(accounts.sellerBalance(sellerId)).toBe(4 * profit);
});

test("a saved seller price can't fall below cost when the supplier raises prices", async () => {
  supplier.cost = "20"; await catalogue.syncCatalogue();
  const o = catalogue.offer(1, sellerId)!;
  expect(o.price).toBe(o.floor);
  expect(o.sellerProfit).toBeGreaterThanOrEqual(0);
  supplier.cost = "10"; await catalogue.syncCatalogue();
});

test("pages are private to their role, forms are same-origin, and names are escaped", async () => {
  expect((await fetch(`${BASE}/admin`, { redirect: "manual" })).status).toBe(303);
  expect((await fetch(`${BASE}/admin`, { headers: { Cookie: seller } })).status).toBe(403);
  expect((await post("/buy", buyer, "", "https://evil.example")).status).toBe(403);
  const store = await view("/s/ama-s-data");
  expect(store).toContain("Ama&#x27;s &lt;Data&gt;");
  expect(store).not.toContain("<Data>");
  expect((await fetch(`${BASE}/public/..%2f.env`)).status).toBe(404);
  // The order page fetches itself to show progress, which the security policy has to allow.
  expect((await fetch(`${BASE}/`)).headers.get("content-security-policy")).toContain("connect-src 'self'");
  for (const p of ["", "/withdrawals", "/sellers", "/settings"]) expect(await view(`/admin${p}`, admin)).toContain("</html>");
  for (const p of ["", "/prices", "/withdraw", "/account"]) expect(await view(`/seller${p}`, seller)).toContain("</html>");
});

test("suspending closes the store, and a password reset ends sessions", async () => {
  await post(`/admin/sellers/${sellerId}/suspend`, {}, admin);
  expect((await fetch(`${BASE}/s/ama-s-data`)).status).toBe(404);
  await post(`/admin/sellers/${sellerId}/restore`, {}, admin);
  const shown = await (await post(`/admin/sellers/${sellerId}/password`, {}, admin)).text();
  const password = shown.match(/: ([0-9A-Z]{12})\./)![1]!;
  expect((await fetch(`${BASE}/seller`, { redirect: "manual", headers: { Cookie: seller } })).status).toBe(303);
  expect((await post("/login", { email: "ama@x.co", password })).headers.get("location")).toBe("/seller");
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
});

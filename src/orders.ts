import { BASE_URL, PAYSTACK_SECRET_KEY } from "./config.ts";
import { offer } from "./catalogue.ts";
import { all, db, get, run, type Order, type User } from "./db.ts";
import { DAY, HOUR, matchesNetwork, MINUTE, now, parseEmail, parsePhone, randomCode, UserError } from "./lib.ts";
import * as myzta from "./myzta.ts";
import * as paystack from "./paystack.ts";

/** The number looks like another network's. The buyer has to confirm it was ported. */
export class PortedError extends UserError {}

export const findOrder = (ref: string) => get<Order>("SELECT * FROM orders WHERE ref = ?", ref);
const byId = (id: number) => get<Order>("SELECT * FROM orders WHERE id = ?", id);
const providerKey = (o: Order) => `${o.ref}-${o.attempt}`;

export async function createOrder(
  input: { packageId: number; phone: string; email: string; ported: boolean }, seller: User | null,
): Promise<{ order: Order; paymentUrl: string }> {
  const chosen = offer(input.packageId, seller?.id ?? null);
  if (!chosen) throw new UserError("Choose a bundle.");
  if (!chosen.inStock) throw new UserError("That bundle just went out of stock. Choose another one.");
  const phone = parsePhone(input.phone);
  const email = parseEmail(input.email);
  const matches = matchesNetwork(phone, chosen.network);
  if (!matches && !input.ported)
    throw new PortedError(`${phone} doesn't look like a number on ${chosen.network}. Check it, or confirm below that it was moved to this network.`);
  if (!PAYSTACK_SECRET_KEY) throw new UserError("Payments aren't switched on yet. Please come back soon.");

  // Never take money for a bundle that the supplier wallet can't cover.
  const committed = get<{ total: number }>("SELECT COALESCE(SUM(cost), 0) AS total FROM orders WHERE status = 'paid'")!.total;
  const available = await myzta.balance().catch((error) => { console.error(error); return -1; });
  if (available - committed < chosen.cost)
    throw new UserError("We can't deliver this bundle right now, so we haven't taken any payment. Try a smaller bundle or come back shortly.");

  const ref = `BY${randomCode(14)}`;
  run(`INSERT INTO orders (ref, seller_id, network_id, network, mb, phone, ported, email, price, cost, seller_profit,
         status, created_at, next_check_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_payment', ?, ?)`,
    ref, seller?.id ?? null, chosen.networkId, chosen.network, chosen.mb, phone, Number(!matches), email,
    chosen.price, chosen.cost, chosen.sellerProfit, now(), now() + 2 * MINUTE);
  try {
    const paymentUrl = await paystack.startPayment({ ref, email, amount: chosen.price, returnUrl: `${BASE_URL}/orders/${ref}` });
    run("UPDATE orders SET payment_url = ? WHERE ref = ?", paymentUrl, ref);
    return { order: findOrder(ref)!, paymentUrl };
  } catch (error) {
    console.error(error);
    throw new UserError("We couldn't reach the payment service. You haven't been charged. Please try again.");
  }
}

/** Safe to call any number of times: only the first confirmed payment moves the order on. */
export async function confirmPayment(ref: string): Promise<void> {
  const order = findOrder(ref);
  if (!order || !["awaiting_payment", "expired"].includes(order.status)) return;
  const amount = await paystack.paidAmount(ref);
  if (amount === null) return;
  const exact = amount === order.price;
  run(`UPDATE orders SET status = ?, note = ?, paid_at = ?, checks = 0, next_check_at = ?
       WHERE id = ? AND status IN ('awaiting_payment','expired')`,
    exact ? "paid" : "failed", exact ? null : `Paid ${amount} pesewas but the price was ${order.price}.`, now(), now(), order.id);
}

/** Every change of status after payment goes through here, so seller earnings always match deliveries. */
function moveTo(id: number, status: Order["status"], fields: { providerStatus?: string; note?: string | null } = {}) {
  db.transaction(() => {
    const order = byId(id)!;
    run(`UPDATE orders SET status = ?, provider_status = COALESCE(?, provider_status), note = ?,
           next_check_at = CASE WHEN ? IN ('paid','processing') THEN next_check_at END WHERE id = ?`,
      status, fields.providerStatus ?? null, fields.note === undefined ? order.note : fields.note, status, id);
    if (order.seller_id === null) return;
    const credited = get<{ total: number }>("SELECT COALESCE(SUM(amount), 0) AS total FROM ledger WHERE order_id = ?", id)!.total;
    const due = status === "delivered" ? order.seller_profit : 0;
    if (due !== credited)
      run("INSERT INTO ledger (seller_id, amount, order_id, created_at) VALUES (?, ?, ?, ?)", order.seller_id, due - credited, id, now());
  })();
}

const FAILED = ["FAILED", "CANCELLED", "REJECTED", "REFUNDED"];
const DELIVERED = ["DELIVERED", "COMPLETED"];

function applyProviderStatus(id: number, reported: string) {
  const order = byId(id)!, providerStatus = reported.trim().toUpperCase();
  // Once a refund has begun, the money decision is made and the supplier's updates no longer change it.
  if (order.status === "refunding" || order.status === "refunded") return;
  if (DELIVERED.includes(providerStatus)) moveTo(id, "delivered", { providerStatus, note: null });
  else if (FAILED.includes(providerStatus)) moveTo(id, "failed", { providerStatus, note: `Myztadata reported ${providerStatus}.` });
  // Updates can arrive late or out of order, so nothing below undoes a final status.
  else if (order.status !== "paid" && order.status !== "processing") return;
  // Myztadata has a way to claim these back, but doesn't say what the word means or whether the bundle arrived.
  else if (providerStatus === "UNVERIFIED")
    moveTo(id, "failed", { providerStatus, note: "Myztadata marked this order UNVERIFIED. Check it there before you retry or refund." });
  else moveTo(id, "processing", { providerStatus });
}

export function handleProviderEvent(event: any) {
  const key = event?.item?.external_api_ref;
  const status = event?.item?.status;
  if (typeof key !== "string" || typeof status !== "string") return;
  const order = findOrder(key.slice(0, key.lastIndexOf("-")));
  // An event for an earlier attempt says nothing about the current one.
  if (!order || order.paid_at === null || providerKey(order) !== key) return;
  if (typeof event.transaction_code === "string")
    run("UPDATE orders SET provider_code = ? WHERE id = ?", event.transaction_code, order.id);
  applyProviderStatus(order.id, status);
}

const due = (status: Order["status"], extra = "") =>
  get<Order>(`SELECT * FROM orders WHERE status = ? AND next_check_at <= ? ${extra} ORDER BY next_check_at LIMIT 1`, status, now());
const backOff = (o: Order, first: number, max: number) =>
  run("UPDATE orders SET checks = checks + 1, next_check_at = ? WHERE id = ?", now() + Math.min(first * 2 ** o.checks, max), o.id);

async function placeNext() {
  const order = due("paid");
  if (!order) return;
  const result = await myzta.buy({
    key: providerKey(order), phone: order.phone, networkId: order.network_id, mb: order.mb, ported: !!order.ported,
  });
  if (byId(order.id)!.attempt !== order.attempt) return; // retried by an admin while this call was in flight
  if (result.kind === "placed") {
    run("UPDATE orders SET provider_code = ?, checks = 0, next_check_at = ? WHERE id = ?", result.code, now() + MINUTE / 2, order.id);
    // A webhook may already have moved the order further than this.
    if (byId(order.id)!.status === "paid") moveTo(order.id, "processing", { providerStatus: "PLACED", note: null });
  } else if (byId(order.id)!.status !== "paid") {
    return;
  } else if (result.kind === "rejected") {
    moveTo(order.id, "failed", { note: `Not placed. Myztadata said: ${result.reason}` });
  } else if (result.kind === "duplicate") {
    moveTo(order.id, "failed", { note: "Myztadata already has this order. Check its status there before you retry or refund." });
  } else if (now() - (order.paid_at ?? 0) > DAY && order.checks > 5) {
    moveTo(order.id, "failed", { note: `Couldn't confirm whether this was placed (${result.reason}). Check Myztadata before you retry or refund.` });
  } else {
    console.error(`Order ${order.ref}: ${result.reason}`);
    run("UPDATE orders SET note = ? WHERE id = ?", `Waiting for Myztadata: ${result.reason}`, order.id);
    backOff(order, MINUTE / 2, HOUR);
  }
}

async function pollNext() {
  const order = due("processing", "AND provider_code IS NOT NULL");
  if (!order) return;
  backOff(order, MINUTE / 2, 15 * MINUTE);
  // A lookup that keeps failing must still reach the 24-hour limit below.
  const status = await myzta.fetchOrderStatus(order.provider_code!).catch((error) => { console.error(error); return null; });
  if (status) applyProviderStatus(order.id, status);
  // Bring in an admin when the supplier never settles it. A later delivery update still completes the order.
  if (byId(order.id)!.status === "processing" && now() - (order.paid_at ?? 0) > DAY)
    moveTo(order.id, "failed", { note: `Myztadata still shows ${status ?? "no status"} after 24 hours. Check it there before you retry or refund.` });
}

async function verifyNext() {
  const order = due("awaiting_payment");
  if (!order) return;
  backOff(order, 2 * MINUTE, 2 * HOUR);
  await confirmPayment(order.ref);
  if (now() - order.created_at > DAY) run("UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'awaiting_payment'", order.id);
}

/** Handles at most one order per supplier route, which keeps a 4-second timer inside its 20 requests a minute. */
export async function processOrders() {
  for (const result of await Promise.allSettled([placeNext(), pollNext(), verifyNext()]))
    if (result.status === "rejected") console.error(result.reason);
}

function needing(ref: string, ...statuses: Order["status"][]): Order {
  const order = findOrder(ref);
  if (!order || !statuses.includes(order.status)) throw new UserError("That order has changed since you opened the page. Check its status.");
  return order;
}

export function retryOrder(ref: string) {
  const order = needing(ref, "failed");
  // The last attempt is known to have failed, so this one needs a key of its own.
  run("UPDATE orders SET attempt = attempt + 1, provider_code = NULL, provider_status = NULL, checks = 0, next_check_at = ? WHERE id = ?", now(), order.id);
  moveTo(order.id, "paid", { note: null });
}

export const markDelivered = (ref: string) => moveTo(needing(ref, "failed").id, "delivered", { note: "Marked delivered by admin." });

export async function refundOrder(ref: string) {
  const order = needing(ref, "failed", "refunding");
  moveTo(order.id, "refunding"); // stops a retry from delivering an order whose money is on its way back
  try {
    await paystack.refund(ref);
    moveTo(order.id, "refunded", { note: null });
  } catch (error) {
    run("UPDATE orders SET note = ? WHERE id = ?", String(error), order.id);
    throw new UserError(`The refund didn't go through. ${error instanceof Error ? error.message : ""}`);
  }
}

export const sellerOrders = (sellerId: number) =>
  all<Order>("SELECT * FROM orders WHERE seller_id = ? AND paid_at IS NOT NULL ORDER BY id DESC LIMIT 100", sellerId);

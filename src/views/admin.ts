import { markups, PAYMENT_FEE_BPS } from "../catalogue.ts";
import { SITE_NAME } from "../config.ts";
import type { Network, Order, User, Withdrawal } from "../db.ts";
import { chosenToday, LOOKS, lookOn, upcoming } from "../days.ts";
import { html } from "../html.ts";
import { ghs, now, volume } from "../lib.ts";
import { passwordForm, withdrawalBadge } from "./seller.ts";
import { appPage, attr, badge, chart, confirm, type Context, dateTime, type Day, empty, icon, initials, listTools, net, niceNetwork, nicePhone, noMatches, notice, orderRow } from "./ui.ts";

export type AdminOrder = Order & { store_name: string | null };
export type AdminHome = {
  warnings: string[]; supplierBalance: number | null; pendingWithdrawals: number; attention: AdminOrder[]; recent: AdminOrder[];
  days: Day[]; today: { orders: number; sales: number }; margin: number;
};
const post = (url: string, text: string, name: string, tone = "") => html`<form method="post" action="${url}"><button class="button small ${tone}">${icon(name)}${text}</button></form>`;

export const adminOrders = (ctx: Context, d: AdminHome) => appPage(ctx, "/admin", "Orders", html`
  ${d.warnings.map((w) => notice("warn", w))}
  <div class="kpis">
    <section class="card wallet"><h2>Myztadata wallet</h2><p class="amount">${d.supplierBalance === null ? "Unavailable" : ghs(d.supplierBalance)}</p><p>${d.supplierBalance === null ? "Myztadata didn't answer. Refresh to try again." : "Bundles that cost more than this can't be bought."}</p></section>
    <section class="card"><h2>Sales today</h2><p class="amount">${ghs(d.today.sales)}</p><p>${d.today.orders} paid ${d.today.orders === 1 ? "order" : "orders"}</p></section>
    <section class="card"><h2>You kept, 30 days</h2><p class="amount">${ghs(d.margin)}</p><p>After bundles, sellers and Paystack</p></section>
    <a class="card" href="/admin/withdrawals"><h2>Withdrawals to review</h2><p class="amount">${d.pendingWithdrawals}</p><p>${d.pendingWithdrawals ? "Sellers are waiting" : "All caught up"}</p></a>
  </div>
  <section class="list"><h2>Needs your decision</h2>${d.attention.length === 0 ? empty("Nothing is stuck", "Orders that fail after payment show up here.") : html`<ul class="rows">${d.attention.map((o) => html`<li class="row case">
    <span class="size-tag" data-net="${net(o.network)}">${volume(o.mb)}</span><div class="row-main"><b>${nicePhone(o.phone)}</b><small>${ghs(o.price)} for ${niceNetwork(o.network)}${o.paid_at && `, paid ${dateTime(o.paid_at)}`}. <a href="/orders/${o.ref}">${o.ref}</a></small><p>${o.note}</p></div>
    <div class="button-row">${o.status === "failed" && [
      confirm({ url: `/admin/orders/${o.ref}/retry`, button: "Send again", title: "Send this bundle again?", text: `This buys ${volume(o.mb)} from your Myztadata wallet for about ${ghs(o.cost)}. First check that the last attempt really failed.`, icon: "send" }),
      confirm({ url: `/admin/orders/${o.ref}/delivered`, button: "Mark delivered", title: "Mark as delivered?", text: "Only do this if Myztadata shows it as delivered. The buyer will see it as complete.", icon: "check" })]}
      ${confirm({ url: `/admin/orders/${o.ref}/refund`, button: "Refund buyer", title: `Refund ${ghs(o.price)}?`, text: "The money goes back through Paystack. This can't be undone.", icon: "undo-2", danger: true })}</div></li>`)}</ul>`}</section>
  <section class="card chart-card"><div class="card-head"><h2>Sales, last 14 days</h2><b>${ghs(d.days.reduce((s, x) => s + x.total, 0))}</b></div>${chart(d.days)}</section>
  <section class="list" data-list><h2>Latest orders</h2>${d.recent.length === 0 ? empty("No orders yet", "They'll appear here as soon as someone checks out.") : html`
    ${listTools("Search number, code or store", [["good", "Delivered"], ["wait", "In progress"], ["bad", "Needs a look"], ["mute", "Closed"]])}
    <ul class="rows">${d.recent.map((o) => orderRow(o, html`<b>${ghs(o.price)}</b><small>cost ${ghs(o.cost)}</small>`, `${o.store_name ?? SITE_NAME}, ${o.ref}`))}</ul>${noMatches}`}</section>`);

export const adminWithdrawals = (ctx: Context, list: (Withdrawal & { store_name: string; email: string })[]) => appPage(ctx, "/admin/withdrawals", "Withdrawals", html`<section class="list" data-list>
  ${list.length === 0 ? empty("No requests yet", "When a seller asks for their profit, it shows here.") : html`${listTools("Search store, name or number", [["wait", "To review"], ["good", "Sent"], ["bad", "Declined"]])}
  <ul class="rows">${list.map((w) => html`<li class="row case" data-tone-of="${{ pending: "wait", paid: "good", declined: "bad" }[w.status]}"><span class="size-tag" data-net="${net(w.momo_network)}">${w.momo_network.split(" ")[0]}</span>
    <div class="row-main"><b>${ghs(w.amount)} to ${w.momo_name}</b><small>${w.momo_network}, ${nicePhone(w.momo_number)}</small><small>${w.store_name}, ${dateTime(w.created_at)}</small></div>${withdrawalBadge(w.status)}
    ${w.status === "pending" && html`<div class="button-row"><button class="button small" type="button" data-copy="${w.momo_number}">${icon("copy")}<span>Copy number</span></button>
      ${confirm({ url: `/admin/withdrawals/${w.id}/paid`, button: "Mark as sent", title: `Have you sent ${ghs(w.amount)}?`, text: `Send it to ${w.momo_name} on ${nicePhone(w.momo_number)} (${w.momo_network}) before you confirm.`, icon: "check" })}
      ${confirm({ url: `/admin/withdrawals/${w.id}/declined`, button: "Decline", title: "Decline this request?", text: `${ghs(w.amount)} goes back to the seller's balance.`, icon: "x", danger: true })}</div>`}</li>`)}</ul>${noMatches}`}</section>`,
  "Send the money yourself first, then mark the request as sent.");

export const adminSellers = (ctx: Context, list: (User & { balance: number; sold: number })[]) => appPage(ctx, "/admin/sellers", "Sellers", html`<section class="list" data-list>
  ${list.length === 0 ? empty("No sellers yet", "Share the sign-up page to get your first store.", html`<a class="button primary" href="/register">See the sign-up page</a>`) : html`${listTools("Search store, name, phone or email", [["good", "Open"], ["bad", "Suspended"]])}
  <ul class="rows">${list.map((s) => html`<li class="row case" data-tone-of="${s.suspended ? "bad" : "good"}"><span class="avatar">${initials(s.store_name!)}</span>
    <div class="row-main"><b><a href="/s/${s.slug}">${s.store_name}</a></b><small>${s.name}, ${nicePhone(s.phone)}</small><small>${s.email}</small></div>
    <div class="row-end"><b>${ghs(s.balance)}</b><small>${s.sold} delivered</small></div>${s.suspended ? badge("bad", "Suspended") : badge("good", "Open")}
    <div class="button-row">${s.suspended ? post(`/admin/sellers/${s.id}/restore`, "Restore", "check") : confirm({ url: `/admin/sellers/${s.id}/suspend`, button: "Suspend", title: `Suspend ${s.store_name}?`, text: "Their store closes at once and they can't withdraw until you restore them.", icon: "x", danger: true })}
      ${confirm({ url: `/admin/sellers/${s.id}/password`, button: "Reset password", title: "Set a new password?", text: "They're logged out everywhere, and you'll see a new password to pass on.", icon: "lock" })}</div></li>`)}</ul>${noMatches}`}</section>`);

export function adminSettings(ctx: Context, d: { networks: Network[]; syncedAt: number | null; webhook: boolean }) {
  const { retail, seller } = markups(), scheduled = lookOn(now());
  const longDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const slider = (label: string, name: string, bps: number, hint: string) => html`<div class="markup-field"><label class="slider"><span>${label} <output>${bps / 100}%</output></span>
    <input type="range" min="0" max="50" step="0.5" ${attr(bps / 100)} data-pair="${name}" aria-label="${label}"></label><div class="control"><input name="${name}" inputmode="decimal" required aria-label="${label}, exact percentage" ${attr(bps / 100)}><span class="unit">%</span></div><small>${hint}</small></div>`;
  return appPage(ctx, "/admin/settings", "Settings", html`<div class="bento">
  <form method="post" action="/admin/settings/prices" class="card" data-markups data-fee="${PAYMENT_FEE_BPS}"><h2>Prices</h2>
    ${slider("Your store's markup", "retail", retail, `Paystack's ${PAYMENT_FEE_BPS / 100}% comes out of this.`)}${slider("Markup for sellers", "seller", seller, "Yours on every seller order. Sellers cover Paystack themselves.")}
    <p class="example" data-example></p><button class="button primary" data-busy>Save markups</button></form>
  <form method="post" action="/admin/settings/networks" class="card"><h2>Networks on sale</h2><p>${d.syncedAt ? `Bundles updated ${dateTime(d.syncedAt)}.` : "Bundles haven't loaded from Myztadata yet."}</p>
    <div class="switches">${d.networks.map((n) => html`<label class="switch"><input type="checkbox" name="network" value="${n.id}" ${n.enabled ? html`checked` : null}><span></span><div><b>${niceNetwork(n.name)}</b><small>${n.description}${!n.active && ", paused by Myztadata"}</small></div></label>`)}</div>
    <button class="button primary" data-busy>Save networks</button></form>
  <form method="post" action="/admin/settings/look" class="card"><h2>Today's look</h2>
    <p>The shop is plain on ordinary days and dresses up on public holidays. Choose a look yourself when the government moves a holiday, or when the moon moves Eid.</p>
    <div class="field"><label for="look">Today</label><div class="control"><select id="look" name="look">${[
      ["", `Follow the calendar (${scheduled ? LOOKS[scheduled][0] : "plain"})`], ["plain", "Plain"], ...Object.entries(LOOKS).map(([id, [name]]) => [id, name])].map(([id, name]) =>
      html`<option value="${id}" ${id === (chosenToday() ?? "") && html`selected`}>${name}</option>`)}</select>${icon("chevron-down")}</div><small>Your choice ends at midnight.</small></div>
    <p>Next: ${upcoming(3).map(({ id, at }) => `${LOOKS[id][0]}, ${longDate(at)}`).join(". ")}.</p>
    <button class="button primary" data-busy>Save look</button></form>
  <section class="card"><h2>Live delivery updates</h2><p>${d.webhook ? "Connected. Myztadata tells this site as soon as an order changes." : "Not connected. Orders are checked on a timer until you connect."}</p>
    ${confirm({ url: "/admin/settings/webhook", button: d.webhook ? "Reconnect" : "Connect", title: "Connect live updates?", text: "This replaces any webhook address already saved on your Myztadata account.", icon: "plug" })}</section>
  ${passwordForm("admin")}</div>`);
}

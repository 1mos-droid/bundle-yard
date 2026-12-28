import { renderSVG } from "uqr";
import { MIN_WITHDRAWAL, MOMO_NETWORKS } from "../accounts.ts";
import { PAYMENT_FEE_BPS, type Offer } from "../catalogue.ts";
import type { Order, Withdrawal } from "../db.ts";
import { Html, html } from "../html.ts";
import { cedis, ghs, volume } from "../lib.ts";
import { appPage, attr, badge, chart, type Context, dateTime, type Day, empty, field, icon, listTools, net, niceNetwork, nicePhone, noMatches, notice, orderRow, password, storeUrl, whatsapp } from "./ui.ts";

const page = (ctx: Context, path: string, title: string, body: Html, lead?: string) => appPage(ctx, path, title, html`
  ${ctx.user!.suspended ? notice("error", "Your store is suspended, so buyers can't see it. Contact us to sort it out.") : null}${body}`, lead);

export type SellerHome = { balance: number; onTheWay: number; orders: Order[]; days: Day[]; ownPrices: boolean; sold: boolean; withdrew: boolean };
export function sellerHome(ctx: Context, d: SellerHome) {
  const user = ctx.user!;
  const link = storeUrl(user);
  const total = d.days.reduce((sum, day) => sum + day.total, 0);
  const todo: [done: boolean, text: string, href: string][] = [
    [true, "Open your store", link], [d.ownPrices, "Set your own prices", "/seller/prices"],
    [d.sold, "Make your first sale", whatsapp("", `Buy data from ${user.store_name}: ${link}`)], [d.withdrew, "Withdraw your profit", "/seller/withdraw"]];
  const done = todo.filter(([ok]) => ok).length;
  return page(ctx, "/seller", `Hello, ${user.name.split(" ")[0]}`, html`<div class="bento">
  <section class="card wallet"><h2>Ready to withdraw</h2><p class="amount">${ghs(d.balance)}</p>
    <p>${d.onTheWay > 0 ? `${ghs(d.onTheWay)} more when open orders are delivered` : "Profit lands here when an order is delivered"}</p>
    <a class="button invert" href="/seller/withdraw">${icon("wallet")}Withdraw</a></section>
  <section class="card share"><h2>Your store link</h2><p class="link-text">${link.replace(/^https?:\/\//, "")}</p>
    <div class="button-row"><button class="button primary" type="button" data-copy="${link}">${icon("copy")}<span>Copy</span></button><a class="button" href="${whatsapp("", `Buy data from ${user.store_name}: ${link}`)}">${icon("message-circle")}WhatsApp</a>
      <button class="button" type="button" command="show-modal" commandfor="qr">${icon("qr-code")}QR code</button><a class="button" href="${link}">${icon("eye")}View</a></div></section>
  <section class="card wide-card"><div class="card-head"><h2>Profit, last 14 days</h2><b>${ghs(total)}</b></div>${chart(d.days)}</section>
  ${done < todo.length && html`<section class="card"><div class="card-head"><h2>Get going</h2><b>${done} of ${todo.length}</b></div><ul class="todo">${todo.map(([ok, text, href]) =>
    html`<li class="${ok && "done"}"><span>${ok && icon("check")}</span>${ok ? text : html`<a href="${href}">${text}</a>`}</li>`)}</ul></section>`}
</div>
<section class="list" data-list><h2>Sales</h2>${d.orders.length === 0
    ? empty("rocket", "Your first sale starts with a share", "Send your link to a few contacts who buy data every week.", html`<a class="button primary" href="${whatsapp("", `Buy data from ${user.store_name}: ${link}`)}">${icon("message-circle")}Share on WhatsApp</a>`)
    : html`${listTools("Search by number or network", [["good", "Delivered"], ["wait", "On its way"], ["bad", "Being checked"], ["mute", "Refunded"]])}
      <ul class="rows">${d.orders.map((o) => orderRow(o, html`<b>+${ghs(o.seller_profit)}</b><small>paid ${ghs(o.price)}</small>`))}</ul>${noMatches}`}</section>
<dialog id="qr" class="sheet qr" closedby="any" aria-labelledby="qr-t"><h2 id="qr-t">Scan to buy from ${user.store_name}</h2><div class="qr-code">${new Html(renderSVG(link, { border: 2 }))}</div><p>Print it for your shop, or let someone scan it from your screen.</p>
  <div class="sheet-actions"><button class="button" type="button" command="close" commandfor="qr">Close</button><button class="button primary" type="button" data-print>Print</button></div></dialog>`,
    `Here's how ${user.store_name} is doing.`);
}

export function sellerPrices(ctx: Context, offers: Offer[]) {
  if (offers.length === 0) return page(ctx, "/seller/prices", "Prices", empty("tag", "No bundles yet", "Prices appear here once the networks list their bundles. Check back in a few minutes."));
  const groups = Map.groupBy(offers, (o) => o.network);
  return page(ctx, "/seller/prices", "Prices", html`<form method="post" action="/seller/prices" data-prices data-fee="${PAYMENT_FEE_BPS}">
  <section class="card markup"><label class="slider"><span>Set every price at once <output data-markup-out>10% above our price</output></span><input type="range" data-markup min="3" max="50" value="10"></label></section>
  ${[...groups].map(([network, list]) => html`<section class="list"><h2>${niceNetwork(network)}</h2><ul class="rows">${list.map((o) => html`<li class="row price-row">
    <span class="size-tag" data-net="${net(network)}">${volume(o.mb)}</span>
    <div class="row-main"><b>Costs you ${ghs(o.base)}</b><small>Lowest price ${ghs(o.floor)}${!o.inStock && ". Out of stock"}</small></div>
    <div class="stepper"><button type="button" data-step="-10" aria-label="Lower ${volume(o.mb)}">${icon("minus")}</button><input name="p${o.id}" inputmode="decimal" required aria-label="Your price in cedis for ${niceNetwork(network)} ${volume(o.mb)}" data-base="${o.base}" data-floor="${o.floor}" ${attr(cedis(o.price))}><button type="button" data-step="10" aria-label="Raise ${volume(o.mb)}">${icon("plus")}</button></div>
    <div class="row-end"><b data-profit>+${ghs(o.sellerProfit)}</b><small>profit</small></div></li>`)}</ul></section>`)}
  <div class="save-bar"><span data-changes>No changes yet</span><button class="button primary">Save prices</button></div></form>`,
    `Profit is your price, less our price and the ${PAYMENT_FEE_BPS / 100}% payment charge.`);
}

const W_STATUS = { pending: ["In review", "wait"], paid: ["Sent", "good"], declined: ["Declined", "bad"] } as const;
export const withdrawalBadge = (s: Withdrawal["status"]) => badge(W_STATUS[s][1], W_STATUS[s][0]);

export const sellerWithdraw = (ctx: Context, balance: number, list: Withdrawal[]) => page(ctx, "/seller/withdraw", "Withdraw", html`<div class="bento">
  <section class="card wallet"><h2>Ready to withdraw</h2><p class="amount">${ghs(balance)}</p>
    ${balance < MIN_WITHDRAWAL ? html`<p>${ghs(MIN_WITHDRAWAL - Math.max(balance, 0))} to go. Withdrawals start at ${ghs(MIN_WITHDRAWAL)}.</p><progress max="${MIN_WITHDRAWAL}" value="${Math.max(balance, 0)}" aria-label="Progress to your first withdrawal"></progress>` : html`<p>We review each request, then send it to your mobile money.</p>`}</section>
  ${balance >= MIN_WITHDRAWAL && html`<form method="post" action="/seller/withdraw" class="card" data-withdraw data-balance="${balance}">
    ${field("Amount in cedis", "amount", html`class="amount-input" inputmode="decimal" required ${attr(cedis(balance))}`, { after: html`<span class="unit">GHS</span>` })}
    <div class="chips"><button type="button" class="chip" data-share="0.25">25%</button><button type="button" class="chip" data-share="0.5">Half</button><button type="button" class="chip" data-share="1">All of it</button></div>
    <fieldset class="choice"><legend>Send to</legend>${MOMO_NETWORKS.map((n, i) => html`<label data-net="${net(n)}"><input type="radio" name="network" value="${n}" required ${i === 0 && html`checked`}><span><i class="dot"></i>${n}</span></label>`)}</fieldset>
    ${field("Mobile money number", "number", html`type="tel" inputmode="tel" required ${attr(nicePhone(ctx.user!.phone))}`, { icon: "smartphone" })}
    ${field("Name on the account", "name", html`required maxlength="80" ${attr(ctx.user!.name)}`, { icon: "user" })}
    <button class="button primary wide" data-busy>Request withdrawal</button></form>`}</div>
  <section class="list"><h2>Past requests</h2>${list.length === 0 ? empty("banknote", "No withdrawals yet", "Your requests and their status will show here.") : html`<ul class="rows">${list.map((w) => html`<li class="row">
    <span class="size-tag" data-net="${net(w.momo_network)}">${icon("banknote")}</span><div class="row-main"><b>${ghs(w.amount)}</b><small>${w.momo_network}, ${nicePhone(w.momo_number)}</small><small>${dateTime(w.created_at)}</small></div>${withdrawalBadge(w.status)}</li>`)}</ul>`}</section>`);

export const passwordForm = (role: string) => html`<form method="post" action="/${role}/password" class="card"><h2>Change password</h2>
  ${password("Current password", "current", "current-password")}${password("New password", "password", "new-password", "At least 8 characters. You'll be logged out everywhere.")}
  <button class="button primary" data-busy>Change password</button></form>`;
export const sellerAccount = (ctx: Context) => page(ctx, "/seller/account", "Account", html`<div class="bento">
  <section class="card"><h2>Your details</h2><dl class="facts"><div><dt>Store</dt><dd>${ctx.user!.store_name}</dd></div><div><dt>Name</dt><dd>${ctx.user!.name}</dd></div><div><dt>Phone on your store</dt><dd>${nicePhone(ctx.user!.phone)}</dd></div><div><dt>Email</dt><dd>${ctx.user!.email}</dd></div></dl>
    <form method="post" action="/logout"><button class="button">${icon("log-out")}Log out</button></form></section>${passwordForm("seller")}</div>`);

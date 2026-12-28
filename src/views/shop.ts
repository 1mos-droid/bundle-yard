import { PAYMENT_FEE_BPS, type Offer } from "../catalogue.ts";
import { SITE_NAME } from "../config.ts";
import type { Network, Order, User } from "../db.ts";
import { today } from "../days.ts";
import { html } from "../html.ts";
import { cedis, ghs, networkFamily, volume } from "../lib.ts";
import { MIN_WITHDRAWAL } from "../accounts.ts";
import { attr, type Context, dateTime, empty, field, icon, net, niceNetwork, nicePhone, notice, publicPage, scene, sizeOf, split, statusBadge, support, time, whatsapp } from "./ui.ts";

export type CheckoutValues = { packageId?: number; phone?: string; email?: string; askPorted?: boolean };
type ShopData = {
  store?: User; offers: Offer[]; networks: Network[]; syncedAt: number | null;
  networkId?: number; values?: CheckoutValues; error?: string;
};

const perGb = (o: Offer) => Math.round(o.price / (o.mb / 1000));

export function shop(ctx: Context, d: ShopData) {
  const v = d.values ?? {};
  const base = d.store ? `/s/${d.store.slug}` : "/";
  const groups = d.networks
    .map((n) => ({ n, list: d.offers.filter((o) => o.networkId === n.id) }))
    .filter((g) => g.list.length > 0)
    .map((g) => ({ ...g, open: g.list.some((o) => o.inStock) }));
  const paused = d.networks.filter((n) => n.enabled && !n.active && !groups.some((g) => g.n.id === n.id));
  const current = groups.find((g) => g.n.id === d.networkId) ?? groups.find((g) => g.open) ?? groups[0];

  if (!current) return publicPage(ctx, "Buy data", html`<div class="wrap page">${empty("Bundles are loading",
    "We're waiting for the latest prices from the networks. Refresh this page in a minute.")}</div>`, { store: d.store });

  const day = today();
  const suggest = (list: Offer[]) => {
    const pool = list.some((o) => o.inStock) ? list.filter((o) => o.inStock) : list;
    return pool.reduce((a, b) => (Math.abs(b.mb - 5000) < Math.abs(a.mb - 5000) ? b : a));
  };
  const chosenIn = (list: Offer[]) => list.find((o) => o.id === v.packageId) ?? suggest(list);
  const chosen = chosenIn(current.list);
  const at = d.syncedAt && `, last at ${time(d.syncedAt)}`;
  const rate = (o: Offer, list: Offer[]) => `${cedis(perGb(o))} a GB${list.length > 2 && perGb(o) === Math.min(...list.map(perGb)) ? ", the lowest" : ""}`;

  return publicPage(ctx, "Buy data", html`
<form id="shop" method="post" action="${d.store ? `${base}/buy` : "/buy"}#checkout">
  <input type="hidden" name="network" value="${current.n.id}">
  <section class="paint counter">
    <div class="wrap"><h1>Buy <span data-net-name>${niceNetwork(current.n.name)}</span> data</h1>
      <nav class="nets" aria-label="Network">${groups.map((g) => html`<a href="${base}?network=${g.n.id}" data-network="${g.n.id}" data-net="${net(g.n.name)}" ${g === current && html`aria-current="true"`}><i></i><b>${niceNetwork(g.n.name)}</b>${!g.open && html`<small>Restocking</small>`}</a>`)}
        ${paused.map((n) => html`<span data-net="${net(n.name)}"><i></i><b>${niceNetwork(n.name)}</b><small>Paused</small></span>`)}</nav>
      <div class="read"><p class="size" data-size data-long="${String(sizeOf(chosen.mb)[0]).length}" aria-hidden="true"><span data-roll="size">${sizeOf(chosen.mb)[0]}</span><i data-size-unit>${sizeOf(chosen.mb)[1]}</i></p>
        <div class="price"><div aria-hidden="true"><b data-roll="price">${ghs(chosen.price)}</b><small data-rate>${rate(chosen, current.list)}</small></div>
          <button class="text-button" type="button" command="show-modal" commandfor="prices">All prices</button></div></div></div>
    ${groups.map((g) => html`<fieldset class="scene" data-group="${g.n.id}" data-name="${niceNetwork(g.n.name)}" data-family="${networkFamily(g.n.name)}" ${g !== current && html`hidden disabled`}>
      <legend class="sr">Size. Pull the tape or pick one</legend>
      <div class="pull" data-pull><div class="art"></div><div class="tape">${g.list.map((o) => {
        const [amount, unit] = sizeOf(o.mb);
        return html`<label class="mark ${!o.inStock && "out"}"><input type="radio" name="package" value="${o.id}" required ${o === chosen && html`checked`}
          data-mb="${o.mb}" data-amount="${amount}" data-unit="${unit}" data-price="${ghs(o.price)}" data-rate="${rate(o, g.list)}" ${o.inStock && html`data-stock`}>
          <b>${amount}<span class="${unit === "GB" ? "sr" : ""}">${unit}</span></b><small>${cedis(o.price)}</small>${!o.inStock && html`<span class="sr">Out of stock</span>`}</label>`;
      })}</div></div><i class="cut"></i>${day && html`<p class="hail">${day.greeting}</p>`}</fieldset>`)}
  </section>
  <section class="send" id="checkout">
    ${d.error && notice("error", d.error)}
    ${groups.map((g) => !g.open && html`<div data-shut="${g.n.id}" ${g !== current && html`hidden`}>${notice("warn", html`<b>${niceNetwork(g.n.name)} is being restocked.</b> You can look at prices now. We check for stock every 5 minutes${at}.`, "refresh-cw")}</div>`)}
    <div class="to">${field("Send it to", "phone", html`type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="024 000 0000" enterkeyhint="next" required ${attr(v.phone)}`,
      { hint: "Check it well. Data can't be moved once it's sent.", after: html`<button class="button small" type="button" data-contacts hidden>Contacts</button><span class="tick" aria-hidden="true">${icon("check")}</span>` })}
    <div class="recent" data-recent hidden></div>
    <div class="mismatch" data-mismatch ${!v.askPorted && html`hidden`}><p data-mismatch-text>This number looks like it's on another network.</p>
      <button class="button small" type="button" data-switch hidden></button>
      <label class="switch"><input type="checkbox" name="ported" value="1"><span></span>It was moved to this network and kept its old digits</label></div></div>
    ${field("Email for the receipt", "email", html`type="email" autocomplete="email" maxlength="200" placeholder="you@example.com" enterkeyhint="done" required ${attr(v.email)}`)}
  </section>
  <div class="pay-bar"><p><b data-bar-size>${volume(chosen.mb)}</b><small data-bar-to>Type a number above</small></p>
    <button class="pay" data-pay ${!chosen.inStock && html`disabled`}><span data-pay-text>${chosen.inStock ? `Pay ${ghs(chosen.price)}` : "Out of stock"}</span></button></div>
</form>

<dialog id="review" class="sheet dressed" closedby="any" aria-labelledby="review-t">
  <h2 id="review-t">Is this the right number?</h2>
  <p class="review-phone" data-review-phone></p>
  <p>It gets <b data-review-bundle></b> on <b data-review-network></b> for <b data-review-price></b>. You pay on Paystack's page, and we never see your PIN or card number.</p>
  <div class="sheet-actions"><button type="button" class="button" command="close" commandfor="review">Change it</button><button type="button" class="pay" data-confirm>Yes, pay now</button></div>
</dialog>
<dialog id="prices" class="sheet dressed" closedby="any" aria-label="All prices">${groups.map((g) => html`<div data-prices-of="${g.n.id}" ${g !== current && html`hidden`}>
  <div class="sheet-head"><h2>${niceNetwork(g.n.name)} prices</h2><button class="icon-button" type="button" command="close" commandfor="prices" aria-label="Close">${icon("x")}</button></div>
  ${g.n.description && html`<p>Validity: ${g.n.description}</p>`}
  <ul class="price-list">${g.list.map((o) => html`<li>${o.inStock ? html`<a href="${base}?network=${g.n.id}&bundle=${o.id}" data-pick="${o.id}"><b>${volume(o.mb)}</b><small>${rate(o, g.list)}</small><strong>${ghs(o.price)}</strong></a>`
    : html`<span><b>${volume(o.mb)}</b><small>Out of stock</small><s>${ghs(o.price)}</s></span>`}</li>`)}</ul></div>`)}</dialog>

<section class="band stages"><div class="wrap"><h2>After you pay</h2></div><ol>
  <li>${scene("paid")}<div class="wrap"><h3>Paid</h3><p>Your order page opens with a code. Keep it, it's how you find the order again.</p></div></li>
  <li>${scene("sent")}<div class="wrap"><h3>Sent</h3><p>We place the bundle straight away. How fast it lands depends on the network that day.</p></div></li>
  <li>${scene("done")}<div class="wrap"><h3>Delivered</h3><p>The network confirms it and the page tells you. If it can't deliver, we send it again or refund you.</p></div></li></ol></section>
${!d.store && d.offers.length > 0 && calculator(d.offers)}
<section class="wrap band faq"><h2>Questions</h2><div>
  ${faq("I typed the wrong number. Can you reverse it?", "No. Once the network has sent a bundle, nobody can take it back. That's why we show you the number once more before you pay.")}
  ${faq("I paid and nothing came", "Open your order page and look at the last step. Orders that fail after payment go to a person here, who sends the bundle again or refunds you through Paystack. Please don't pay a second time.")}
  ${faq("Can I load a number that was ported?", "Yes. Pick the network the number is on now, then switch on “It was moved to this network”. A few networks block ported numbers. If that happens, we refund you.")}
  ${d.store ? html`<details name="faq"><summary>How do I reach ${d.store.store_name}?${icon("plus")}</summary><p>Call <a href="tel:${d.store.phone}">${nicePhone(d.store.phone)}</a> or <a href="${whatsapp(d.store.phone, `Hello ${d.store.store_name}, I have a question about a data bundle.`)}">send a WhatsApp message</a>.</p></details>`
    : html`${faq("How do sellers get paid?", `Profit is added when an order is delivered. From ${ghs(MIN_WITHDRAWAL)}, sellers can ask for it to be sent to mobile money.`)}
      ${support("") && html`<details name="faq"><summary>How do I reach you?${icon("plus")}</summary><p>${support("Send us a WhatsApp message")} with your order code.</p></details>`}`}</div>
</section>`, { store: d.store, network: current.n.name });
}

const faq = (question: string, answer: string) => html`<details name="faq"><summary>${question}${icon("plus")}</summary><p>${answer}</p></details>`;

type Step = [title: string, text: string, state: "done" | "now" | "todo" | "bad"];
const tracker = (steps: Step[]) => html`<ol class="tracker">${steps.map(([title, text, state]) => html`<li class="${state}"><span class="node">${state === "done" ? icon("check") : state === "bad" ? icon("x") : null}</span><div><b>${title}</b><p>${text}</p></div></li>`)}</ol>`;

function calculator(offers: Offer[]) {
  const first = offers.find((o) => o.mb === 5000) ?? offers[0]!;
  const top = Math.ceil((first.base * 1.5) / 10) * 10;
  const start = Math.min(Math.ceil((first.base * 1.15) / 10) * 10, top);
  return html`<section class="sell" data-net="other"><div class="awning" aria-hidden="true"></div><div class="wrap">
  <div><h2>Sell data from your own store</h2>
    <p>If people already ask you for data, give them a link. They pay on your page, we send the bundle, and the profit goes to your balance.</p>
    <p>It's free to open. You set every price, and withdraw to MTN MoMo, Telecel Cash or AT Money from ${ghs(MIN_WITHDRAWAL)}.</p>
    <a class="button" href="/register">Open a store</a></div>
  <div class="calc" data-calc data-fee="${PAYMENT_FEE_BPS}">
    <p class="total"><b data-roll="calc">${ghs(0)}</b> in 30 days</p>
    <div class="field"><label for="calc-bundle">If you sell</label><div class="control"><select id="calc-bundle">${offers.map((o) =>
      html`<option data-base="${o.base}" data-floor="${o.floor}" ${o === first && html`selected`}>${niceNetwork(o.network)} ${volume(o.mb)}</option>`)}</select>${icon("chevron-down")}</div></div>
    <label class="slider"><span>For <output data-calc-price>${ghs(start)}</output></span><input type="range" data-price-slider min="${first.floor}" max="${top}" step="10" value="${start}"></label>
    <label class="slider"><span>To <span><output data-calc-count>8</output> people a day</span></span><input type="range" data-count-slider min="1" max="50" value="8"></label>
    <p class="fine">You'd keep <b data-calc-each></b> on each sale: the price, less <span data-calc-cost></span> for the bundle and <span data-calc-fee></span> for the ${PAYMENT_FEE_BPS / 100}% payment charge.</p>
  </div></div></section>`;
}

const MESSAGE: Record<Order["status"], [title: string, text: string]> = {
  awaiting_payment: ["Finish paying to get your data", "We haven't received your payment yet. If you've just paid, wait here. This page updates by itself."],
  expired: ["This order wasn't paid for", "Nothing was charged and nothing was sent."],
  paid: ["Payment received", "We're placing your bundle with the network now."],
  processing: ["Your data is on its way", "The network has your order. Busy times can take longer, and this page updates by itself."],
  delivered: ["Data delivered", "The network has confirmed it."],
  failed: ["We're looking into this one", "Your bundle is delayed. We'll either send it or refund you. Please don't pay again."],
  refunding: ["Your refund is on its way", "We couldn't deliver this bundle, so we're returning your money."],
  refunded: ["You've been refunded", "Your bank or mobile money provider may take a few days to show it."],
};
function steps(o: Order): Step[] {
  const s = o.status;
  const late = s === "failed" || s === "refunding" || s === "refunded";
  if (s === "awaiting_payment" || s === "expired") return [["Payment", s === "expired" ? "Never received." : "Waiting for Paystack to confirm it.", s === "expired" ? "bad" : "now"], ["Sent to the network", "Starts as soon as you've paid.", "todo"], ["Delivered", "The network confirms it.", "todo"]];
  return [
    ["Paid", o.paid_at ? dateTime(o.paid_at) : "Confirmed by Paystack.", "done"],
    late ? ["Not delivered", "The network didn't complete this order.", "bad"] : ["Sent to the network", s === "paid" ? "Placing it now." : "The network has your order.", s === "paid" ? "now" : "done"],
    late ? [s === "failed" ? "Our team decides" : "Refund", s === "refunded" ? "Sent back through Paystack." : s === "refunding" ? "Being returned through Paystack." : "Send again, or refund.", s === "refunded" ? "done" : "now"]
      : ["Delivered", s === "delivered" ? "Confirmed by the network." : "We'll show it here.", s === "delivered" ? "done" : s === "processing" ? "now" : "todo"],
  ];
}

export function orderPage(ctx: Context, o: Order, store: User | null, validity: string) {
  const live = ["awaiting_payment", "paid", "processing", "refunding"].includes(o.status);
  const [title, text] = MESSAGE[o.status];
  const again = `${store ? `/s/${store.slug}` : "/"}?network=${o.network_id}`;
  const bundle = `${volume(o.mb)} ${niceNetwork(o.network)}`, [amount, unit] = sizeOf(o.mb);
  const stage = o.status === "delivered" ? "done" : o.status === "paid" ? "paid" : ["awaiting_payment", "expired"].includes(o.status) ? "none" : "sent";
  return publicPage(ctx, `Order ${o.ref}`, html`<div id="live" data-status="${o.status}" ${live && html`data-live`}
    data-order="${o.ref}" data-label="${bundle}" data-phone="${o.phone}">
  <section class="paint order"><div class="wrap">
    <h1>${title}</h1><p role="status">${text}</p>
    <div class="read"><p class="size" data-long="${String(amount).length}">${amount}<i>${unit}</i></p><div class="price"><b>${nicePhone(o.phone)}</b><small>${niceNetwork(o.network)}${validity && `, ${validity}`}</small></div></div></div>
    ${scene(stage, live, o.status === "delivered" ? "Delivered" : o.status === "refunded" ? "Refunded" : undefined)}</section>
  <section class="wrap order-sheet">
    <div>${tracker(steps(o))}
      ${o.status === "awaiting_payment" && o.payment_url && html`<a class="pay" href="${o.payment_url}">Pay ${ghs(o.price)}</a>`}</div>
    <div><dl class="facts"><div><dt>Order code</dt><dd class="code"><b id="code">${o.ref}</b><button class="text-button" type="button" data-copy="${o.ref}">Copy</button></dd></div>
        <div><dt>Status</dt><dd>${statusBadge(o)}</dd></div><div><dt>${o.paid_at ? "You paid" : "Price"}</dt><dd>${ghs(o.price)}</dd></div><div><dt>Ordered</dt><dd>${dateTime(o.created_at)}</dd></div></dl>
      <div class="button-row"><a class="button" href="${again}">Buy again</a><a class="button" href="${whatsapp("", `${bundle} for ${nicePhone(o.phone)}. Order ${o.ref}`)}">Share on WhatsApp</a></div>
      ${store ? html`<p class="fine">Bought from ${store.store_name}. Call <a href="tel:${store.phone}">${nicePhone(store.phone)}</a> with any questions.</p>`
        : support("") && html`<p class="fine">Something wrong? ${support("Message us on WhatsApp", `Hello ${SITE_NAME}, I have a question about order ${o.ref}.`)}.</p>`}</div>
  </section></div>`,
    { store, network: o.network, head: live ? html`<noscript><meta http-equiv="refresh" content="10"></noscript>` : undefined });
}

export const trackPage = (ctx: Context) => publicPage(ctx, "Track an order", html`${split("Track an order", "Your order code is on the page that opened after you paid. It starts with BY.",
  html`<form method="get" action="/track">${field("Order code", "ref", html`class="big" required maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="BY…"`)}<button class="pay">Track order</button></form>
  <section data-history hidden><h2>Orders from this phone</h2><ul class="rows"></ul><p class="fine">Kept only in this browser. <button class="text-button" type="button" data-forget>Clear the list</button></p></section>`)}`);

export const errorPage = (ctx: Context, title: string, text: string) => publicPage(ctx, title, split(title, text, html`<a class="pay" href="/">Go to the front page</a>`));

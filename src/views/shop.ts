import { PAYMENT_FEE_BPS, type Offer } from "../catalogue.ts";
import { SITE_NAME } from "../config.ts";
import type { Network, Order, User } from "../db.ts";
import { html } from "../html.ts";
import { ghs, networkFamily, volume } from "../lib.ts";
import { MIN_WITHDRAWAL } from "../accounts.ts";
import { attr, type Context, dateTime, empty, field, icon, net, niceNetwork, nicePhone, notice, publicPage, sim, STATUS, time, whatsapp } from "./ui.ts";

export type CheckoutValues = { packageId?: number; phone?: string; email?: string; askPorted?: boolean };
type ShopData = {
  store?: User; offers: Offer[]; networks: Network[]; syncedAt: number | null;
  networkId?: number; values?: CheckoutValues; error?: string;
};

const sizeOf = (mb: number) => (mb >= 1000 ? [mb / 1000, "GB"] : [mb, "MB"]) as [number, string];
const perGb = (o: Offer) => o.price / (o.mb / 1000);

/** Signal bars that rise with bundle size. A range input lies over them, so they can be dragged or stepped with arrow keys. */
const signalBars = (list: Offer[], chosen: Offer) => html`<div class="signal">
  <svg viewBox="0 0 432 83" preserveAspectRatio="none" aria-hidden="true">${list.map((_, i) => {
    const step = 432 / (list.length - 0.3), h = 20 + (63 * i) / Math.max(list.length - 1, 1);
    return html`<rect x="${i * step}" y="${83 - h}" width="${step * 0.7}" height="${h}" rx="6" ${i <= list.indexOf(chosen) && html`class="on"`}/>`;
  })}</svg>
  <input type="range" min="0" max="${list.length - 1}" step="1" value="${list.indexOf(chosen)}" aria-label="Bundle size" aria-valuetext="${volume(chosen.mb)}, ${ghs(chosen.price)}"></div>`;

export function shop(ctx: Context, d: ShopData) {
  const v = d.values ?? {};
  const base = d.store ? `/s/${d.store.slug}` : "/";
  const groups = d.networks
    .map((n) => ({ n, list: d.offers.filter((o) => o.networkId === n.id) }))
    .filter((g) => g.list.length > 0)
    .map((g) => ({ ...g, open: g.list.some((o) => o.inStock) }));
  const paused = d.networks.filter((n) => n.enabled && !n.active && !groups.some((g) => g.n.id === n.id));
  const current = groups.find((g) => g.n.id === d.networkId) ?? groups.find((g) => g.open) ?? groups[0];

  if (!current) return publicPage(ctx, "Buy data", html`<div class="wrap page">${empty("signal", "Bundles are loading",
    "We're waiting for the latest prices from the networks. Refresh this page in a minute.")}</div>`, { store: d.store });

  const suggest = (list: Offer[]) => {
    const pool = list.some((o) => o.inStock) ? list.filter((o) => o.inStock) : list;
    return pool.reduce((a, b) => (Math.abs(b.mb - 5000) < Math.abs(a.mb - 5000) ? b : a));
  };
  const chosenIn = (list: Offer[]) => list.find((o) => o.id === v.packageId) ?? suggest(list);
  const chosen = chosenIn(current.list);

  return publicPage(ctx, "Buy data", html`
<form id="shop" method="post" action="${d.store ? `${base}/buy` : "/buy"}#checkout">
  <input type="hidden" name="network" value="${current.n.id}">
  <section class="field-hero"><div class="wrap">
    <div class="stage">
      <h1>${d.store ? html`Data from ${d.store.store_name}` : "Load any phone with data."}</h1>
      <p class="hero-lead">${d.store ? "Pay with mobile money or card. No account needed." : "See every price. Pay with mobile money or card. No account needed."}</p>
      <nav class="nets" data-slide="x" aria-label="Network">${groups.map((g) => html`
        <a href="${base}?network=${g.n.id}" data-network="${g.n.id}" data-net-of="${net(g.n.name)}" ${g === current && html`aria-current="true"`}><i class="dot ${g.open ? "live" : ""}"></i>${niceNetwork(g.n.name)}<span class="sr">${g.open ? ", in stock" : ", out of stock"}</span></a>`)}
      </nav>
      ${paused.length > 0 && html`<p class="paused">Paused for now: ${paused.map((n) => niceNetwork(n.name)).join(", ")}</p>`}
      <div aria-hidden="true">${sim({ network: current.n.name, mb: chosen.mb, price: chosen.price, validity: current.n.description })}</div>
      ${groups.map((g) => html`<div data-bars="${g.n.id}" ${g !== current && html`hidden`}>${signalBars(g.list, chosenIn(g.list))}</div>`)}
      <p class="signal-hint">Drag the bars to change the size</p>
    </div>

    <div class="panel" id="checkout">
      ${d.error && notice("error", d.error)}
      ${groups.map((g) => {
        const best = g.list.length > 2 ? g.list.reduce((a, b) => (perGb(b) < perGb(a) ? b : a)) : null;
        return html`<fieldset data-group="${g.n.id}" data-name="${niceNetwork(g.n.name)}" data-family="${networkFamily(g.n.name)}" data-validity="${g.n.description}" ${g !== current && html`hidden disabled`}>
        <legend>Choose a bundle</legend>
        ${!g.open && notice("warn", html`<b>${niceNetwork(g.n.name)} is being restocked.</b> You can look at prices now. We check for stock every 5 minutes${d.syncedAt && `, last at ${time(d.syncedAt)}`}.`, "refresh-cw")}
        <div class="tiles">${g.list.map((o) => {
          const [amount, unit] = sizeOf(o.mb);
          return html`<label class="tile ${!o.inStock && "out"}"><input type="radio" name="package" value="${o.id}" required ${o === chosen && html`checked`}
            data-mb="${o.mb}" data-amount="${amount}" data-unit="${unit}" data-price="${ghs(o.price)}" ${o.inStock && html`data-stock`}>
            <span class="tile-face"><b>${amount}<i>${unit}</i></b><span>${ghs(o.price)}</span>${o === best ? html`<em>Best per GB</em>` : !o.inStock && g.open ? html`<small>Out of stock</small>` : null}</span></label>`;
        })}</div></fieldset>`;
      })}
      <h2>Who gets the data?</h2>
      ${field("Phone number", "phone", html`type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="024 000 0000" required ${attr(v.phone)}`,
        { icon: "smartphone", hint: "Double-check it. Data can't be moved once it's sent.", after: html`<button class="button small" type="button" data-contacts hidden>${icon("contact")}Contacts</button><span class="tick" aria-hidden="true">${icon("check")}</span>` })}
      <div class="recent" data-recent hidden><small>Recent</small></div>
      <div class="mismatch" data-mismatch ${!v.askPorted && html`hidden`}><p>${icon("circle-help")}<span data-mismatch-text>This number looks like it's on another network.</span></p>
        <button class="button small" type="button" data-switch hidden></button>
        <label class="switch"><input type="checkbox" name="ported" value="1"><span></span>It was moved to this network and kept its old digits</label></div>
      ${field("Email for your receipt", "email", html`type="email" autocomplete="email" maxlength="200" placeholder="you@example.com" required ${attr(v.email)}`, { icon: "mail" })}
      <button class="button pay" data-pay ${!chosen.inStock && html`disabled`}><span data-pay-text>${chosen.inStock ? `Pay ${ghs(chosen.price)}` : "Out of stock right now"}</span>${icon("arrow-right")}</button>
      <p class="assure">${icon("shield-check")}Paystack handles your payment. We never see your PIN or card number.</p>
    </div>
  </div></section>
  <div class="buy-bar" aria-hidden="true"><span><b data-bar-size>${volume(chosen.mb)}</b><small data-bar-price>${ghs(chosen.price)}</small></span><a class="button pay" href="#phone" tabindex="-1">Continue${icon("arrow-right")}</a></div>
</form>

<dialog id="review" class="sheet" closedby="any" aria-labelledby="review-t">
  <h2 id="review-t">Send this to the right phone?</h2>
  <p class="review-phone" data-review-phone></p>
  <dl class="facts"><div><dt>Bundle</dt><dd data-review-bundle></dd></div><div><dt>Network</dt><dd data-review-network></dd></div><div><dt>Total</dt><dd data-review-price></dd></div></dl>
  <div class="sheet-actions"><button type="button" class="button" command="close" commandfor="review">Change it</button><button type="button" class="button pay" data-confirm>Yes, pay now</button></div>
</dialog>

<section class="wrap band"><h2 class="big">From payment to phone, in the open</h2>
  <p class="lead">You get an order code the moment you pay. The order page updates by itself, so you never have to ask where your data is.</p>
  ${tracker([["Paid", "Paystack confirms your mobile money or card payment.", "done"], ["Sent to the network", "We place the bundle straight away.", "done"], ["Delivered", "The network confirms it. If it can't be delivered, we send it again or refund you.", "now"]])}
</section>
${!d.store && d.offers.length > 0 && calculator(d.offers)}
<section class="wrap band faq"><h2 class="big">Good questions</h2><div>
  ${faq("How long does delivery take?", "We place your order as soon as you pay. After that it depends on the network, and your order page shows exactly which step it has reached.")}
  ${faq("What if I enter the wrong number?", "We show you the number once more before you pay. After a bundle has been sent, the network can't take it back, so please check it.")}
  ${faq("What if the bundle doesn't arrive?", "Orders that fail after payment go to a person on our side. We either send the bundle again or refund you through Paystack. You never need to pay twice.")}
  ${faq("Can I buy for a number that was ported?", "Yes. Choose the network that the number is on now, then switch on “It was moved to this network”. A few networks block ported numbers. If that happens, we refund you.")}
  ${d.store ? html`<details name="faq"><summary>How do I reach ${d.store.store_name}?${icon("chevron-down")}</summary><p>Call <a href="tel:${d.store.phone}">${nicePhone(d.store.phone)}</a> or <a href="${whatsapp(d.store.phone, `Hello ${d.store.store_name}, I have a question about a data bundle.`)}">send a WhatsApp message</a>.</p></details>`
    : faq("How do sellers get paid?", `Profit is added when an order is delivered. From ${ghs(MIN_WITHDRAWAL)}, sellers can ask for it to be sent to mobile money.`)}
</div></section>`, { store: d.store, network: current.n.name });
}

const faq = (question: string, answer: string) => html`<details name="faq"><summary>${question}${icon("chevron-down")}</summary><p>${answer}</p></details>`;

type Step = [title: string, text: string, state: "done" | "now" | "todo" | "bad"];
const tracker = (steps: Step[]) => html`<ol class="tracker">${steps.map(([title, text, state]) => html`<li class="${state}"><span class="node">${state === "done" ? icon("check") : state === "bad" ? icon("triangle-alert") : null}</span><div><b>${title}</b><p>${text}</p></div></li>`)}</ol>`;

function calculator(offers: Offer[]) {
  const first = offers.find((o) => o.mb === 5000) ?? offers[0]!;
  const top = Math.ceil((first.base * 1.5) / 10) * 10;
  const start = Math.min(Math.ceil((first.base * 1.15) / 10) * 10, top);
  return html`<section class="sell"><div class="wrap">
  <div><h2 class="big">Your WhatsApp contacts need data. Sell it to them.</h2>
    <p class="lead">Open a store in a minute. We take the payment and send the bundle. You keep the difference.</p>
    <ul class="ticks"><li>${icon("check")}Nothing to pay up front</li><li>${icon("check")}Your own link and QR code</li><li>${icon("check")}Withdraw to MTN, Telecel or AT mobile money</li></ul>
    <a class="button invert" href="/register">Open my store${icon("arrow-right")}</a></div>
  <div class="calc" data-calc data-fee="${PAYMENT_FEE_BPS}">
    <p class="calc-out"><small>You'd make in 30 days</small><b data-roll="calc">GHS 0.00</b></p>
    <div class="field"><label for="calc-bundle">Bundle</label><div class="control"><select id="calc-bundle">${offers.map((o) =>
      html`<option data-base="${o.base}" data-floor="${o.floor}" ${o === first && html`selected`}>${niceNetwork(o.network)} ${volume(o.mb)}, costs you ${ghs(o.base)}</option>`)}</select>${icon("chevron-down")}</div></div>
    <label class="slider"><span>You sell it for <output data-calc-price>${ghs(start)}</output></span><input type="range" data-price-slider min="${first.floor}" max="${top}" step="10" value="${start}"></label>
    <label class="slider"><span>Sales a day <output data-calc-count>8</output></span><input type="range" data-count-slider min="1" max="50" value="8"></label>
    <p class="fine">An estimate from today's prices, after the ${PAYMENT_FEE_BPS / 100}% payment charge. What you earn depends on what you sell.</p>
  </div></div></section>`;
}

const MESSAGE: Record<Order["status"], [title: string, text: string]> = {
  awaiting_payment: ["Finish paying to get your data", "We haven't received your payment yet. If you've just paid, wait here. This page updates by itself."],
  expired: ["This order wasn't paid for", "Nothing was charged and nothing was sent."],
  paid: ["Payment received", "We're placing your bundle with the network now."],
  processing: ["Your data is on its way", "The network has your order. Busy times can take longer, and this page updates by itself."],
  delivered: ["Data delivered", "The network confirmed it. Enjoy."],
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
  return publicPage(ctx, `Order ${o.ref}`, html`<div id="live" data-status="${o.status}" ${live && html`data-live`}
    data-order="${o.ref}" data-label="${volume(o.mb)} ${niceNetwork(o.network)}" data-phone="${o.phone}">
  <section class="field-hero order-hero"><div class="wrap">
    <div class="stage"><h1>${title}</h1><p class="hero-lead" role="status">${text}</p>
      ${o.status === "awaiting_payment" && o.payment_url && html`<a class="button invert" href="${o.payment_url}">Pay ${ghs(o.price)}${icon("arrow-right")}</a>`}
      ${sim({ network: o.network, mb: o.mb, price: o.price, phone: o.phone, validity, stamp: o.status === "delivered" ? "Delivered" : o.status === "refunded" ? "Refunded" : undefined })}</div>
    <div class="panel"><div class="panel-head"><h2>Progress</h2><span class="badge ${STATUS[o.status][1]}">${live && html`<i class="pulse"></i>`}${STATUS[o.status][0]}</span></div>
      ${tracker(steps(o))}
      <div class="code"><div><small>Order code</small><b id="code">${o.ref}</b></div><button class="button small" type="button" data-copy="${o.ref}">${icon("copy")}<span>Copy</span></button></div>
      <div class="button-row"><a class="button" href="${whatsapp("", `${volume(o.mb)} ${niceNetwork(o.network)} for ${nicePhone(o.phone)}. Order ${o.ref}`)}">${icon("share-2")}Share</a><a class="button" href="${again}">${icon("refresh-cw")}Buy again</a></div>
      ${store && html`<p class="assure">${icon("phone")}<span>Bought from ${store.store_name}. Call <a href="tel:${store.phone}">${nicePhone(store.phone)}</a> with any questions.</span></p>`}
    </div></div></section></div>`,
    { store, network: o.network, head: live ? html`<noscript><meta http-equiv="refresh" content="10"></noscript>` : undefined });
}

export const trackPage = (ctx: Context) => publicPage(ctx, "Track an order", html`<section class="field-hero narrow-hero"><div class="wrap"><div class="stage">
  <h1>Where's my data?</h1><p class="hero-lead">Enter the code from your order page. It starts with BY.</p>
  <form method="get" action="/track" class="track">${field("Order code", "ref", html`required maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="BY…"`, { icon: "receipt" })}<button class="button pay">Track it${icon("arrow-right")}</button></form></div></div></section>
  <section class="wrap band" data-history hidden><h2>Orders from this phone</h2><ul class="rows"></ul><p class="fine">Kept only in this browser. <button class="text-button" type="button" data-forget>Clear the list</button></p></section>`);

export const errorPage = (ctx: Context, title: string, text: string) => publicPage(ctx, title, html`<section class="field-hero narrow-hero"><div class="wrap"><div class="stage">
  <h1>${title}</h1><p class="hero-lead">${text}</p><a class="button invert" href="/">Go to ${SITE_NAME}${icon("arrow-right")}</a></div></div></section>`);

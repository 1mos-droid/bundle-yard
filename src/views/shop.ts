import { PAYMENT_FEE_BPS, type Offer } from "../catalogue.ts";
import { SITE_NAME } from "../config.ts";
import type { Network, Order, User } from "../db.ts";
import { html } from "../html.ts";
import { cedis, ghs, networkFamily, volume } from "../lib.ts";
import { MIN_WITHDRAWAL } from "../accounts.ts";
import { attr, type Context, dateTime, empty, field, icon, net, niceNetwork, nicePhone, notice, publicPage, sim, sizeOf, statusBadge, support, time, whatsapp } from "./ui.ts";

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

  const suggest = (list: Offer[]) => {
    const pool = list.some((o) => o.inStock) ? list.filter((o) => o.inStock) : list;
    return pool.reduce((a, b) => (Math.abs(b.mb - 5000) < Math.abs(a.mb - 5000) ? b : a));
  };
  const chosenIn = (list: Offer[]) => list.find((o) => o.id === v.packageId) ?? suggest(list);
  const chosen = chosenIn(current.list);
  const strip = html`<ul>${groups.map((g) => html`<li class="${g.open ? "" : "off"}" data-net="${net(g.n.name)}"><i></i>${niceNetwork(g.n.name)}<span> ${g.open ? "on sale" : "being restocked"}</span></li>`)}
    ${paused.map((n) => html`<li class="off" data-net="${net(n.name)}"><i></i>${niceNetwork(n.name)}<span> paused</span></li>`)}</ul>
    ${d.syncedAt && html`<p>Prices checked at ${time(d.syncedAt)}</p>`}`;

  return publicPage(ctx, "Buy data", html`
<form id="shop" class="paint" method="post" action="${d.store ? `${base}/buy` : "/buy"}#checkout">
  <input type="hidden" name="network" value="${current.n.id}">
  <div class="wrap counter">
    <div class="intro"><h1>Buy <span data-net-name>${niceNetwork(current.n.name)}</span> data</h1>
      <p>Send it to your own phone or anyone else's. Pay with mobile money or card, no account needed.</p></div>
    <div class="shelf">
      <nav class="nets" aria-label="Network">${groups.map((g) => html`
        <a href="${base}?network=${g.n.id}" data-network="${g.n.id}" data-net-of="${net(g.n.name)}" ${g === current && html`aria-current="true"`}><b>${niceNetwork(g.n.name)}</b><small>${g.open ? `from ${ghs(Math.min(...g.list.filter((o) => o.inStock).map((o) => o.price)))}` : "out of stock"}</small></a>`)}
      </nav>
      <div class="sheet-box">${groups.map((g) => {
        const best = g.list.length > 2 ? Math.min(...g.list.map(perGb)) : 0;
        return html`<fieldset data-group="${g.n.id}" data-name="${niceNetwork(g.n.name)}" data-family="${networkFamily(g.n.name)}" ${g !== current && html`hidden disabled`}>
        <legend>Pick a size</legend>${g.n.description && html`<p class="lasts">Validity: ${g.n.description}</p>`}
        ${!g.open && notice("warn", html`<b>${niceNetwork(g.n.name)} is being restocked.</b> You can look at prices now. We check for stock every 5 minutes${d.syncedAt && `, last at ${time(d.syncedAt)}`}.`, "refresh-cw")}
        <div class="board">${g.list.map((o) => {
          const [amount, unit] = sizeOf(o.mb);
          return html`<label class="bundle ${!o.inStock && "out"}"><input type="radio" name="package" value="${o.id}" required ${o === chosen && html`checked`}
            data-mb="${o.mb}" data-amount="${amount}" data-unit="${unit}" data-price="${ghs(o.price)}" ${o.inStock && html`data-stock`}>
            <span><b>${amount}<i>${unit}</i></b><strong>${ghs(o.price)}</strong><small>${!o.inStock ? "Out of stock" : html`${cedis(perGb(o))} a GB${perGb(o) === best && html`<em>, lowest</em>`}`}</small></span></label>`;
        })}</div></fieldset>`;
      })}</div>
    </div>

    <div class="slip" id="checkout">
      <div aria-hidden="true">${sim({ network: current.n.name, mb: chosen.mb, price: chosen.price })}</div>
      ${d.error && notice("error", d.error)}
      ${field("Number to load", "phone", html`type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="024 000 0000" required ${attr(v.phone)}`,
        { hint: "Check it well. Data can't be moved once it's sent.", after: html`<button class="button small" type="button" data-contacts hidden>Contacts</button><span class="tick" aria-hidden="true">${icon("check")}</span>` })}
      <div class="recent" data-recent hidden><small>Recent</small></div>
      <div class="mismatch" data-mismatch ${!v.askPorted && html`hidden`}><p data-mismatch-text>This number looks like it's on another network.</p>
        <button class="button small" type="button" data-switch hidden></button>
        <label class="switch"><input type="checkbox" name="ported" value="1"><span></span>It was moved to this network and kept its old digits</label></div>
      ${field("Email for the receipt", "email", html`type="email" autocomplete="email" maxlength="200" placeholder="you@example.com" required ${attr(v.email)}`)}
      <button class="button pay" data-pay ${!chosen.inStock && html`disabled`}><span data-pay-text>${chosen.inStock ? `Pay ${ghs(chosen.price)}` : "Out of stock right now"}</span></button>
      <p class="fine">You pay on Paystack's page. We never see your PIN or card number.</p>
    </div>
  </div>
  <div class="buy-bar" aria-hidden="true"><span><b data-bar-size>${volume(chosen.mb)}</b><small data-bar-price>${ghs(chosen.price)}</small></span><a class="button pay" href="#checkout" tabindex="-1">Continue</a></div>
</form>

<dialog id="review" class="sheet" closedby="any" aria-labelledby="review-t">
  <h2 id="review-t">Is this the right number?</h2>
  <p class="review-phone" data-review-phone></p>
  <dl class="facts"><div><dt>Bundle</dt><dd data-review-bundle></dd></div><div><dt>Network</dt><dd data-review-network></dd></div><div><dt>Total</dt><dd data-review-price></dd></div></dl>
  <div class="sheet-actions"><button type="button" class="button" command="close" commandfor="review">Change it</button><button type="button" class="button pay" data-confirm>Yes, pay now</button></div>
</dialog>

${priceList(groups, base)}

<section class="wrap band pair">
  <div><h2>After you pay</h2><ol class="steps">
    <li><b>You get an order code</b><p>Your order page opens by itself. Keep the code, it's how you find the order again.</p></li>
    <li><b>We send the bundle to the network</b><p>This happens straight away. How fast it lands depends on the network that day.</p></li>
    <li><b>The network confirms it</b><p>The page changes to Delivered. If the network can't deliver, we send it again or refund you.</p></li></ol></div>
  <div class="faq"><h2>Questions</h2>
  ${faq("I typed the wrong number. Can you reverse it?", "No. Once the network has sent a bundle, nobody can take it back. That's why we show you the number once more before you pay.")}
  ${faq("I paid and nothing came", "Open your order page and look at the last step. Orders that fail after payment go to a person here, who sends the bundle again or refunds you through Paystack. Please don't pay a second time.")}
  ${faq("Can I load a number that was ported?", "Yes. Pick the network the number is on now, then switch on “It was moved to this network”. A few networks block ported numbers. If that happens, we refund you.")}
  ${d.store ? html`<details name="faq"><summary>How do I reach ${d.store.store_name}?${icon("chevron-down")}</summary><p>Call <a href="tel:${d.store.phone}">${nicePhone(d.store.phone)}</a> or <a href="${whatsapp(d.store.phone, `Hello ${d.store.store_name}, I have a question about a data bundle.`)}">send a WhatsApp message</a>.</p></details>`
    : html`${faq("How do sellers get paid?", `Profit is added when an order is delivered. From ${ghs(MIN_WITHDRAWAL)}, sellers can ask for it to be sent to mobile money.`)}
      ${support("") && html`<details name="faq"><summary>How do I reach you?${icon("chevron-down")}</summary><p>${support("Send us a WhatsApp message")} with your order code.</p></details>`}`}</div>
</section>
${!d.store && d.offers.length > 0 && calculator(d.offers)}`, { store: d.store, network: current.n.name, strip });
}

type Group = { n: Network; list: Offer[] };
/** Every price on one sheet, a row for each size and a column for each network. */
function priceList(groups: Group[], base: string) {
  const sizes = [...new Set(groups.flatMap((g) => g.list.map((o) => o.mb)))].sort((a, b) => a - b);
  return html`<section class="wrap band" id="prices"><div class="band-head"><h2>All prices</h2><p>In Ghana cedis. Tap a price to buy it.</p></div>
  <table class="prices"><thead><tr><th scope="col">Size</th>${groups.map((g) => html`<th scope="col" data-net="${net(g.n.name)}">${niceNetwork(g.n.name)}</th>`)}</tr></thead>
  <tbody>${sizes.map((mb) => html`<tr><th scope="row">${volume(mb)}</th>${groups.map((g) => {
    const o = g.list.find((x) => x.mb === mb && x.inStock) ?? g.list.find((x) => x.mb === mb);
    return html`<td>${!o ? html`<span aria-label="Not sold">–</span>` : o.inStock ? html`<a href="${base}?network=${g.n.id}&bundle=${o.id}" data-pick="${o.id}" data-of="${g.n.id}">${cedis(o.price)}</a>` : html`<s>${cedis(o.price)}</s><span class="sr"> out of stock</span>`}</td>`;
  })}</tr>`)}</tbody></table></section>`;
}

const faq = (question: string, answer: string) => html`<details name="faq"><summary>${question}${icon("chevron-down")}</summary><p>${answer}</p></details>`;

type Step = [title: string, text: string, state: "done" | "now" | "todo" | "bad"];
const tracker = (steps: Step[]) => html`<ol class="tracker">${steps.map(([title, text, state]) => html`<li class="${state}"><span class="node">${state === "done" ? icon("check") : state === "bad" ? icon("x") : null}</span><div><b>${title}</b><p>${text}</p></div></li>`)}</ol>`;

function calculator(offers: Offer[]) {
  const first = offers.find((o) => o.mb === 5000) ?? offers[0]!;
  const top = Math.ceil((first.base * 1.5) / 10) * 10;
  const start = Math.min(Math.ceil((first.base * 1.15) / 10) * 10, top);
  return html`<section class="sell"><div class="wrap">
  <div><h2>Sell data from your own store</h2>
    <p>If people already ask you for data, give them a link. They pay on your page, we send the bundle, and the profit goes to your balance.</p>
    <ul><li>Opening a store is free, and there's no wallet to load first.</li><li>You set the price of every bundle.</li><li>Withdraw to MTN MoMo, Telecel Cash or AT Money from ${ghs(MIN_WITHDRAWAL)}.</li></ul>
    <a class="button" href="/register">Open a store</a></div>
  <div class="calc" data-calc data-fee="${PAYMENT_FEE_BPS}"><h3>What you'd make</h3>
    <div class="field"><label for="calc-bundle">Bundle</label><div class="control"><select id="calc-bundle">${offers.map((o) =>
      html`<option data-base="${o.base}" data-floor="${o.floor}" ${o === first && html`selected`}>${niceNetwork(o.network)} ${volume(o.mb)}</option>`)}</select>${icon("chevron-down")}</div></div>
    <label class="slider"><span>Your price</span><input type="range" data-price-slider min="${first.floor}" max="${top}" step="10" value="${start}"></label>
    <label class="slider"><span>Sales a day</span><input type="range" data-count-slider min="1" max="50" value="8"></label>
    <dl class="sum"><div><dt>Your customer pays</dt><dd data-calc-price>${ghs(start)}</dd></div>
      <div><dt>You pay us for the bundle</dt><dd data-calc-cost></dd></div><div><dt>Payment charge, ${PAYMENT_FEE_BPS / 100}%</dt><dd data-calc-fee></dd></div>
      <div class="rule"><dt>You keep on each sale</dt><dd data-calc-each></dd></div>
      <div class="total"><dt><output data-calc-count>8</output> sales a day, for 30 days</dt><dd data-roll="calc">${ghs(0)}</dd></div></dl>
    <p class="fine">Worked out from today's prices. What you earn depends on what you sell.</p>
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
  const bundle = `${volume(o.mb)} ${niceNetwork(o.network)}`;
  return publicPage(ctx, `Order ${o.ref}`, html`<div id="live" data-status="${o.status}" ${live && html`data-live`}
    data-order="${o.ref}" data-label="${bundle}" data-phone="${o.phone}">
  <section class="paint"><div class="wrap">
    <div class="intro"><h1>${title}</h1><p role="status">${text}</p></div>
    <div class="sheet-box order-sheet">
      <div>${sim({ network: o.network, mb: o.mb, price: o.price, phone: o.phone, stamp: o.status === "delivered" ? "Delivered" : o.status === "refunded" ? "Refunded" : undefined })}
        <dl class="facts"><div><dt>Order code</dt><dd class="code"><b id="code">${o.ref}</b><button class="text-button" type="button" data-copy="${o.ref}">Copy</button></dd></div>
          <div><dt>Bundle</dt><dd>${bundle}</dd></div>${validity && html`<div><dt>Validity</dt><dd>${validity}</dd></div>`}<div><dt>${o.paid_at ? "You paid" : "Price"}</dt><dd>${ghs(o.price)}</dd></div><div><dt>Ordered</dt><dd>${dateTime(o.created_at)}</dd></div></dl></div>
      <div><div class="card-head"><h2>Progress</h2>${statusBadge(o)}</div>
        ${tracker(steps(o))}
        ${o.status === "awaiting_payment" && o.payment_url && html`<a class="button pay" href="${o.payment_url}">Pay ${ghs(o.price)}</a>`}
        <div class="button-row"><a class="button" href="${again}">Buy again</a><a class="button" href="${whatsapp("", `${bundle} for ${nicePhone(o.phone)}. Order ${o.ref}`)}">Share on WhatsApp</a></div>
        ${store ? html`<p class="fine">Bought from ${store.store_name}. Call <a href="tel:${store.phone}">${nicePhone(store.phone)}</a> with any questions.</p>`
          : support("") && html`<p class="fine">Something wrong? ${support("Message us on WhatsApp", `Hello ${SITE_NAME}, I have a question about order ${o.ref}.`)}.</p>`}</div>
    </div></div></section></div>`,
    { store, network: o.network, head: live ? html`<noscript><meta http-equiv="refresh" content="10"></noscript>` : undefined });
}

export const trackPage = (ctx: Context) => publicPage(ctx, "Track an order", html`<section class="paint"><div class="wrap">
  <div class="intro"><h1>Track an order</h1><p>Your order code is on the page that opened after you paid. It starts with BY.</p></div>
  <form method="get" action="/track" class="sheet-box track">${field("Order code", "ref", html`required maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="BY…"`)}<button class="button pay">Track order</button></form></div></section>
  <section class="wrap band" data-history hidden><h2>Orders from this phone</h2><ul class="rows"></ul><p class="fine">Kept only in this browser. <button class="text-button" type="button" data-forget>Clear the list</button></p></section>`);

export const errorPage = (ctx: Context, title: string, text: string) => publicPage(ctx, title, html`<section class="paint short"><div class="wrap"><div class="intro">
  <h1>${title}</h1><p>${text}</p><a class="button" href="/">Go to the front page</a></div></div></section>`);

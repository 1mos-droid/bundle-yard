import { join } from "node:path";
import { BASE_URL, SITE_NAME, SUPPORT_WHATSAPP } from "../config.ts";
import type { Order, User } from "../db.ts";
import { Html, html } from "../html.ts";
import { today } from "../days.ts";
import { DAY, ghs, networkFamily, volume } from "../lib.ts";

export type Flash = { kind: "ok" | "error"; text: string } | null;
export type Context = { user: User | null; flash: Flash; theme?: string | null };

/** The file's modified time is in the URL, so browsers can cache it for good and still see changes. */
export const asset = (name: string) =>
  `/public/${name}?v=${Math.floor(Bun.file(join(import.meta.dir, "../../public", name)).lastModified)}`;
export const icon = (name: string) =>
  html`<svg class="icon" aria-hidden="true"><use href="${asset("icons.svg")}#${name}"></use></svg>`;

/** Picks the colours. AT sells under two names, and each has its own. */
export const net = (network: string) => (/big ?time/i.test(network) ? "bigtime" : networkFamily(network).toLowerCase() || "other");
/** The same colours as --net in style.css. Phones paint the browser's own bar with it. */
const PAINT: Record<string, string> = { mtn: "#ffc814", telecel: "#dc001e", at: "#2f62e6", bigtime: "#17358f", other: "#0b7446" };
export const niceNetwork = (name: string) =>
  name.replace(/^TELECEL/, "Telecel").replace(" - ", " ").replace(/ishare/i, "iShare").replace("XPRESS", "Xpress");
/** A network that nobody has drawn yet borrows MTN's pictures. */
const drawn = (paint: string) => (paint === "other" ? "mtn" : paint);
export const nicePhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");
const GMT = { timeZone: "Africa/Accra" } as const;
export const dateTime = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", ...GMT });
export const time = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...GMT });
/** 0241112222 becomes the international form that WhatsApp links need. */
export const whatsapp = (phone: string, text: string) =>
  `https://wa.me/${phone ? `233${phone.slice(1)}` : ""}?text=${encodeURIComponent(text)}`;
export const storeUrl = (user: User) => `${BASE_URL}/s/${user.slug}`;

/** A WhatsApp link to whoever runs the shop, or nothing when no number is set. */
export const support = (label: Html | string, text = `Hello ${SITE_NAME}, `) =>
  SUPPORT_WHATSAPP && html`<a href="${whatsapp(SUPPORT_WHATSAPP, text)}">${label}</a>`;

const mark = html`<svg class="mark-logo" viewBox="0 0 28 28" aria-hidden="true"><path d="M2 17h6v9H2zM11 10h6v16h-6zM20 2h6v24h-6z"/></svg>`;
export const wordmark = html`${mark}<span>${SITE_NAME}</span>`;
export const initials = (name: string) => name.split(" ").map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "").join("").slice(0, 2).toUpperCase();

export const sizeOf = (mb: number) => (mb >= 1000 ? [mb / 1000, "GB"] : [mb, "MB"]) as [number, string];

type Link = [href: string, text: string, icon: string];
const SELLER: Link[] = [["/seller", "Home", "house"], ["/seller/prices", "Prices", "tag"], ["/seller/withdraw", "Withdraw", "wallet"], ["/seller/account", "Account", "user"]];
const ADMIN: Link[] = [["/admin", "Orders", "receipt"], ["/admin/withdrawals", "Withdrawals", "banknote"], ["/admin/sellers", "Sellers", "users"], ["/admin/settings", "Settings", "settings"]];
const links = (user: User | null): Link[] => [
  ...(user ? (user.role === "admin" ? ADMIN : SELLER) : []),
  ["/", "Buy data", "smartphone"], ["/track", "Track an order", "search"],
  ...(user ? [] : [["/register", "Sell data", "store"], ["/login", "Log in", "log-in"]] as Link[]),
];
const storeLinks = (store: User): Link[] => [
  [`/s/${store.slug}`, "Buy data", "smartphone"], ["/track", "Track an order", "search"]];

const palette = (user: User | null) => html`
<dialog id="palette" class="palette" closedby="any" aria-label="Go to">
  <label class="palette-input">${icon("search")}<input type="search" placeholder="Go to a page, or paste an order code" autocomplete="off" aria-label="Search pages or enter an order code"></label>
  <ul>${links(user).map(([href, text, name]) => html`<li><a href="${href}">${icon(name)}${text}</a></li>`)}
    <li hidden data-order><a href="/track">${icon("receipt")}<span>Open order</span></a></li></ul>
  <p class="palette-empty" hidden>No page matches that.</p>
</dialog>`;

const menu = (user: User | null, store?: User | null) => html`
<dialog id="menu" class="sheet" closedby="any" aria-label="Menu">
  <div class="sheet-head"><h2>Menu</h2><button class="icon-button" command="close" commandfor="menu" aria-label="Close menu">${icon("x")}</button></div>
  <ul class="menu">${(store && !user ? storeLinks(store) : links(user)).map(([href, text, name]) => html`<li><a href="${href}">${icon(name)}${text}</a></li>`)}</ul>
  <button class="menu-theme" type="button" data-theme-toggle>${icon("moon")}${icon("sun")}Light or dark</button>
  ${user && html`<form method="post" action="/logout"><button class="button wide">${icon("log-out")}Log out</button></form>`}
</dialog>`;

const themeButton = html`<button class="icon-button" type="button" data-theme-toggle aria-label="Switch between light and dark">${icon("moon")}${icon("sun")}</button>`;
const searchButton = html`<button class="icon-button" type="button" command="show-modal" commandfor="palette" aria-label="Search" title="Search (Ctrl K)">${icon("search")}</button>`;

const toasts = (flash: Flash) => html`<div class="toasts" id="toasts">${flash && html`
  <div class="toast ${flash.kind}" role="${flash.kind === "error" ? "alert" : "status"}">${icon(flash.kind === "ok" ? "check" : "triangle-alert")}<p>${flash.text}</p>
  <button class="icon-button" type="button" data-dismiss aria-label="Dismiss">${icon("x")}</button></div>`}</div>`;

function shell(ctx: Context, title: string, attrs: Html, body: Html, head?: Html, store?: User | null, paint?: string) {
  const day = today();
  const theme = ctx.theme === "dark" || ctx.theme === "light" ? ctx.theme : null;
  return html`<!doctype html>
<html lang="en" ${theme && html`data-theme="${theme}"`} ${day && html`data-day="${day.id}"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>${title}</title>
<meta name="description" content="Buy MTN, Telecel and AT data bundles in Ghana with mobile money or card. No account needed.">
${paint && html`<meta name="theme-color" content="${day?.paint ?? PAINT[paint]}">`}
<link rel="icon" href="/public/icon.svg" type="image/svg+xml">
<link rel="preload" href="/public/fonts/onest-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/public/fonts/paytone-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset("style.css")}">
<script src="${asset("app.js")}" defer></script>
${head}
</head>
<body ${attrs}>
<a class="skip" href="#main">Skip to content</a>
${body}
${toasts(ctx.flash)}${menu(ctx.user, store)}
</body></html>`;
}

/** Shop, order and sign-in pages. With `network`, the page is painted in that network's colour, unless it's a holiday. */
export function publicPage(ctx: Context, title: string, body: Html, o: { store?: User | null; network?: string; head?: Html } = {}) {
  const { user } = ctx;
  const { store } = o, paint = o.network ? net(o.network) : "other", front = store ? `/s/${store.slug}` : "/";
  return shell(ctx, `${title} | ${store?.store_name ?? SITE_NAME}`, html`class="public" data-net="${paint}"`, html`
<header class="top"><div class="wrap">
  <a class="brand" href="${front}">${store ? html`<span>${store.store_name}</span>` : wordmark}</a>
  <nav class="top-links" aria-label="Main"><a href="${front}">Buy data</a><a href="/track">Track order</a>
    ${user ? html`<a href="/${user.role}">${user.role === "admin" ? "Admin" : "My store"}</a>` : !store && html`<a href="/register">Sell data</a><a href="/login">Log in</a>`}</nav>
  <div class="top-tools">${themeButton}<a class="only-small" href="/track">Track</a><button class="only-small" type="button" command="show-modal" commandfor="menu">Menu</button></div>
</div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="awning" aria-hidden="true"></div><div class="wrap">
  <div><a class="brand" href="/">${wordmark}</a>
    <p>${store ? html`${store.store_name} sells through ${SITE_NAME}. ` : null}${SITE_NAME} is an independent reseller. Network names belong to their owners.</p></div>
  <nav aria-label="Buyers"><b>Buyers</b><a href="${front}">Buy data</a><a href="/track">Track an order</a></nav>
  <nav aria-label="Sellers"><b>Sellers</b><a href="/register">Open a store</a><a href="/login">Log in</a></nav>
  ${store ? html`<nav aria-label="Contact"><b>Contact ${store.store_name}</b><a href="${whatsapp(store.phone, `Hello ${store.store_name}, `)}">WhatsApp</a><a href="tel:${store.phone}">${nicePhone(store.phone)}</a></nav>`
    : SUPPORT_WHATSAPP && html`<nav aria-label="Contact"><b>Contact</b>${support("WhatsApp")}<a href="tel:${SUPPORT_WHATSAPP}">${nicePhone(SUPPORT_WHATSAPP)}</a></nav>`}
</div></footer>`, o.head, store, paint);
}

// The small pictures wait until they're near the screen. Their sizes keep their places free.
const SMALL: Record<string, string> = { store: `width="1200" height="960"`, code: `width="800" height="720"`, ride: `width="800" height="720"`, home: `width="800" height="720"`, goat: `width="900" height="720"` };
/** One of the drawn pictures. Phones get the small file of the wide ones. `later` leaves the loading to app.js. */
export function picture(name: string, o: { wide?: boolean; later?: boolean; attrs?: Html } = {}) {
  const src = o.later ? "data-src" : "src", set = o.later ? "data-srcset" : "srcset";
  return html`<picture ${o.attrs}>${o.wide && new Html(`<source media="(min-width: 60rem)" ${set}="${asset(`yard/${name}.webp`)}">`)}${new Html(`<img ${src}="${asset(`yard/${name}${o.wide ? "-small" : ""}.webp`)}" alt="" decoding="async"${SMALL[name] ? ` loading="lazy" ${SMALL[name]}` : ""}>`)}</picture>`;
}
// Where the kiosk's sign is in each picture, in its pixels. art/yard.py prints the corners.
const SIGNS = {
  yard: { box: "0 0 1800 1200", x: 875, y: 516, turn: -1.6, wide: 440, high: 68 },
  road: { box: "0 0 2000 900", x: 349, y: 289, turn: 0, wide: 370, high: 56 },
  store: { box: "0 0 1200 960", x: 608, y: 240, turn: 0, wide: 480, high: 78 },
};
/** The letters on the sign. The pictures leave it blank, so a store can have its own name there, and a holiday its greeting. */
const sign = (where: keyof typeof SIGNS, text: string) => {
  const { box, x, y, turn, wide, high } = SIGNS[where];
  return html`<svg class="sign" viewBox="${box}" aria-hidden="true"><text x="${x}" y="${y}" font-size="${Math.min(high, Math.round(wide / (text.length * 0.64)))}" transform="rotate(${turn} ${x} ${y})" data-sign data-wide="${wide}" data-high="${high}">${text}</text></svg>`;
};
/** The yard: plain in the network's colours, or dressed for the day. `views` are the networks a buyer can switch to here. */
export function yard(o: { network?: string; views?: string[]; name?: string; pile?: string } = {}) {
  const day = today(), on = o.network ? net(o.network) : "mtn";
  return html`<div class="yard" aria-hidden="true"><div class="set">${day ? picture(day.id, { wide: true })
    : [...new Set([on, ...(o.views ?? []).map(net)])].map((n) => picture(drawn(n), { wide: true, later: n !== on, attrs: html`data-view="${n}" ${n === on && html`class="on"`}` }))}
    ${sign("yard", day?.greeting ?? o.name ?? SITE_NAME)}${o.pile && html`<img class="pile" data-heap src="${o.pile}" alt="">`}</div></div>`;
}
export const PILES = [2000, 5000, 10000, 25000];
/** More data, more bundles in the yard: 1 to 5. */
export const pile = (network: string, mb: number) => asset(`yard/pile-${drawn(net(network))}-${PILES.filter((top) => mb > top).length + 1}.webp`);
export const storefront = (name: string) => html`<div class="storefront" aria-hidden="true">${picture("store")}${sign("store", name)}</div>`;

/** The road an order takes, from the shop to the buyer's phone. The taxi is as far as the order is. */
export const road = (stage: "none" | "paid" | "sent" | "done", o: { network: string; name?: string; live?: boolean; label?: string }) => html`
<div class="road" data-stage="${stage}" ${o.live && html`data-moving`} aria-hidden="true">${picture("road")}${sign("road", o.name ?? SITE_NAME)}
  <div class="taxi">${picture(`taxi-${drawn(net(o.network))}`)}</div>${o.label && html`<span class="label">${icon(stage === "done" ? "check" : "undo-2")}${o.label}</span>`}</div>`;

/** A painted panel that says what the page is for, with the form below it, or beside it on wide screens. */
export const split = (title: string, text: string, form: Html, art: Html) => html`<div class="split"><section class="paint"><div class="wrap"><h1>${title}</h1><p>${text}</p></div>${art}</section><div class="wrap">${form}</div></div>`;
/** On a holiday, the yard stands in for the usual picture. */
export const spot = (name: string) => today() ? yard() : html`<div class="spot" aria-hidden="true">${picture(name)}</div>`;

const corner = (name: string) => (today() ? html`<div class="mini">${picture(`${today()!.id}-small`)}${sign("yard", name)}</div>` : storefront(name));
/** Seller and admin pages: a side bar on wide screens, a tab bar at the thumb on phones. */
export function appPage(ctx: Context, path: string, title: string, body: Html, lead?: Html | string) {
  const user = ctx.user!;
  const items = user.role === "admin" ? ADMIN : SELLER;
  const name = user.role === "admin" ? SITE_NAME : user.store_name!;
  return shell(ctx, `${title} | ${name}`, html`class="app" data-net="other"`, html`
<aside class="side">
  <a class="brand" href="/">${wordmark}</a>
  <nav class="side-nav" aria-label="${user.role === "admin" ? "Admin" : "Store"}">${items.map(([href, text, name]) =>
    html`<a href="${href}" ${href === path && html`aria-current="page"`}>${icon(name)}<span>${text}</span></a>`)}</nav>
  <div class="corner" aria-hidden="true">${corner(name)}</div>
  <div class="side-foot"><span class="avatar">${initials(name)}</span><div><b>${name}</b><small>${user.email}</small></div>
    <form method="post" action="/logout"><button class="icon-button" aria-label="Log out" title="Log out">${icon("log-out")}</button></form></div>
</aside>
<main id="main"><div class="app-head"><div><h1>${title}</h1>${lead && html`<p>${lead}</p>`}</div><div class="top-tools">${searchButton}${themeButton}
  <button class="icon-button only-small" type="button" command="show-modal" commandfor="menu" aria-label="Menu">${icon("menu")}</button></div><div class="corner" aria-hidden="true">${corner(name)}</div></div>
${body}</main>${palette(user)}`);
}

export const attr = (value: string | number | undefined) => html`value="${value ?? ""}"`;
export const field = (label: string, name: string, attrs: Html, o: { hint?: string; after?: Html } = {}) => html`
<div class="field"><label for="${name}">${label}</label>
  <div class="control"><input id="${name}" name="${name}" ${attrs} aria-describedby="${name}-hint">${o.after}</div>
  <small id="${name}-hint" data-hint="${o.hint ?? ""}">${o.hint}</small></div>`;
export const password = (label: string, name: string, autocomplete: string, hint?: string) => field(label, name,
  html`type="password" autocomplete="${autocomplete}" required ${hint && html`minlength="8" maxlength="200" data-strength`}`,
  { hint, after: html`<button class="icon-button" type="button" data-reveal="${name}" aria-label="Show password" aria-pressed="false">${icon("eye")}${icon("eye-off")}</button>` });

export const notice = (kind: "warn" | "error" | "info", text: Html | string, name = "triangle-alert") =>
  html`<div class="notice ${kind}" ${kind === "error" && html`role="alert" tabindex="-1" data-focus`}>${icon(name)}<div>${text}</div></div>`;
export const empty = (title: string, text: string, action?: Html) =>
  html`<div class="empty"><h3>${title}</h3><p>${text}</p>${action}</div>`;

let dialogs = 0;
/** A button that explains what it does before doing it. */
export function confirm(o: { url: string; button: string; title: string; text: string; icon?: string; danger?: boolean }) {
  const id = `confirm-${(dialogs = (dialogs + 1) % 1e6)}`;
  return html`<button type="button" class="button small ${o.danger && "danger-text"}" command="show-modal" commandfor="${id}">${o.icon && icon(o.icon)}${o.button}</button>
<dialog id="${id}" class="sheet" closedby="any" aria-labelledby="${id}-t"><h2 id="${id}-t">${o.title}</h2><p>${o.text}</p>
  <form method="post" action="${o.url}" class="sheet-actions"><button type="button" class="button" command="close" commandfor="${id}">Cancel</button><button class="button ${o.danger ? "danger" : "primary"}">${o.button}</button></form></dialog>`;
}

export const STATUS: Record<Order["status"], [label: string, tone: string]> = {
  awaiting_payment: ["Not paid yet", "wait"], expired: ["Not paid", "mute"], paid: ["Sending", "wait"], processing: ["On its way", "wait"],
  delivered: ["Delivered", "good"], failed: ["Being checked", "bad"], refunding: ["Refunding", "bad"], refunded: ["Refunded", "mute"],
};
export const badge = (tone: string, label: string) => html`<span class="badge ${tone}">${label}</span>`;
export const statusBadge = (o: Order) => badge(STATUS[o.status][1], STATUS[o.status][0]);

export type Day = { day: string; total: number };
/** Fills the gaps, so that days without sales still show. */
export function lastDays(rows: Day[], count: number): Day[] {
  const totals = new Map(rows.map((r) => [r.day, r.total]));
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.now() - (count - 1 - i) * DAY).toISOString().slice(0, 10);
    return { day, total: totals.get(day) ?? 0 };
  });
}
export function chart(days: Day[]) {
  const top = Math.max(...days.map((d) => d.total), 1);
  return html`<ol class="chart">${days.map((d, i) => {
    const height = d.total > 0 ? Math.max((d.total / top) * 100, 4) : 1.5;
    const label = new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    return html`<li tabindex="0" ${d.total === 0 && html`class="zero"`}><span class="tip">${label}<b>${ghs(d.total)}</b></span>
      <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><rect width="10" height="${height}" y="${100 - height}"/></svg>
      <small aria-hidden="true" ${i % 3 !== (days.length - 1) % 3 && html`class="minor"`}>${label.split(" ")[0]}</small></li>`;
  })}</ol>`;
}

/** Search box and filter chips over a list that is already on the page. */
export const listTools = (placeholder: string, chips: [value: string, label: string][] = []) => html`<div class="list-tools">
  <label class="search">${icon("search")}<input type="search" data-filter placeholder="${placeholder}" aria-label="${placeholder}"></label>
  ${chips.length > 0 && html`<div class="chips" role="group" aria-label="Filter by status"><button type="button" class="chip" data-tone="" aria-pressed="true">All</button>${chips.map(([value, label]) =>
    html`<button type="button" class="chip" data-tone="${value}" aria-pressed="false">${label}</button>`)}</div>`}</div>`;
export const noMatches = html`<p class="no-matches" hidden>Nothing matches. Try a different search or filter.</p>`;

export const orderRow = (o: Order, right: Html, extra = "") => html`<li class="row order" data-tone-of="${STATUS[o.status][1]}">
  <span class="size-tag" data-net="${net(o.network)}">${volume(o.mb)}</span>
  <div class="row-main"><b>${nicePhone(o.phone)}</b><small>${niceNetwork(o.network)}, ${dateTime(o.created_at)}</small>${extra && html`<small>${extra}</small>`}</div>
  <div class="row-end">${right}</div>${statusBadge(o)}<a class="row-link" href="/orders/${o.ref}" aria-label="Open order ${o.ref}"></a></li>`;

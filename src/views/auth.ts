import { BASE_URL } from "../config.ts";
import { type Html, html } from "../html.ts";
import { attr, type Context, field, icon, notice, password, publicPage } from "./ui.ts";

const split = (left: Html, right: Html) => html`<section class="field-hero"><div class="wrap"><div class="stage">${left}</div><div class="panel">${right}</div></div></section>`;
const busy = (text: string) => html`<button class="button pay" data-busy>${text}${icon("arrow-right")}</button>`;

export const loginPage = (ctx: Context) => publicPage(ctx, "Log in", split(
  html`<h1>Welcome back.</h1><p class="hero-lead">Check your sales, change your prices, or move your profit to mobile money.</p>`,
  html`<form method="post" action="/login"><h2>Log in</h2>
    ${field("Email", "email", html`type="email" autocomplete="username" required`, { icon: "mail" })}${password("Password", "password", "current-password")}
    ${busy("Log in")}</form>
    <p class="fine">Forgot your password? Contact us and we'll set a new one. New here? <a href="/register">Open a store</a>.</p>`));

export const registerPage = (ctx: Context, v: Record<string, string> = {}, error?: string) => publicPage(ctx, "Sell data", split(
  html`<h1>Your own data store, open today.</h1><p class="hero-lead">Choose your prices, share your link, keep the difference.</p>
    <div class="preview" aria-hidden="true"><div class="preview-bar"><i></i><i></i><i></i><span>${BASE_URL.replace(/^https?:\/\//, "")}/s/<b data-slug>your-store</b></span></div>
      <div class="preview-body"><span class="avatar" data-initials>YS</span><b data-store>Your store</b><div class="preview-tiles"><i data-net="mtn">1GB</i><i data-net="telecel">5GB</i><i data-net="at">10GB</i></div></div></div>`,
  html`<form method="post" action="/register"><h2>Open a store</h2>${error && notice("error", error)}
    ${field("Store name", "store", html`required maxlength="40" autocomplete="organization" ${attr(v.store)}`, { icon: "store", hint: "Buyers see this, and it becomes your link." })}
    ${field("Your name", "name", html`autocomplete="name" required maxlength="80" ${attr(v.name)}`, { icon: "user" })}
    ${field("Phone number", "phone", html`type="tel" inputmode="tel" autocomplete="tel-national" required maxlength="20" ${attr(v.phone)}`, { icon: "smartphone", hint: "Shown on your store so buyers can reach you." })}
    ${field("Email", "email", html`type="email" autocomplete="username" required maxlength="200" ${attr(v.email)}`, { icon: "mail" })}
    ${password("Password", "password", "new-password", "At least 8 characters.")}
    ${busy("Open my store")}</form><p class="fine">Already have one? <a href="/login">Log in</a>.</p>`));

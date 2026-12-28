import { BASE_URL, SITE_NAME } from "../config.ts";
import { today } from "../days.ts";
import { html } from "../html.ts";
import { attr, type Context, field, notice, password, publicPage, split, storefront, support, yard } from "./ui.ts";

const busy = (text: string) => html`<button class="pay" data-busy>${text}</button>`;

export const loginPage = (ctx: Context) => publicPage(ctx, "Log in", split("Log in to your store", "See your sales, change your prices and withdraw your profit.",
  html`<form method="post" action="/login">
    ${field("Email", "email", html`type="email" autocomplete="username" required`)}${password("Password", "password", "current-password")}
    ${busy("Log in")}</form>
    <p class="fine">Forgot your password? ${support("Message us on WhatsApp", `Hello ${SITE_NAME}, I forgot my password.`) || "Contact us"} and we'll set a new one. No store yet? <a href="/register">Open one</a>.</p>`, today() ? yard() : storefront(SITE_NAME)));

export const registerPage = (ctx: Context, v: Record<string, string> = {}, error?: string) => publicPage(ctx, "Sell data", split("Open a data store", "It's free. You set the prices, share the link and keep the profit.",
  html`<form method="post" action="/register">${error && notice("error", error)}
    ${field("Store name", "store", html`required maxlength="40" autocomplete="organization" ${attr(v.store)}`, { hint: "Buyers see this, and it becomes your link." })}
    ${field("Your name", "name", html`autocomplete="name" required maxlength="80" ${attr(v.name)}`)}
    ${field("Phone number", "phone", html`type="tel" inputmode="tel" autocomplete="tel-national" required maxlength="20" ${attr(v.phone)}`, { hint: "Shown on your store so buyers can reach you." })}
    ${field("Email", "email", html`type="email" autocomplete="username" required maxlength="200" ${attr(v.email)}`)}
    ${password("Password", "password", "new-password", "At least 8 characters.")}
    ${busy("Open my store")}</form><p class="fine">Already have one? <a href="/login">Log in</a>.</p>`,
  html`${storefront("Your store")}<p class="address">${BASE_URL.replace(/^https?:\/\//, "")}/s/<b data-slug>your-store</b></p>`));

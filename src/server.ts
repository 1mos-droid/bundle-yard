import { join } from "node:path";
import * as accounts from "./accounts.ts";
import * as catalogue from "./catalogue.ts";
import { BASE_URL, MYZTA_API_KEY, PAYSTACK_SECRET_KEY, PORT, TRUST_PROXY } from "./config.ts";
import { all, db, get, getSetting, run, setSetting, type User } from "./db.ts";
import { chooseToday } from "./days.ts";
import type { Html } from "./html.ts";
import { DAY, MINUTE, now, randomCode, toPesewas, UserError } from "./lib.ts";
import * as myzta from "./myzta.ts";
import * as orders from "./orders.ts";
import * as paystack from "./paystack.ts";
import * as views from "./views/index.ts";

const secure = BASE_URL.startsWith("https:");
const cookieOptions = { httpOnly: true, sameSite: "lax", secure, path: "/" } as const;
const SECURITY_HEADERS = {
  // Checkout is a form post that redirects to Paystack, which browsers check against form-action.
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://checkout.paystack.com",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

type Req = Bun.BunRequest<string>;
type Ctx = views.Context & { req: Req; ip: string; form: FormData; token: string | null };
type Handler = (ctx: Ctx) => Promise<Response | Html> | Response | Html;

const text = (ctx: Ctx, name: string) => { const v = ctx.form.get(name); return typeof v === "string" ? v : ""; };
const param = (ctx: Ctx, name: string) => (ctx.req.params as Record<string, string>)[name] ?? "";
const redirect = (path: string) => new Response(null, { status: 303, headers: { Location: path } });
const page = (body: Html, status = 200) =>
  new Response(body.text, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...SECURITY_HEADERS } });
function flash(ctx: Ctx, kind: "ok" | "error", message: string, path: string) {
  ctx.req.cookies.set("flash", JSON.stringify({ kind, text: message }), { ...cookieOptions, maxAge: 60 });
  return redirect(path);
}

const hits = new Map<string, { count: number; until: number }>();
function limit(key: string, max: number, windowMs: number) {
  const entry = hits.get(key);
  if (!entry || entry.until < now()) { hits.set(key, { count: 1, until: now() + windowMs }); return; }
  if (++entry.count > max) throw new UserError("Too many attempts. Wait a few minutes and try again.");
}

function handle(handler: Handler, role?: User["role"]) {
  return async (req: Req, server: Bun.Server<undefined>): Promise<Response> => {
    const ctx: Ctx = { req, user: null, flash: null, theme: req.cookies.get("theme"), token: req.cookies.get("session"), form: new FormData(), ip: "" };
    // The last forwarded address is the one that our own proxy added.
    ctx.ip = (TRUST_PROXY && req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()) || server.requestIP(req)?.address || "";
    const post = req.method === "POST";
    try {
      if (post && req.headers.get("origin") !== BASE_URL)
        return page(views.errorPage(ctx, "That didn't come from this site", `Open the site at ${BASE_URL} and try again.`), 403);
      ctx.user = ctx.token ? accounts.sessionUser(ctx.token) : null;
      if (role && ctx.user?.role !== role) return ctx.user ? page(views.errorPage(ctx, "Not your page", "Your account can't open this page."), 403) : redirect("/login");
      if (post) ctx.form = await req.formData().catch(() => new FormData()) as FormData;
      else {
        const saved = req.cookies.get("flash");
        if (saved) {
          try { ctx.flash = JSON.parse(saved); } catch { /* not ours */ }
          req.cookies.delete("flash", { path: "/" });
        }
      }
      const result = await handler(ctx);
      return result instanceof Response ? result : page(result);
    } catch (error) {
      if (error instanceof UserError) {
        if (!post) return page(views.errorPage(ctx, "That didn't work", error.message), 400);
        // Back to the page that the form was on. Same-origin was checked above.
        const from = req.headers.get("referer");
        const back = from && new URL(from).origin === BASE_URL ? new URL(from).pathname : "/";
        return flash(ctx, "error", error.message, back);
      }
      console.error(error);
      return page(views.errorPage(ctx, "Something went wrong", "The problem is on our side. Please try again in a minute."), 500);
    }
  };
}

const notFound: Handler = (ctx) => page(views.errorPage(ctx, "Page not found", "Check the link, or start again from the front page."), 404);

const catalogueFor = (store: User | null) => ({
  store: store ?? undefined, offers: catalogue.offers(store?.id ?? null), networks: catalogue.networks(),
  syncedAt: Number(getSetting("catalogue_synced_at")) || null,
});
function shop(ctx: Ctx, store: User | null) {
  const query = new URL(ctx.req.url).searchParams;
  return views.shop(ctx, { ...catalogueFor(store), networkId: Number(query.get("network")) || undefined, values: { packageId: Number(query.get("bundle")) || undefined } });
}

async function buy(ctx: Ctx, store: User | null) {
  const values = { packageId: Number(text(ctx, "package")), phone: text(ctx, "phone"), email: text(ctx, "email") };
  try {
    limit(`buy:${ctx.ip}`, 20, 10 * MINUTE);
    const { paymentUrl } = await orders.createOrder({ ...values, ported: text(ctx, "ported") === "1" }, store);
    return redirect(paymentUrl);
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    return page(views.shop(ctx, {
      ...catalogueFor(store), networkId: Number(text(ctx, "network")),
      values: { ...values, askPorted: error instanceof orders.PortedError || ctx.form.has("ported") }, error: error.message,
    }), 422);
  }
}

function signIn(ctx: Ctx, userId: number, path: string) {
  const { token, maxAge } = accounts.startSession(userId);
  ctx.req.cookies.set("session", token, { ...cookieOptions, maxAge });
  return redirect(path);
}

const changePassword: Handler = async (ctx) => {
  limit(`password:${ctx.user!.id}`, 10, 15 * MINUTE);
  await accounts.login(ctx.user!.email, text(ctx, "current")).catch(() => { throw new UserError("Your current password isn't right."); });
  await accounts.setPassword(ctx.user!.id, text(ctx, "password"));
  return flash(ctx, "ok", "Password changed. Log in with the new one.", "/login");
};

const orderAction = (act: (ref: string) => void | Promise<void>, message: string) => ({
  POST: handle(async (ctx) => { await act(param(ctx, "ref")); return flash(ctx, "ok", message, "/admin"); }, "admin"),
});
const suspend = (value: 0 | 1, message: string) => ({
  POST: handle((ctx) => {
    run("UPDATE users SET suspended = ? WHERE id = ? AND role = 'seller'", value, Number(param(ctx, "id")));
    return flash(ctx, "ok", message, "/admin/sellers");
  }, "admin"),
});
const resolve = (status: "paid" | "declined", message: string) => ({
  POST: handle((ctx) => { accounts.resolveWithdrawal(Number(param(ctx, "id")), status); return flash(ctx, "ok", message, "/admin/withdrawals"); }, "admin"),
});

const percent = (input: string) => {
  const n = Number(input.trim() || NaN);
  if (!(n >= 0 && n <= 200)) throw new UserError("Enter a markup between 0 and 200.");
  return Math.round(n * 100);
};

const ADMIN_ORDERS = "SELECT o.*, u.store_name FROM orders o LEFT JOIN users u ON u.id = o.seller_id";

export const server = Bun.serve({
  port: PORT,
  maxRequestBodySize: 64 * 1024,
  routes: {
    "/": { GET: handle((ctx) => shop(ctx, null)) },
    "/buy": { GET: () => redirect("/"), POST: handle((ctx) => buy(ctx, null)) },
    "/s/:slug": { GET: handle((ctx) => { const store = accounts.findStore(param(ctx, "slug")); return store ? shop(ctx, store) : notFound(ctx); }) },
    "/s/:slug/buy": {
      GET: (req) => redirect(`/s/${encodeURIComponent(req.params.slug)}`),
      POST: handle((ctx) => { const store = accounts.findStore(param(ctx, "slug")); return store ? buy(ctx, store) : notFound(ctx); }),
    },
    "/track": { GET: handle((ctx) => {
      const ref = new URL(ctx.req.url).searchParams.get("ref")?.trim().toUpperCase();
      return ref ? redirect(`/orders/${encodeURIComponent(ref)}`) : views.trackPage(ctx);
    }) },
    "/orders/:ref": { GET: handle(async (ctx) => {
      const ref = param(ctx, "ref");
      const found = orders.findOrder(ref);
      if (!found) return page(views.errorPage(ctx, "Order not found", "Check the order code and try again."), 404);
      // Buyers land here straight from Paystack. The page reloads itself every 10 seconds until the order is settled.
      if (found.status === "awaiting_payment") await orders.confirmPayment(ref).catch(console.error);
      const order = orders.findOrder(ref)!;
      return views.orderPage(ctx, order, order.seller_id === null ? null : accounts.findSeller(order.seller_id),
        catalogue.networks().find((n) => n.id === order.network_id)?.description ?? "");
    }) },

    "/login": {
      GET: handle((ctx) => ctx.user ? redirect(`/${ctx.user.role}`) : views.loginPage(ctx)),
      POST: handle(async (ctx) => {
        limit(`login:${ctx.ip}`, 20, 15 * MINUTE);
        limit(`login:${text(ctx, "email").trim().toLowerCase()}`, 10, 15 * MINUTE);
        const user = await accounts.login(text(ctx, "email"), text(ctx, "password"));
        return signIn(ctx, user.id, `/${user.role}`);
      }),
    },
    "/register": {
      GET: handle((ctx) => ctx.user ? redirect(`/${ctx.user.role}`) : views.registerPage(ctx)),
      POST: handle(async (ctx) => {
        const v = { store: text(ctx, "store"), name: text(ctx, "name"), phone: text(ctx, "phone"), email: text(ctx, "email") };
        try {
          limit(`register:${ctx.ip}`, 10, 60 * MINUTE);
          const id = await accounts.register({ ...v, storeName: v.store, password: text(ctx, "password") });
          return signIn(ctx, id, "/seller");
        } catch (error) {
          if (!(error instanceof UserError)) throw error;
          return page(views.registerPage(ctx, v, error.message), 422);
        }
      }),
    },
    "/logout": { POST: handle((ctx) => {
      if (ctx.token) accounts.endSession(ctx.token);
      ctx.req.cookies.delete("session", { path: "/" });
      return redirect("/");
    }) },

    "/seller": { GET: handle((ctx) => {
      const list = orders.sellerOrders(ctx.user!.id);
      const onTheWay = get<{ total: number }>("SELECT COALESCE(SUM(seller_profit), 0) AS total FROM orders WHERE seller_id = ? AND status IN ('paid','processing')", ctx.user!.id)!.total;
      const id = ctx.user!.id;
      return views.sellerHome(ctx, {
        balance: accounts.sellerBalance(id), onTheWay, orders: list,
        days: views.lastDays(all<views.Day>(`SELECT date(paid_at / 1000, 'unixepoch') AS day, SUM(seller_profit) AS total FROM orders
          WHERE seller_id = ? AND status = 'delivered' AND paid_at > ? GROUP BY day`, id, now() - 15 * DAY), 14),
        ownPrices: !!get("SELECT 1 FROM seller_prices WHERE seller_id = ?", id),
        sold: list.some((o) => o.status === "delivered"),
        withdrew: accounts.sellerWithdrawals(id).length > 0,
      });
    }, "seller") },
    "/seller/prices": {
      GET: handle((ctx) => views.sellerPrices(ctx, catalogue.offers(ctx.user!.id)), "seller"),
      POST: handle((ctx) => {
        const prices = new Map<number, number>();
        for (const name of ctx.form.keys()) if (/^p\d+$/.test(name)) prices.set(Number(name.slice(1)), toPesewas(text(ctx, name)));
        catalogue.setSellerPrices(ctx.user!.id, prices);
        return flash(ctx, "ok", "Prices saved. Your store shows them now.", "/seller/prices");
      }, "seller"),
    },
    "/seller/withdraw": {
      GET: handle((ctx) => views.sellerWithdraw(ctx, accounts.sellerBalance(ctx.user!.id), accounts.sellerWithdrawals(ctx.user!.id)), "seller"),
      POST: handle((ctx) => {
        accounts.requestWithdrawal(ctx.user!, { amount: toPesewas(text(ctx, "amount")), network: text(ctx, "network"), number: text(ctx, "number"), name: text(ctx, "name") });
        return flash(ctx, "ok", "Withdrawal requested. We'll review it and send the money.", "/seller/withdraw");
      }, "seller"),
    },
    "/seller/account": { GET: handle(views.sellerAccount, "seller") },
    "/seller/password": { POST: handle(changePassword, "seller") },

    "/admin": { GET: handle(async (ctx) => {
      const warnings: string[] = [];
      if (!PAYSTACK_SECRET_KEY) warnings.push("Buyers can't pay yet. Add PAYSTACK_SECRET_KEY to the .env file and restart.");
      if (!MYZTA_API_KEY) warnings.push("Add MYZTA_API_KEY to the .env file and restart, so that bundles can load.");
      return views.adminOrders(ctx, {
        warnings,
        supplierBalance: await myzta.balance().catch((error) => { console.error(error); return null; }),
        pendingWithdrawals: get<{ n: number }>("SELECT COUNT(*) AS n FROM withdrawals WHERE status = 'pending'")!.n,
        today: get<{ orders: number; sales: number }>(`SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS sales FROM orders
          WHERE paid_at >= ? AND status NOT IN ('refunding','refunded')`, new Date().setUTCHours(0, 0, 0, 0))!,
        // Integer division rounds the Paystack charge up, as paymentFee does.
        margin: get<{ total: number }>(`SELECT COALESCE(SUM(price - cost - seller_profit - (price * ?1 + 9999) / 10000), 0) AS total FROM orders
          WHERE status = 'delivered' AND paid_at > ?2`, catalogue.PAYMENT_FEE_BPS, now() - 30 * DAY)!.total,
        days: views.lastDays(all<views.Day>(`SELECT date(paid_at / 1000, 'unixepoch') AS day, SUM(price) AS total FROM orders
          WHERE paid_at > ? AND status NOT IN ('refunding','refunded') GROUP BY day`, now() - 15 * DAY), 14),
        attention: all(`${ADMIN_ORDERS} WHERE o.status IN ('failed','refunding') ORDER BY o.id`),
        recent: all(`${ADMIN_ORDERS} ORDER BY o.id DESC LIMIT 100`),
      });
    }, "admin") },
    "/admin/orders/:ref/retry": orderAction(orders.retryOrder, "Order queued. It'll be sent in a few seconds."),
    "/admin/orders/:ref/delivered": orderAction(orders.markDelivered, "Order marked as delivered."),
    "/admin/orders/:ref/refund": orderAction(orders.refundOrder, "Refund sent through Paystack."),
    "/admin/withdrawals": { GET: handle((ctx) => views.adminWithdrawals(ctx, accounts.allWithdrawals()), "admin") },
    "/admin/withdrawals/:id/paid": resolve("paid", "Withdrawal marked as paid."),
    "/admin/withdrawals/:id/declined": resolve("declined", "Withdrawal declined and the amount returned to the seller."),
    "/admin/sellers": { GET: handle((ctx) => views.adminSellers(ctx, accounts.sellers()), "admin") },
    "/admin/sellers/:id/suspend": suspend(1, "Seller suspended. Their store is closed."),
    "/admin/sellers/:id/restore": suspend(0, "Seller restored. Their store is open."),
    "/admin/sellers/:id/password": { POST: handle(async (ctx) => {
      const seller = accounts.findSeller(Number(param(ctx, "id")));
      if (!seller) return notFound(ctx);
      const password = randomCode(12);
      await accounts.setPassword(seller.id, password);
      // Rendered directly, so the password is never put in a cookie or a URL.
      return views.adminSellers({ ...ctx, flash: { kind: "ok", text: `New password for ${seller.store_name}: ${password}. It won't be shown again.` } }, accounts.sellers());
    }, "admin") },
    "/admin/settings": { GET: handle((ctx) => views.adminSettings(ctx, {
      networks: catalogue.networks(), syncedAt: Number(getSetting("catalogue_synced_at")) || null, webhook: !!getSetting("webhook_secret"),
    }), "admin") },
    "/admin/settings/prices": { POST: handle((ctx) => {
      const retail = percent(text(ctx, "retail")), seller = percent(text(ctx, "seller"));
      if (retail < catalogue.PAYMENT_FEE_BPS * 1.1) throw new UserError("Your store's markup has to be at least 2.2% to cover the Paystack charge.");
      db.transaction(() => { setSetting("retail_markup_bps", String(retail)); setSetting("seller_markup_bps", String(seller)); })();
      return flash(ctx, "ok", "Markups saved.", "/admin/settings");
    }, "admin") },
    "/admin/settings/networks": { POST: handle((ctx) => {
      const enabled = new Set(ctx.form.getAll("network").map(Number));
      db.transaction(() => { for (const n of catalogue.networks()) run("UPDATE networks SET enabled = ? WHERE id = ?", Number(enabled.has(n.id)), n.id); })();
      return flash(ctx, "ok", "Networks saved.", "/admin/settings");
    }, "admin") },
    "/admin/settings/look": { POST: handle((ctx) => {
      chooseToday(text(ctx, "look"));
      return flash(ctx, "ok", "Look saved.", "/admin/settings");
    }, "admin") },
    "/admin/settings/webhook": { POST: handle(async (ctx) => {
      if (!secure) throw new UserError("Updates need a public https address. Set BASE_URL once the site is online.");
      const url = `${BASE_URL}/webhooks/myztadata`;
      let secret: string | undefined;
      try {
        secret = await myzta.registerWebhook(url);
        if (!secret) { // The secret is only shown when the address changes, so clear it and set it again.
          await myzta.registerWebhook("");
          secret = await myzta.registerWebhook(url);
        }
      } catch (error) { console.error(error); }
      if (!secret) throw new UserError("Myztadata didn't accept the address. Try again in a minute.");
      setSetting("webhook_secret", secret);
      return flash(ctx, "ok", "Connected. Order updates will arrive as they happen.", "/admin/settings");
    }, "admin") },
    "/admin/password": { POST: handle(changePassword, "admin") },

    "/webhooks/paystack": { POST: async (req) => {
      const body = await req.text();
      if (!paystack.validSignature(body, req.headers.get("x-paystack-signature") ?? "")) return new Response("Bad signature", { status: 401 });
      const event = JSON.parse(body);
      // The event is only a prompt: confirmPayment asks Paystack for the result. If that fails, a 500 makes Paystack try again.
      if (event.event === "charge.success") await orders.confirmPayment(String(event.data?.reference));
      return new Response("ok");
    } },
    "/webhooks/myztadata": { POST: async (req) => {
      const body = await req.text();
      const secret = getSetting("webhook_secret");
      if (!secret || !myzta.validSignature(secret, req.headers.get("x-myztadata-timestamp") ?? "", body, req.headers.get("x-myztadata-signature") ?? ""))
        return new Response("Bad signature", { status: 401 });
      orders.handleProviderEvent(JSON.parse(body));
      return new Response("ok");
    } },

    "/public/*": { GET: async (req) => {
      const root = join(import.meta.dir, "../public");
      const path = join(root, decodeURIComponent(new URL(req.url).pathname.slice("/public".length)));
      const file = Bun.file(path);
      if (!path.startsWith(`${root}/`) || !(await file.exists())) return new Response("Not found", { status: 404 });
      return new Response(file, { headers: { "Cache-Control": path.includes("/fonts/") || new URL(req.url).searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
    } },
    "/*": handle(notFound),
  },
  error(error) {
    console.error(error);
    return new Response("Something went wrong. Please try again in a minute.", { status: 500 });
  },
});

/** Runs a job now and then `gap` ms after each run ends, so that runs never overlap. */
function repeat(job: () => Promise<void>, gap: number) {
  const next = () => job().catch(console.error).finally(() => setTimeout(next, gap));
  next();
}
if (import.meta.main && MYZTA_API_KEY) {
  repeat(catalogue.syncCatalogue, 5 * MINUTE);
  repeat(orders.processOrders, 4000);
}
setInterval(() => { for (const [key, entry] of hits) if (entry.until < now()) hits.delete(key); }, 10 * MINUTE);
console.log(`Running at ${BASE_URL}`);

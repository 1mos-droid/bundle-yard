// The shop with sample data, for the demo video and for looking around without keys.
// Stand-ins answer for Myztadata and Paystack, so no money moves and nothing leaves this computer.
//
//   bun demo/stage.ts            serve the shop on http://localhost:3000
//   bun demo/stage.ts --window   and open it in a Chromium window, ready for Showrun
//   bun demo/stage.ts --phone    the same, as a phone: its size, its sharpness, and a finger for a pointer.
//                                A little after the first payment, it walks through some holidays
//   ... --day=christmas          dressed for a holiday, whatever today is. src/days.ts has the names
import { createHmac } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database } from "bun:sqlite";

const PORT = Number(process.env.PORT || 3000);
const BASE = `http://localhost:${PORT}`;
const SECRET = "demo-webhook-secret";
const folder = mkdtempSync(join(tmpdir(), "bundle-yard-demo-"));

// Sample prices in cedis. They're close to what shops in Ghana charge, and they aren't anyone's real price list.
const NETWORKS = [
  { id: 1, name: "MTN", description: "90 days", status: "ACTIVE", prices: { 1: 4.1, 2: 8.2, 3: 12.2, 4: 16.3, 5: 20.1, 6: 24, 8: 32, 10: 39, 15: 57.5, 20: 76, 25: 95, 30: 113, 40: 149, 50: 184, 100: 360 } },
  { id: 2, name: "TELECEL", description: "No expiry", status: "ACTIVE", prices: { 5: 20, 10: 36.5, 15: 53, 20: 71, 30: 105, 40: 138, 50: 170, 100: 335 } },
  { id: 3, name: "AT - iShare", description: "60 days", status: "ACTIVE", prices: { 1: 3.8, 2: 7.7, 3: 11.4, 4: 14.9, 5: 18.2, 6: 21.8, 8: 29, 10: 36, 15: 53.5, 20: 71 } },
  { id: 4, name: "AT - BigTime", description: "60 days", status: "ACTIVE", prices: { 20: 61, 30: 74, 40: 83, 50: 97, 80: 142, 100: 171, 200: 330 } },
];
const packages = NETWORKS.flatMap((n) => Object.entries(n.prices).map(([gb, price], i) => (
  { id: n.id * 100 + i, network_id: n.id, volume: Number(gb), console_price: String(price), status: "In Stock" })));

const paid = new Map<string, number>();
const services = Bun.serve({ port: 0, async fetch(req) {
  const path = new URL(req.url).pathname;
  const body: any = req.method === "GET" ? null : await req.json();
  if (path === "/m/fetch-networks") return Response.json(NETWORKS);
  if (path === "/m/fetch-data-packages") return Response.json(packages);
  if (path === "/m/check-console-balance") return Response.json({ userConsoleWalletBalance: "1840.50" });
  if (path === "/m/buy-other-package") {
    const code = `txn_${body.external_api_ref}`;
    // Orders go out every 4 seconds and the page first checks after 5, so this is always in time for it.
    setTimeout(() => delivered(body.external_api_ref, code), 500);
    return Response.json({ success: true, transaction_code: code });
  }
  // Skips Paystack's page: the buyer comes straight back, and the payment counts as made.
  if (path === "/p/transaction/initialize") {
    paid.set(body.reference, body.amount);
    if (show) { setTimeout(parade, 11_000, show); show = undefined; }
    return Response.json({ status: true, data: { authorization_url: `${BASE}/orders/${body.reference}` } });
  }
  if (path.startsWith("/p/transaction/verify/")) {
    const reference = path.split("/").at(-1)!, amount = paid.get(reference);
    return Response.json({ status: true, data: amount ? { status: "success", currency: "GHS", reference, amount } : { status: "abandoned", reference } });
  }
  return Response.json({ message: "none" }, { status: 404 });
} });
async function delivered(key: string, code: string) {
  const body = JSON.stringify({ event: "console.order.updated", transaction_code: code, item: { external_api_ref: key, status: "DELIVERED" } });
  const stamp = String(Math.floor(Date.now() / 1000));
  await fetch(`${BASE}/webhooks/myztadata`, { method: "POST", body, headers: {
    "x-myztadata-timestamp": stamp, "x-myztadata-signature": createHmac("sha256", SECRET).update(`${stamp}.${body}`).digest("hex") } });
}

let show: ((script: string) => void) | undefined;
/** Puts the open page through a year of holidays, for the end of the phone film. */
async function parade(run: (script: string) => void) {
  const shop = new Database(env.DATABASE_PATH), date = new Date().toISOString().slice(0, 10);
  for (const day of ["newyear", "independence", "easter", "eid", "farmers", "christmas"]) {
    shop.run("UPDATE settings SET value = ? WHERE key = 'look'", [`${date} ${day}`]);
    run("location.assign('/?network=1')");
    await Bun.sleep(1900);
  }
}

const env = {
  ...process.env, BASE_URL: BASE, PORT: String(PORT), DATABASE_PATH: join(folder, "demo.sqlite"), SUPPORT_WHATSAPP: "0240000000",
  MYZTA_API_KEY: "demo", PAYSTACK_SECRET_KEY: "demo", MYZTA_URL: `http://localhost:${services.port}/m`, PAYSTACK_URL: `http://localhost:${services.port}/p`,
};
Object.assign(process.env, env);
const { db, get, run, setSetting } = await import("../src/db.ts");
const accounts = await import("../src/accounts.ts");
const catalogue = await import("../src/catalogue.ts");
await catalogue.syncCatalogue();
setSetting("webhook_secret", SECRET);
await accounts.createAdmin("admin@example.com", "demo-password");
const seller = await accounts.register({ name: "Ama Serwaa", phone: "0244000111", email: "ama@example.com", password: "demo-password", storeName: "Ama's Data Corner" });
await accounts.register({ name: "Yaw Boateng", phone: "0200000222", email: "yaw@example.com", password: "demo-password", storeName: "Campus Bundles" });
catalogue.setSellerPrices(seller, new Map(catalogue.offers(seller).map((o) => [o.id, Math.ceil((o.base * 1.14) / 10) * 10])));

// Two weeks of orders. The numbers follow a fixed pattern, so every run looks the same.
const DAY = 86_400_000, start = Date.now();
let seed = 7;
const next = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
db.transaction(() => {
  for (let day = 13; day >= 0; day--) for (let i = 0; i < 3 + next(6); i++) {
    const own = next(5) > 1, list = catalogue.offers(own ? seller : null).filter((o) => o.mb <= 20000), o = list[next(list.length)]!;
    const at = start - day * DAY - next(day ? DAY / 2 : 3 * 3_600_000);
    const prefix = { MTN: "024", TEL: "020", "AT ": "026" }[o.network.slice(0, 3)] ?? "024";
    const status = day === 9 && i === 1 ? "refunded" : day === 0 && i === 2 ? "failed" : "delivered";
    const ref = `BYDEMO${String(1000 + next(9000))}${day}${i}`;
    run(`INSERT INTO orders (ref, seller_id, network_id, network, mb, phone, ported, email, price, cost, seller_profit, status, note, created_at, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'buyer@example.com', ?, ?, ?, ?, ?, ?, ?)`,
      ref, own ? seller : null, o.networkId, o.network, o.mb, `${prefix}0000${100 + next(900)}`, o.price, o.cost, o.sellerProfit, status,
      status === "failed" ? "Myztadata reported FAILED." : null, at - 60_000, at);
    if (own && status === "delivered")
      run("INSERT INTO ledger (seller_id, amount, order_id, created_at) VALUES (?, ?, (SELECT id FROM orders WHERE ref = ?), ?)", seller, o.sellerProfit, ref, at);
  }
})();
const owner = get<import("../src/db.ts").User>("SELECT * FROM users WHERE id = ?", seller)!;
for (const amount of [2000, 1500]) accounts.requestWithdrawal(owner, { amount, network: "MTN MoMo", number: owner.phone, name: owner.name });
accounts.resolveWithdrawal(1, "paid");
// The films must look the same whenever they're made, so without --day it's an ordinary day.
(await import("../src/days.ts")).chooseToday(process.argv.find((a) => a.startsWith("--day="))?.slice(6) ?? "plain");
db.close();

const server = Bun.spawn(["bun", join(import.meta.dir, "../src/server.ts")], { env, stdio: ["ignore", "inherit", "inherit"] });
const children = [server];
const stop = (code = 0) => { for (const child of children) child.kill(); rmSync(folder, { recursive: true, force: true }); process.exit(code); };
process.on("SIGINT", () => stop()).on("SIGTERM", () => stop());
// Another program on this port would answer in its place.
server.exited.then(() => stop(1));
await Bun.sleep(500);
while (!(await fetch(BASE).then((r) => r.ok, () => false))) await Bun.sleep(100);
console.log(`Sample shop at ${BASE}
Seller: ama@example.com, admin: admin@example.com. The password is demo-password for both.`);

const PHONE = { width: 390, height: 760, scale: 2 };
const phone = process.argv.includes("--phone");
if (phone || process.argv.includes("--window")) {
  const chromium = process.env.CHROMIUM || ["google-chrome", "chromium", "chromium-browser"].map((name) => Bun.which(name)).find(Boolean);
  if (!chromium) throw new Error("No Chromium found. Set CHROMIUM to its path.");
  // Without this, Chromium offers to save the password in the middle of the demo.
  const profile = join(folder, "chromium");
  mkdirSync(join(profile, "Default"), { recursive: true });
  writeFileSync(join(profile, "Default/Preferences"), JSON.stringify({ credentials_enable_service: false, profile: { password_manager_enabled: false } }));
  // The phone starts on an empty page, so that the shop's first look is already a phone's.
  children.push(Bun.spawn([chromium, `--app=${phone ? "data:text/html,<title>Bundle Yard</title>" : BASE}`, `--user-data-dir=${profile}`, "--no-first-run", "--disable-features=Translate",
    "--password-store=basic", "--test-type", "--disable-infobars", "--disable-background-networking", "--disable-component-update", "--hide-scrollbars",
    ...(phone ? [`--window-size=${PHONE.width},${PHONE.height}`, `--force-device-scale-factor=${PHONE.scale}`, "--remote-debugging-port=0"] : ["--window-size=1280,800"]),
    ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])], { stdio: ["ignore", "ignore", "ignore"] }));
  if (phone) await becomePhone(profile);
}

/** Asks Chromium, over its own debugging port, to show a phone's page and turn the mouse into a finger. */
async function becomePhone(profile: string) {
  const portFile = Bun.file(join(profile, "DevToolsActivePort"));
  let page: { type: string; webSocketDebuggerUrl: string } | undefined;
  while (!page) {
    await Bun.sleep(50);
    const port = (await portFile.text().catch(() => "")).split("\n")[0];
    if (port) page = (await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json(), () => [])).find((t: any) => t.type === "page");
  }
  // The page is a phone for as long as this stays open.
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  const steps: [string, object][] = [
    ["Emulation.setDeviceMetricsOverride", { width: PHONE.width, height: PHONE.height, deviceScaleFactor: PHONE.scale, mobile: true }],
    ["Emulation.setTouchEmulationEnabled", { enabled: true }],
    ["Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" }],
    ["Page.navigate", { url: BASE }]];
  let id = 0;
  const send = (method: string, params: object) => socket.send(JSON.stringify({ id: ++id, method, params }));
  for (const [method, params] of steps) send(method, params);
  show = (expression) => send("Runtime.evaluate", { expression });
}

// The shop with sample data, for the demo video and for looking around without keys.
// Stand-ins answer for Myztadata and Paystack, so no money moves and nothing leaves this computer.
//
//   bun demo/stage.ts            serve the shop on http://localhost:3000
//   bun demo/stage.ts --window   and open it in a Chromium window, ready for Showrun
import { createHmac } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
    setTimeout(() => delivered(body.external_api_ref, code), 2000);
    return Response.json({ success: true, transaction_code: code });
  }
  // Skips Paystack's page: the buyer comes straight back, and the payment counts as made.
  if (path === "/p/transaction/initialize") {
    paid.set(body.reference, body.amount);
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

if (process.argv.includes("--window")) {
  const chromium = process.env.CHROMIUM || ["google-chrome", "chromium", "chromium-browser"].map((name) => Bun.which(name)).find(Boolean);
  if (!chromium) throw new Error("No Chromium found. Set CHROMIUM to its path.");
  // Without this, Chromium offers to save the password in the middle of the demo.
  mkdirSync(join(folder, "chromium/Default"), { recursive: true });
  writeFileSync(join(folder, "chromium/Default/Preferences"), JSON.stringify({ credentials_enable_service: false, profile: { password_manager_enabled: false } }));
  children.push(Bun.spawn([chromium, `--app=${BASE}`, `--user-data-dir=${join(folder, "chromium")}`, "--no-first-run", "--disable-features=Translate",
    "--password-store=basic", "--test-type", "--disable-infobars", "--disable-background-networking", "--disable-component-update", "--hide-scrollbars", "--window-size=1280,800", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])], { stdio: ["ignore", "ignore", "ignore"] }));
}

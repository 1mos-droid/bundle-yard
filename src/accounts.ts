import { all, db, get, run, type User, type Withdrawal } from "./db.ts";
import { DAY, ghs, now, parseEmail, parsePhone, randomCode, UserError } from "./lib.ts";

const SESSION_LIFE = 30 * DAY;
export const MIN_WITHDRAWAL = 1000;
export const MOMO_NETWORKS = ["MTN MoMo", "Telecel Cash", "AT Money"];
const hash = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");
// Compared against when an email is unknown, so that login takes equally long either way.
const decoy = Bun.password.hash(randomCode(20));

export function required(value: string, label: string, max = 80): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) throw new UserError(`Enter ${label}.`);
  if (text.length > max) throw new UserError(`Keep ${label} under ${max} characters.`);
  return text;
}
function checkPassword(password: string) {
  if (password.length < 8 || password.length > 200) throw new UserError("Use a password of at least 8 characters.");
}

export async function register(input: { name: string; phone: string; email: string; password: string; storeName: string }): Promise<number> {
  const name = required(input.name, "your name");
  const storeName = required(input.storeName, "a store name", 40);
  const phone = parsePhone(input.phone);
  const email = parseEmail(input.email);
  checkPassword(input.password);
  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug.length < 3) throw new UserError("Use a store name with at least 3 letters or numbers.");
  const passwordHash = await Bun.password.hash(input.password);
  return db.transaction(() => {
    if (get("SELECT 1 FROM users WHERE email = ?", email)) throw new UserError("That email already has an account. Log in instead.");
    if (get("SELECT 1 FROM users WHERE slug = ?", slug)) throw new UserError("That store name is taken. Try another one.");
    return Number(run(
      "INSERT INTO users (role, name, phone, email, password_hash, store_name, slug, created_at) VALUES ('seller', ?, ?, ?, ?, ?, ?, ?)",
      name, phone, email, passwordHash, storeName, slug, now()).lastInsertRowid);
  })();
}

export async function createAdmin(email: string, password: string) {
  checkPassword(password);
  run("INSERT INTO users (role, name, phone, email, password_hash, created_at) VALUES ('admin', 'Admin', '', ?, ?, ?)",
    parseEmail(email), await Bun.password.hash(password), now());
}

export async function login(email: string, password: string): Promise<User> {
  const user = get<User>("SELECT * FROM users WHERE email = ?", email.trim().toLowerCase());
  const ok = await Bun.password.verify(password.slice(0, 200) || " ", user?.password_hash ?? (await decoy));
  if (!user || !ok) throw new UserError("That email and password don't match.");
  return user;
}

export function startSession(userId: number): { token: string; maxAge: number } {
  const token = randomCode(40);
  run("DELETE FROM sessions WHERE expires_at < ?", now());
  run("INSERT INTO sessions VALUES (?, ?, ?)", hash(token), userId, now() + SESSION_LIFE);
  return { token, maxAge: SESSION_LIFE / 1000 };
}
export const endSession = (token: string) => run("DELETE FROM sessions WHERE token_hash = ?", hash(token));
export const sessionUser = (token: string) =>
  get<User>("SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ?", hash(token), now());

/** Also signs the account out everywhere. */
export async function setPassword(userId: number, password: string) {
  checkPassword(password);
  const passwordHash = await Bun.password.hash(password);
  db.transaction(() => {
    run("UPDATE users SET password_hash = ? WHERE id = ?", passwordHash, userId);
    run("DELETE FROM sessions WHERE user_id = ?", userId);
  })();
}

export const findSeller = (id: number) => get<User>("SELECT * FROM users WHERE id = ? AND role = 'seller'", id);
export const findStore = (slug: string) => get<User>("SELECT * FROM users WHERE slug = ? AND suspended = 0", slug);
export const sellers = () => all<User & { balance: number; sold: number }>(`
  SELECT u.*, (SELECT COALESCE(SUM(amount), 0) FROM ledger WHERE seller_id = u.id) AS balance,
    (SELECT COUNT(*) FROM orders WHERE seller_id = u.id AND status = 'delivered') AS sold
  FROM users u WHERE role = 'seller' ORDER BY u.id DESC`);

export const sellerBalance = (sellerId: number) =>
  get<{ total: number }>("SELECT COALESCE(SUM(amount), 0) AS total FROM ledger WHERE seller_id = ?", sellerId)!.total;

export function requestWithdrawal(seller: User, input: { amount: number; network: string; number: string; name: string }) {
  if (seller.suspended) throw new UserError("Your store is suspended, so withdrawals are paused. Contact us to sort it out.");
  if (!MOMO_NETWORKS.includes(input.network)) throw new UserError("Choose a mobile money network.");
  const number = parsePhone(input.number);
  const name = required(input.name, "the name on the mobile money account");
  if (input.amount < MIN_WITHDRAWAL) throw new UserError(`The smallest withdrawal is ${ghs(MIN_WITHDRAWAL)}.`);
  db.transaction(() => {
    const balance = sellerBalance(seller.id);
    if (input.amount > balance) throw new UserError(`You can withdraw up to ${ghs(Math.max(balance, 0))}.`);
    const id = Number(run(
      "INSERT INTO withdrawals (seller_id, amount, momo_network, momo_number, momo_name, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      seller.id, input.amount, input.network, number, name, now()).lastInsertRowid);
    run("INSERT INTO ledger (seller_id, amount, withdrawal_id, created_at) VALUES (?, ?, ?, ?)", seller.id, -input.amount, id, now());
  }).immediate();
}

export function resolveWithdrawal(id: number, status: "paid" | "declined") {
  db.transaction(() => {
    const w = get<Withdrawal>("SELECT * FROM withdrawals WHERE id = ? AND status = 'pending'", id);
    if (!w) throw new UserError("That withdrawal has already been dealt with.");
    run("UPDATE withdrawals SET status = ?, resolved_at = ? WHERE id = ?", status, now(), id);
    if (status === "declined")
      run("INSERT INTO ledger (seller_id, amount, withdrawal_id, created_at) VALUES (?, ?, ?, ?)", w.seller_id, w.amount, id, now());
  })();
}

export const sellerWithdrawals = (sellerId: number) =>
  all<Withdrawal>("SELECT * FROM withdrawals WHERE seller_id = ? ORDER BY id DESC LIMIT 50", sellerId);
export const allWithdrawals = () => all<Withdrawal & { store_name: string; email: string }>(`
  SELECT w.*, u.store_name, u.email FROM withdrawals w JOIN users u ON u.id = w.seller_id
  ORDER BY w.status = 'pending' DESC, w.id DESC LIMIT 100`);

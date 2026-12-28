import { Database, type SQLQueryBindings } from "bun:sqlite";
import { DATABASE_PATH } from "./config.ts";

export const db = new Database(DATABASE_PATH, { create: true, strict: true });
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('seller','admin')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  store_name TEXT,
  slug TEXT UNIQUE,
  suspended INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS networks (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  active INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY,
  network_id INTEGER NOT NULL REFERENCES networks(id),
  mb INTEGER NOT NULL,
  cost INTEGER NOT NULL,
  in_stock INTEGER NOT NULL,
  listed INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS seller_prices (
  seller_id INTEGER NOT NULL REFERENCES users(id),
  package_id INTEGER NOT NULL REFERENCES packages(id),
  price INTEGER NOT NULL,
  PRIMARY KEY (seller_id, package_id)
);

-- Prices and costs are copied onto the order, so later price changes never alter it.
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE,
  seller_id INTEGER REFERENCES users(id),
  network_id INTEGER NOT NULL,
  network TEXT NOT NULL,
  mb INTEGER NOT NULL,
  phone TEXT NOT NULL,
  ported INTEGER NOT NULL,
  email TEXT NOT NULL,
  price INTEGER NOT NULL,
  cost INTEGER NOT NULL,
  seller_profit INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN
    ('awaiting_payment','expired','paid','processing','delivered','failed','refunding','refunded')),
  payment_url TEXT,
  attempt INTEGER NOT NULL DEFAULT 1,
  provider_code TEXT,
  provider_status TEXT,
  note TEXT,
  checks INTEGER NOT NULL DEFAULT 0,
  next_check_at INTEGER,
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX IF NOT EXISTS orders_due ON orders(status, next_check_at);
CREATE INDEX IF NOT EXISTS orders_seller ON orders(seller_id, id);

CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  momo_network TEXT NOT NULL,
  momo_number TEXT NOT NULL,
  momo_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','declined')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);

-- Append-only. A seller's balance is the sum of their rows.
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  order_id INTEGER REFERENCES orders(id),
  withdrawal_id INTEGER REFERENCES withdrawals(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_seller ON ledger(seller_id);
CREATE INDEX IF NOT EXISTS ledger_order ON ledger(order_id);
`);

export type User = {
  id: number; role: "seller" | "admin"; name: string; phone: string; email: string; password_hash: string;
  store_name: string | null; slug: string | null; suspended: number; created_at: number;
};
export type Network = { id: number; name: string; description: string; active: number; enabled: number };
export type Order = {
  id: number; ref: string; seller_id: number | null; network_id: number; network: string; mb: number;
  phone: string; ported: number; email: string; price: number; cost: number; seller_profit: number;
  status: "awaiting_payment" | "expired" | "paid" | "processing" | "delivered" | "failed" | "refunding" | "refunded";
  payment_url: string | null; attempt: number; provider_code: string | null; provider_status: string | null;
  note: string | null; checks: number; next_check_at: number | null; created_at: number; paid_at: number | null;
};
export type Withdrawal = {
  id: number; seller_id: number; amount: number; momo_network: string; momo_number: string; momo_name: string;
  status: "pending" | "paid" | "declined"; created_at: number; resolved_at: number | null;
};

type Params = SQLQueryBindings[];
export const all = <T>(sql: string, ...params: Params) => db.query<T, Params>(sql).all(...params);
export const get = <T>(sql: string, ...params: Params) => db.query<T, Params>(sql).get(...params);
export const run = (sql: string, ...params: Params) => db.query(sql).run(...params);

export const getSetting = (key: string) =>
  get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key)?.value;
export const setSetting = (key: string, value: string) =>
  run("INSERT INTO settings VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value", key, value);

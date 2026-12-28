import { all, db, get, getSetting, run, setSetting, type Network } from "./db.ts";
import { now, UserError } from "./lib.ts";
import * as myzta from "./myzta.ts";

/** Paystack Ghana's charge, in basis points of what the buyer pays. */
export const PAYMENT_FEE_BPS = 195;
const MIN_BUNDLE_MB = 100; // MTN AFA is listed as a 1MB "package" but is a registration service, not data
/** Myztadata's own list also has MTN AFA, and networks it has retired by renaming them "INACTIVE ...". */
const NOT_DATA = /^INACTIVE\b|\bAFA\b/i;
/** MTN Mashup is data with minutes and texts. Next to plain data it would look like an odd size at a high price. */
const WITH_MINUTES = /mash ?up|minute/i;

export const markups = () => ({
  retail: Number(getSetting("retail_markup_bps") ?? 1000),
  seller: Number(getSetting("seller_markup_bps") ?? 500),
});

const roundUp = (pesewas: number, step: number) => Math.ceil(Math.round(pesewas * 100) / 100 / step) * step;
const withMarkup = (cost: number, bps: number) => roundUp((cost * (10_000 + bps)) / 10_000, 10);
export const paymentFee = (price: number) => Math.ceil((price * PAYMENT_FEE_BPS) / 10_000);

export type Offer = {
  id: number; networkId: number; network: string; mb: number; inStock: boolean;
  cost: number;
  /** What a seller pays the hub. */ base: number;
  /** The lowest price at which a seller doesn't lose money. */ floor: number;
  price: number;
  sellerProfit: number;
};

/** Most phones in Ghana are on MTN, then Telecel, so those come first everywhere. */
const NETWORK_ORDER = "n.name LIKE 'MTN%' DESC, n.name LIKE 'TELECEL%' DESC, n.name";
const OFFER_SQL = `
  SELECT p.id, p.network_id, n.name AS network, p.mb, p.cost, p.in_stock AND n.active AS in_stock, sp.price AS seller_price
  FROM packages p JOIN networks n ON n.id = p.network_id
  LEFT JOIN seller_prices sp ON sp.package_id = p.id AND sp.seller_id = ?1
  WHERE p.listed AND n.enabled`;
type OfferRow = {
  id: number; network_id: number; network: string; mb: number; cost: number; in_stock: number; seller_price: number | null;
};

function toOffer(row: OfferRow, sellerId: number | null): Offer {
  const { retail, seller } = markups();
  const base = withMarkup(row.cost, seller);
  const floor = roundUp((base * 10_000) / (10_000 - PAYMENT_FEE_BPS), 10);
  const hubPrice = withMarkup(row.cost, retail);
  // A seller's saved price can fall behind when the supplier's cost rises, so the floor always applies.
  const price = sellerId === null ? hubPrice : Math.max(row.seller_price ?? hubPrice, floor);
  return {
    id: row.id, networkId: row.network_id, network: row.network, mb: row.mb, inStock: !!row.in_stock,
    cost: row.cost, base, floor, price,
    sellerProfit: sellerId === null ? 0 : price - base - paymentFee(price),
  };
}

export const offers = (sellerId: number | null) =>
  all<OfferRow>(`${OFFER_SQL} ORDER BY ${NETWORK_ORDER}, p.mb`, sellerId).map((row) => toOffer(row, sellerId));

export function offer(packageId: number, sellerId: number | null): Offer | null {
  const row = get<OfferRow>(`${OFFER_SQL} AND p.id = ?2`, sellerId, packageId);
  return row && toOffer(row, sellerId);
}

export const networks = () => all<Network>(`SELECT * FROM networks n ORDER BY ${NETWORK_ORDER}`);

export function setSellerPrices(sellerId: number, prices: Map<number, number>) {
  db.transaction(() => {
    for (const o of offers(sellerId)) {
      const price = prices.get(o.id);
      if (price === undefined || price === o.price) continue;
      const label = `${o.network} ${o.mb / 1000}GB`;
      if (price < o.floor) throw new UserError(`${label} must be at least GH₵${(o.floor / 100).toFixed(2)}, or you would lose money on it.`);
      if (price > o.base * 3) throw new UserError(`${label} can be at most GH₵${((o.base * 3) / 100).toFixed(2)}.`);
      run("INSERT INTO seller_prices VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET price = excluded.price", sellerId, o.id, price);
    }
  })();
}

export async function syncCatalogue() {
  const [networkRows, packageRows] = await Promise.all([myzta.fetchNetworks(), myzta.fetchPackages()]);
  const sold = networkRows.filter((n) => !NOT_DATA.test(n.name));
  const known = new Set(sold.map((n) => n.id));
  db.transaction(() => {
    for (const n of sold)
      run(`INSERT INTO networks (id, name, description, active) VALUES (?, ?, ?, ?)
           ON CONFLICT DO UPDATE SET name = excluded.name, description = excluded.description, active = excluded.active`,
        n.id, n.name, n.description, Number(n.active));
    run("UPDATE packages SET listed = 0, in_stock = 0");
    for (const p of packageRows)
      if (known.has(p.networkId) && p.mb >= MIN_BUNDLE_MB && p.cost > 0 && !WITH_MINUTES.test(p.text))
        run(`INSERT INTO packages (id, network_id, mb, cost, in_stock) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT DO UPDATE SET network_id = excluded.network_id, mb = excluded.mb, cost = excluded.cost,
               in_stock = excluded.in_stock, listed = 1`,
          p.id, p.networkId, p.mb, p.cost, Number(p.inStock));
    setSetting("catalogue_synced_at", String(now()));
  })();
}

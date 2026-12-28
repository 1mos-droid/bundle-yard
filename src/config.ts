const env = process.env;

export const SITE_NAME = "Bundle Yard";
export const BASE_URL = new URL(env.BASE_URL || "http://localhost:3000").origin;
export const PORT = Number(env.PORT || 3000);
export const DATABASE_PATH = env.DATABASE_PATH || "bundle-yard.sqlite";
export const TRUST_PROXY = env.TRUST_PROXY === "1";
export const MYZTA_API_KEY = env.MYZTA_API_KEY || "";
export const PAYSTACK_SECRET_KEY = env.PAYSTACK_SECRET_KEY || "";
/** The number buyers and sellers can reach on WhatsApp, like 0240000000. The site shows no contact without one. */
export const SUPPORT_WHATSAPP = (env.SUPPORT_WHATSAPP || "").replace(/[\s()+-]/g, "").replace(/^233(?=\d{9}$)/, "0");
// Overridden only by the tests, which run stand-ins for both services.
export const MYZTA_URL = env.MYZTA_URL || "https://myztadata.com/api/v1";
export const PAYSTACK_URL = env.PAYSTACK_URL || "https://api.paystack.co";

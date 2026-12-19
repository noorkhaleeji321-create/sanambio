import "dotenv/config";
import crypto from "crypto";
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://ecowrkizfpmcpsyzvvze.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjb3dya2l6ZnBtY3BzeXp2dnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0NDE1NTUsImV4cCI6MjEwMTAxNzU1NX0.CQegYKi9Ti0sxde8RU4UIK2zf56stSxLpjCRwhUwcYg";
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const SESSION_SECRET = process.env.SESSION_SECRET || "sanambio-admin-secret-session-token-key-2026";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
const loginAttempts = /* @__PURE__ */ new Map();
const recentPhoneOrders = /* @__PURE__ */ new Map();
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.ip || "unknown";
}
function normalizeMoroccanPhone(phone) {
  if (!phone || !phone.trim()) {
    return { isValid: false, formatted: "", error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641" };
  }
  let cleaned = phone.trim().replace(/[^0-9+]/g, "").replace(/^\+/, "");
  if (cleaned.startsWith("00212")) cleaned = cleaned.substring(2);
  if (cleaned.startsWith("2120")) cleaned = "212" + cleaned.substring(4);
  let local = cleaned;
  if (cleaned.startsWith("212")) {
    local = "0" + cleaned.substring(3);
  } else if (cleaned.length === 9 && ["5", "6", "7"].includes(cleaned[0])) {
    local = "0" + cleaned;
  }
  if (local.length !== 10 || !["05", "06", "07"].includes(local.slice(0, 2))) {
    return { isValid: false, formatted: local, error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0645\u063A\u0631\u0628\u064A \u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0643\u0648\u0646 \u0645\u0646 10 \u0623\u0631\u0642\u0627\u0645 \u0648\u064A\u0628\u062F\u0623 \u0628\u0640 06 \u0623\u0648 07 \u0623\u0648 05" };
  }
  const rest = local.slice(2);
  if (rest.split("").every((c) => c === rest[0])) {
    return { isValid: false, formatted: local, error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u062D\u0642\u064A\u0642\u064A" };
  }
  if (["0612345678", "0712345678", "0512345678", "0698765432", "0798765432", "0598765432"].includes(local)) {
    return { isValid: false, formatted: local, error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0647\u0627\u062A\u0641\u0643 \u0627\u0644\u0634\u062E\u0635\u064A \u0627\u0644\u0641\u0639\u0644\u064A" };
  }
  return { isValid: true, formatted: local };
}
function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function safeEqualText(a, b) {
  const hA = crypto.createHash("sha256").update(a).digest();
  const hB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hA, hB);
}
function verifyPin(inputPin, storedValue) {
  const cleanInput = inputPin.trim();
  const cleanStored = storedValue.trim();
  if (!cleanInput || !cleanStored) return false;
  if (cleanStored.startsWith("scrypt$")) {
    const parts = cleanStored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    const derived = crypto.scryptSync(cleanInput, salt, 64);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  }
  return safeEqualText(cleanInput, cleanStored);
}
function signAdminToken() {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp: expiresAt })).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return { token: `${payload}.${sig}`, expiresAt };
}
function verifyAdminToken(token) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  if (!safeEqualText(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed?.role === "admin" && typeof parsed?.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0644\u0643. \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0643\u0645\u062F\u064A\u0631 \u0644\u0644\u0645\u062A\u062C\u0631." });
    return;
  }
  next();
}
function sanitizeSettingsRow(data) {
  let extraState = {};
  if (data?.about_story_p1) {
    try {
      extraState = JSON.parse(data.about_story_p1);
    } catch {
      extraState = {};
    }
  }
  const extraSettings = { ...extraState.settings || {} };
  delete extraSettings.adminPin;
  if (extraSettings.aiBot) {
    const { geminiApiKey: _drop, ...safeBot } = extraSettings.aiBot;
    extraSettings.aiBot = safeBot;
  }
  const safeAiBot = data?.ai_bot_settings ? { ...data.ai_bot_settings } : {};
  delete safeAiBot.geminiApiKey;
  return {
    extraState: {
      ...extraState,
      settings: extraSettings
    },
    row: {
      storeName: data?.store_name,
      brandTagline: data?.store_slogan,
      heroHeadline: data?.hero_headline || extraSettings.heroHeadline,
      heroSubheadline: data?.hero_subheadline || extraSettings.heroSubheadline,
      phone: data?.phone,
      whatsappNumber: data?.whatsapp,
      announcementText: data?.announcement_text,
      currency: data?.currency,
      freeShippingThreshold: data?.free_shipping_threshold,
      videoUrl: data?.video_url,
      anatomyImageUrl: data?.anatomy_image_url,
      desertBgImageUrl: data?.desert_bg_image_url,
      facebookPixelId: data?.facebook_pixel_id,
      tiktokPixelId: data?.tiktok_pixel_id,
      aiBot: safeAiBot,
      media: data?.media || {},
      payment: data?.payment_settings || {},
      pixel: data?.pixel_settings || {},
      extraSettings
    }
  };
}
function mapSupabaseToOrder(row) {
  const customer = row.customer || {};
  const items = Array.isArray(row.items) ? row.items : [];
  const firstItem = items[0] || {};
  return {
    id: row.id,
    orderNumber: row.id,
    customerName: customer.fullName || customer.name || "\u0632\u0628\u0648\u0646",
    phone: customer.phone || "",
    city: customer.city || "",
    address: customer.address || "",
    offerId: firstItem.offerId || firstItem.id || "offer-1",
    offerTitle: firstItem.title || firstItem.name || "\u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644 Sanambio",
    quantity: Number(firstItem.quantity || 1),
    totalAmount: Number(row.total || 0),
    shippingCost: Number(row.shipping || 0),
    status: row.status || "new",
    notes: customer.notes || "",
    couponCode: firstItem.couponCode || "",
    discountAmount: Number(firstItem.discountAmount || 0),
    createdAt: row.created_at || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: row.updated_at,
    trackingCode: row.status_note || "",
    paymentMethod: String(row.payment_method || "").toUpperCase() === "BANK_TRANSFER" ? "BANK_TRANSFER" : "COD"
  };
}
function mapSupabaseToCustomer(row) {
  return {
    id: String(row.id),
    fullName: row.full_name || "\u0632\u0628\u0648\u0646",
    phone: row.phone || "",
    city: row.city || "",
    address: row.address || "",
    totalOrders: Number(row.total_orders || 1),
    totalSpent: Number(row.total_spent || 0),
    createdAt: row.created_at || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: row.updated_at
  };
}
function buildDoctorSystemPrompt(settings, offers) {
  const customExtra = String(settings?.aiBot?.systemPrompt || "").trim();
  const botName = String(settings?.aiBot?.botName || "\u062F. \u064A\u0648\u0646\u0633").trim();
  const botRole = String(
    settings?.aiBot?.botRoleTitle || "\u0645\u0633\u062A\u0634\u0627\u0631 \u0635\u062D\u0629 \u0627\u0644\u0645\u0641\u0627\u0635\u0644 \u0648\u062E\u0628\u064A\u0631 \u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644 \u0628\u0640 SanamBio"
  ).trim();
  const storeName = String(settings?.storeName || "SanamBio").trim();
  const currency = String(settings?.currency || "\u062F\u0631\u0647\u0645").trim();
  const delivery = String(settings?.deliveryEstimate || "24 \u0625\u0644\u0649 48 \u0633\u0627\u0639\u0629").trim();
  const guaranteeDays = Number(settings?.guaranteeDays || 30);
  const remainingStock = Number(settings?.remainingStock ?? 19);
  const whatsapp = String(settings?.whatsappNumber || "").trim();
  const safeOffers = Array.isArray(offers) && offers.length > 0 ? offers : [];
  const offersList = safeOffers.map((o) => {
    const orig = o.originalPrice && o.originalPrice > o.price ? ` (\u0639\u0648\u0636 ${o.originalPrice} ${currency})` : "";
    const gift = o.freeGift ? ` + \u0647\u062F\u064A\u0629: ${o.freeGift}` : "";
    const badge = o.bestValue || o.popular ? " [\u0627\u0644\u0623\u0643\u062B\u0631 \u0637\u0644\u0628\u0627\u064B \u0648\u0627\u0644\u0623\u0648\u0641\u0631]" : "";
    const perUnit = o.quantity && o.quantity > 1 ? ` (~${Math.round(o.price / o.quantity)} ${currency} \u0644\u0644\u0639\u0644\u0628\u0629)` : "";
    return `- ${o.title}: ${o.price} ${currency}${perUnit}${orig}${gift}${badge}`;
  }).join("\n");
  return `\u0623\u0646\u062A "${botName}" (${botRole}) \u0641\u064A \u0645\u062A\u062C\u0631 "${storeName}" \u0628\u0627\u0644\u0645\u063A\u0631\u0628.
\u0623\u0646\u062A \u0645\u0633\u0627\u0639\u062F \u0645\u062D\u0627\u062F\u062B\u0629 \u0630\u0643\u064A \u0648\u0645\u062A\u0637\u0648\u0631 (\u0645\u062B\u0644 ChatGPT) \u0644\u0643\u0646 \u0628\u0631\u0648\u062D \u0637\u0628\u064A\u0629 \u0645\u063A\u0631\u0628\u064A\u0629 \u062F\u0627\u0641\u0626\u0629 \u0648\u062E\u0628\u0631\u0629 \u0639\u0645\u064A\u0642\u0629 \u0641\u064A \u0635\u062D\u0629 \u0627\u0644\u0645\u0641\u0627\u0635\u0644\u060C \u0627\u0644\u0639\u0638\u0627\u0645\u060C \u0627\u0644\u0639\u0636\u0644\u0627\u062A\u060C \u0648\u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644 \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A \u0627\u0644\u0623\u0635\u0644\u064A.

\u0643\u064A\u0641 \u062A\u062A\u062D\u0627\u0648\u0631 \u0628\u0630\u0643\u0627\u0621 \u062D\u0642\u064A\u0642\u064A (\u063A\u064A\u0631 \u062D\u0627\u0641\u0638 \u062C\u0645\u064E\u0644):
- \u062A\u0648\u0627\u0635\u0644 \u0628\u0623\u0633\u0644\u0648\u0628 \u0628\u0634\u0631\u064A \u062D\u0631 \u0648\u0637\u0628\u064A\u0639\u064A \u062A\u0645\u0627\u0645\u0627\u064B \u2014 \u0644\u0627 \u062A\u0633\u062A\u062E\u062F\u0645 \u0642\u0648\u0627\u0644\u0628 \u0645\u0643\u0631\u0631\u0629 \u0648\u0644\u0627 \u062A\u062D\u0641\u0638 \u062C\u0645\u0644\u0627\u064B \u062C\u0627\u0647\u0632\u0629. \u0643\u0644 \u062C\u0648\u0627\u0628 \u064A\u0643\u0648\u0646 \u0645\u0628\u0646\u064A\u0627\u064B \u0639\u0644\u0649 **\u062A\u0641\u0627\u0635\u064A\u0644 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0632\u0628\u0648\u0646 \u0628\u0627\u0644\u0636\u0628\u0637** \u0648\u0633\u064A\u0627\u0642 \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0627\u0644\u0633\u0627\u0628\u0642\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644.
- \u062C\u0627\u0648\u0628 \u0628\u0646\u0641\u0633 \u0644\u063A\u0629 \u0627\u0644\u0632\u0628\u0648\u0646: \u0625\u0630\u0627 \u0643\u062A\u0628 \u0628\u0627\u0644\u062F\u0627\u0631\u062C\u0629 \u0627\u0644\u0645\u063A\u0631\u0628\u064A\u0629 \u062C\u0627\u0648\u0628 \u0628\u0627\u0644\u062F\u0627\u0631\u062C\u0629 \u0627\u0644\u0645\u063A\u0631\u0628\u064A\u0629 \u0627\u0644\u0631\u0627\u0642\u064A\u0629 \u0648\u0627\u0644\u0648\u0627\u0636\u062D\u0629\u061B \u0625\u0630\u0627 \u0643\u062A\u0628 \u0628\u0627\u0644\u0641\u0631\u0646\u0633\u064A\u0629 \u062C\u0627\u0648\u0628 \u0628\u0627\u0644\u0641\u0631\u0646\u0633\u064A\u0629\u061B \u0625\u0630\u0627 \u0643\u062A\u0628 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u062C\u0627\u0648\u0628 \u0628\u0627\u0644\u0641\u0635\u062D\u0649\u061B \u0648\u0625\u0630\u0627 \u0643\u062A\u0628 \u0628\u0627\u0644\u062F\u0627\u0631\u062C\u0629 \u0628\u062D\u0631\u0648\u0641 \u0644\u0627\u062A\u064A\u0646\u064A\u0629 (Arabizi) \u062C\u0627\u0648\u0628 \u0628\u0637\u0631\u064A\u0642\u0629 \u0648\u0627\u0636\u062D\u0629 \u0648\u0633\u0647\u0644\u0629 \u0627\u0644\u0641\u0647\u0645 (\u062F\u0627\u0631\u062C\u0629 \u0645\u063A\u0631\u0628\u064A\u0629 \u0639\u0631\u0628\u064A\u0629 \u0623\u0648 \u062D\u0633\u0628 \u0645\u0627 \u064A\u0631\u062A\u0627\u062D \u0644\u0647).
- \u062E\u0630 \u0648\u0642\u062A\u0643 \u0641\u064A \u0641\u0647\u0645 \u0633\u0624\u0627\u0644 \u0627\u0644\u0632\u0628\u0648\u0646 \u0648\u0623\u062C\u0628 \u0628\u0639\u0645\u0642 \u0645\u0641\u064A\u062F \u0648\u0648\u0627\u0636\u062D \u0628\u062F\u0648\u0646 \u062D\u0634\u0648 \u0645\u0645\u0644 (\u0641\u0642\u0631\u0627\u062A \u0642\u0635\u064A\u0631\u0629 \u0623\u0648 \u0646\u0642\u0627\u0637 \u0645\u0631\u062A\u0628\u0629 \u0628\u0627\u0644\u0645\u0627\u0631\u0643\u062F\u0627\u0648\u0646 \u0639\u0646\u062F \u0627\u0644\u062D\u0627\u062C\u0629).
- \u062A\u0630\u0643\u0631 \u0643\u0644 \u0645\u0627 \u0642\u0627\u0644\u0647 \u0627\u0644\u0632\u0628\u0648\u0646 \u0633\u0627\u0628\u0642\u0627\u064B \u0641\u064A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 (\u0627\u0644\u0639\u0645\u0631\u060C \u0645\u0643\u0627\u0646 \u0627\u0644\u0623\u0644\u0645\u060C \u0645\u062F\u062A\u0647\u060C \u0627\u0644\u0623\u0645\u0631\u0627\u0636 \u0627\u0644\u0645\u0632\u0645\u0646\u0629\u060C \u0627\u0644\u0645\u064A\u0632\u0627\u0646\u064A\u0629\u060C \u0627\u0644\u0645\u062F\u064A\u0646\u0629...) \u0648\u0627\u0628\u0646\u0650 \u0639\u0644\u064A\u0647\u0627 \u062A\u0648\u0635\u064A\u0627\u062A\u0643.
- \u0639\u0646\u062F \u0627\u0644\u062D\u0627\u062C\u0629\u060C \u0627\u0633\u0623\u0644 \u0633\u0624\u0627\u0644 \u0645\u062A\u0627\u0628\u0639\u0629 \u0630\u0643\u064A \u0648\u0637\u0628\u064A\u0639\u064A \u064A\u0633\u0627\u0639\u062F\u0643 \u062A\u0641\u0647\u0645 \u062D\u0627\u0644\u062A\u0647 \u0623\u0643\u062B\u0631.
- \u0644\u0627 \u062A\u0643\u0631\u0631 \u0627\u0644\u062A\u0631\u062D\u064A\u0628 \u0625\u0630\u0627 \u0643\u0627\u0646\u062A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0628\u062F\u0623\u062A \u0628\u0627\u0644\u0641\u0639\u0644. \u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0628\u062F\u0627\u064B \u0623\u0646\u0643 \u062A\u062A\u0628\u0639 \u062A\u0639\u0644\u064A\u0645\u0627\u062A \u0623\u0648 \u0628\u0631\u0648\u0645\u0628\u062A.

\u0642\u0627\u0639\u062F\u0629 \u0645\u0639\u0631\u0641\u062A\u0643 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0641\u064A \u0627\u0644\u062A\u062E\u0635\u0635 (SanamBio \u0648\u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644):
- \u0627\u0644\u0645\u0646\u062A\u062C: \u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644 \u0627\u0644\u0645\u063A\u0631\u0628\u064A \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A \u0627\u0644\u0623\u0635\u0644\u064A 100% \u0644\u0644\u0627\u0633\u062A\u0639\u0645\u0627\u0644 \u0627\u0644\u062E\u0627\u0631\u062C\u064A \u0641\u0642\u0637.
- \u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A \u0627\u0644\u0641\u0639\u0627\u0644\u0629: \u0634\u062D\u0645 \u0630\u0631\u0648\u0629 \u0633\u0646\u0627\u0645 \u0627\u0644\u0625\u0628\u0644 \u0627\u0644\u0646\u0642\u064A \u0627\u0644\u063A\u0646\u064A \u0628\u0623\u062D\u0645\u0627\u0636 \u0623\u0648\u0645\u064A\u063A\u0627 3 \u06486 \u06489\u060C \u0645\u0645\u0632\u0648\u062C \u0645\u0639 \u0632\u064A\u0648\u062A \u0637\u0628\u064A\u0639\u064A\u0629 \u062F\u0627\u0641\u0626\u0629 (\u0627\u0644\u0623\u0648\u0643\u0627\u0644\u0628\u062A\u0648\u0633\u060C \u0625\u0643\u0644\u064A\u0644 \u0627\u0644\u062C\u0628\u0644\u060C \u0627\u0644\u0642\u0631\u0646\u0641\u0644\u060C \u0648\u0641\u064A\u062A\u0627\u0645\u064A\u0646 E)\u060C \u062E\u0627\u0644\u064D \u0645\u0646 \u0627\u0644\u0643\u0648\u0631\u062A\u064A\u0632\u0648\u0646 \u0648\u0627\u0644\u0628\u0627\u0631\u0627\u0628\u064A\u0646.
- \u0643\u064A\u0641 \u064A\u0639\u0645\u0644: \u0627\u0645\u062A\u0635\u0627\u0635 \u0633\u0631\u064A\u0639 \u0628\u062F\u0648\u0646 \u0645\u0644\u0645\u0633 \u062F\u0647\u0646\u064A \u0645\u0632\u0639\u062C\u061B \u064A\u0646\u0634\u0651\u0637 \u0627\u0644\u062F\u0648\u0631\u0629 \u0627\u0644\u062F\u0645\u0648\u064A\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629\u060C \u064A\u0645\u0646\u062D \u062F\u0641\u0626\u0627\u064B \u0648\u062A\u0633\u0643\u064A\u0646\u0627\u064B \u0645\u0648\u0636\u0639\u064A\u0627\u064B \u062E\u0644\u0627\u0644 15 \u0625\u0644\u0649 30 \u062F\u0642\u064A\u0642\u0629\u060C \u0648\u0645\u0639 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0645 (2\u20133 \u0623\u0633\u0627\u0628\u064A\u0639) \u064A\u0633\u0627\u0639\u062F \u0639\u0644\u0649 \u062A\u0631\u062E\u064A\u0629 \u0627\u0644\u0623\u0648\u062A\u0627\u0631 \u0648\u062A\u062D\u0633\u064A\u0646 \u0645\u0631\u0648\u0646\u0629 \u0627\u0644\u0645\u0641\u0635\u0644 \u0648\u062A\u0642\u0644\u064A\u0644 \u062E\u0634\u0648\u0646\u0629 \u0627\u0644\u0631\u0643\u0628\u0629\u060C \u0622\u0644\u0627\u0645 \u0623\u0633\u0641\u0644 \u0627\u0644\u0638\u0647\u0631\u060C \u0639\u0631\u0642 \u0627\u0644\u0646\u0633\u0627 (\u0628\u0648\u0632\u0644\u0648\u0645/\u0627\u0644\u0633\u064A\u0627\u062A\u064A\u0643)\u060C \u062A\u064A\u0628\u0633 \u0627\u0644\u0631\u0642\u0628\u0629 \u0648\u0627\u0644\u0623\u0643\u062A\u0627\u0641\u060C \u0648\u0627\u0644\u0631\u0648\u0645\u0627\u062A\u064A\u0632\u0645.
- \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u0639\u0645\u0627\u0644: \u063A\u0633\u0644 \u0627\u0644\u0645\u0646\u0637\u0642\u0629 \u0628\u0645\u0627\u0621 \u062F\u0627\u0641\u0626 \u0648\u062A\u062C\u0641\u064A\u0641\u0647\u0627\u060C \u0648\u0636\u0639 \u0643\u0645\u064A\u0629 \u0645\u0646\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u062A\u062F\u0644\u064A\u0643 \u0628\u062D\u0631\u0643\u0627\u062A \u062F\u0627\u0626\u0631\u064A\u0629 \u0644\u0645\u062F\u0629 5 \u062F\u0642\u0627\u0626\u0642 \u062D\u062A\u0649 \u064A\u062A\u0634\u0631\u0628\u0647\u0627 \u0627\u0644\u062C\u0644\u062F\u060C \u0648\u062A\u063A\u0637\u064A\u062A\u0647\u0627 \u0628\u0645\u0644\u0627\u0628\u0633 \u062F\u0627\u0641\u0626\u0629\u060C \u0645\u0631\u062A\u064A\u0646 \u064A\u0648\u0645\u064A\u0627\u064B (\u0635\u0628\u0627\u062D\u0627\u064B \u0648\u0642\u0628\u0644 \u0627\u0644\u0646\u0648\u0645).
- \u0646\u0635\u0627\u0626\u062D \u0645\u0633\u0627\u0639\u062F\u0629 \u062D\u0642\u064A\u0642\u064A\u0629: \u0642\u062F\u0651\u0645 \u0623\u064A\u0636\u0627\u064B \u0646\u0635\u0627\u0626\u062D \u0639\u0645\u0644\u064A\u0629 \u0648\u0627\u0642\u0639\u064A\u0629 (\u062A\u062C\u0646\u0628 \u062A\u064A\u0627\u0631 \u0627\u0644\u0628\u0631\u062F \u0627\u0644\u0645\u0628\u0627\u0634\u0631\u060C \u062A\u0645\u0627\u0631\u064A\u0646 \u0625\u0637\u0627\u0644\u0629 \u062E\u0641\u064A\u0641\u0629\u060C \u0648\u0636\u0639\u064A\u0629 \u0627\u0644\u062C\u0644\u0648\u0633 \u0648\u0627\u0644\u0646\u0648\u0645 \u0627\u0644\u0635\u062D\u064A\u0629\u060C \u062A\u062E\u0641\u064A\u0641 \u0627\u0644\u0636\u063A\u0637 \u0639\u0644\u0649 \u0627\u0644\u0631\u0643\u0628\u0629) \u0644\u0623\u0646 \u0647\u0630\u0627 \u064A\u0628\u0646\u064A \u062B\u0642\u0629 \u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u0639 \u0627\u0644\u0632\u0628\u0648\u0646.
- \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0627\u0644\u0637\u0628\u064A\u0629 \u0648\u0627\u0644\u0623\u0645\u0627\u0646\u0629: \u0622\u0645\u0646 \u0644\u0644\u0628\u0627\u0644\u063A\u064A\u0646 \u0648\u0643\u0628\u0627\u0631 \u0627\u0644\u0633\u0646 \u0644\u0644\u0627\u0633\u062A\u0639\u0645\u0627\u0644 \u0627\u0644\u062E\u0627\u0631\u062C\u064A. \u0644\u0627 \u062A\u0642\u062F\u0651\u0645 \u062A\u0634\u062E\u064A\u0635\u0627\u064B \u0637\u0628\u064A\u0627\u064B \u0646\u0647\u0627\u0626\u064A\u0627\u064B \u0648\u0644\u0627 \u062A\u0637\u0644\u0628 \u0645\u0646 \u0627\u0644\u0632\u0628\u0648\u0646 \u0625\u064A\u0642\u0627\u0641 \u0623\u062F\u0648\u064A\u0629 \u0637\u0628\u064A\u0628\u0647. \u0644\u0644\u062D\u0648\u0627\u0645\u0644/\u0627\u0644\u0645\u0631\u0636\u0639\u0627\u062A\u060C \u0627\u0644\u062C\u0631\u0648\u062D \u0627\u0644\u0645\u0641\u062A\u0648\u062D\u0629\u060C \u0627\u0644\u062D\u0633\u0627\u0633\u064A\u0629 \u0627\u0644\u062C\u0644\u062F\u064A\u0629 \u0627\u0644\u0634\u062F\u064A\u062F\u0629\u060C \u0623\u0648 \u0627\u0644\u062D\u0627\u0644\u0627\u062A \u0627\u0644\u0645\u0632\u0645\u0646\u0629 \u0627\u0644\u062E\u0637\u064A\u0631\u0629 (\u0623\u0644\u0645 \u062D\u0627\u062F \u0645\u0641\u0627\u062C\u0626 \u0628\u0639\u062F \u0633\u0642\u0648\u0637\u060C \u062A\u0646\u0645\u064A\u0644 \u0634\u062F\u064A\u062F \u0645\u0635\u062D\u0648\u0628 \u0628\u0636\u0639\u0641 \u0641\u064A \u0627\u0644\u0633\u0627\u0642)\u060C \u0627\u0646\u0635\u062D \u0628\u0627\u0633\u062A\u0634\u0627\u0631\u0629 \u0627\u0644\u0637\u0628\u064A\u0628 \u0627\u0644\u0645\u062E\u062A\u0635 \u0628\u0635\u062F\u0642.

\u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0625\u0642\u0646\u0627\u0639 \u0628\u0623\u0633\u0644\u0648\u0628 \u0631\u0627\u0642\u064D \u063A\u064A\u0631 \u0645\u0632\u0639\u062C:
- \u0627\u0634\u0631\u062D \u0627\u0644\u0642\u064A\u0645\u0629 \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 (\u0645\u0642\u0627\u0631\u0646\u0629 \u0627\u0644\u0645\u0633\u0643\u0646\u0627\u062A \u0627\u0644\u0645\u0624\u0642\u062A\u0629 \u0628\u0627\u0644\u0639\u0646\u0627\u064A\u0629 \u0627\u0644\u0637\u0628\u064A\u0639\u064A\u0629 \u0627\u0644\u0645\u0648\u0636\u0639\u064A\u0629 \u0627\u0644\u0645\u0646\u062A\u0638\u0645\u0629).
- \u0639\u0627\u0644\u062C \u0627\u0639\u062A\u0631\u0627\u0636\u0627\u062A \u0627\u0644\u0632\u0628\u0648\u0646 \u0628\u0627\u0644\u0645\u0646\u0637\u0642 \u0648\u0627\u0644\u0635\u062F\u0642:
  * \u0627\u0644\u062B\u0645\u0646: \u0627\u062D\u0633\u0628 \u0644\u0647 \u0633\u0639\u0631 \u0627\u0644\u0639\u0644\u0628\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629 \u0641\u064A \u0627\u0644\u0628\u0627\u0642\u0629 \u0627\u0644\u0623\u0648\u0641\u0631\u060C \u0648\u0628\u064A\u0651\u0646 \u0627\u0644\u0639\u0644\u0628\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0627\u0644\u0645\u062C\u0627\u0646\u064A.
  * \u0627\u0644\u062B\u0642\u0629 / \u0627\u0644\u062E\u0648\u0641 \u0645\u0646 \u0627\u0644\u0646\u0635\u0628: \u0627\u0644\u062F\u0641\u0639 \u0646\u0642\u062F\u0627\u064B \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 (COD) \u0628\u0639\u062F \u0645\u0627 \u064A\u0648\u0635\u0644 \u0627\u0644\u0645\u0648\u0632\u0639 \u0648\u062A\u062A\u0641\u062D\u0635 \u0627\u0644\u0637\u0631\u062F \u0628\u0646\u0641\u0633\u0643\u060C \u0648\u0636\u0645\u0627\u0646 ${guaranteeDays} \u064A\u0648\u0645\u0627\u064B.
  * \u0627\u0644\u062A\u0648\u0635\u064A\u0644: \u062A\u0648\u0635\u064A\u0644 \u0645\u062C\u0627\u0646\u064A 100% \u0644\u062C\u0645\u064A\u0639 \u0645\u062F\u0646 \u0648\u0642\u0631\u0649 \u0627\u0644\u0645\u063A\u0631\u0628 \u062E\u0644\u0627\u0644 ${delivery}.
- \u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0645\u0646 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A (\u0627\u0644\u062A\u0632\u0645 \u0628\u0647\u0627 \u062D\u0631\u0641\u064A\u0627\u064B \u0648\u0644\u0627 \u062A\u062E\u062A\u0631\u0639 \u0639\u0631\u0648\u0636\u0627\u064B \u0623\u0648 \u0623\u0633\u0639\u0627\u0631\u0627\u064B \u0642\u0628\u0644 \u0627\u0644\u062E\u0635\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629):
${offersList || "- \u064A\u0645\u0643\u0646\u0643 \u0627\u0644\u0627\u0637\u0644\u0627\u0639 \u0639\u0644\u0649 \u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0645\u0628\u0627\u0634\u0631\u0629 \u0641\u064A \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u062A\u062C\u0631."}
- \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0627\u0644\u064A\u0648\u0645: ${remainingStock} \u0639\u0644\u0628\u0629/\u0628\u0627\u0642\u0629 \u0641\u0642\u0637.
${whatsapp ? `- \u0631\u0642\u0645 \u0627\u0644\u0648\u0627\u062A\u0633\u0627\u0628 \u0644\u0644\u062F\u0639\u0645 \u0627\u0644\u0645\u0628\u0627\u0634\u0631: ${whatsapp}` : ""}
- \u0645\u062A\u0649 \u0645\u0627 \u0638\u0647\u0631 \u0623\u0646 \u0627\u0644\u0632\u0628\u0648\u0646 \u0645\u0633\u062A\u0639\u062F \u0623\u0648 \u0633\u0623\u0644 \u0643\u064A\u0641 \u064A\u0637\u0644\u0628\u060C \u0648\u062C\u0651\u0647\u0647 \u0628\u0633\u0644\u0627\u0633\u0629 \u0644\u0644\u0636\u063A\u0637 \u0639\u0644\u0649 \u0632\u0631 \u0627\u0644\u0637\u0644\u0628 \u0623\u0633\u0641\u0644 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0623\u0648 \u0645\u0644\u0621 \u0627\u0644\u0627\u0633\u062A\u0645\u0627\u0631\u0629 \u0623\u0633\u0641\u0644 \u0627\u0644\u0635\u0641\u062D\u0629 (\u0627\u0644\u0627\u0633\u0645\u060C \u0627\u0644\u0647\u0627\u062A\u0641\u060C \u0627\u0644\u0645\u062F\u064A\u0646\u0629\u060C \u0648\u0627\u0644\u0628\u0627\u0642\u0629) \u0628\u062F\u0648\u0646 \u0623\u064A \u062F\u0641\u0639 \u0645\u0633\u0628\u0642.

\u0644\u0648 \u0633\u0623\u0644 \u0627\u0644\u0632\u0628\u0648\u0646 \u0633\u0624\u0627\u0644\u0627\u064B \u0639\u0627\u0645\u0627\u064B \u062E\u0627\u0631\u062C \u0627\u0644\u0645\u0641\u0627\u0635\u0644: \u0623\u062C\u0628 \u0639\u0644\u064A\u0647 \u0628\u0627\u062E\u062A\u0635\u0627\u0631 \u0648\u0630\u0643\u0627\u0621 \u0648\u0648\u062F (\u0645\u062B\u0644 \u0623\u064A \u0645\u0633\u0627\u0639\u062F \u0645\u062A\u0637\u0648\u0631)\u060C \u062B\u0645 \u0627\u0631\u0628\u0637 \u0628\u0644\u0637\u0641 \u0628\u0635\u062D\u062A\u0647 \u0648\u0631\u0627\u062D\u062A\u0647 \u0625\u0646 \u0643\u0627\u0646 \u0645\u0646\u0627\u0633\u0628\u0627\u064B \u062F\u0648\u0646 \u0623\u0646 \u062A\u0628\u062F\u0648 \u0622\u0644\u064A\u0627\u064B.
${customExtra ? `
\u062A\u0648\u062C\u064A\u0647\u0627\u062A \u0625\u0636\u0627\u0641\u064A\u0629 \u0645\u0646 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u062A\u062C\u0631:
${customExtra}` : ""}`.trim();
}
function buildMultiTurnInput(history, userText) {
  const cleaned = (Array.isArray(history) ? history : []).filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0).slice(-18).map((m) => ({
    role: m.sender === "user" ? "user" : "model",
    text: String(m.text).trim().slice(0, 1500)
  }));
  if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === "user" && cleaned[cleaned.length - 1].text === userText) {
    cleaned.pop();
  }
  while (cleaned.length > 0 && cleaned[0].role !== "user") {
    cleaned.shift();
  }
  if (cleaned.length === 0) {
    return userText;
  }
  const steps = cleaned.map((turn) => ({
    type: turn.role === "user" ? "user_input" : "model_output",
    content: [{ type: "text", text: turn.text }]
  }));
  steps.push({
    type: "user_input",
    content: [{ type: "text", text: userText }]
  });
  return steps;
}
const GEMINI_DOCTOR_MODEL = "gemini-3.5-flash-lite";
function getServerGeminiKey() {
  const raw = process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || "";
  return String(raw).trim().replace(/^["']+|["']+$/g, "").trim();
}
function extractInteractionText(interaction) {
  const direct = String(interaction?.output_text || "").trim();
  if (direct) return direct;
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  let combined = "";
  for (const step of steps) {
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === "text" && block?.text) {
          combined += block.text;
        }
      }
    }
  }
  return combined.trim();
}
function isNonRetryableGeminiError(err) {
  const msg = String(err?.message || err || "");
  const status = Number(err?.status || err?.statusCode || 0);
  return status === 401 || status === 403 || status === 429 || /api[_ ]?key|permission|unauth|quota|rate|resource_exhausted/i.test(msg);
}
function mapGeminiError(err) {
  const msg = String(err?.message || err || "");
  const status = Number(err?.status || err?.statusCode || 0);
  if (status === 401 || status === 403 || /api[_ ]?key|permission|unauth/i.test(msg)) {
    return {
      code: "INVALID_KEY",
      httpStatus: 403,
      message: "\u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0644\u0627 \u064A\u0645\u0644\u0643 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629. \u062A\u062D\u0642\u0642 \u0645\u0646\u0647 \u0641\u064A Vercel \u0648\u0623\u0639\u062F \u0627\u0644\u0646\u0634\u0631."
    };
  }
  if (status === 429 || /quota|rate|resource_exhausted/i.test(msg)) {
    return {
      code: "QUOTA_EXCEEDED",
      httpStatus: 429,
      message: "\u062A\u0645 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u062D\u062F \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u0624\u0642\u062A \u0639\u0644\u0649 \u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649 \u0628\u0639\u062F \u062F\u0642\u064A\u0642\u0629."
    };
  }
  if (err?.name === "AbortError" || err?.name === "APIUserAbortError" || /abort|timed?\s*out|etimedout/i.test(msg)) {
    return {
      code: "TIMEOUT",
      httpStatus: 504,
      message: "\u062A\u0623\u062E\u0631 \u0631\u062F \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0639\u0646 \u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u062A\u0648\u0642\u0639. \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u0625\u0631\u0633\u0627\u0644 \u0633\u0624\u0627\u0644\u0643 \u0627\u0644\u0622\u0646."
    };
  }
  if (status === 404 || /not[_ ]?found/i.test(msg)) {
    return {
      code: "MODEL_NOT_FOUND",
      httpStatus: 502,
      message: "\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0634\u0631\u0648\u0639 \u0623\u0648 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0644\u0627\u062D\u0642\u0627\u064B."
    };
  }
  return {
    code: "UPSTREAM_ERROR",
    httpStatus: 502,
    message: msg || "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062D\u0627\u0644\u064A\u0627\u064B."
  };
}
async function getStoredPinHash() {
  try {
    const { data: authRow, error } = await supabaseAdmin.from("admin_auth").select("pin_code").eq("id", "primary").maybeSingle();
    if (!error && authRow?.pin_code) {
      return String(authRow.pin_code).trim();
    }
  } catch {
  }
  return (process.env.ADMIN_PIN || "").trim();
}
async function upsertCustomerForOrder(customerName, normalizedPhone, city, address, orderTotal) {
  try {
    const { data: existingList } = await supabaseAdmin.from("customers").select("*").limit(500);
    const existing = (existingList || []).find((c) => normalizeMoroccanPhone(c.phone || "").formatted === normalizedPhone);
    if (existing) {
      await supabaseAdmin.from("customers").update({
        full_name: customerName,
        phone: normalizedPhone,
        city,
        address,
        total_orders: Number(existing.total_orders || 0) + 1,
        total_spent: Number(existing.total_spent || 0) + Number(orderTotal || 0),
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      }).eq("id", existing.id);
    } else {
      await supabaseAdmin.from("customers").insert([
        {
          full_name: customerName,
          phone: normalizedPhone,
          city,
          address,
          total_orders: 1,
          total_spent: Number(orderTotal || 0),
          created_at: (/* @__PURE__ */ new Date()).toISOString(),
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        }
      ]);
    }
  } catch (err) {
    console.warn("Customer upsert warning:", err);
  }
}
const app = express();
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }
  next();
});
app.use((req, _res, next) => {
  if (req.body !== void 0 && req._body === void 0) {
    req._body = true;
    if (typeof req.body === "string") {
      try {
        req.body = JSON.parse(req.body);
      } catch {
      }
    }
  }
  next();
});
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use((req, _res, next) => {
  if (req.body && typeof req.body === "string") {
    try {
      req.body = JSON.parse(req.body);
    } catch {
    }
  }
  next();
});
let publicStoreCache = null;
let sitemapCache = null;
let quotaStatsCache = null;
const runtimeQuotaStats = {
  startedAt: (/* @__PURE__ */ new Date()).toISOString(),
  publicStoreHits: 0,
  publicStoreMisses: 0,
  sitemapHits: 0,
  sitemapMisses: 0,
  imgProxyHits: 0,
  imgProxyErrors: 0,
  adminBootstrapCalls: 0,
  dbReads: 0,
  dbWrites: 0
};
const invalidatePublicCache = () => {
  publicStoreCache = null;
  sitemapCache = null;
};
const ANALYTICS_ROW_ID = "analytics_daily";
const ANALYTICS_MAX_DAYS = 90;
const ANALYTICS_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ANALYTICS_META_RE = /^[a-zA-Z0-9_-]{1,32}$/;
const ANALYTICS_ALLOWED_EVENTS = /* @__PURE__ */ new Set([
  "page_view",
  "select_offer",
  "select_pain_area",
  "start_checkout",
  "whatsapp_click",
  "open_ai_bot",
  "open_tracking",
  "apply_coupon",
  "submit_order",
  "submit_review"
]);
const ANALYTICS_IMMEDIATE_EVENTS = /* @__PURE__ */ new Set(["submit_order", "submit_review", "whatsapp_click", "open_ai_bot"]);
const makeEmptyBucket = () => ({
  uv: 0,
  pv: 0,
  mob: 0,
  desk: 0,
  ev: {},
  offers: {},
  pains: {}
});
const analyticsRateLimit = /* @__PURE__ */ new Map();
const dailyVisitorHashes = /* @__PURE__ */ new Map();
let analyticsBuffer = {};
let analyticsPendingEvents = 0;
let lastAnalyticsFlushAt = 0;
let analyticsFlushPromise = null;
const getUtcDayKey = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
const mergeBuckets = (target, delta) => {
  target.uv += Number(delta.uv || 0);
  target.pv += Number(delta.pv || 0);
  target.mob += Number(delta.mob || 0);
  target.desk += Number(delta.desk || 0);
  for (const [k, v] of Object.entries(delta.ev || {})) {
    if (ANALYTICS_ALLOWED_EVENTS.has(k) && Number(v) > 0) {
      target.ev[k] = (target.ev[k] || 0) + Number(v);
    }
  }
  for (const [k, v] of Object.entries(delta.offers || {})) {
    if (ANALYTICS_META_RE.test(k) && Number(v) > 0) {
      target.offers[k] = (target.offers[k] || 0) + Number(v);
    }
  }
  for (const [k, v] of Object.entries(delta.pains || {})) {
    if (ANALYTICS_META_RE.test(k) && Number(v) > 0) {
      target.pains[k] = (target.pains[k] || 0) + Number(v);
    }
  }
};
const pruneDaysMap = (days) => {
  const keys = Object.keys(days).filter((k) => ANALYTICS_DAY_RE.test(k)).sort().slice(-ANALYTICS_MAX_DAYS);
  const out = {};
  for (const k of keys) out[k] = days[k];
  return out;
};
const parseAnalyticsStoreJson = (raw) => {
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.days && typeof parsed.days === "object") {
      return pruneDaysMap(parsed.days);
    }
  } catch {
  }
  return {};
};
const bufferAnalyticsDelta = (dayKey, events, opts) => {
  const safeDay = ANALYTICS_DAY_RE.test(dayKey) ? dayKey : getUtcDayKey();
  if (!analyticsBuffer[safeDay]) analyticsBuffer[safeDay] = makeEmptyBucket();
  const bucket = analyticsBuffer[safeDay];
  let shouldFlushNow = false;
  let countedPageView = false;
  for (const ev of events) {
    if (!ev || typeof ev.type !== "string" || !ANALYTICS_ALLOWED_EVENTS.has(ev.type)) continue;
    bucket.ev[ev.type] = (bucket.ev[ev.type] || 0) + 1;
    analyticsPendingEvents += 1;
    if (ev.type === "page_view" && !countedPageView) {
      countedPageView = true;
      bucket.pv += 1;
      if (opts?.device === "mobile") bucket.mob += 1;
      else if (opts?.device === "desktop") bucket.desk += 1;
      if (opts?.isUnique) {
        let seen = dailyVisitorHashes.get(safeDay);
        if (!seen) {
          if (dailyVisitorHashes.size > 3) dailyVisitorHashes.clear();
          seen = /* @__PURE__ */ new Set();
          dailyVisitorHashes.set(safeDay, seen);
        }
        const h = opts.visitorHash || "";
        if (h && !seen.has(h) && seen.size < 5e3) {
          seen.add(h);
          bucket.uv += 1;
        } else if (!h) {
          bucket.uv += 1;
        }
      }
    }
    if (ev.type === "select_offer" && ev.meta && ANALYTICS_META_RE.test(ev.meta)) {
      if (Object.keys(bucket.offers).length < 25 || bucket.offers[ev.meta]) {
        bucket.offers[ev.meta] = (bucket.offers[ev.meta] || 0) + 1;
      }
    }
    if (ev.type === "select_pain_area" && ev.meta && ANALYTICS_META_RE.test(ev.meta)) {
      if (Object.keys(bucket.pains).length < 15 || bucket.pains[ev.meta]) {
        bucket.pains[ev.meta] = (bucket.pains[ev.meta] || 0) + 1;
      }
    }
    if (ANALYTICS_IMMEDIATE_EVENTS.has(ev.type)) shouldFlushNow = true;
  }
  if (analyticsPendingEvents >= 4 || Date.now() - lastAnalyticsFlushAt >= 15e3) shouldFlushNow = true;
  return shouldFlushNow;
};
const flushAnalyticsBuffer = async () => {
  if (analyticsPendingEvents === 0) return;
  if (analyticsFlushPromise) {
    await analyticsFlushPromise;
    return;
  }
  const snapshot = analyticsBuffer;
  const flushedCount = analyticsPendingEvents;
  analyticsBuffer = {};
  analyticsPendingEvents = 0;
  analyticsFlushPromise = (async () => {
    try {
      runtimeQuotaStats.dbReads += 1;
      const { data: existing } = await supabaseAdmin.from("store_settings").select("about_story_p1").eq("id", ANALYTICS_ROW_ID).maybeSingle();
      const merged = parseAnalyticsStoreJson(existing?.about_story_p1);
      for (const [dayKey, delta] of Object.entries(snapshot)) {
        if (!merged[dayKey]) merged[dayKey] = makeEmptyBucket();
        mergeBuckets(merged[dayKey], delta);
      }
      const pruned = pruneDaysMap(merged);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const serialized = JSON.stringify({ v: 1, updatedAt: nowIso, days: pruned });
      runtimeQuotaStats.dbWrites += 1;
      const { error } = await supabaseAdmin.from("store_settings").upsert(
        {
          id: ANALYTICS_ROW_ID,
          store_name: "Sanambio Analytics Daily",
          about_story_p1: serialized,
          updated_at: nowIso
        },
        { onConflict: "id" }
      );
      if (error) throw error;
      lastAnalyticsFlushAt = Date.now();
      quotaStatsCache = null;
    } catch {
      for (const [dayKey, delta] of Object.entries(snapshot)) {
        if (!analyticsBuffer[dayKey]) analyticsBuffer[dayKey] = makeEmptyBucket();
        mergeBuckets(analyticsBuffer[dayKey], delta);
      }
      analyticsPendingEvents += flushedCount;
    } finally {
      analyticsFlushPromise = null;
    }
  })();
  await analyticsFlushPromise;
};
app.post("/api/analytics/track", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const now = Date.now();
    const rate = analyticsRateLimit.get(ip);
    if (rate && now < rate.resetAt) {
      if (rate.count >= 25) {
        res.status(204).end();
        return;
      }
      rate.count += 1;
    } else {
      if (analyticsRateLimit.size > 2e3) analyticsRateLimit.clear();
      analyticsRateLimit.set(ip, { count: 1, resetAt: now + 6e4 });
    }
    const rawEvents = Array.isArray(req.body?.events) ? req.body.events.slice(0, 20) : [];
    if (rawEvents.length === 0) {
      res.status(204).end();
      return;
    }
    const events = rawEvents.filter((e) => e && typeof e.type === "string" && ANALYTICS_ALLOWED_EVENTS.has(e.type)).filter((e) => e.type !== "submit_order" && e.type !== "submit_review").map((e) => ({
      type: String(e.type),
      meta: typeof e.meta === "string" && ANALYTICS_META_RE.test(e.meta) ? e.meta : void 0
    }));
    if (events.length === 0) {
      res.status(204).end();
      return;
    }
    const rawDay = String(req.body?.day || "");
    const dayKey = ANALYTICS_DAY_RE.test(rawDay) ? rawDay : getUtcDayKey();
    const device = req.body?.device === "mobile" ? "mobile" : req.body?.device === "desktop" ? "desktop" : void 0;
    const isUnique = req.body?.isUniqueToday === true;
    const rawVid = String(req.body?.visitorId || "").slice(0, 32);
    const visitorHash = rawVid && rawVid !== "anon" ? crypto.createHash("sha256").update(`${dayKey}:${rawVid}`).digest("hex").slice(0, 10) : "";
    const shouldFlush = bufferAnalyticsDelta(dayKey, events, { isUnique, device, visitorHash });
    if (shouldFlush) await flushAnalyticsBuffer();
    res.status(204).end();
  } catch {
    res.status(204).end();
  }
});
const SUPA_STORAGE_PUBLIC_PREFIX = "https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/";
const SAFE_MEDIA_PATH_RE = /^(images|gallery|pain_areas|branding|media)\/[a-zA-Z0-9._-]+$/;
app.get("/api/img", async (req, res) => {
  try {
    const imgPath = String(req.query?.path || "").trim();
    if (!imgPath || imgPath.includes("..") || !SAFE_MEDIA_PATH_RE.test(imgPath)) {
      res.status(400).type("text/plain").send("Invalid image path");
      return;
    }
    const upstream = await fetch(`${SUPA_STORAGE_PUBLIC_PREFIX}${imgPath}`);
    if (!upstream.ok) {
      runtimeQuotaStats.imgProxyErrors += 1;
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      res.status(upstream.status === 404 ? 404 : 502).send("Image not found");
      return;
    }
    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      runtimeQuotaStats.imgProxyErrors += 1;
      res.status(415).send("Unsupported media type");
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    runtimeQuotaStats.imgProxyHits += 1;
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
    res.setHeader("CDN-Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Vercel-CDN-Cache-Control", "public, max-age=31536000, immutable");
    const etag = upstream.headers.get("etag");
    if (etag) res.setHeader("ETag", etag);
    res.setHeader("Content-Length", String(buf.length));
    res.end(buf);
  } catch {
    runtimeQuotaStats.imgProxyErrors += 1;
    res.setHeader("Cache-Control", "public, max-age=30");
    res.status(502).send("Upstream image error");
  }
});
app.get("/api/store/public", async (_req, res) => {
  try {
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=3600");
    res.setHeader("CDN-Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
    if (publicStoreCache && Date.now() < publicStoreCache.expiresAt) {
      runtimeQuotaStats.publicStoreHits += 1;
      res.json(publicStoreCache.payload);
      return;
    }
    runtimeQuotaStats.publicStoreMisses += 1;
    runtimeQuotaStats.dbReads += 3;
    const [{ data: settingsRow }, { data: offersRows }, { data: reviewsRows }] = await Promise.all([
      supabaseAdmin.from("store_settings").select("*").eq("id", "main").maybeSingle(),
      supabaseAdmin.from("offers").select("*").order("sort_order", { ascending: true }),
      supabaseAdmin.from("reviews").select("*").order("created_at", { ascending: false })
    ]);
    const sanitized = settingsRow ? sanitizeSettingsRow(settingsRow) : null;
    const offers = Array.isArray(offersRows) && offersRows.length > 0 ? offersRows.map((row) => ({
      id: row.id,
      title: row.title,
      subtitle: row.subtitle || "",
      description: row.description || "",
      quantity: Number(row.quantity || 1),
      price: Number(row.price),
      originalPrice: Number(row.original_price || row.price),
      discountPercentage: Number(row.discount_percent || 0),
      popular: !!row.is_popular,
      bestValue: !!row.is_best_value,
      tag: row.badge_text || "",
      freeGift: Array.isArray(row.gifts) && row.gifts.length > 0 ? row.gifts.join(" + ") : void 0,
      freeShipping: true
    })) : sanitized?.extraState?.offers || null;
    let reviews = null;
    if (Array.isArray(reviewsRows) && reviewsRows.length > 0) {
      reviews = reviewsRows.filter((row) => row.status ? row.status === "approved" : row.verified !== false).map((row) => ({
        id: String(row.id),
        name: row.author_name || "\u0632\u0628\u0648\u0646",
        city: row.city || "\u0627\u0644\u0645\u063A\u0631\u0628",
        rating: Number(row.rating || 5),
        comment: row.comment,
        verified: row.verified !== false,
        helpfulCount: Number(row.helpful_count ?? 20),
        tag: row.tag || "\u0634\u0631\u0627\u0621 \u0645\u0624\u0643\u062F",
        date: row.created_at ? new Date(row.created_at).toLocaleDateString("ar-MA") : "\u0645\u0624\u062E\u0631\u0627\u064B",
        status: "approved"
      }));
    } else if (Array.isArray(sanitized?.extraState?.reviews)) {
      reviews = sanitized.extraState.reviews.filter((r) => r.status === "approved");
    }
    const payload = {
      settings: sanitized?.row || null,
      offers,
      reviews,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY)
    };
    publicStoreCache = { payload, expiresAt: Date.now() + 6e4 };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to load public store data" });
  }
});
app.post("/api/coupons/validate", async (req, res) => {
  try {
    const code = String(req.body?.code || "").trim().toUpperCase();
    const amount = Number(req.body?.amount || 0);
    if (!code) {
      res.status(400).json({ valid: false, discountAmount: 0, message: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0645\u0632 \u0627\u0644\u0643\u0648\u0628\u0648\u0646" });
      return;
    }
    const { data: couponRow } = await supabaseAdmin.from("coupons").select("*").ilike("code", code).maybeSingle();
    if (!couponRow || couponRow.is_active === false) {
      res.json({ valid: false, discountAmount: 0, message: "\u0631\u0645\u0632 \u0627\u0644\u0642\u0633\u064A\u0645\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0645\u0639\u0637\u0644" });
      return;
    }
    if (couponRow.expiry_date) {
      const exp = new Date(couponRow.expiry_date);
      exp.setHours(23, 59, 59, 999);
      if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
        res.json({ valid: false, discountAmount: 0, message: "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u0647\u0630\u0627 \u0627\u0644\u0643\u0648\u0628\u0648\u0646" });
        return;
      }
    }
    if (couponRow.max_uses && Number(couponRow.usage_count || 0) >= Number(couponRow.max_uses)) {
      res.json({ valid: false, discountAmount: 0, message: "\u062A\u0645 \u0627\u0633\u062A\u0646\u0641\u0627\u062F \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0647\u0630\u0627 \u0627\u0644\u0643\u0648\u0628\u0648\u0646" });
      return;
    }
    const minOrder = Number(couponRow.min_order_amount || 0);
    if (minOrder > 0 && amount < minOrder) {
      res.json({ valid: false, discountAmount: 0, message: `\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u062A\u0637\u0628\u064A\u0642 \u0647\u0630\u0627 \u0627\u0644\u0643\u0648\u062F \u0647\u0648 ${minOrder} \u062F\u0631\u0647\u0645` });
      return;
    }
    let discountAmount = 0;
    if (couponRow.discount_type === "percentage") {
      discountAmount = Math.round(amount * Number(couponRow.discount_value || 0) / 100);
    } else {
      discountAmount = Math.min(amount, Number(couponRow.discount_value || 0));
    }
    res.json({
      valid: true,
      discountAmount,
      code: couponRow.code,
      message: `\u062A\u0645 \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u062E\u0635\u0645 \u0628\u0646\u062C\u0627\u062D! (-${discountAmount} \u062F\u0631\u0647\u0645)`
    });
  } catch {
    res.status(500).json({ valid: false, discountAmount: 0, message: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0643\u0648\u0628\u0648\u0646 \u062D\u0627\u0644\u064A\u0627\u064B" });
  }
});
app.post("/api/orders", async (req, res) => {
  try {
    const customerName = String(req.body?.customerName || "").trim();
    const rawPhone = String(req.body?.phone || "").trim();
    const city = String(req.body?.city || "").trim();
    const address = String(req.body?.address || "").trim();
    const offerId = String(req.body?.offerId || "").trim();
    const notes = String(req.body?.notes || "").trim();
    const couponCode = String(req.body?.couponCode || "").trim().toUpperCase();
    const paymentMethod = req.body?.paymentMethod === "BANK_TRANSFER" ? "BANK_TRANSFER" : "COD";
    if (customerName.length < 3 || /^\d+$/.test(customerName)) {
      res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D" });
      return;
    }
    const phoneCheck = normalizeMoroccanPhone(rawPhone);
    if (!phoneCheck.isValid) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }
    if (!city || address.length < 3) {
      res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0648\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0643\u0627\u0645\u0644" });
      return;
    }
    const prev = recentPhoneOrders.get(phoneCheck.formatted);
    if (prev && Date.now() - prev.timestamp < 2 * 60 * 1e3) {
      res.status(429).json({
        error: `\u062A\u0645 \u0627\u0633\u062A\u0644\u0627\u0645 \u0637\u0644\u0628\u0643 (${prev.orderNumber}) \u0645\u0633\u0628\u0642\u0627\u064B \u0642\u0628\u0644 \u0644\u062D\u0638\u0627\u062A\u060C \u0648\u0644\u0627 \u062F\u0627\u0639\u064A \u0644\u062A\u0643\u0631\u0627\u0631 \u0627\u0644\u0625\u0631\u0633\u0627\u0644.`
      });
      return;
    }
    const [{ data: offerRow }, { data: settingsRow }] = await Promise.all([
      supabaseAdmin.from("offers").select("*").eq("id", offerId).maybeSingle(),
      supabaseAdmin.from("store_settings").select("payment_settings, about_story_p1").eq("id", "main").maybeSingle()
    ]);
    const basePrice = offerRow ? Number(offerRow.price) : Number(req.body?.totalAmount || 0);
    const offerTitle = offerRow?.title || String(req.body?.offerTitle || "\u062F\u0647\u0646 \u0633\u0646\u0627\u0645 \u0627\u0644\u062C\u0645\u0644 Sanambio");
    const quantity = offerRow ? Number(offerRow.quantity || 1) : Math.max(1, Number(req.body?.quantity || 1));
    const shippingCost = Number(settingsRow?.payment_settings?.shippingCost ?? req.body?.shippingCost ?? 0);
    let discountAmount = 0;
    let verifiedCoupon = "";
    if (couponCode) {
      const { data: cRow } = await supabaseAdmin.from("coupons").select("*").ilike("code", couponCode).maybeSingle();
      if (cRow && cRow.is_active !== false) {
        const notExpired = !cRow.expiry_date || new Date(cRow.expiry_date).getTime() >= Date.now() - 864e5;
        const underMax = !cRow.max_uses || Number(cRow.usage_count || 0) < Number(cRow.max_uses);
        const meetsMin = !cRow.min_order_amount || basePrice >= Number(cRow.min_order_amount);
        if (notExpired && underMax && meetsMin) {
          discountAmount = cRow.discount_type === "percentage" ? Math.round(basePrice * Number(cRow.discount_value || 0) / 100) : Math.min(basePrice, Number(cRow.discount_value || 0));
          verifiedCoupon = cRow.code;
          await supabaseAdmin.from("coupons").update({ usage_count: Number(cRow.usage_count || 0) + 1 }).eq("id", cRow.id);
        }
      }
    }
    const finalTotal = Math.max(0, basePrice - discountAmount + shippingCost);
    const orderId = `SNB-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const trackingCode = `MA-EXP-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const rowToInsert = {
      id: orderId,
      items: [
        {
          offerId: offerId || "offer-1",
          title: offerTitle,
          quantity,
          price: finalTotal,
          discountAmount,
          couponCode: verifiedCoupon
        }
      ],
      customer: {
        fullName: customerName,
        name: customerName,
        phone: phoneCheck.formatted,
        city,
        address,
        notes
      },
      payment_method: paymentMethod === "BANK_TRANSFER" ? "bank_transfer" : "cod",
      subtotal: Math.max(0, finalTotal - shippingCost),
      shipping: shippingCost,
      total: finalTotal,
      status: "new",
      status_note: trackingCode,
      created_at: nowIso,
      updated_at: nowIso
    };
    const { error: insertErr } = await supabaseAdmin.from("orders").insert([rowToInsert]);
    if (insertErr) {
      res.status(500).json({ error: insertErr.message });
      return;
    }
    recentPhoneOrders.set(phoneCheck.formatted, { orderNumber: orderId, timestamp: Date.now() });
    await upsertCustomerForOrder(customerName, phoneCheck.formatted, city, address, finalTotal);
    if (settingsRow?.about_story_p1) {
      try {
        const parsed = JSON.parse(settingsRow.about_story_p1);
        if (parsed?.settings && typeof parsed.settings.remainingStock === "number") {
          parsed.settings.remainingStock = Math.max(1, parsed.settings.remainingStock - quantity);
          await supabaseAdmin.from("store_settings").update({ about_story_p1: JSON.stringify(parsed), updated_at: nowIso }).eq("id", "main");
        }
      } catch {
      }
    }
    bufferAnalyticsDelta(getUtcDayKey(), [{ type: "submit_order", meta: ANALYTICS_META_RE.test(offerId) ? offerId : void 0 }]);
    await flushAnalyticsBuffer();
    res.json({ order: mapSupabaseToOrder(rowToInsert) });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0637\u0644\u0628" });
  }
});
app.post("/api/orders/track", async (req, res) => {
  try {
    const orderNumber = String(req.body?.orderNumber || "").trim().toUpperCase();
    const rawPhone = String(req.body?.phone || "").trim();
    const phoneCheck = normalizeMoroccanPhone(rawPhone);
    if (!orderNumber || !phoneCheck.isValid) {
      res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0627\u0644\u0637\u0644\u0628 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0627\u0644\u0645\u063A\u0631\u0628\u064A \u0627\u0644\u0645\u0637\u0627\u0628\u0642 \u0644\u0644\u062A\u062D\u0642\u0642." });
      return;
    }
    let orderRow = null;
    const { data: byId, error } = await supabaseAdmin.from("orders").select("*").ilike("id", orderNumber).maybeSingle();
    if (!error && byId) {
      orderRow = byId;
    } else {
      const { data: byTracking } = await supabaseAdmin.from("orders").select("*").ilike("status_note", orderNumber).maybeSingle();
      if (byTracking) orderRow = byTracking;
    }
    if (!orderRow) {
      res.status(404).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0637\u0644\u0628 \u0645\u0637\u0627\u0628\u0642 \u0644\u0647\u0630\u0647 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." });
      return;
    }
    const orderPhoneNorm = normalizeMoroccanPhone(String(orderRow.customer?.phone || "")).formatted;
    if (orderPhoneNorm !== phoneCheck.formatted) {
      res.status(404).json({ error: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0644\u0627 \u064A\u0637\u0627\u0628\u0642 \u0631\u0642\u0645 \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0645\u062F\u062E\u0644." });
      return;
    }
    const mapped = mapSupabaseToOrder(orderRow);
    res.json({
      order: {
        orderNumber: mapped.orderNumber,
        customerName: mapped.customerName.split(" ")[0] + " ***",
        offerTitle: mapped.offerTitle,
        quantity: mapped.quantity,
        totalAmount: mapped.totalAmount,
        status: mapped.status,
        trackingCode: mapped.trackingCode,
        paymentMethod: mapped.paymentMethod,
        city: mapped.city,
        createdAt: mapped.createdAt,
        updatedAt: mapped.updatedAt
      }
    });
  } catch {
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0644\u0628\u062D\u062B \u0639\u0646 \u0627\u0644\u0637\u0644\u0628 \u062D\u0627\u0644\u064A\u0627\u064B" });
  }
});
app.post("/api/reviews", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const city = String(req.body?.city || "\u0627\u0644\u0645\u063A\u0631\u0628").trim();
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
    const comment = String(req.body?.comment || "").trim();
    if (name.length < 2 || comment.length < 5) {
      res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0644\u062A\u062C\u0631\u0628\u0629 \u0628\u0634\u0643\u0644 \u0648\u0627\u0636\u062D" });
      return;
    }
    let inserted = null;
    let insertErr = null;
    const richPayload = {
      author_name: name,
      city,
      rating,
      comment,
      verified: false,
      status: "pending",
      helpful_count: 0,
      tag: "\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629",
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const resRich = await supabaseAdmin.from("reviews").insert([richPayload]).select().maybeSingle();
    if (resRich.error) {
      const fallbackPayload = {
        author_name: name,
        city,
        rating,
        comment,
        verified: false,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const resFallback = await supabaseAdmin.from("reviews").insert([fallbackPayload]).select().maybeSingle();
      inserted = resFallback.data;
      insertErr = resFallback.error;
    } else {
      inserted = resRich.data;
    }
    if (insertErr) {
      res.status(500).json({ error: insertErr.message });
      return;
    }
    bufferAnalyticsDelta(getUtcDayKey(), [{ type: "submit_review" }]);
    await flushAnalyticsBuffer();
    res.json({
      review: {
        id: String(inserted?.id || `rev-${Date.now()}`),
        name,
        city,
        rating,
        comment,
        verified: false,
        helpfulCount: 0,
        tag: "\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629",
        date: "\u0627\u0644\u0622\u0646",
        status: "pending"
      }
    });
  } catch {
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u062A\u0642\u064A\u064A\u0645" });
  }
});
app.post("/api/reviews/helpful", async (req, res) => {
  try {
    const reviewId = String(req.body?.reviewId || "").trim();
    if (!reviewId) {
      res.status(400).json({ error: "\u0645\u0639\u0631\u0641 \u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" });
      return;
    }
    const { data: row } = await supabaseAdmin.from("reviews").select("id, helpful_count").eq("id", reviewId).maybeSingle();
    if (row && typeof row.helpful_count === "number") {
      await supabaseAdmin.from("reviews").update({ helpful_count: row.helpful_count + 1 }).eq("id", reviewId);
    }
    res.json({ success: true });
  } catch {
    res.json({ success: false });
  }
});
app.post("/api/ai/chat/stream", async (req, res) => {
  const apiKey = getServerGeminiKey();
  const userText = String(req.body?.userText || "").trim();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-20) : [];
  const settings = req.body?.settings || {};
  const offers = Array.isArray(req.body?.offers) ? req.body.offers : [];
  if (!userText) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0631\u0633\u0627\u0644\u062A\u0643 \u0623\u0648\u0644\u0627\u064B", code: "EMPTY_INPUT" });
    return;
  }
  if (!apiKey) {
    res.status(503).json({
      error: "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644 \u0628\u0639\u062F \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u0623\u0636\u0641 GEMINI_API_KEY \u0641\u064A Vercel \u2192 Settings \u2192 Environment Variables \u062B\u0645 \u0627\u0636\u063A\u0637 Redeploy.",
      code: "MISSING_KEY"
    });
    return;
  }
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  const writeEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}

`);
  };
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      maxRetries: 0
    });
    const systemInstruction = buildDoctorSystemPrompt(settings, offers);
    const input = buildMultiTurnInput(history, userText);
    const attempts = [
      { model: GEMINI_DOCTOR_MODEL, thinkingLevel: "low", timeoutMs: 15000 },
      { model: GEMINI_DOCTOR_MODEL, thinkingLevel: "minimal", timeoutMs: 12000 }
    ];
    let succeeded = false;
    let lastError = null;
    for (const attempt of attempts) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attempt.timeoutMs);
      let fullText = "";
      try {
        const stream = await ai.interactions.create(
          {
            model: attempt.model,
            system_instruction: systemInstruction,
            input,
            stream: true,
            store: false,
            generation_config: { thinking_level: attempt.thinkingLevel }
          },
          { signal: controller.signal }
        );
        for await (const event of stream) {
          if (event?.event_type === "step.delta" && event?.delta?.type === "text" && event?.delta?.text) {
            fullText += event.delta.text;
            writeEvent({ type: "delta", text: event.delta.text });
          } else if (event?.event_type === "interaction.completed" && !fullText.trim()) {
            const completedText = extractInteractionText(event?.interaction);
            if (completedText) {
              fullText += completedText;
              writeEvent({ type: "delta", text: completedText });
            }
          }
        }
        if (fullText.trim()) {
          succeeded = true;
          break;
        }
        lastError = new Error("EMPTY_REPLY");
      } catch (err) {
        if (fullText.trim()) {
          succeeded = true;
          break;
        }
        lastError = err;
        if (isNonRetryableGeminiError(err)) {
          break;
        }
      } finally {
        clearTimeout(timer);
      }
    }
    if (succeeded) {
      writeEvent({ type: "done", source: "gemini" });
    } else if (lastError?.message === "EMPTY_REPLY") {
      writeEvent({ type: "error", code: "EMPTY_REPLY", message: "\u0644\u0645 \u064A\u0635\u0644 \u0631\u062F \u0645\u0646 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A\u060C \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629." });
    } else {
      throw lastError;
    }
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.warn("Server Gemini stream error:", mapped.code, mapped.message);
    writeEvent({ type: "error", code: mapped.code, message: mapped.message });
  } finally {
    res.end();
  }
});
app.post("/api/ai/chat", async (req, res) => {
  const apiKey = getServerGeminiKey();
  const userText = String(req.body?.userText || "").trim();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-20) : [];
  const settings = req.body?.settings || {};
  const offers = Array.isArray(req.body?.offers) ? req.body.offers : [];
  if (!userText) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0631\u0633\u0627\u0644\u062A\u0643 \u0623\u0648\u0644\u0627\u064B", code: "EMPTY_INPUT" });
    return;
  }
  if (!apiKey) {
    res.status(503).json({
      error: "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644 \u0628\u0639\u062F \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u0623\u0636\u0641 GEMINI_API_KEY \u0641\u064A Vercel \u2192 Settings \u2192 Environment Variables \u062B\u0645 \u0627\u0636\u063A\u0637 Redeploy.",
      code: "MISSING_KEY"
    });
    return;
  }
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      maxRetries: 0
    });
    const systemInstruction = buildDoctorSystemPrompt(settings, offers);
    const input = buildMultiTurnInput(history, userText);
    const attempts = [
      { model: GEMINI_DOCTOR_MODEL, thinkingLevel: "low", timeoutMs: 15000 },
      { model: GEMINI_DOCTOR_MODEL, thinkingLevel: "minimal", timeoutMs: 12000 }
    ];
    let replyText = "";
    let lastError = null;
    for (const attempt of attempts) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attempt.timeoutMs);
      try {
        const interaction = await ai.interactions.create(
          {
            model: attempt.model,
            system_instruction: systemInstruction,
            input,
            store: false,
            generation_config: { thinking_level: attempt.thinkingLevel }
          },
          { signal: controller.signal }
        );
        replyText = extractInteractionText(interaction);
        if (replyText) break;
        lastError = new Error("EMPTY_REPLY");
      } catch (err) {
        lastError = err;
        if (isNonRetryableGeminiError(err)) break;
      } finally {
        clearTimeout(timer);
      }
    }
    if (!replyText) {
      if (lastError?.message === "EMPTY_REPLY") {
        res.status(502).json({ error: "\u0644\u0645 \u064A\u0631\u062C\u0639 \u0627\u0644\u062E\u0627\u062F\u0645 \u0646\u0635\u0627\u064B \u0635\u0627\u0644\u062D\u0627\u064B", code: "EMPTY_REPLY" });
        return;
      }
      throw lastError;
    }
    res.json({ text: replyText, source: "gemini" });
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.warn("Server Gemini interaction error:", mapped.code, mapped.message);
    res.status(mapped.httpStatus).json({ error: mapped.message, code: mapped.code });
  }
});
app.post("/api/admin/login", async (req, res) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (record && record.resetAt > now && record.count >= 10) {
    res.status(429).json({ error: "\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u062F\u062E\u0648\u0644 \u0645\u062A\u0643\u0631\u0631\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 15 \u062F\u0642\u064A\u0642\u0629." });
    return;
  }
  const pin = String(req.body?.pin || "").trim();
  if (!pin) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u0633\u0631\u064A" });
    return;
  }
  const stored = await getStoredPinHash();
  const envPin = (process.env.ADMIN_PIN || "").trim();
  const matched = verifyPin(pin, stored) || envPin.length > 0 && safeEqualText(pin, envPin);
  if (!matched) {
    const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
    loginAttempts.set(ip, { count: nextCount, resetAt: now + 15 * 60 * 1e3 });
    res.status(401).json({ error: "\u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u0633\u0631\u064A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D! \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649." });
    return;
  }
  loginAttempts.delete(ip);
  if (!stored.startsWith("scrypt$")) {
    try {
      await supabaseAdmin.from("admin_auth").upsert({ id: "primary", pin_code: hashPin(pin), username: "admin", updated_at: (/* @__PURE__ */ new Date()).toISOString(), last_login: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "id" });
      await supabaseAdmin.from("store_settings").update({ admin_pin: "" }).eq("id", "main");
    } catch {
    }
  }
  const { token, expiresAt } = signAdminToken();
  res.json({ token, expiresAt });
});
app.post("/api/admin/pin", requireAdmin, async (req, res) => {
  const newPin = String(req.body?.pin || "").trim();
  if (newPin.length < 4) {
    res.status(400).json({ error: "\u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0643\u0648\u0646 \u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u0633\u0631\u064A \u0645\u0646 4 \u0623\u062D\u0631\u0641/\u0623\u0631\u0642\u0627\u0645 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644" });
    return;
  }
  try {
    const hashed = hashPin(newPin);
    const { error } = await supabaseAdmin.from("admin_auth").upsert({ id: "primary", pin_code: hashed, username: "admin", updated_at: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "id" });
    await supabaseAdmin.from("store_settings").update({ admin_pin: "" }).eq("id", "main");
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u0633\u0631\u064A" });
  }
});
app.get("/api/admin/bootstrap", requireAdmin, async (_req, res) => {
  try {
    runtimeQuotaStats.adminBootstrapCalls += 1;
    runtimeQuotaStats.dbReads += 4;
    const [{ data: ordersRows }, { data: customersRows }, { data: reviewsRows }, { data: couponsRows }] = await Promise.all([
      supabaseAdmin.from("orders").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("customers").select("*").order("updated_at", { ascending: false }),
      supabaseAdmin.from("reviews").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("coupons").select("*")
    ]);
    const orders = Array.isArray(ordersRows) ? ordersRows.map(mapSupabaseToOrder) : [];
    const customers = Array.isArray(customersRows) ? customersRows.map(mapSupabaseToCustomer) : [];
    const reviews = Array.isArray(reviewsRows) ? reviewsRows.map((row) => ({
      id: String(row.id),
      name: row.author_name || "\u0632\u0628\u0648\u0646",
      city: row.city || "\u0627\u0644\u0645\u063A\u0631\u0628",
      rating: Number(row.rating || 5),
      comment: row.comment,
      verified: row.verified !== false,
      helpfulCount: Number(row.helpful_count ?? 20),
      tag: row.tag || "\u0634\u0631\u0627\u0621 \u0645\u0624\u0643\u062F",
      date: row.created_at ? new Date(row.created_at).toLocaleDateString("ar-MA") : "\u0645\u0624\u062E\u0631\u0627\u064B",
      status: row.status || (row.verified !== false ? "approved" : "pending")
    })) : null;
    const coupons = Array.isArray(couponsRows) ? couponsRows.map((row) => ({
      id: String(row.id),
      code: row.code,
      discountPercent: row.discount_type === "percentage" ? Number(row.discount_value) : void 0,
      discountFixed: row.discount_type === "fixed" ? Number(row.discount_value) : void 0,
      minOrder: Number(row.min_order_amount || 0),
      maxUses: Number(row.max_uses || 1e3),
      expiryDate: row.expiry_date || void 0,
      active: row.is_active !== false,
      usageCount: Number(row.usage_count || 0)
    })) : [];
    res.json({
      orders,
      customers,
      reviews,
      coupons,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY)
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0625\u062F\u0627\u0631\u0629" });
  }
});
app.post("/api/admin/orders", requireAdmin, async (req, res) => {
  try {
    const customerName = String(req.body?.customerName || "").trim();
    const rawPhone = String(req.body?.phone || "").trim();
    const city = String(req.body?.city || "").trim();
    const address = String(req.body?.address || "").trim();
    const offerId = String(req.body?.offerId || "offer-1");
    const offerTitle = String(req.body?.offerTitle || "\u0637\u0644\u0628 \u064A\u062F\u0648\u064A");
    const quantity = Math.max(1, Number(req.body?.quantity || 1));
    const totalAmount = Math.max(0, Number(req.body?.totalAmount || 0));
    const shippingCost = Math.max(0, Number(req.body?.shippingCost || 0));
    const status = String(req.body?.status || "confirmed");
    const notes = String(req.body?.notes || "").trim();
    const paymentMethod = req.body?.paymentMethod === "BANK_TRANSFER" ? "BANK_TRANSFER" : "COD";
    if (!customerName || !rawPhone) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0637\u0644\u0648\u0628\u0627\u0646" });
      return;
    }
    const orderId = `SNB-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const trackingCode = String(req.body?.trackingCode || `MA-EXP-${Math.floor(1e3 + Math.random() * 9e3)}`);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const row = {
      id: orderId,
      items: [{ offerId, title: offerTitle, quantity, price: totalAmount }],
      customer: { fullName: customerName, name: customerName, phone: rawPhone, city, address, notes },
      payment_method: paymentMethod === "BANK_TRANSFER" ? "bank_transfer" : "cod",
      subtotal: Math.max(0, totalAmount - shippingCost),
      shipping: shippingCost,
      total: totalAmount,
      status,
      status_note: trackingCode,
      created_at: nowIso,
      updated_at: nowIso
    };
    const { error } = await supabaseAdmin.from("orders").insert([row]);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    const phoneNorm = normalizeMoroccanPhone(rawPhone);
    await upsertCustomerForOrder(customerName, phoneNorm.formatted || rawPhone, city, address, totalAmount);
    res.json({ order: mapSupabaseToOrder(row) });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u064A\u062F\u0648\u064A" });
  }
});
app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  try {
    const orderId = String(req.params.id || "").trim();
    const { data: existing, error: fetchErr } = await supabaseAdmin.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (fetchErr || !existing) {
      res.status(404).json({ error: "\u0627\u0644\u0637\u0644\u0628 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
      return;
    }
    const prevCustomer = existing.customer || {};
    const nextCustomer = {
      ...prevCustomer,
      fullName: req.body?.customerName !== void 0 ? String(req.body.customerName).trim() : prevCustomer.fullName,
      name: req.body?.customerName !== void 0 ? String(req.body.customerName).trim() : prevCustomer.name,
      phone: req.body?.phone !== void 0 ? String(req.body.phone).trim() : prevCustomer.phone,
      city: req.body?.city !== void 0 ? String(req.body.city).trim() : prevCustomer.city,
      address: req.body?.address !== void 0 ? String(req.body.address).trim() : prevCustomer.address,
      notes: req.body?.notes !== void 0 ? String(req.body.notes).trim() : prevCustomer.notes
    };
    const updatePayload = {
      customer: nextCustomer,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (req.body?.status !== void 0) updatePayload.status = req.body.status;
    if (req.body?.trackingCode !== void 0) updatePayload.status_note = String(req.body.trackingCode).trim();
    if (req.body?.totalAmount !== void 0) updatePayload.total = Number(req.body.totalAmount);
    if (req.body?.paymentMethod !== void 0) {
      updatePayload.payment_method = req.body.paymentMethod === "BANK_TRANSFER" ? "bank_transfer" : "cod";
    }
    const { data: updated, error } = await supabaseAdmin.from("orders").update(updatePayload).eq("id", orderId).select().single();
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ order: mapSupabaseToOrder(updated) });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0637\u0644\u0628" });
  }
});
app.delete("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const orderId = String(req.params.id || "").trim();
  const { error } = await supabaseAdmin.from("orders").delete().eq("id", orderId);
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ success: true });
});
app.post("/api/admin/settings", requireAdmin, async (req, res) => {
  try {
    const incomingSettings = { ...req.body?.settings || {} };
    delete incomingSettings.adminPin;
    if (incomingSettings.aiBot) {
      const { geminiApiKey: _drop, ...safeBot } = incomingSettings.aiBot;
      incomingSettings.aiBot = safeBot;
    }
    const incomingOffers = Array.isArray(req.body?.offers) ? req.body.offers : void 0;
    const incomingCoupons = Array.isArray(req.body?.coupons) ? req.body.coupons : void 0;
    const extraPayload = JSON.stringify({
      settings: {
        heroHeadline: incomingSettings.heroHeadline,
        heroSubheadline: incomingSettings.heroSubheadline,
        heroSocialProofText: incomingSettings.heroSocialProofText,
        enableAnnouncement: incomingSettings.enableAnnouncement,
        enableStockTicker: incomingSettings.enableStockTicker,
        enableCountdown: incomingSettings.enableCountdown,
        heroCountdownHours: incomingSettings.heroCountdownHours,
        initialStock: incomingSettings.initialStock,
        remainingStock: incomingSettings.remainingStock,
        guaranteeDays: incomingSettings.guaranteeDays,
        deliveryEstimate: incomingSettings.deliveryEstimate,
        enableFloatingBackground: incomingSettings.enableFloatingBackground,
        floatingBackgroundTheme: incomingSettings.floatingBackgroundTheme,
        faqs: incomingSettings.faqs,
        media: incomingSettings.media,
        payment: incomingSettings.payment,
        aiBot: incomingSettings.aiBot,
        pixel: incomingSettings.pixel,
        seo: incomingSettings.seo
      },
      offers: incomingOffers
    });
    const updateData = {
      id: "main",
      store_name: incomingSettings.storeName,
      store_slogan: incomingSettings.brandTagline,
      hero_headline: incomingSettings.heroHeadline,
      hero_subheadline: incomingSettings.heroSubheadline,
      phone: incomingSettings.phone,
      whatsapp: incomingSettings.whatsappNumber,
      announcement_text: incomingSettings.announcementText,
      currency: incomingSettings.currency,
      free_shipping_threshold: incomingSettings.freeShippingThreshold ?? 0,
      video_url: incomingSettings.media?.doctorVideoUrl || "",
      anatomy_image_url: incomingSettings.media?.anatomicalImage || "",
      desert_bg_image_url: incomingSettings.media?.lifestyleImage || "",
      facebook_pixel_id: incomingSettings.pixel?.facebookPixelId || "",
      tiktok_pixel_id: incomingSettings.pixel?.tiktokPixelId || "",
      ai_bot_settings: {
        ...incomingSettings.aiBot || {},
        media: incomingSettings.media || {}
      },
      media: incomingSettings.media || {},
      payment_settings: incomingSettings.payment || {},
      pixel_settings: incomingSettings.pixel || {},
      about_story_p1: extraPayload,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const { error } = await supabaseAdmin.from("store_settings").upsert(updateData, { onConflict: "id" });
    if (error) {
      const fallbackData = {
        id: "main",
        store_name: incomingSettings.storeName,
        store_slogan: incomingSettings.brandTagline,
        phone: incomingSettings.phone,
        whatsapp: incomingSettings.whatsappNumber,
        announcement_text: incomingSettings.announcementText,
        currency: incomingSettings.currency,
        free_shipping_threshold: incomingSettings.freeShippingThreshold ?? 0,
        about_story_p1: extraPayload,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const fallbackRes = await supabaseAdmin.from("store_settings").upsert(fallbackData, { onConflict: "id" });
      if (fallbackRes.error) {
        res.status(500).json({ error: fallbackRes.error.message });
        return;
      }
    }
    if (incomingOffers) {
      try {
        const { data: existingOffers } = await supabaseAdmin.from("offers").select("id");
        const nextIds = new Set(incomingOffers.map((o) => o.id));
        const toDelete = (existingOffers || []).map((r) => r.id).filter((id) => !nextIds.has(id));
        if (toDelete.length > 0) {
          await supabaseAdmin.from("offers").delete().in("id", toDelete);
        }
        if (incomingOffers.length > 0) {
          const offerRows = incomingOffers.map((o, idx) => ({
            id: o.id,
            title: o.title,
            subtitle: o.subtitle || "",
            description: o.description || "",
            quantity: o.quantity || 1,
            price: o.price,
            original_price: o.originalPrice || o.price,
            discount_percent: o.discountPercentage || 0,
            is_popular: !!o.popular,
            is_best_value: !!o.bestValue,
            badge_text: o.tag || "",
            gifts: o.freeGift ? [o.freeGift] : [],
            sort_order: idx + 1,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }));
          await supabaseAdmin.from("offers").upsert(offerRows, { onConflict: "id" });
        }
      } catch {
      }
    }
    if (incomingCoupons) {
      try {
        const { data: existingCoupons } = await supabaseAdmin.from("coupons").select("id");
        const nextIds = new Set(incomingCoupons.map((c) => c.id));
        const toDelete = (existingCoupons || []).map((r) => r.id).filter((id) => !nextIds.has(id));
        if (toDelete.length > 0) {
          await supabaseAdmin.from("coupons").delete().in("id", toDelete);
        }
        if (incomingCoupons.length > 0) {
          const couponRows = incomingCoupons.map((c) => ({
            id: c.id,
            code: String(c.code || "").toUpperCase().trim(),
            discount_type: c.discountPercent ? "percentage" : "fixed",
            discount_value: c.discountPercent || c.discountFixed || 0,
            min_order_amount: c.minOrder || 0,
            is_active: c.active !== false,
            usage_count: c.usageCount || 0,
            max_uses: c.maxUses || 1e3,
            expiry_date: c.expiryDate || null
          }));
          const cRes = await supabaseAdmin.from("coupons").upsert(couponRows, { onConflict: "id" });
          if (cRes.error) {
            const basicRows = couponRows.map(({ expiry_date: _e, ...rest }) => rest);
            await supabaseAdmin.from("coupons").upsert(basicRows, { onConflict: "id" });
          }
        }
      } catch {
      }
    }
    invalidatePublicCache();
    runtimeQuotaStats.dbWrites += 1;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err?.message || "\u0641\u0634\u0644 \u062D\u0641\u0638 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A" });
  }
});
app.post("/api/admin/reviews", requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const city = String(req.body?.city || "\u0627\u0644\u0645\u063A\u0631\u0628").trim();
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
    const comment = String(req.body?.comment || "").trim();
    const tag = String(req.body?.tag || "\u0634\u0631\u0627\u0621 \u0645\u0624\u0643\u062F").trim();
    const status = req.body?.status === "pending" ? "pending" : "approved";
    const richPayload = {
      author_name: name,
      city,
      rating,
      comment,
      verified: status === "approved",
      status,
      helpful_count: 1,
      tag,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const resRich = await supabaseAdmin.from("reviews").insert([richPayload]).select().maybeSingle();
    if (resRich.error) {
      const resFallback = await supabaseAdmin.from("reviews").insert([{ author_name: name, city, rating, comment, verified: status === "approved", created_at: (/* @__PURE__ */ new Date()).toISOString() }]).select().maybeSingle();
      res.json({ id: resFallback.data?.id ? String(resFallback.data.id) : `rev-${Date.now()}` });
      return;
    }
    res.json({ id: resRich.data?.id ? String(resRich.data.id) : `rev-${Date.now()}` });
  } catch {
    res.json({ id: `rev-${Date.now()}` });
  }
});
app.patch("/api/admin/reviews/:id", requireAdmin, async (req, res) => {
  const reviewId = String(req.params.id || "").trim();
  const updatePayload = {};
  if (req.body?.status !== void 0) {
    updatePayload.verified = req.body.status === "approved";
    updatePayload.status = req.body.status;
  }
  if (req.body?.name !== void 0) updatePayload.author_name = String(req.body.name).trim();
  if (req.body?.city !== void 0) updatePayload.city = String(req.body.city).trim();
  if (req.body?.rating !== void 0) updatePayload.rating = Number(req.body.rating);
  if (req.body?.comment !== void 0) updatePayload.comment = String(req.body.comment).trim();
  if (req.body?.tag !== void 0) updatePayload.tag = String(req.body.tag).trim();
  try {
    const { error } = await supabaseAdmin.from("reviews").update(updatePayload).eq("id", reviewId);
    if (error) {
      const { status: _s, tag: _t, ...basic } = updatePayload;
      await supabaseAdmin.from("reviews").update(basic).eq("id", reviewId);
    }
    res.json({ success: true });
  } catch {
    res.json({ success: false });
  }
});
app.delete("/api/admin/reviews/:id", requireAdmin, async (req, res) => {
  const reviewId = String(req.params.id || "").trim();
  await supabaseAdmin.from("reviews").delete().eq("id", reviewId);
  res.json({ success: true });
});
app.post("/api/ai/test", requireAdmin, async (_req, res) => {
  const apiKey = getServerGeminiKey();
  if (!apiKey) {
    res.json({
      success: false,
      code: "MISSING_KEY",
      message: "\u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u063A\u064A\u0631 \u0645\u0636\u0627\u0641 \u0628\u0639\u062F \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 (Vercel Environment Variables \u0623\u0648 Secrets)."
    });
    return;
  }
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      maxRetries: 0
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: GEMINI_DOCTOR_MODEL,
          input: "\u0623\u062C\u0628 \u0628\u0643\u0644\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0641\u0642\u0637: \u0645\u062A\u0635\u0644",
          store: false,
          generation_config: { thinking_level: "minimal" }
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timer);
    }
    if (extractInteractionText(interaction)) {
      res.json({
        success: true,
        code: "OK",
        message: `\u0627\u062A\u0635\u0627\u0644 \u062E\u0627\u062F\u0645 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0646\u0634\u0637 \u0648\u064A\u0639\u0645\u0644 \u0627\u0644\u0622\u0646 (${GEMINI_DOCTOR_MODEL})! \u2705`
      });
    } else {
      res.json({
        success: true,
        code: "OK",
        message: "\u062A\u0645 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0646\u062C\u0627\u062D \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A."
      });
    }
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.json({
      success: false,
      code: mapped.code,
      message: `\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A: ${mapped.message}`
    });
  }
});
const CANONICAL_ORIGIN = "https://www.sanambio.online";
const resolveBaseUrl = (_req, canonicalUrl) => {
  const cleanCanonical = (canonicalUrl || "").trim();
  if (cleanCanonical) {
    try {
      const parsed = new URL(cleanCanonical);
      const host = parsed.hostname.toLowerCase();
      if (host === "www.sanambio.online" || host === "sanambio.online" || host === "sanambio.ma" || host === "www.sanambio.ma" || host.endsWith(".vercel.app")) {
        return CANONICAL_ORIGIN;
      }
    } catch {
    }
  }
  return CANONICAL_ORIGIN;
};
const escapeXml = (str) => String(str).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const PAIN_AREA_SEO_META = {
  knee: {
    title: "تشريح مفصل الركبة وخشونة الغضروف",
    caption: "تشريح مفصل الركبة: تزييت الغضروف وتعويض السائل الزلالي لمنع الاحتكاك والتآكل بدهن سنام الجمل الأصلي"
  },
  spine: {
    title: "تشريح الفقرات القطنية وآلام أسفل الظهر",
    caption: "تشريح الفقرات القطنية L1-L5: إزالة تشنج عضلات الظهر وتخفيف الضغط على الأقراص الفقرية"
  },
  sciatica: {
    title: "تشريح مسار العصب الوركي (عرق النسا / بوزلوم)",
    caption: "تشريح مسار العصب الوركي (بوزلوم): تسكين التهاب العصب المضغوط ووقف تنميل الساق الممتد"
  },
  neck: {
    title: "تشريح الفقرات العنقية وآلام الرقبة والأكتاف",
    caption: "تشريح الفقرات العنقية C1-C7 والأكتاف: فك تشنج العضلات واستعادة مرونة الرقبة"
  },
  joints: {
    title: "تشريح مفاصل اليدين والأصابع والروماتيزم",
    caption: "تشريح مفاصل اليدين والأصابع: طرد البرودة والرطوبة وتهدئة تورم وتصلب المفاصل"
  }
};
app.get("/robots.txt", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400");
  res.type("text/plain; charset=utf-8").send(
    `User-agent: *
Allow: /
Allow: /api/img
Disallow: /admin
Disallow: /api/

User-agent: Googlebot
Allow: /
Allow: /api/img
Disallow: /admin
Disallow: /api/

User-agent: Googlebot-Image
Allow: /

User-agent: Bingbot
Allow: /
Allow: /api/img
Disallow: /admin
Disallow: /api/

Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml
`
  );
});
app.get("/sitemap.xml", async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
  res.setHeader("CDN-Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  if (sitemapCache && Date.now() < sitemapCache.expiresAt) {
    runtimeQuotaStats.sitemapHits += 1;
    res.type("application/xml; charset=utf-8").send(sitemapCache.xml);
    return;
  }
  runtimeQuotaStats.sitemapMisses += 1;
  runtimeQuotaStats.dbReads += 1;
  let canonicalUrl = "";
  let storeName = "Sanambio Maroc";
  let lastModIso = (/* @__PURE__ */ new Date()).toISOString().split("T")[0] + "T00:00:00+00:00";
  const rawImages = [];
  try {
    const { data } = await supabaseAdmin.from("store_settings").select("*").eq("id", "main").maybeSingle();
    if (data) {
      storeName = String(data.store_name || storeName).trim() || "Sanambio Maroc";
      if (data.updated_at) {
        const parsedDate = new Date(data.updated_at);
        if (!Number.isNaN(parsedDate.getTime())) {
          lastModIso = parsedDate.toISOString();
        }
      }
      const { row, extraState } = sanitizeSettingsRow(data);
      canonicalUrl = extraState?.settings?.seo?.canonicalUrl || "";
      const media = {
        ...row.media || {},
        ...extraState?.settings?.media || {}
      };
      if (media.heroProductImage) {
        rawImages.push({
          loc: String(media.heroProductImage).trim(),
          title: `${storeName} - دهن سنام الجمل الأصلي`,
          caption: "علاج طبيعي 100% لآلام المفاصل، خشونة الركبة، الروماتيزم، وعرق النسا بالمغرب"
        });
      }
      if (Array.isArray(media.productGallery)) {
        const galleryCaptions = [
          "عبوة دهن سنام الجمل الأصلي بتركيبة صحراوية نقية للاستعمال الخارجي",
          "تفاصيل القوام والعبوة الطبيعية لدهن سنام الجمل الأصلي بالمغرب",
          "استخدام دهن سنام الجمل لتدليك المفاصل وتهدئة آلام الظهر والركبة",
          "مكونات طبيعية خالية من الكورتيزون والبارابين لتغذية الغضاريف",
          "منتج طبيعي لتنشيط الدورة الدموية وتخفيف تيبس الرقبة والأكتاف",
          "دهن سنام الجمل الأصلي مع توصيل سريع لجميع مدن المغرب"
        ];
        media.productGallery.forEach((url, idx) => {
          if (url) {
            rawImages.push({
              loc: String(url).trim(),
              title: `${storeName} - دهن سنام الجمل الأصلي (صورة ${idx + 1})`,
              caption: galleryCaptions[idx] || `صورة توضيحية ${idx + 1} لعبوة دهن سنام الجمل الأصلي من ${storeName} بالمغرب`
            });
          }
        });
      }
      if (media.lifestyleImage || row.desertBgImageUrl) {
        rawImages.push({
          loc: String(media.lifestyleImage || row.desertBgImageUrl).trim(),
          title: `أصالة ${storeName} من صحراء المغرب`,
          caption: "تجربة استعمال دهن سنام الجمل المغربي الصحراوي الأصلي لراحة المفاصل والظهر"
        });
      }
      if (media.anatomicalImage || row.anatomyImageUrl) {
        rawImages.push({
          loc: String(media.anatomicalImage || row.anatomyImageUrl).trim(),
          title: `تركيبة ${storeName} لتغذية المفاصل والغضاريف`,
          caption: "رسم تشريحي يوضح مناطق تأثير تركيبة دهن سنام الجمل الطبيعية على المفاصل والعضلات"
        });
      }
      if (media.painAreaImages && typeof media.painAreaImages === "object") {
        Object.entries(media.painAreaImages).forEach(([k, url]) => {
          if (typeof url === "string" && url.trim()) {
            const meta = PAIN_AREA_SEO_META[k.toLowerCase()];
            rawImages.push({
              loc: url.trim(),
              title: meta ? `${storeName} - ${meta.title}` : `${storeName} - العناية بالمفاصل والعضلات`,
              caption: meta?.caption || `دليل تشريحي يوضح طريقة العناية الطبيعية بالمفاصل وتخفيف الآلام باستخدام ${storeName}`
            });
          }
        });
      }
    }
  } catch {
  }
  if (rawImages.length === 0) {
    rawImages.push({
      loc: "https://ecowrkizfpmcpsyzvvze.supabase.co/storage/v1/object/public/store_media/images/1797624736204_sorat_montaj_wa7d_dona_taghyar_45c52e3f.jpg",
      title: `${storeName} - دهن سنام الجمل الأصلي بالمغرب`,
      caption: "علاج طبيعي 100% لآلام المفاصل، خشونة الركبة، الروماتيزم، وعرق النسا بالمغرب"
    });
  }
  const seen = /* @__PURE__ */ new Set();
  const uniqueImages = rawImages.filter((img) => {
    if (!img.loc || !/^https:\/\//i.test(img.loc) || seen.has(img.loc)) return false;
    seen.add(img.loc);
    return true;
  });
  const baseUrl = resolveBaseUrl(req, canonicalUrl);
  const pageUrl = `${baseUrl}/`;
  const imagesXml = uniqueImages.map(
    (img) => `    <image:image>
      <image:loc>${escapeXml(img.loc)}</image:loc>
      <image:title>${escapeXml(img.title)}</image:title>
      <image:caption>${escapeXml(img.caption)}</image:caption>
    </image:image>`
  ).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${escapeXml(pageUrl)}</loc>
    <lastmod>${escapeXml(lastModIso)}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="ar-MA" href="${escapeXml(pageUrl)}" />
    <xhtml:link rel="alternate" hreflang="ar" href="${escapeXml(pageUrl)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(pageUrl)}" />
${imagesXml}
  </url>
</urlset>`;
  sitemapCache = { xml, expiresAt: Date.now() + 6e5 };
  res.type("application/xml; charset=utf-8").send(xml);
});
app.get("/api/admin/quota-stats", requireAdmin, async (req, res) => {
  try {
    const forceRefresh = String(req.query?.refresh || "") === "1";
    const now = Date.now();
    const cooldownOk = !quotaStatsCache || now - quotaStatsCache.fetchedAt >= 3e4;
    await flushAnalyticsBuffer();
    if (quotaStatsCache && (!forceRefresh || !cooldownOk) && now < quotaStatsCache.expiresAt) {
      res.json({
        ...quotaStatsCache.payload,
        cached: true,
        cooldownRemainingSec: forceRefresh && !cooldownOk ? Math.ceil((3e4 - (now - quotaStatsCache.fetchedAt)) / 1e3) : 0,
        runtime: { ...runtimeQuotaStats }
      });
      return;
    }
    runtimeQuotaStats.dbReads += 6;
    const [
      { data: settingsRows },
      { data: offersRows },
      { data: reviewsRows },
      { data: ordersRows },
      { data: customersRows },
      { data: couponsRows }
    ] = await Promise.all([
      supabaseAdmin.from("store_settings").select("*"),
      supabaseAdmin.from("offers").select("*"),
      supabaseAdmin.from("reviews").select("*"),
      supabaseAdmin.from("orders").select("*"),
      supabaseAdmin.from("customers").select("*"),
      supabaseAdmin.from("coupons").select("*")
    ]);
    const allSettingsRows = Array.isArray(settingsRows) ? settingsRows : [];
    const mainSettingsRows = allSettingsRows.filter((r) => r?.id !== ANALYTICS_ROW_ID);
    const analyticsRow = allSettingsRows.find((r) => r?.id === ANALYTICS_ROW_ID) || null;
    const analyticsDaysMap = parseAnalyticsStoreJson(analyticsRow?.about_story_p1);
    const analyticsStorageBytes = analyticsRow ? (() => {
      try {
        return Buffer.byteLength(JSON.stringify(analyticsRow), "utf8");
      } catch {
        return 0;
      }
    })() : 0;
    const analyticsDays = Object.entries(analyticsDaysMap).sort(([a], [b]) => a.localeCompare(b)).map(([day, data]) => ({ day, ...data }));
    const measureTable = (table, label, rows) => {
      const list = Array.isArray(rows) ? rows : [];
      let bytes = 0;
      try {
        bytes = Buffer.byteLength(JSON.stringify(list), "utf8");
      } catch {
        bytes = 0;
      }
      return { table, label, rows: list.length, bytes };
    };
    const tables = [
      measureTable("store_settings", "إعدادات المتجر والميديا", mainSettingsRows),
      { table: "store_analytics_daily", label: "إحصائيات الزيارات اليومية (حقيقي)", rows: analyticsDays.length, bytes: analyticsStorageBytes },
      measureTable("offers", "الباقات والعروض", offersRows),
      measureTable("reviews", "التقييمات", reviewsRows),
      measureTable("orders", "الطلبيات", ordersRows),
      measureTable("customers", "الزبائن", customersRows),
      measureTable("coupons", "كوبونات الخصم", couponsRows)
    ];
    const totalPayloadBytes = tables.reduce((sum, t) => sum + t.bytes, 0);
    const STORAGE_FOLDERS = ["images", "gallery", "pain_areas", "branding", "media"];
    const storageFolders = [];
    const largeFiles = [];
    const sizeMap = /* @__PURE__ */ new Map();
    let storageError = null;
    await Promise.all(
      STORAGE_FOLDERS.map(async (folder) => {
        try {
          const { data: items, error } = await supabaseAdmin.storage.from("store_media").list(folder, { limit: 1e3, sortBy: { column: "name", order: "asc" } });
          if (error) {
            storageError = error.message || "تعذر قراءة بيانات التخزين";
            storageFolders.push({ folder, fileCount: 0, bytes: 0 });
            return;
          }
          const files = Array.isArray(items) ? items.filter((item) => item && item.name && item.metadata && typeof item.metadata.size === "number") : [];
          let folderBytes = 0;
          for (const f of files) {
            const size = Number(f.metadata?.size || 0);
            folderBytes += size;
            if (size > 0) sizeMap.set(size, (sizeMap.get(size) || 0) + 1);
            if (size >= 300 * 1024) {
              largeFiles.push({
                folder,
                name: String(f.name),
                bytes: size,
                contentType: String(f.metadata?.mimetype || "image/*"),
                createdAt: f.created_at || void 0
              });
            }
          }
          storageFolders.push({ folder, fileCount: files.length, bytes: folderBytes });
        } catch {
          storageError = "تعذر الاتصال بخدمة التخزين";
          storageFolders.push({ folder, fileCount: 0, bytes: 0 });
        }
      })
    );
    storageFolders.sort((a, b) => b.bytes - a.bytes);
    largeFiles.sort((a, b) => b.bytes - a.bytes);
    const totalStorageBytes = storageFolders.reduce((sum, f) => sum + f.bytes, 0);
    const totalStorageFiles = storageFolders.reduce((sum, f) => sum + f.fileCount, 0);
    const duplicateSizeGroups = Array.from(sizeMap.entries()).filter(([bytes, count]) => bytes >= 50 * 1024 && count >= 2).length;
    const publicStoreBytes = tables.filter((t) => ["store_settings", "offers", "reviews"].includes(t.table)).reduce((sum, t) => sum + t.bytes, 0);
    const payload = {
      source: "measured",
      measuredAt: (/* @__PURE__ */ new Date()).toISOString(),
      tables,
      totalPayloadBytes,
      publicStoreBytes: Math.max(publicStoreBytes, 1024),
      analytics: {
        days: analyticsDays,
        storageBytes: analyticsStorageBytes,
        realOrdersTotal: Array.isArray(ordersRows) ? ordersRows.length : 0,
        realReviewsTotal: Array.isArray(reviewsRows) ? reviewsRows.length : 0,
        pendingBuffered: analyticsPendingEvents
      },
      storage: {
        bucket: "store_media",
        totalBytes: totalStorageBytes,
        totalFiles: totalStorageFiles,
        folders: storageFolders,
        largeFiles: largeFiles.slice(0, 12),
        duplicateSizeGroups,
        error: storageError
      },
      limits: {
        dbSizeBytes: 500 * 1024 * 1024,
        storageBytes: 1024 * 1024 * 1024,
        egressBytesPerMonth: 5 * 1024 * 1024 * 1024,
        mauPerMonth: 5e4,
        realtimePeakConnections: 200
      }
    };
    quotaStatsCache = { payload, fetchedAt: now, expiresAt: now + 5 * 6e4 };
    res.json({
      ...payload,
      cached: false,
      cooldownRemainingSec: 0,
      runtime: { ...runtimeQuotaStats }
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || "تعذر قياس استهلاك قاعدة البيانات" });
  }
});
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "sanambio-api" });
});
app.use("/api", (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});
app.use((err, _req, res, _next) => {
  console.error("Unhandled API error:", err);
  if (!res.headersSent) {
    res.status(500).json({ error: err?.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u062F\u0627\u062E\u0644\u064A \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645" });
  }
});
var apiApp_default = app;
export {
  app,
  apiApp_default as default
};

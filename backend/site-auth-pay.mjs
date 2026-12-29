// Site-owned auth fallbacks and Stripe fulfillment, mounted in worker.mjs only
// after the platform modules (lib/shipsite-auth.mjs, lib/shipsite-relay.mjs)
// declined the request (returned null).

export const SESSION_COOKIE = "shipsite_session";
export const SESSION_HINT_COOKIE = "shipsite_session_hint";

function apiJson(status, body, extraHeaders) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  for (const [name, value] of extraHeaders ?? []) headers.append(name, value);
  return new Response(JSON.stringify(body), { status, headers });
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieValue(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const piece of raw.split(";")) {
    const eq = piece.indexOf("=");
    if (eq < 0) continue;
    if (piece.slice(0, eq).trim() !== name) continue;
    const value = piece.slice(eq + 1).trim();
    try { return decodeURIComponent(value); } catch { return value; }
  }
  return null;
}

// A session row is exactly what lib/shipsite-auth.mjs writes (id, token_hash =
// SHA-256 hex of the shipsite_session cookie token, user_sub, user_email,
// expires_at ISO), so sessions written while the bridge was bound stay valid
// here after it is removed, and the other way around.
async function handleSessionMe(request, env) {
  if (!env.DB) return apiJson(401, { signedIn: false });
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) return apiJson(401, { signedIn: false });
  try {
    const tokenHash = await sha256Hex(token);
    let row;
    try {
      row = await env.DB.prepare("SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ? LIMIT 1").bind(tokenHash).first();
    } catch {
      return apiJson(401, { signedIn: false });
    }
    if (!row) return apiJson(401, { signedIn: false });
    const rawExpires = row.expires_at;
    let expiresMs = typeof rawExpires === "number" ? rawExpires : Date.parse(String(rawExpires ?? ""));
    if (typeof rawExpires === "number" && expiresMs < 1e12) expiresMs *= 1000;
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) return apiJson(401, { signedIn: false });
    let name = null;
    let picture = null;
    try {
      const identity = await env.DB.prepare("SELECT name, picture FROM shipsite_auth_identities WHERE user_sub = ? LIMIT 1").bind(row.user_sub).first();
      if (identity) { name = identity.name ?? null; picture = identity.picture ?? null; }
    } catch { /* identities are optional for a session read */ }
    let plan = "free";
    let subscription = false;
    try {
      // The site's approved pricing contract has no paid tiers, so this can
      // only match an entitlement written before sales were paused; a missing
      // table simply keeps the visitor on the free plan.
      const paid = await env.DB.prepare(
        "SELECT e.plan_key, e.subscription_id, e.current_period_end FROM shipsite_entitlements e JOIN shipsite_pay_orders o ON o.id = e.order_id " +
        "WHERE e.subject = ? AND e.user_sub = ? AND o.user_sub = ? AND e.provider = 'stripe' AND e.status = 'active' AND o.status = 'paid' LIMIT 1"
      ).bind(`user:${row.user_sub}`, row.user_sub, row.user_sub).first();
      const until = Date.parse(String(paid?.current_period_end ?? ""));
      if (paid && typeof paid.plan_key === "string" && paid.plan_key !== "free" && Number.isFinite(until) && until > Date.now()) {
        plan = paid.plan_key;
        subscription = paid.subscription_id != null;
      }
    } catch { /* entitlements are optional for a session read */ }
    return apiJson(200, { signedIn: true, user: { email: row.user_email ?? null, name, picture }, plan, subscription });
  } catch {
    return apiJson(401, { signedIn: false });
  }
}

async function handleSessionLogout(request, env) {
  const wantsHtml = (request.headers.get("accept") || "").includes("text/html") && request.headers.get("x-requested-with") !== "fetch";
  const cleared = [
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    `${SESSION_HINT_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`,
  ];
  try {
    const token = cookieValue(request, SESSION_COOKIE);
    if (env.DB && token && /^[A-Za-z0-9_-]{16,128}$/.test(token)) {
      const tokenHash = await sha256Hex(token);
      await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?").bind(tokenHash).run();
    }
  } catch { /* the cookies are cleared either way */ }
  if (wantsHtml) {
    const headers = new Headers({ Location: "/" });
    for (const cookie of cleared) headers.append("Set-Cookie", cookie);
    return new Response(null, { status: 303, headers });
  }
  return apiJson(200, { ok: true }, cleared.map((cookie) => ["Set-Cookie", cookie]));
}

function safeLocalPath(request) {
  let target = "/";
  try { target = new URL(request.url).searchParams.get("returnTo") || "/"; } catch { /* default */ }
  if (typeof target !== "string" || target.length > 512) return "/";
  if (!target.startsWith("/") || target.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(target)) return "/";
  return target;
}

// Without a configured provider (broker unbound, no direct Google client)
// sign-in is unavailable on this site: browser navigations are redirected
// home, fetches get a JSON 409. A failed callback never creates a session.
export function handleAuthFallback(request, env, url) {
  switch (url.pathname) {
    case "/api/auth/me":
      if (request.method !== "GET" && request.method !== "HEAD") return apiJson(405, { error: "method_not_allowed" });
      return handleSessionMe(request, env);
    case "/api/auth/logout":
      if (request.method !== "GET" && request.method !== "POST") return apiJson(405, { error: "method_not_allowed" });
      return handleSessionLogout(request, env);
    case "/api/auth/config":
      return apiJson(409, { sign_in_ready: false, ready: false, reason: "signin_unavailable" });
    case "/api/auth/google/start":
    case "/api/auth/google/callback": {
      if (request.method !== "GET") return apiJson(405, { error: "method_not_allowed" });
      const wantsHtml = (request.headers.get("accept") || "").includes("text/html") && request.headers.get("x-requested-with") !== "fetch";
      if (!wantsHtml) return apiJson(409, { error: "signin_unavailable" });
      return new Response(null, { status: 303, headers: { Location: `${safeLocalPath(request)}?signin=unavailable` } });
    }
    default:
      return null;
  }
}

// ---- Stripe fulfillment, shared by /api/pay/webhook and /api/pay/relay ----

async function ensureRelayEventsTable(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS shipsite_relay_events (event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, processed_at_ms INTEGER NOT NULL)").run();
}

// Takes an ALREADY VERIFIED Stripe event (no signature or relay-secret check
// here). checkout.session.completed and checkout.session.async_payment_succeeded
// with payment_status=paid are processed; an unpaid session stays pending so
// the later successful receipt is still consumed. Event ids are deduped in
// shipsite_relay_events, the same table the relay module uses, so a receipt
// delivered through either path is granted at most once (plus the
// order/business-effect dedupe of the grant itself). The site's approved
// pricing contract lists no paid tiers, so any checkout grant is rejected as
// an unknown plan: no entitlement, no order row. {received:true} comes back
// only after the DB writes commit. Whenever a checkout session is ever
// created, it carries shipsite_project_id, shipsite_tier_id and order_id
// metadata on the session, subscription_data and payment_intent_data; none is
// while sales are paused, so untagged or foreign-project sessions are
// acknowledged without side effects.
export async function fulfillStripeEvent(event, env) {
  if (!env.DB) throw new Error("relay_db_missing");
  if (!event || typeof event.id !== "string" || !event.id || typeof event.type !== "string") return { received: true };
  const isCheckout = event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded";
  if (!isCheckout) return { received: true };
  const session = event.data?.object;
  if (!session || typeof session.id !== "string" || !session.id) return { received: true };
  if (session.payment_status !== "paid") return { received: true, pending: true };
  const metadata = session.metadata ?? {};
  if (metadata.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return { received: true };
  const tier = typeof metadata.shipsite_tier_id === "string" ? metadata.shipsite_tier_id : "";
  if (!tier) return { received: true };
  await ensureRelayEventsTable(env.DB);
  const inserted = await env.DB.prepare(
    "INSERT OR IGNORE INTO shipsite_relay_events (event_id, event_type, processed_at_ms) VALUES (?, ?, ?)"
  ).bind(event.id, event.type, Date.now()).run();
  if (!inserted || !(inserted.meta?.changes > 0)) return { received: true, duplicate: true };
  // No tier in the approved pricing contract matches: reject the grant.
  return { received: true, granted: false, reason: "unknown_plan" };
}

function hexToBytes(hex) {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function verifyStripeSignature(rawBody, header, secret, toleranceSec = 300) {
  if (typeof header !== "string" || !header || typeof secret !== "string" || !secret) return false;
  const parts = {};
  for (const piece of header.split(",")) {
    const eq = piece.indexOf("=");
    if (eq < 0) continue;
    parts[piece.slice(0, eq).trim()] = piece.slice(eq + 1).trim();
  }
  const timestamp = parts.t;
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSec) return false;
  const signatures = String(parts.v1 ?? "").split(" ").filter(Boolean);
  if (!signatures.length) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const payload = new TextEncoder().encode(`${timestamp}.${rawBody}`);
  for (const hex of signatures) {
    const bytes = hexToBytes(hex);
    if (bytes && await crypto.subtle.verify("HMAC", key, bytes, payload)) return true;
  }
  return false;
}

export async function handleStripeWebhook(request, env) {
  if (request.method !== "POST") return apiJson(405, { error: "method_not_allowed" });
  if (!env.STRIPE_WEBHOOK_SECRET) return apiJson(503, { error: "webhook_secret_missing" });
  const raw = await request.text();
  const verified = await verifyStripeSignature(raw, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET);
  if (!verified) return apiJson(400, { error: "invalid_signature" });
  let event;
  try { event = JSON.parse(raw); } catch { return apiJson(400, { error: "invalid_payload" }); }
  try {
    const result = await fulfillStripeEvent(event, env);
    return apiJson(200, result?.received ? { received: true } : { received: true });
  } catch {
    return apiJson(500, { error: "fulfillment_failed" });
  }
}

// The approved pricing contract has no paid tiers and sales are paused, so
// plan reporting stays a closed, free catalogue.
export function handlePayPlan(env) {
  return apiJson(200, {
    project: env.SHIPSITE_PROJECT_ID,
    salesPaused: true,
    checkoutEnabled: false,
    tiers: [],
  });
}

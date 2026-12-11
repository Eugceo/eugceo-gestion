import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Connexion OAuth entre l'app et Qonto.
// POST (depuis l'app, session déverrouillée) : { action: "debut" | "etat" | "deconnecter" }
// GET (retour de Qonto) : ?code=…&state=…  -> enregistre les jetons puis revient à l'app.
const APP = "https://gestion.eugceo.fr/";
const REDIRECT = "https://tlqllrtgyluglkoxhiqx.supabase.co/functions/v1/qonto-oauth";
const SCOPES = "offline_access webhook organization.read attachment.read attachment.write cash_flow_category.read supplier_invoice.read payment_link.read payment_link.write";
const ORIGINS = ["https://gestion.eugceo.fr", "https://eugceo.github.io"];
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
const retour = (q: string) => new Response(null, { status: 302, headers: { Location: APP + "?qonto=" + q } });

// --- connexion Qonto : OAuth (prioritaire) ou ancienne clé API, renvoie l'en-tête Authorization ---
async function qontoAuth(admin: any): Promise<{ h: string; oauth: boolean } | null> {
  const { data } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  const d: any = data?.data;
  if (d?.access_token || d?.refresh_token) {
    if (d.access_token && d.expires_at && Date.parse(d.expires_at) - Date.now() > 60000) return { h: `Bearer ${d.access_token}`, oauth: true };
    if (d.refresh_token) {
      const r = await fetch("https://oauth.qonto.com/oauth2/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: d.refresh_token, client_id: (Deno.env.get("QONTO_CLIENT_ID") || "").trim(), client_secret: (Deno.env.get("QONTO_CLIENT_SECRET") || "").trim() }),
      });
      if (r.ok) {
        const j = await r.json();
        const nd = { ...d, access_token: j.access_token, refresh_token: j.refresh_token || d.refresh_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), majLe: new Date().toISOString() };
        await admin.from("integrations").upsert({ id: "qonto", data: nd, updated_at: new Date().toISOString() });
        return { h: `Bearer ${j.access_token}`, oauth: true };
      }
      console.error("refresh", r.status, (await r.text()).slice(0, 200));
    }
  }
  const login = (Deno.env.get("QONTO_LOGIN") || "").trim(), secret = (Deno.env.get("QONTO_SECRET_KEY") || "").trim();
  if (login && secret) return { h: `${login}:${secret}`, oauth: false };
  return null;
}

async function abonner(admin: any, d: any) {
  const A = await qontoAuth(admin);
  if (!A || !A.oauth) return null;
  const CB = "https://tlqllrtgyluglkoxhiqx.supabase.co/functions/v1/qonto-webhook";
  const H = { Authorization: A.h, "Content-Type": "application/json", Accept: "application/json" };
  // on remplace un éventuel ancien abonnement (son secret n'est plus connu)
  try {
    const l = await fetch("https://thirdparty.qonto.com/v2/webhook_subscriptions", { headers: H });
    if (l.ok) { const j = await l.json(); for (const w of j.webhook_subscriptions || j.data || []) if (w.callback_url === CB) await fetch(`https://thirdparty.qonto.com/v2/webhook_subscriptions/${w.id}`, { method: "DELETE", headers: H }); }
  } catch { /* rien */ }
  const secret = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const r = await fetch("https://thirdparty.qonto.com/v2/webhook_subscriptions", { method: "POST", headers: H, body: JSON.stringify({ callback_url: CB, types: ["v1/payment-links"], secret }) });
  const txt = await r.text();
  if (!r.ok) { console.error("abonnement", r.status, txt.slice(0, 300)); return null; }
  let j: any = {}; try { j = JSON.parse(txt); } catch { /* rien */ }
  const w = j.webhook_subscription || j;
  const { data: cur } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  await admin.from("integrations").upsert({ id: "qonto", updated_at: new Date().toISOString(), data: { ...(cur?.data || d), webhook: { id: w.id || "", secret: w.secret || secret, le: new Date().toISOString() } } });
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const cid = (Deno.env.get("QONTO_CLIENT_ID") || "").trim(), csec = (Deno.env.get("QONTO_CLIENT_SECRET") || "").trim();
  const { data: row } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  const d: any = row?.data || {};

  // ---- retour de Qonto après l'accord
  if (req.method === "GET") {
    const u = new URL(req.url);
    const code = u.searchParams.get("code") || "", state = u.searchParams.get("state") || "";
    if (u.searchParams.get("error")) return retour("refuse");
    if (!code || !state || state !== d.state || !d.stateLe || Date.now() - Date.parse(d.stateLe) > 15 * 60000) return retour("expire");
    const r = await fetch("https://oauth.qonto.com/oauth2/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: cid, client_secret: csec }),
    });
    if (!r.ok) { console.error("token", r.status, (await r.text()).slice(0, 300)); return retour("echec"); }
    const j = await r.json();
    await admin.from("integrations").upsert({ id: "qonto", updated_at: new Date().toISOString(), data: {
      access_token: j.access_token, refresh_token: j.refresh_token || "", scope: j.scope || SCOPES,
      expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), connecteLe: new Date().toISOString(), state: null, stateLe: null,
    } });
    return retour("ok");
  }

  // ---- actions depuis l'app
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error: e1 } = await user.rpc("deverrouille");
  if (e1 || ok !== true) return json(req, { error: "verrouille" }, 403);
  let b: any = {};
  try { b = await req.json(); } catch { /* vide */ }
  if (b.action === "etat" && d.refresh_token && !d.webhook) { await abonner(admin, d); const { data: r2 } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle(); Object.assign(d, r2?.data || {}); }
  if (b.action === "etat") return json(req, { configure: !!(cid && csec), connecte: !!d.refresh_token, webhook: !!d.webhook, depuis: d.connecteLe || null, scope: d.scope || "", cleApi: !!(Deno.env.get("QONTO_LOGIN") && Deno.env.get("QONTO_SECRET_KEY")) });
  if (b.action === "deconnecter") { await admin.from("integrations").delete().eq("id", "qonto"); return json(req, { ok: true }); }
  if (b.action === "debut") {
    if (!cid || !csec) return json(req, { error: "non_configure", manque: [!cid ? "QONTO_CLIENT_ID" : "", !csec ? "QONTO_CLIENT_SECRET" : ""].filter(Boolean), noms: Object.keys(Deno.env.toObject()).filter((k) => /qonto/i.test(k)) });
    const state = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    await admin.from("integrations").upsert({ id: "qonto", updated_at: new Date().toISOString(), data: { ...d, state, stateLe: new Date().toISOString() } });
    const q = new URLSearchParams({ client_id: cid, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES, state });
    return json(req, { url: "https://oauth.qonto.com/oauth2/auth?" + q.toString() });
  }
  return json(req, { error: "action" }, 400);
});

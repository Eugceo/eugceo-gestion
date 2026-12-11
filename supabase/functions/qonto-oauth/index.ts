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
  if (b.action === "etat") return json(req, { configure: !!(cid && csec), connecte: !!d.refresh_token, depuis: d.connecteLe || null, scope: d.scope || "", cleApi: !!(Deno.env.get("QONTO_LOGIN") && Deno.env.get("QONTO_SECRET_KEY")) });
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

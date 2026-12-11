import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Crée un lien de paiement Qonto (pay.qonto.com). Pour l'instant : uniquement l'essai à 1 €.
const ORIGINS = ["https://gestion.eugceo.fr", "https://eugceo.github.io"];
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error: e1 } = await user.rpc("deverrouille");
  if (e1 || ok !== true) return json(req, { error: "verrouille" }, 403);
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const A = await qontoAuth(admin);
  if (!A) return json(req, { error: "non_configure" });
  if (!A.oauth) return json(req, { error: "refuse", status: 401, detail: "connexion Qonto (OAuth) pas encore faite" });

  const corps = {
    payment_link: {
      potential_payment_methods: ["credit_card", "apple_pay"],
      reusable: false,
      items: [{ title: "Essai EUGCEO (ne pas payer)", quantity: 1, unit_price: { value: "1.00", currency: "EUR" }, vat_rate: "0", type: "good" }],
    },
  };
  const r = await fetch("https://thirdparty.qonto.com/v2/payment_links", {
    method: "POST",
    headers: { Authorization: A.h, "Content-Type": "application/json", Accept: "application/json", "X-Qonto-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(corps),
  });
  const txt = await r.text();
  let j: any = null;
  try { j = JSON.parse(txt); } catch { /* texte */ }
  if (r.ok && j?.payment_link?.url) return json(req, { ok: true, url: j.payment_link.url, id: j.payment_link.id, expire: j.payment_link.expiration_date });
  console.error("qonto", r.status, txt.slice(0, 500));
  const detail = (j?.errors || []).map((e: any) => [e.code, e.detail || e.title].filter(Boolean).join(" : ")).join(" · ") || j?.message || "";
  return json(req, { error: r.status === 401 || r.status === 403 ? "refuse" : "echec", status: r.status, detail: String(detail).slice(0, 300) });
});

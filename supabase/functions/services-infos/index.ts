import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Infos utiles des services (lecture seule) pour la page « Services » de l'app.
// Réservé à une session déverrouillée. Aucune clé n'est renvoyée à l'app.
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
async function essai<T>(f: () => Promise<T>): Promise<T | { erreur: string }> {
  try { return await f(); } catch (e) { console.error(String(e)); return { erreur: "indisponible" }; }
}

async function stripe() {
  const k = (Deno.env.get("STRIPE_SECRET_KEY") || "").trim();
  if (!k) return { erreur: "non_configure" };
  const H = { Authorization: `Bearer ${k}` };
  const g = async (p: string) => { const r = await fetch("https://api.stripe.com/v1/" + p, { headers: H }); if (!r.ok) throw new Error("stripe " + r.status); return r.json(); };
  const [bal, ch, po] = await Promise.all([g("balance"), g("charges?limit=6"), g("payouts?limit=3")]);
  const s = (l: any[]) => Math.round((l || []).filter((x) => x.currency === "eur").reduce((t, x) => t + x.amount, 0)) / 100;
  return {
    mode: k.startsWith("sk_live") || k.startsWith("rk_live") ? "réel" : "test",
    disponible: s(bal.available), enAttente: s(bal.pending),
    paiements: (ch.data || []).map((c: any) => ({ le: new Date(c.created * 1000).toISOString(), montant: c.amount / 100, frais: null, client: c.billing_details?.name || c.receipt_email || "", ok: c.paid && !c.refunded, statut: c.refunded ? "remboursé" : c.status === "succeeded" ? "payé" : c.status === "failed" ? "échoué" : c.status, description: c.description || "" })),
    virements: (po.data || []).map((p: any) => ({ le: new Date(p.arrival_date * 1000).toISOString(), montant: p.amount / 100, statut: { paid: "arrivé", pending: "en cours", in_transit: "en route", failed: "échoué", canceled: "annulé" }[p.status as string] || p.status })),
  };
}
async function github() {
  const out: any[] = [];
  for (const r of ["eugceo-gestion", "eugceo-site"]) {
    const res = await fetch(`https://api.github.com/repos/Eugceo/${r}/commits?per_page=1`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "eugceo-gestion" } });
    if (!res.ok) { out.push({ depot: r, erreur: "indisponible" }); continue; }
    const c = (await res.json())[0];
    out.push({ depot: r, le: c?.commit?.committer?.date || "", message: String(c?.commit?.message || "").split("\n")[0].slice(0, 140) });
  }
  return { depots: out };
}
async function resend() {
  const k = (Deno.env.get("RESEND_API_KEY") || "").trim();
  if (!k) return { erreur: "non_configure" };
  const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${k}` } });
  if (r.status === 401 || r.status === 403) return { erreur: "cle_limitee" };
  if (!r.ok) return { erreur: "indisponible" };
  const j = await r.json();
  return { domaines: (j.data || []).map((d: any) => ({ nom: d.name, statut: d.status })) };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error } = await user.rpc("deverrouille");
  if (error || ok !== true) return json(req, { error: "verrouille" }, 403);
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const supabase = essai(async () => {
    const { data, error } = await admin.rpc("infos_stockage");
    if (error) throw error;
    return data;
  });
  const [st, gh, su, rs] = await Promise.all([essai(stripe), essai(github), supabase, essai(resend)]);
  return json(req, { stripe: st, github: gh, supabase: su, resend: rs, le: new Date().toISOString() });
});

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error: e1 } = await user.rpc("deverrouille");
  if (e1 || ok !== true) return json(req, { error: "verrouille" }, 403);
  const login = (Deno.env.get("QONTO_LOGIN") || "").trim(), secret = (Deno.env.get("QONTO_SECRET_KEY") || "").trim();
  if (!login || !secret) return json(req, { error: "non_configure" });

  const corps = {
    payment_link: {
      potential_payment_methods: ["credit_card", "apple_pay"],
      reusable: false,
      items: [{ title: "Essai EUGCEO (ne pas payer)", quantity: 1, unit_price: { value: "1.00", currency: "EUR" }, vat_rate: "0", type: "good" }],
    },
  };
  const r = await fetch("https://thirdparty.qonto.com/v2/payment_links", {
    method: "POST",
    headers: { Authorization: `${login}:${secret}`, "Content-Type": "application/json", Accept: "application/json", "X-Qonto-Idempotency-Key": crypto.randomUUID() },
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

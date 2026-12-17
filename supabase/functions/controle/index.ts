import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Contrôle de nuit : données (fonction SQL controle_donnees), Qonto, Stripe, sites et robot client.
// Appelé chaque nuit par la base, ou par un membre avec le bouton « Lancer le contrôle ».
// Ne corrige rien : range le résultat dans reglages/controle et prévient seulement s'il y a du nouveau.
const ORIGINS = ["https://gestion.eugceo.fr", "https://eugceo.github.io"];
const cors = (req: Request) => ({
  "Access-Control-Allow-Origin": ORIGINS.includes(req.headers.get("origin") || "") ? req.headers.get("origin")! : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-notif-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (req: Request, b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });
type P = { cle: string; niveau: "grave" | "moyen"; titre: string; detail: string };
const lire = (u: string, o: RequestInit = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(15000) });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: push } = await admin.from("integrations").select("data").eq("id", "push").maybeSingle();
  const hook = String(push?.data?.hookSecret || "");
  const nuit = !!hook && req.headers.get("x-notif-secret") === hook;
  if (!nuit) {
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: m } = await user.rpc("est_membre");
    if (m !== true) return json(req, { error: "interdit" }, 403);
  }
  const L: P[] = [];
  const faits: string[] = [];
  const pb = (cle: string, niveau: P["niveau"], titre: string, detail: string) => L.push({ cle, niveau, titre, detail });

  const { data: D, error } = await admin.rpc("controle_donnees");
  if (error) pb("donnees", "grave", "Le contrôle des données n'a pas pu se faire", error.message.slice(0, 160));
  else { L.push(...(D as P[])); faits.push("Données"); }

  // Qonto : on demande à la fonction des paiements de renouveler l'accès, puis on s'en sert
  try {
    const { data: q0 } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
    if (!q0?.data?.refresh_token) pb("qonto", "grave", "Qonto n'est plus connecté", "Réglages › Services et raccourcis › Connecter Qonto");
    else {
      await lire(`${url}/functions/v1/qonto-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "x-notif-secret": hook }, body: JSON.stringify({ tache: true }) });
      const { data: q1 } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
      const r = await lire("https://thirdparty.qonto.com/v2/payment_links?per_page=1", { headers: { Authorization: `Bearer ${q1?.data?.access_token}`, Accept: "application/json" } });
      if (r.status === 401 || r.status === 403) pb("qonto", "grave", "Qonto refuse la connexion", "Réglages › Services et raccourcis › Connecter Qonto");
      else if (!r.ok) pb("qonto-panne", "moyen", "Qonto ne répond pas correctement", "Code " + r.status);
      faits.push("Qonto");
    }
  } catch (e) { pb("qonto-panne", "moyen", "Qonto ne répond pas", String(e).slice(0, 100)); }

  try {
    const k = Deno.env.get("STRIPE_SECRET_KEY");
    const r = await lire("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${k}` } });
    if (r.status === 401) pb("stripe", "grave", "Stripe refuse la connexion", "La clé Stripe n'est plus valable");
    faits.push("Stripe");
  } catch (e) { pb("stripe-panne", "moyen", "Stripe ne répond pas", String(e).slice(0, 100)); }

  for (const [nom, u, re] of [["Site", "https://eugceo.fr/", /src="(app\.js[^"]*)"/], ["App de gestion", "https://gestion.eugceo.fr/", /src="(js\/noyau\.js[^"]*)"/]] as const) {
    try {
      const r = await lire(u); const h = await r.text(); const m = h.match(re);
      const s = m ? await lire(new URL(m[1], u).href) : null; await s?.body?.cancel();
      if (!r.ok || !s?.ok) pb("page-" + u, "grave", `${nom} inaccessible`, `${u} · code ${r.ok ? s?.status ?? "page incomplète" : r.status}`);
      faits.push(nom);
    } catch (e) { pb("page-" + u, "grave", `${nom} inaccessible`, String(e).slice(0, 100)); }
  }

  // robots (GitHub) : dernier passage de chacun
  for (const [depot, nom, quoi] of [["eugceo-site", "Robot client", "sur le site"], ["eugceo-gestion", "Robot de l'app", "dans l'app"]]) {
    try {
      const r = await lire(`https://api.github.com/repos/Eugceo/${depot}/actions/workflows/robot.yml/runs?branch=main&status=completed&per_page=5`, { headers: { "User-Agent": "eugceo-controle", Accept: "application/vnd.github+json" } });
      if (!r.ok) continue;
      // un passage annulé (remplacé par un plus récent) ne compte pas
      const w = ((await r.json())?.workflow_runs || []).find((x: { conclusion: string }) => x.conclusion !== "cancelled");
      if (!w) continue;
      if (w.conclusion !== "success") pb("robot-" + w.id, "grave", `${nom} : un problème trouvé ${quoi}`, String(w.html_url));
      else if (Date.now() - Date.parse(w.created_at) > 4 * 864e5) pb("robot-arret-" + depot, "moyen", `${nom} : il ne passe plus`, "Dernier passage : " + String(w.created_at).slice(0, 10));
      faits.push(nom);
    } catch { /* GitHub injoignable : sans gravité */ }
  }

  // on prévient pour ce qui est nouveau, et on rappelle au bout de 7 jours ce qui dure
  const { data: av } = await admin.from("reglages").select("data").eq("id", "controle").maybeSingle();
  const vus: Record<string, string> = av?.data?.vus || {};
  const now = new Date().toISOString();
  const neufs = L.filter((p) => !vus[p.cle] || Date.now() - Date.parse(vus[p.cle]) > 7 * 864e5);
  const suite: Record<string, string> = {};
  for (const p of L) suite[p.cle] = nuit && neufs.includes(p) ? now : vus[p.cle] || (nuit ? now : "");
  for (const k of Object.keys(suite)) if (!suite[k]) delete suite[k];
  await admin.from("reglages").upsert({ id: "controle", data: { le: now, problemes: L, faits, vus: suite }, updated_at: now });
  if (nuit && neufs.length) {
    await admin.from("demandes").insert({ id: crypto.randomUUID(), data: { type: "controle", nom: neufs.length === 1 ? "1 point à voir" : neufs.length + " points à voir", statut: "Nouvelle", envoyeLe: now, email: "", telephone: "",
      message: neufs.map((p) => `${p.titre} : ${p.detail}`).join("\n") } });
  }
  return json(req, { ok: true, problemes: L, faits });
});

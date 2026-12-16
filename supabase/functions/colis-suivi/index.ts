import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Suivi automatique des colis La Poste (Colissimo, Lettre suivie, Chronopost) par l'API Suivi v2.
// Appelée toutes les 3 heures (cron, avec le secret) ou depuis l'app par un membre (« Actualiser »).
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const SUIVIS = ["Colissimo", "Lettre suivie (La Poste)", "Chronopost", ""];
const FINIS = ["Livrée", "Retirée en main propre"];

// code de l'événement La Poste → statut court affiché dans l'app
function statutDe(code: string): { s: string; alerte: boolean; livre: boolean } {
  const c = String(code || "").toUpperCase();
  if (c === "DI1" || c === "DI2") return { s: c === "DI2" ? "Revenu chez nous" : "Livré", alerte: c === "DI2", livre: c === "DI1" };
  if (c === "AG1") return { s: "En attente de retrait", alerte: true, livre: false };
  if (c === "RE1") return { s: "Retour à l'expéditeur", alerte: true, livre: false };
  if (c === "DO3" || c === "ND1" || c === "PB1") return { s: "Problème", alerte: true, livre: false };
  if (c === "DO1" || c === "DO2") return { s: "En douane", alerte: false, livre: false };
  if (c === "MD2") return { s: "En livraison", alerte: false, livre: false };
  if (c === "DR1") return { s: "Étiquette créée", alerte: false, livre: false };
  return { s: "En cours", alerte: false, livre: false };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return rep({ error: "methode" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // accès : le cron (secret partagé) ou un membre connecté
  const { data: hook } = await admin.from("integrations").select("data").eq("id", "push").maybeSingle();
  const secret = (hook?.data as any)?.hookSecret || "";
  const viaCron = !!secret && req.headers.get("x-colis-secret") === secret;
  if (!viaCron) {
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
    const { data: ok } = await user.rpc("est_membre");
    if (ok !== true) return rep({ error: "interdit" }, 403);
  }
  const key = (Deno.env.get("LAPOSTE_OKAPI_KEY") || "").trim();
  if (!key) return rep({ error: "non_configure" });
  const { data: rows } = await admin.from("ventes").select("id,data").neq("data->>numeroSuivi", "").not("data->>numeroSuivi", "is", null).limit(400);
  const depuis = Date.now() - 75 * 86400e3;
  const enCours = (rows || []).filter((r: any) => {
    const v = r.data || {};
    if (!v.numeroSuivi || FINIS.includes(v.etape) || v.colisFinal) return false;
    if (!SUIVIS.includes(v.transporteur || "")) return false;
    const d = Date.parse(v.expedieLe || v.date || "");
    return !isFinite(d) || d > depuis;
  });
  // un appel par numéro de suivi (plusieurs ventes peuvent partager le même colis)
  const parNum = new Map<string, any[]>();
  for (const r of enCours) { const k = String(r.data.numeroSuivi).replace(/\s/g, "").toUpperCase(); if (!parNum.has(k)) parNum.set(k, []); parNum.get(k)!.push(r); }
  let lus = 0, changes = 0;
  const erreurs: string[] = [];
  for (const [num, liste] of parNum) {
    const r = await fetch(`https://api.laposte.fr/suivi/v2/idships/${encodeURIComponent(num)}?lang=fr_FR`, { headers: { "X-Okapi-Key": key, Accept: "application/json" } });
    if (!r.ok) { if (erreurs.length < 5) erreurs.push(`${num.slice(-4)}:${r.status}`); if (r.status === 401 || r.status === 403) break; continue; }
    lus++;
    const j = await r.json().catch(() => ({}));
    const sh = j?.shipment || {};
    const evs = (Array.isArray(sh.event) ? sh.event : []).slice().sort((a: any, b: any) => String(b.date || "").localeCompare(String(a.date || "")));
    const dernier = evs[0];
    if (!dernier) continue;
    const st = statutDe(dernier.code);
    const now = new Date().toISOString();
    for (const row of liste) {
      const v = row.data;
      if (v.colisCode === dernier.code && v.colisDate === dernier.date) continue;
      const up: any = {
        colisStatut: st.s, colisCode: dernier.code, colisDate: dernier.date, colisLibelle: String(dernier.label || "").slice(0, 200), colisMajLe: now,
        colisFinal: !!sh.isFinal, colisNotif: st.alerte || st.livre,
      };
      if (st.livre && !FINIS.includes(v.etape)) { up.etape = "Livrée"; up.livreLe = v.livreLe || dernier.date || now; }
      await admin.from("ventes").update({ data: { ...v, ...up }, updated_at: now }).eq("id", row.id);
      changes++;
    }
  }
  return rep({ ok: true, colis: parNum.size, lus, changes, ...(erreurs.length ? { erreurs } : {}) });
});

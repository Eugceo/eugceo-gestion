import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import * as XLSX from "npm:xlsx@0.18.5";

// Sauvegarde complète envoyée par e-mail (contact@eugceo.fr) : un fichier Excel lisible + un fichier de données complet.
// Appel mensuel automatique (en-tête x-sauvegarde-secret) ou bouton dans l'app (membre connecté).
const ORIGINS = ["https://gestion.eugceo.fr", "https://eugceo.github.io"];
const cors = (req: Request) => ({
  "Access-Control-Allow-Origin": ORIGINS.includes(req.headers.get("origin") || "") ? req.headers.get("origin")! : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-sauvegarde-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (req: Request, b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });
const TABLES = ["ventes", "devis", "produits", "achats", "depenses", "financement", "abonnements", "banque", "stripe", "paiements", "demandes", "codes_promo", "matieres", "mouvements", "visuels", "site_contenu", "reglages", "suppressions"];
const NOMS: Record<string, string> = { ventes: "Ventes", devis: "Devis", produits: "Stock", achats: "Achats", depenses: "Dépenses", financement: "Apports et emprunts", abonnements: "Abonnements", banque: "Banque", stripe: "Stripe", paiements: "Paiements en ligne", demandes: "Demandes", codes_promo: "Ambassadrices", matieres: "Matières", mouvements: "Corrections de stock", visuels: "Visuels", site_contenu: "Site", reglages: "Réglages", suppressions: "Suppressions" };
const b64 = (u8: Uint8Array) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const plat = (v: unknown) => v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v).slice(0, 32000) : v;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const sec = req.headers.get("x-sauvegarde-secret");
  if (sec) {
    const { data } = await admin.from("integrations").select("data").eq("id", "push").maybeSingle();
    if (!data?.data?.hookSecret || sec !== data.data.hookSecret) return json(req, { error: "interdit" }, 403);
  } else {
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: membre } = await user.rpc("est_membre");
    if (membre !== true) return json(req, { error: "interdit" }, 403);
  }
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json(req, { error: "non_configure" });

  const tout: Record<string, any[]> = {};
  const wb = XLSX.utils.book_new();
  for (const t of TABLES) {
    const rows: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from(t).select("*").range(from, from + 999);
      if (error) { console.error(t, error.message); break; }
      rows.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    tout[t] = rows;
    const lignes = rows.map((r) => { const o: any = { id: r.id }; const d = r.data && typeof r.data === "object" ? r.data : r; for (const [k, v] of Object.entries(d)) if (k !== "id") o[k] = plat(v); return o; });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lignes.length ? lignes : [{ "(vide)": "" }]), (NOMS[t] || t).slice(0, 31));
  }
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  const xlsx = new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
  const donnees = new TextEncoder().encode(JSON.stringify({ app: "EUGCEO gestion", le: new Date().toISOString(), tables: tout }));
  const nb = Object.values(tout).reduce((s, r) => s + r.length, 0);
  const texte = `Sauvegarde du ${jour.split("-").reverse().join("/")} : ${nb} éléments (ventes, devis, stock, dépenses, banque…).\n\n- EUGCEO-sauvegarde-${jour}.xlsx : à ouvrir dans Excel ou Numbers pour consulter.\n- EUGCEO-donnees-${jour}.json : copie complète, pour tout restaurer si besoin.\n\nGardez cet e-mail : c'est votre copie de sécurité de l'app de gestion.`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "EUGCEO <contact@eugceo.fr>", to: ["contact@eugceo.fr"], subject: `Sauvegarde de l'app EUGCEO · ${jour.split("-").reverse().join("/")}`, text: texte,
      attachments: [{ filename: `EUGCEO-sauvegarde-${jour}.xlsx`, content: b64(xlsx) }, { filename: `EUGCEO-donnees-${jour}.json`, content: b64(donnees) }],
    }),
  });
  if (!r.ok) { console.error("resend", r.status, (await r.text()).slice(0, 300)); return json(req, { error: "envoi_refuse" }, 502); }
  await admin.from("reglages").upsert({ id: "sauvegarde", data: { derniereLe: new Date().toISOString(), elements: nb } });
  return json(req, { envoye: true, elements: nb, taille: xlsx.length + donnees.length });
});

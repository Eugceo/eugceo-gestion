import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { qontoAuth } from "./qonto-auth.ts";

// Réservation d'un rendez-vous sur le site : vérifie le créneau, enregistre le rendez-vous « en attente d'acompte »
// (créneau retenu 30 minutes) et crée le lien de paiement Qonto de l'acompte.
const ORIGINS = ["https://eugceo.fr", "https://www.eugceo.fr", "https://eugceo.github.io"];
const SITE = "https://eugceo.fr";
const AMBIANCES = ["Rendez-vous silencieux", "Rendez-vous en musique", "Un petit Papotin"];
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
}
const json = (req: Request, b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });
const num = (v: unknown) => { const x = Number(String(v ?? "").replace(",", ".")); return isFinite(x) ? x : 0; };
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const mn = (h: string) => { const [a, c] = String(h).split(":"); return Number(a) * 60 + Number(c || 0); };
const paris = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));

async function qontoLien(admin: any, titre: string, montant: number): Promise<{ id: string; url: string } | null> {
  const { data } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  if (!data?.data?.refresh_token) return null;
  const A = await qontoAuth(admin);
  if (!A || !A.oauth) return null;
  const r = await fetch("https://thirdparty.qonto.com/v2/payment_links", {
    method: "POST",
    headers: { Authorization: A.h, "Content-Type": "application/json", Accept: "application/json", "X-Qonto-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ payment_link: { potential_payment_methods: ["credit_card", "apple_pay"], reusable: false,
      items: [{ title: titre.slice(0, 120), quantity: 1, unit_price: { value: montant.toFixed(2), currency: "EUR" }, vat_rate: "0", type: "good" }] } }),
  });
  if (!r.ok) { console.error("qonto lien", r.status, (await r.text()).slice(0, 300)); return null; }
  const pl = (await r.json())?.payment_link;
  return pl?.url ? { id: pl.id, url: pl.url } : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    const R0: any = b?.rdv || {};
    const s = (x: unknown, m: number) => String(x ?? "").trim().slice(0, m);
    const nom = s(R0.nom, 120), tel = s(R0.telephone, 30), email = s(R0.email, 160), date = s(R0.date, 10), heure = s(R0.heure, 5), message = s(R0.message, 1000);
    const ambiance = AMBIANCES.includes(R0.ambiance) ? R0.ambiance : "";
    if (nom.length < 2 || tel.replace(/\D/g, "").length < 9 || (email && !EMAIL.test(email)) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure) || !ambiance) return json(req, { error: "invalide" }, 400);
    const { data: sc } = await admin.from("site_contenu").select("data").eq("id", "rdv").maybeSingle();
    const C: any = sc?.data || {};
    if (C.actif === false) return json(req, { error: "indisponible" }, 409);
    const Pr = (Array.isArray(C.prestations) ? C.prestations : []).find((x: any) => x && x.nom === R0.prestation);
    if (!Pr) return json(req, { error: "invalide" }, 400);
    const { data: tarifs } = await admin.rpc("rdv_tarifs");
    const prix = num((tarifs || {})[Pr.nom]);
    if (!(prix > 0)) return json(req, { error: "sans_prix" });
    const duree = num(Pr.duree) || 60, bloc = num(Pr.bloc) || duree;
    const domicile = R0.lieu === "domicile";
    let frais = 0, km = 0;
    if (domicile) {
      if (C.domicile === false) return json(req, { error: "invalide" }, 400);
      const K: any = { tranche: 5, prix: 3, allerRetour: false, max: 0, ...(C.km || {}) };
      km = Math.round(num(R0.km));
      if (!(km >= 1 && km <= 2000) || s(R0.adresse, 200).length < 6) return json(req, { error: "invalide" }, 400);
      if (num(K.max) > 0 && km > num(K.max)) return json(req, { error: "indisponible" }, 409);
      frais = num(K.forfait) > 0 ? num(K.forfait) : Math.ceil((K.allerRetour ? km * 2 : km) / (num(K.tranche) || 5)) * num(K.prix);
    }
    // créneau : jour ouvert, heure permise pour cette prestation, assez tôt, et libre
    if (`${date} ${heure}` < paris(Date.now() + num(C.delaiH) * 3600e3)) return json(req, { error: "indisponible" }, 409);
    if (date > paris(Date.now() + (num(C.horizonJ) || 45) * 864e5).slice(0, 10)) return json(req, { error: "indisponible" }, 409);
    const t = mn(heure), wd = new Date(date + "T12:00:00Z").getUTCDay() || 7;
    const plages = ((C.jours || {})[wd] || []) as string[][];
    const heures = Array.isArray(Pr.heures) ? Pr.heures.filter((h: string) => /^\d{2}:\d{2}$/.test(h)) : [];
    if (heures.length && !heures.includes(heure)) return json(req, { error: "indisponible" }, 409);
    if ((C.fermes || []).includes(date) || !plages.some((p) => p && p[0] && p[1] && mn(p[0]) <= t && t + bloc <= mn(p[1]))) return json(req, { error: "indisponible" }, 409);
    const { data: occ } = await admin.rpc("rdv_occupes");
    const marge = num(C.marge);
    if ((occ || []).some((o: any) => o.jour === date && t < mn(o.heure) + (num(o.duree) || 60) + marge && t + bloc + marge > mn(o.heure))) return json(req, { error: "indisponible" }, 409);
    const { data: rp } = await admin.from("reglages").select("data").eq("id", "prix").maybeSingle();
    const pct = num(rp?.data?.acomptePct) || 40;
    const acompte = Math.round((prix + frais) * pct) / 100;
    const id = crypto.randomUUID(), maint = new Date().toISOString();
    const D = { type: "rdv", origine: "site", nom, email, telephone: tel, message, ambiance, statut: "Nouvelle", envoyeLe: maint, page: "#/rendezvous",
      prestation: Pr.nom, duree, bloc, date, heure, lieu: domicile ? "domicile" : "cesson", rdvStatut: "Attente acompte", expireLe: new Date(Date.now() + 30 * 60e3).toISOString(),
      prixPrestation: prix, acomptePct: pct, acompteDu: acompte, ...(domicile ? { adresseCliente: s(R0.adresse, 200), kmEstime: km, fraisDeplacement: frais } : {}) };
    const { error: e1 } = await admin.from("demandes").insert({ id, data: D });
    if (e1) throw new Error("rdv " + e1.message);
    const ql = await qontoLien(admin, `Acompte · ${Pr.nom} · ${date.split("-").reverse().join("/")} à ${heure}`, acompte);
    if (!ql) { await admin.from("demandes").delete().eq("id", id); return json(req, { error: "paiement_indisponible" }, 503); }
    await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "rdv", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", rdvId: id, client: { nom, email, telephone: tel }, total: acompte, creeLe: maint, test: /^\s*\[test\]/i.test(nom) } });
    await admin.from("demandes").update({ data: { ...D, paiementId: "qonto_" + ql.id } }).eq("id", id);
    return json(req, { url: ql.url, suivi: "qonto_" + ql.id, acompte, site: SITE });
  } catch (e) {
    console.error("rdv-reserver", String((e as Error)?.message || e));
    return json(req, { error: "erreur" }, 500);
  }
});

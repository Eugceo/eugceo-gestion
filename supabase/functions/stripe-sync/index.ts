import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Lit Stripe (lecture seule) : solde, virements vers Qonto et, pour chaque virement,
// les paiements qu'il contient avec leurs frais exacts. Range tout dans la table « stripe ».
// Réservé à une session déverrouillée (espace protégé).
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
const r2 = (x: number) => Math.round(x * 100) / 100;
const jour = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 10);
// types d'opérations Stripe : paiements, et frais facturés à part (Radar, etc.)
const PAIE = ["charge", "payment"];
const FRAIS = ["stripe_fee", "tax_fee", "application_fee", "network_cost", "stripe_fx_fee"];
const DEPUIS = Math.floor(new Date("2026-10-01T00:00:00Z").getTime() / 1000);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ok, error: e1 } = await user.rpc("deverrouille");
  if (e1 || ok !== true) return json(req, { error: "verrouille" }, 403);
  const key = (Deno.env.get("STRIPE_SECRET_KEY") || "").trim();
  if (!key) return json(req, { error: "non_configure" });
  const g = async (p: string) => {
    const r = await fetch("https://api.stripe.com/v1/" + p, { headers: { Authorization: `Bearer ${key}` } });
    if (r.status === 401 || r.status === 403) throw new Error("cle");
    if (!r.ok) throw new Error("stripe " + r.status + " " + (await r.text()).slice(0, 200));
    return r.json();
  };
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    // solde
    const bal = await g("balance");
    const s = (l: any[]) => r2((l || []).filter((x) => x.currency === "eur").reduce((t, x) => t + x.amount, 0) / 100);
    const mode = key.startsWith("sk_live") || key.startsWith("rk_live") ? "réel" : "test";

    // virements déjà rangés et terminés : on ne les relit pas
    const { data: exist } = await admin.from("stripe").select("id,data");
    const old = new Map((exist || []).map((r: any) => [r.id, r.data]));

    // lien paiement Stripe -> vente / devis
    const { data: ventes } = await admin.from("ventes").select("id,data->>paiementId,data->>soldePaiementId,data->>numFacture,data->>client");
    const { data: devis } = await admin.from("devis").select("id,data->>numero,data->acomptePaye");
    const parSession = new Map<string, any>();
    for (const v of ventes || []) {
      const x: any = v;
      for (const sid of [x.paiementId, x.soldePaiementId]) if (sid) parSession.set(sid, { venteId: v.id, facture: x.numFacture || "", client: x.client || "" });
    }
    for (const d of devis || []) {
      const x: any = d;
      const sid = x.acomptePaye?.paiementId;
      if (sid && !parSession.has(sid)) parSession.set(sid, { devisId: d.id, devis: x.numero || "" });
    }

    // toutes les opérations Stripe depuis le début (pour les virements manuels)
    let tout: any[] | null = null;
    const toutes = async () => {
      if (tout) return tout;
      tout = [];
      let ap = "";
      for (let k = 0; k < 20; k++) {
        const bt = await g(`balance_transactions?limit=100&created[gte]=${DEPUIS}&expand[]=data.source${ap ? "&starting_after=" + ap : ""}`);
        tout.push(...(bt.data || []));
        if (!bt.has_more || !bt.data?.length) break;
        ap = bt.data[bt.data.length - 1].id;
      }
      tout = tout.filter((t) => t.type !== "payout" && t.type !== "payout_cancel" && t.type !== "payout_failure").sort((a, b) => a.created - b.created);
      return tout;
    };
    const ligne = async (t: any) => {
      const src: any = typeof t.source === "object" && t.source ? t.source : {};
      let session = "";
      const pi = typeof src.payment_intent === "string" ? src.payment_intent : src.payment_intent?.id;
      if (pi && (t.type === "charge" || t.type === "payment")) {
        try { const cs = await g(`checkout/sessions?payment_intent=${pi}&limit=1`); session = cs.data?.[0]?.id || ""; } catch { /* rien */ }
      }
      const lie = session ? parSession.get(session) || {} : {};
      return {
        id: t.id, type: t.type, le: jour(t.created), brut: r2(t.amount / 100), frais: r2(t.fee / 100), net: r2(t.net / 100),
        client: src.billing_details?.name || src.receipt_email || "", description: t.description || src.description || "",
        session, ...lie,
      };
    };

    // virements, du plus ancien au plus récent
    let after = "", lus = 0, nouveaux = 0;
    const pos: any[] = [];
    for (let page = 0; page < 10; page++) {
      const po = await g(`payouts?limit=100&created[gte]=${DEPUIS}${after ? "&starting_after=" + after : ""}`);
      pos.push(...(po.data || []));
      if (!po.has_more || !po.data?.length) break;
      after = po.data[po.data.length - 1].id;
    }
    pos.sort((a, b) => a.created - b.created);
    // opérations déjà attribuées à un virement manuel enregistré
    const pris = new Set<string>();
    for (const [, d] of old) for (const l of (d as any)?.lignes || []) if (l.id) pris.add(l.id);
    const rows: any[] = [];
    const stat: Record<string, string> = { paid: "arrivé", pending: "en cours", in_transit: "en route", failed: "échoué", canceled: "annulé" };
    for (const p of pos) {
      lus++;
      const o: any = old.get(p.id);
      if (o && o.lignes && ["paid", "failed", "canceled"].includes(o.statutStripe) && o.statutStripe === p.status) continue;
      if (!o) nouveaux++;
      if (o) for (const l of o.lignes || []) if (l.id) pris.delete(l.id);
      let bts: any[] = [];
      let approx = false;
      if (p.automatic) {
        let apres = "";
        for (let k = 0; k < 10; k++) {
          const bt = await g(`balance_transactions?payout=${p.id}&limit=100&expand[]=data.source${apres ? "&starting_after=" + apres : ""}`);
          bts.push(...(bt.data || []).filter((t: any) => t.type !== "payout"));
          if (!bt.has_more || !bt.data?.length) break;
          apres = bt.data[bt.data.length - 1].id;
        }
      } else {
        // virement manuel : Stripe ne donne pas le détail ; on retrouve les opérations dont le total net fait exactement le montant
        const cible = p.amount;
        const C = (await toutes()).filter((t) => !pris.has(t.id) && t.created <= p.created);
        let best: any[] | null = null;
        // d'abord les plus anciennes dans l'ordre (cas le plus courant : tout le solde est versé)
        let acc = 0; const seq: any[] = [];
        for (const t of C) { seq.push(t); acc += t.net; if (acc === cible) { best = seq.slice(); break; } if (acc > cible && t.net > 0) break; }
        if (!best) {
          const L = C.slice(-18);
          const rec = (i: number, s: number, pick: any[]) => {
            if (best) return;
            if (s === cible && pick.length) { best = pick.slice(); return; }
            for (let j = i; j < L.length; j++) { pick.push(L[j]); rec(j + 1, s + L[j].net, pick); pick.pop(); if (best) return; }
          };
          rec(0, 0, []);
        }
        if (best) bts = best; else approx = true;
      }
      for (const t of bts) pris.add(t.id);
      const lignes: any[] = [];
      for (const t of bts) lignes.push(await ligne(t));
      rows.push({ id: p.id, updated_at: new Date().toISOString(), data: {
        ...(o || {}), montant: r2(p.amount / 100), arrivee: jour(p.arrival_date), creeLe: jour(p.created), statutStripe: p.status, statut: stat[p.status] || p.status,
        manuel: !p.automatic, approx, lignes, brut: r2(lignes.filter((l) => PAIE.includes(l.type)).reduce((a, l) => a + l.brut, 0)), frais: r2(lignes.reduce((a, l) => a + l.frais + (FRAIS.includes(l.type) ? -l.net : 0), 0)),
      } });
    }
    if (rows.length) { const { error } = await admin.from("stripe").upsert(rows); if (error) { console.error(error.message); return json(req, { error: "enregistrement" }, 500); } }

    // paiements pas encore versés (en attente chez Stripe)
    const ch = await g(`charges?limit=20&created[gte]=${DEPUIS}`);
    const attente = (ch.data || []).filter((c: any) => c.paid && !c.refunded && c.balance_transaction && c.status === "succeeded").slice(0, 20)
      .map((c: any) => ({ le: jour(c.created), brut: r2(c.amount / 100), client: c.billing_details?.name || c.receipt_email || "", description: c.description || "" }));
    await admin.from("reglages").upsert({ id: "stripe", data: { mode, disponible: s(bal.available), enAttente: s(bal.pending), derniers: attente, majLe: new Date().toISOString() }, updated_at: new Date().toISOString() });
    return json(req, { ok: true, virements: lus, nouveaux, disponible: s(bal.available), enAttente: s(bal.pending) });
  } catch (e) {
    console.error(String(e));
    if (String(e).includes("cle")) return json(req, { error: "cle_refusee" });
    return json(req, { error: "stripe_indisponible" }, 502);
  }
});

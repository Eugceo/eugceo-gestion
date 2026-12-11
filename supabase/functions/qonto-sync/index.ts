import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Lit les opérations du compte Qonto (lecture seule) et les range dans la table « banque ».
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
const API = "https://thirdparty.qonto.com/v2";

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
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const user = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: ouvert, error: e1 } = await user.rpc("deverrouille");
  if (e1 || ouvert !== true) return json(req, { error: "verrouille" }, 403);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const A = await qontoAuth(admin);
  if (!A) return json(req, { error: "non_configure" });
  const H = { Authorization: A.h, Accept: "application/json" };
  let body: any = {};
  try { body = await req.json(); } catch { /* vide */ }

  // comptes et soldes
  const ro = await fetch(`${API}/organization`, { headers: H });
  if (ro.status === 401 || ro.status === 403) return json(req, { error: "cle_refusee" });
  if (!ro.ok) { console.error("org", ro.status, (await ro.text()).slice(0, 300)); return json(req, { error: "qonto_indisponible" }, 502); }
  const org = (await ro.json())?.organization || {};
  const comptes = (org.bank_accounts || []).filter((b: any) => b.status !== "closed").map((b: any) => ({
    id: b.id, nom: b.name || "Compte", iban4: String(b.iban || "").slice(-4), solde: Number(b.balance ?? 0), dispo: Number(b.authorized_balance ?? b.balance ?? 0), principal: !!b.main,
  }));

  // depuis quand relire : 10 jours avant la dernière synchro (pour les opérations qui changent), sinon début 2026
  const { data: reg } = await admin.from("reglages").select("data").eq("id", "banque").maybeSingle();
  const last = reg?.data?.majLe ? new Date(reg.data.majLe) : null;
  const from = body?.tout || !last ? "2026-01-01T00:00:00.000Z" : new Date(last.getTime() - 10 * 864e5).toISOString();

  const { data: exist } = await admin.from("banque").select("id,data");
  const old = new Map((exist || []).map((r: any) => [r.id, r.data]));
  let nb = 0, nouveaux = 0;
  const attente = new Set<string>();
  let attOk = true;
  for (const c of comptes) for (const mode of ["definitives", "attente"]) {
    let page = 1;
    while (page && page <= 100) {
      const q = mode === "definitives"
        ? new URLSearchParams({ bank_account_id: c.id, settled_at_from: from, per_page: "100", page: String(page), sort_by: "settled_at:desc" })
        : new URLSearchParams({ bank_account_id: c.id, "status[]": "pending", per_page: "100", page: String(page) });
      const rt = await fetch(`${API}/transactions?${q}`, { headers: H });
      if (!rt.ok) { console.error("tx", mode, rt.status, (await rt.text()).slice(0, 300)); if (mode === "attente") { attOk = false; break; } return json(req, { error: "qonto_indisponible" }, 502); }
      const j = await rt.json();
      const rows = (j.transactions || []).filter((t: any) => mode === "definitives" || t.status === "pending").map((t: any) => {
        const o: any = old.get(t.id) || {};
        if (mode === "attente") attente.add(t.id);
        if (!old.has(t.id)) nouveaux++;
        const m = Number(t.amount ?? 0) * (t.side === "debit" ? -1 : 1);
        return { id: t.id, updated_at: new Date().toISOString(), data: {
          ...o, date: String(t.settled_at || t.emitted_at || "").slice(0, 10), le: t.settled_at || t.emitted_at || "",
          montant: Math.round(m * 100) / 100, libelle: t.clean_counterparty_name || t.label || "", reference: t.reference || "", note: t.note || "",
          type: t.operation_type || "", compte: c.nom, compteId: c.id, numero: t.transaction_id || "",
          justif: Array.isArray(t.attachment_ids) && t.attachment_ids.length > 0, justifRequis: !!t.attachment_required,
          categorie: t.cashflow_category?.name || "", solde: t.settled_balance ?? null,
          enAttente: t.status === "pending",
        } };
      });
      if (rows.length) { const { error } = await admin.from("banque").upsert(rows); if (error) { console.error("upsert", error.message); return json(req, { error: "enregistrement" }, 500); } }
      nb += rows.length;
      page = j.meta?.next_page || 0;
    }
  }
  // opérations « en attente » qui ont disparu chez Qonto (paiement refusé ou annulé) : on les retire si elles ne sont associées à rien
  for (const [id, d] of old) {
    const x: any = d;
    if (attOk && x?.enAttente && !attente.has(id)) {
      const { data: cur } = await admin.from("banque").select("data").eq("id", id).maybeSingle();
      if (cur?.data?.enAttente && !cur.data.lien) await admin.from("banque").delete().eq("id", id);
    }
  }
  const solde = Math.round(comptes.reduce((s: number, c: any) => s + c.solde, 0) * 100) / 100;
  await admin.from("reglages").upsert({ id: "banque", data: { comptes, solde, majLe: new Date().toISOString() }, updated_at: new Date().toISOString() });
  return json(req, { ok: true, lues: nb, nouvelles: nouveaux, solde });
});

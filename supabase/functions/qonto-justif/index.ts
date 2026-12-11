import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Dépose un justificatif de l'app (stockage « justificatifs ») sur une opération Qonto.
// Deux façons d'appeler : { txId, paths } depuis Banque Qonto, ou { col, id } après l'enregistrement
// d'une dépense, d'un achat ou d'un apport (la fonction retrouve elle-même les opérations associées).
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
const COLS = ["depenses", "achats", "financement", "ventes", "abonnements"];
const okPath = (p: string) => /^[\w\-\/.]{3,200}$/.test(p) && !p.includes("..") && /\.(pdf|png|jpe?g)$/i.test(p);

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
  const { data: membre, error: e1 } = await user.rpc("est_membre");
  if (e1 || membre !== true) return json(req, { error: "interdit" }, 403);
  let b: any;
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const A = await qontoAuth(admin);
  if (!A) return json(req, { error: "non_configure" });

  // travaux : liste de [opération, chemins]
  const travaux: { id: string; data: any; paths: string[] }[] = [];
  if (b?.col) {
    const col = String(b.col), id = String(b.id || "");
    if (!COLS.includes(col) || !id) return json(req, { error: "invalide" }, 400);
    const { data: ops } = await admin.from("banque").select("id,data");
    for (const r of ops || []) {
      const li = r.data?.lien; if (!li) continue;
      const items = li.col === "multi" ? (li.items || []) : [li];
      if (!items.some((i: any) => i.col === col && i.id === id)) continue;
      const paths: string[] = [];
      for (const i of items) {
        if (!COLS.includes(i.col)) continue;
        const { data: x } = await admin.from(i.col).select("data").eq("id", i.id).maybeSingle();
        const d = x?.data || {};
        for (const p of [d.justificatif, ...(Array.isArray(d.pieces) ? d.pieces : [])]) if (typeof p === "string" && okPath(p) && !paths.includes(p)) paths.push(p);
      }
      const deja: string[] = Array.isArray(r.data?.justifEnvoyes) ? r.data.justifEnvoyes : [];
      if (r.data?.justif && !deja.length) continue; // déjà un justificatif posé dans Qonto
      const P = paths.filter((p) => !deja.includes(p));
      if (P.length) travaux.push({ id: r.id, data: r.data, paths: P.slice(0, 5) });
    }
    if (!travaux.length) return json(req, { ok: true, envoyes: 0 });
  } else {
    const txId = String(b?.txId || "");
    const paths: string[] = (Array.isArray(b?.paths) ? b.paths : [b?.path]).map((p: unknown) => String(p || "")).filter(Boolean).slice(0, 5);
    if (!/^[0-9a-f-]{20,40}$/i.test(txId) || !paths.length || paths.some((p) => !okPath(p))) return json(req, { error: "invalide" }, 400);
    const { data: row } = await admin.from("banque").select("data").eq("id", txId).maybeSingle();
    if (!row) return json(req, { error: "operation_inconnue" }, 404);
    travaux.push({ id: txId, data: row.data, paths });
  }

  let total = 0;
  for (const t of travaux) {
    const deja: string[] = Array.isArray(t.data?.justifEnvoyes) ? t.data.justifEnvoyes : [];
    const envoyes: string[] = [];
    for (const p of t.paths) {
      if (deja.includes(p)) continue;
      const { data: blob, error } = await admin.storage.from("justificatifs").download(p);
      if (error || !blob) { console.error("lecture", p, error?.message); return json(req, { error: "fichier_introuvable" }, 404); }
      const ext = (p.split(".").pop() || "").toLowerCase();
      const type = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg";
      const fd = new FormData();
      fd.append("file", new File([blob], `justificatif-${deja.length + envoyes.length + 1}.${ext === "jpeg" ? "jpg" : ext}`, { type }));
      const r = await fetch(`https://thirdparty.qonto.com/v2/transactions/${t.id}/attachments`, {
        method: "POST", headers: { Authorization: A.h, "X-Qonto-Idempotency-Key": await idem(t.id + ":" + p) }, body: fd,
      });
      if (r.status === 401 || r.status === 403) { console.error("qonto", r.status, (await r.text()).slice(0, 300)); return json(req, { error: "cle_refusee" }); }
      if (!r.ok) { console.error("qonto", r.status, (await r.text()).slice(0, 300)); return json(req, { error: "qonto_refuse" }, 502); }
      envoyes.push(p);
    }
    if (envoyes.length) {
      await admin.from("banque").update({ data: { ...t.data, justif: true, justifEnvoyes: [...deja, ...envoyes], justifEnvoyeLe: new Date().toISOString() }, updated_at: new Date().toISOString() }).eq("id", t.id);
      total += envoyes.length;
    }
  }
  return json(req, { ok: true, envoyes: total });
});

// clé d'idempotence stable (UUID dérivé du couple opération + fichier) : un même fichier n'est jamais déposé deux fois
async function idem(s: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

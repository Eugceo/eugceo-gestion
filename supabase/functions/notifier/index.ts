import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

// Notifications sur le téléphone (Web Push).
// - l'app (membre connecté) : { action: "cle" } → clé publique ; { action: "abonner", sub } ; { action: "test" }
// - la base (déclencheur sur « demandes ») : en-tête x-notif-secret + { record }
const ORIGINS = ["https://gestion.eugceo.fr", "https://eugceo.github.io"];
const cors = (req: Request) => ({
  "Access-Control-Allow-Origin": ORIGINS.includes(req.headers.get("origin") || "") ? req.headers.get("origin")! : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-notif-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (req: Request, b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });
const num = (v: unknown) => { const x = Number(String(v ?? "").replace(",", ".")); return isFinite(x) ? x : 0; };
const eur = (x: number) => x.toFixed(2).replace(".", ",") + " €";

async function cles(admin: any) {
  const { data } = await admin.from("integrations").select("data").eq("id", "push").maybeSingle();
  let d: any = data?.data;
  if (!d?.publicKey || !d?.privateKey || !d?.hookSecret) {
    const k = webpush.generateVAPIDKeys();
    d = { ...(d || {}), publicKey: d?.publicKey || k.publicKey, privateKey: d?.privateKey || k.privateKey, hookSecret: d?.hookSecret || crypto.randomUUID() + crypto.randomUUID() };
    await admin.from("integrations").upsert({ id: "push", data: d, updated_at: new Date().toISOString() });
  }
  return d;
}

function message(r: any) {
  const nom = r.nom || "Une cliente";
  const t = r.type;
  const msg = String(r.message || "");
  if (t === "paiement") {
    if (r.alerte) return { title: "Paiement à vérifier", body: `${nom} · ${eur(num(r.montant))}. Vérifiez dans Qonto.` };
    if (/en cours chez Qonto/i.test(msg)) return { title: "Paiement en cours", body: `${nom} · ${eur(num(r.montant))}. Vous pouvez lancer la préparation.` };
    if (/acompte/i.test(msg) && !/entièrement/i.test(msg)) return { title: "Acompte reçu", body: `${nom} · ${eur(num(r.montant))}` };
    if (/Commande payée/i.test(msg)) return { title: "Nouvelle commande payée", body: `${nom} · ${eur(num(r.montant))}` };
    return { title: "Paiement reçu", body: `${nom} · ${eur(num(r.montant))}` };
  }
  if (t === "devis") {
    if (r.action === "attente") return { title: "Devis en attente", body: `${nom} prend 48 h de réflexion.` };
    if (r.action === "refus") return { title: "Devis décliné", body: `${nom} a décliné le devis.` };
    if (r.action === "renouvellement") return { title: "Renouvellement demandé", body: `${nom} souhaite renouveler son devis.` };
    return { title: "Devis", body: msg.slice(0, 140) };
  }
  if (t === "rdv" && r.origine === "app") return null;
  if (t === "rdv" && r.rdvStatut === "Attente acompte") return null; // prévenu quand l'acompte est payé
  if (t === "rdv") return { title: "Nouveau rendez-vous", body: `${nom}${r.prestation ? " · " + r.prestation : ""}` };
  if (t === "commande") return { title: "Nouvelle demande de commande", body: nom };
  if (t === "contact") return { title: "Nouveau message", body: `${nom} : ${msg.slice(0, 100)}` };
  if (t === "retractation") return { title: "Demande de rétractation", body: `${nom}${r.commande ? " · " + r.commande : ""}` };
  if (t === "controle") return { title: "Contrôle de nuit : " + nom, body: msg.slice(0, 160) };
  if (t === "liste") return null;
  return { title: "Nouvelle demande", body: nom };
}

async function envoyer(admin: any, keys: any, payload: any, seulId = "") {
  webpush.setVapidDetails("mailto:contact@eugceo.fr", keys.publicKey, keys.privateKey);
  // seulId : un seul appareil (l'essai après activation), sinon tous les appareils abonnés
  let q = admin.from("push_abonnements").select("id,data");
  if (seulId) q = q.eq("id", seulId);
  const { data: subs } = await q;
  let ok = 0, ko = 0;
  for (const s of subs || []) {
    try { await webpush.sendNotification(s.data.sub, JSON.stringify(payload), { TTL: 6 * 3600, urgency: "high" }); ok++; }
    catch (e: any) {
      ko++;
      const code = e?.statusCode;
      console.error("push", code, String(e?.body || e?.message || e).slice(0, 200));
      if (code === 404 || code === 410) await admin.from("push_abonnements").delete().eq("id", s.id);
    }
  }
  return { ok, ko };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let b: any = {};
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  const keys = await cles(admin);

  // appel de la base : nouvelle ligne dans « demandes »
  const sec = req.headers.get("x-notif-secret");
  if (sec) {
    if (sec !== keys.hookSecret) return json(req, { error: "interdit" }, 403);
    const r = b?.record?.data || {};
    const m = message(r);
    if (!m) return json(req, { ok: true, ignore: true });
    const res = await envoyer(admin, keys, { ...m, tag: String(b?.record?.id || ""), url: "/?notif=" + encodeURIComponent(String(b?.record?.id || "")) });
    return json(req, { ok: true, ...res });
  }

  // appel de l'app : membre connecté seulement
  const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: membre } = await user.rpc("est_membre");
  if (membre !== true) return json(req, { error: "interdit" }, 403);
  if (b.action === "cle") return json(req, { publicKey: keys.publicKey });
  if (b.action === "abonner") {
    const sub = b.sub;
    if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub?.keys?.p256dh || !sub?.keys?.auth) return json(req, { error: "invalide" }, 400);
    const id = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint)))).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
    await admin.from("push_abonnements").upsert({ id, data: { sub, appareil: String(b.appareil || "").slice(0, 120), le: new Date().toISOString() } });
    return json(req, { ok: true, id });
  }
  if (b.action === "desabonner") {
    if (b.endpoint) {
      const id = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(b.endpoint))))).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
      await admin.from("push_abonnements").delete().eq("id", id);
    }
    return json(req, { ok: true });
  }
  if (b.action === "test") {
    // l'essai ne part que vers l'appareil qui vient d'être activé
    if (!b.endpoint) return json(req, { error: "appareil" }, 400);
    const id = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(b.endpoint))))).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
    const res = await envoyer(admin, keys, { title: "EUGCEO", body: "Les notifications sont activées sur cet appareil.", tag: "test", url: "/" }, id);
    return json(req, { ok: true, ...res });
  }
  return json(req, { error: "invalide" }, 400);
});

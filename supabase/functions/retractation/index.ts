import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Rétractation en ligne (page eugceo.fr/#/retractation).
// Enregistre la demande, la rattache à la vente quand le numéro ET l'e-mail correspondent (sans rien révéler à l'appelant),
// et envoie l'accusé de réception avec la date, l'heure et le contenu de la demande. Aucun remboursement automatique.
const ORIGINS = ["https://eugceo.fr", "https://www.eugceo.fr", "https://eugceo.github.io"];
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
// texte saisi par la cliente : ni lien, ni crochets (pas de bouton ou d'adresse glissés dans l'accusé)
const propre = (v: unknown, max: number) =>
  String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/[\[\]<>|]/g, "").replace(/(https?:\/\/|www\.)\S*/gi, "").replace(/\s+/g, " ").trim().slice(0, max);
const cle = (v: unknown) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const salut = (x: string) => {
  const w = String(x || "").replace(/^\s*\[test\]\s*/i, "").trim().split(/\s+/).filter(Boolean);
  if (w.length < 2) return w.join(" ");
  const maj = (t: string) => t.length > 1 && t === t.toUpperCase() && /[A-ZÀ-Ý]/.test(t);
  let i = 0;
  while (i < w.length - 1 && maj(w[i])) i++;
  return i > 0 && !maj(w[i]) ? [...w.slice(i), ...w.slice(0, i)].join(" ") : w.join(" ");
};
// ---- modèle d'e-mail EUGCEO (mise en page « maison ») ----
// Dans le texte : [[Libellé|https://…]] sur sa propre ligne devient un bouton ; le lien n'apparaît jamais en entier.
const SIG_IMG = "https://eugceo.fr/img/signature-mail-v2.png";
const escM = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const lienM = (s: string) => s.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#111111">${u}</a>`);
const BTN = /\[\[([^\]|]{1,60})\|(https:\/\/[^\]\s]{4,500})\]\]/g;
function mailTexte(text: string) {
  return text.replace(BTN, (_m, l, u) => `${l} : ${u}`) + "\n\n--\nEUGCEO · La Maison\n07 49 64 89 72 · contact@eugceo.fr · eugceo.fr";
}
function mailHtml(text: string) {
  const bouton = (l: string, u: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 26px"><tr><td bgcolor="#111111" style="background:#111111;border-radius:2px"><a href="${escM(u)}" style="display:inline-block;padding:15px 38px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#ffffff;text-decoration:none">${escM(l)}</a></td></tr></table>`;
  const paras = text.replace(/\r/g, "").split(/\n{2,}/).map((bloc) => {
    const parts: string[] = [];
    let last = 0;
    bloc.replace(BTN, (m, l, u, i) => { parts.push(lienM(escM(bloc.slice(last, i)))); parts.push("\u0000" + bouton(l, u)); last = i + m.length; return m; });
    parts.push(lienM(escM(bloc.slice(last))));
    return parts.map((p) => p.startsWith("\u0000") ? p.slice(1) : p.trim() ? `<p style="margin:0 0 18px">${p.trim().replace(/\n/g, "<br>")}</p>` : "").join("");
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f4f1ec">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f1ec"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff">
<tr><td align="center" style="padding:42px 40px 6px;font-family:Georgia,'Times New Roman',serif;font-size:24px;letter-spacing:9px;color:#111111">EUGCEO</td></tr>
<tr><td align="center" style="padding:0 40px 26px;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:4px;color:#8a7a6e">LA MAISON</td></tr>
<tr><td style="padding:0 40px"><div style="height:1px;line-height:1px;background:#d9c690">&nbsp;</div></td></tr>
<tr><td style="padding:34px 40px 6px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.75;color:#1c1c1c">${paras}</td></tr>
<tr><td style="padding:10px 40px 38px"><a href="https://eugceo.fr"><img src="${SIG_IMG}" width="520" alt="EUGCEO · La Maison · 07 49 64 89 72 · contact@eugceo.fr · eugceo.fr" style="display:block;border:0;width:100%;max-width:520px;height:auto"></a></td></tr>
</table>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#9a8f86;margin:18px 0 0">EUGCEO · contact@eugceo.fr · eugceo.fr</p>
</td></tr></table></body></html>`;
}


async function mail(to: string, subject: string, text: string): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "EUGCEO <contact@eugceo.fr>", to: [to], subject, text: mailTexte(text), html: mailHtml(text), reply_to: "contact@eugceo.fr" }),
    });
    if (!r.ok) console.error("mail", r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) { console.error("mail", String(e)); return false; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  if (String(b?.site_web || "")) return json(req, { ok: true });
  const nom = propre(b?.nom, 120), commande = propre(b?.commande, 80), articles = propre(b?.articles, 300);
  const email = String(b?.email || "").trim().toLowerCase().slice(0, 200);
  if (nom.length < 2 || commande.length < 2 || !EMAIL.test(email)) return json(req, { error: "champs" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // garde-fou : 3 demandes par e-mail et 40 en tout sur 24 heures
  const depuis = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: rec, error: e0 } = await admin.from("demandes").select("id,email:data->>email").eq("data->>type", "retractation").gte("created_at", depuis).limit(60);
  if (e0) { console.error(e0.message); return json(req, { error: "serveur" }, 500); }
  if ((rec || []).length >= 40 || (rec || []).filter((x: any) => x.email === email).length >= 3) return json(req, { error: "trop" }, 429);

  // vente concernée : numéro et e-mail doivent correspondre
  let vente: any = null;
  const k = cle(commande);
  const { data: vs } = await admin.from("ventes").select("id,num:data->>numero,mail:data->>email");
  vente = (vs || []).find((v: any) => v.num && cle(v.num) === k && String(v.mail || "").trim().toLowerCase() === email) || null;

  const le = new Date();
  const quand = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }).format(le);
  const heure = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(le).replace(":", " h ");
  const id = crypto.randomUUID();
  const data: any = {
    type: "retractation", nom, email, telephone: "", commande, articles, statut: "Nouvelle", envoyeLe: le.toISOString(), page: "#/retractation",
    message: `Rétractation demandée pour la commande ${commande}${articles ? " (" + articles + ")" : ""}.${vente ? "" : " Numéro et e-mail à rapprocher : aucune vente ne correspond exactement."}`,
    ...(vente ? { venteId: vente.id } : {}),
  };
  const { error } = await admin.from("demandes").insert({ id, data });
  if (error) { console.error(error.message); return json(req, { error: "serveur" }, 500); }

  const ok = await mail(email, "EUGCEO · Accusé de réception de votre rétractation",
    `Bonjour ${salut(nom)},

Nous avons bien reçu votre demande de rétractation le ${quand} à ${heure}.

Nom : ${nom}
Commande ou devis : ${commande}${articles ? "\nArticles concernés : " + articles : "\nArticles concernés : toute la commande"}
E-mail : ${email}

Nous examinons votre demande et revenons vers vous rapidement, avec l'adresse de retour s'il y a un colis à renvoyer.

Les conditions figurent à l'article 8 de nos conditions générales de vente.

[[Lire les conditions|https://eugceo.fr/#/cgv]]

Conservez cet e-mail : il prouve la date et l'heure de votre demande.

EUGCEO`);
  if (ok) await admin.from("demandes").update({ data: { ...data, accuseLe: new Date().toISOString() } }).eq("id", id);
  return json(req, { ok: true, accuse: ok, quand: `${quand} à ${heure}` });
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);

  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const sb = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: membre, error: e1 } = await sb.rpc("est_membre");
  if (e1 || membre !== true) return json(req, { error: "interdit" }, 403);

  let b: any;
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  const to = String(b?.to || "").trim();
  const subject = String(b?.subject || "").trim().slice(0, 200);
  const text = String(b?.text || "").slice(0, 10000);
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) || !subject || text.trim().length < 2) return json(req, { error: "invalide" }, 400);

  // pièces jointes : PDF seulement, 2 au plus, 6 Mo au total (en base64)
  const atts = Array.isArray(b?.attachments) ? b.attachments.slice(0, 2) : [];
  const attachments: { filename: string; content: string }[] = [];
  let taille = 0;
  for (const a of atts) {
    const filename = String(a?.filename || "");
    const content = String(a?.content || "");
    if (!/^[\w.\-]{1,80}\.(pdf|jpe?g|png)$/i.test(filename) || !/^[A-Za-z0-9+/=]+$/.test(content)) return json(req, { error: "piece_jointe" }, 400);
    taille += content.length;
    attachments.push({ filename, content });
  }
  if (taille > 6_000_000) return json(req, { error: "piece_jointe_trop_lourde" }, 400);

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json(req, { error: "non_configure" });
  const from = Deno.env.get("MAIL_FROM") || "EUGCEO <contact@eugceo.fr>";

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: [to], subject, text: mailTexte(text), html: mailHtml(text), reply_to: "contact@eugceo.fr",
      ...(attachments.length ? { attachments } : {}),
    }),
  });
  if (!r.ok) {
    const t = await r.text();
    console.error("resend", r.status, t.slice(0, 500));
    return json(req, { error: "envoi_refuse" }, 502);
  }
  const out = await r.json().catch(() => ({}));
  return json(req, { ok: true, id: out?.id || null });
});

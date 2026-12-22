import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const num = (v: unknown) => {
  const x = Number(String(v ?? "").replace(",", "."));
  return isFinite(x) ? x : 0;
};
const salut = (x: string) => {
  const w = String(x || "").replace(/^\s*\[test\]\s*/i, "").trim().split(/\s+/).filter(Boolean);
  if (w.length < 2) return w.join(" ");
  const maj = (t: string) => t.length > 1 && t === t.toUpperCase() && /[A-ZÀ-Ý]/.test(t);
  let i = 0;
  while (i < w.length - 1 && maj(w[i])) i++;
  return i > 0 && !maj(w[i]) ? [...w.slice(i), ...w.slice(0, i)].join(" ") : w.join(" ");
};
const r2 = (x: number) => Math.round(x * 100) / 100;
const eur = (x: number) => x.toFixed(2).replace(".", ",") + " €";
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(
    new Date(),
  );
const PAYS: Record<string, string> = {
  FR: "France métropolitaine",
  GP: "Guadeloupe",
  MQ: "Martinique",
  GF: "Guyane",
  RE: "La Réunion",
  YT: "Mayotte",
};

async function hmacHex(secret: string, msg: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    k,
    new TextEncoder().encode(msg),
  );
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function eq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function verify(raw: string, header: string, secret: string) {
  const parts = Object.fromEntries(
    header.split(",").map((p) => p.split("=") as [string, string]).filter((p) =>
      p.length === 2
    ),
  ) as any;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) =>
    p.slice(3)
  );
  const t = parts.t;
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const exp = await hmacHex(secret, `${t}.${raw}`);
  return sigs.some((s) => eq(s, exp));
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

const SITE = "https://eugceo.fr";
async function mail(to: string, subject: string, text: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key || !to) return;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "EUGCEO <contact@eugceo.fr>", to: [to], subject, text: mailTexte(text), html: mailHtml(text), reply_to: "contact@eugceo.fr" }),
  });
  if (!r.ok) console.error("mail", r.status, (await r.text()).slice(0, 300));
}
const devisTotalD = (D: any) => r2((Array.isArray(D.lignes) ? D.lignes : []).reduce((t: number, l: any) => t + (num(l.qte) || 1) * num(l.prix), 0) - num(D.remise) + num(D.port));
const devisPayeD = (D: any) => Array.isArray(D.paiementsRecus) ? r2(D.paiementsRecus.reduce((t: number, x: any) => t + num(x.montant), 0)) : D.acomptePaye ? num(D.acomptePaye.montant) : 0;

// ---- rendez-vous réservé sur le site : acompte reçu ----
const jourRdv = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const minRdv = (h: string) => { const [a, b] = String(h || "0:0").split(":"); return Number(a) * 60 + Number(b || 0); };
async function rdvAcompte(admin: any, P: any, pid: string, recu: number) {
  const { data: r } = await admin.from("demandes").select("id,data").eq("id", P.rdvId).maybeSingle();
  if (!r) return;
  const D: any = r.data;
  if (D.acomptePaye) return;
  const now = new Date().toISOString();
  // payé après les 30 minutes : le créneau a pu être pris entre-temps
  const { data: memeJour } = await admin.from("demandes").select("id,data").eq("data->>type", "rdv").eq("data->>date", D.date);
  const t = minRdv(D.heure), fin = t + (num(D.duree) || 60);
  const conflit = (memeJour || []).some((o: any) => o.id !== r.id && ["À confirmer", "Confirmé"].includes(o.data?.rdvStatut || "À confirmer") &&
    minRdv(o.data.heure) < fin && t < minRdv(o.data.heure) + (num(o.data.duree) || 60));
  await admin.from("demandes").update({ data: { ...D, rdvStatut: "À confirmer", statut: "Nouvelle", expireLe: null,
    acomptePaye: { montant: recu, le: now, paiementId: pid }, ...(conflit ? { conflit: true } : {}) }, updated_at: now }).eq("id", r.id);
  await admin.from("demandes").insert({ id: crypto.randomUUID(), data: { type: "paiement", nom: D.nom || "Cliente", email: D.email || "", telephone: D.telephone || "", statut: "Nouvelle", envoyeLe: now,
    paiementId: pid, montant: recu, rdvId: r.id, alerte: conflit,
    message: `Acompte de ${eur(recu)} reçu : rendez-vous de ${D.nom || "la cliente"}, ${D.prestation || ""}, ${jourRdv(D.date)} à ${D.heure}. À confirmer dans l'Agenda.` +
      (conflit ? " Attention : le paiement est arrivé après les 30 minutes et ce créneau a été pris entre-temps. Proposez un autre horaire, ou remboursez l'acompte." : "") } });
  try { await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/notifier-rdv`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) }); } catch (_) { /* facultatif */ }
  await mail(D.email || "", "EUGCEO · Acompte reçu pour votre rendez-vous",
    `Bonjour ${salut(D.nom || "")},\n\nNous avons bien reçu votre acompte de ${eur(recu)} pour votre rendez-vous : ${D.prestation || ""}, ${jourRdv(D.date)} à ${String(D.heure).replace(":", " h ")}.\n\nNous vous confirmons ce rendez-vous très vite, par WhatsApp ou par e-mail${D.lieu === "domicile" ? "" : ", avec l'adresse exacte"}. L'acompte sera déduit du prix le jour du rendez-vous.\n\nEn cas d'empêchement, prévenez-nous au moins 48 heures avant : l'acompte vous est remboursé. Pour une annulation moins de 48 heures avant, ou une absence, il reste acquis. Si nous ne pouvons pas vous recevoir, il vous est remboursé en totalité.\n\nAvec toute notre attention,\nLa Maison EUGCEO`);
}
async function rdvExpire(admin: any, P: any) {
  const { data: r } = await admin.from("demandes").select("id,data").eq("id", P.rdvId).maybeSingle();
  if (r && r.data?.rdvStatut === "Attente acompte") await admin.from("demandes").update({ data: { ...r.data, rdvStatut: "Expirée", statut: "Traitée" }, updated_at: new Date().toISOString() }).eq("id", r.id);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("ok");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const raw = await req.text();
  if (
    !secret ||
    !(await verify(raw, req.headers.get("stripe-signature") || "", secret))
  ) return new Response("signature", { status: 400 });
  const ev = JSON.parse(raw);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const s = ev.data?.object || {};
  const { data: row } = await admin.from("paiements").select("id,data").eq(
    "id",
    s.id || "",
  ).maybeSingle();
  if (!row) return new Response("inconnu");
  const P: any = row.data;

  if (
    ev.type === "checkout.session.expired" ||
    ev.type === "checkout.session.async_payment_failed"
  ) {
    await admin.from("reservations").update({ statut: "expiree" }).eq(
      "session_id",
      s.id,
    ).eq("statut", "active");
    if (P.type === "rdv") await rdvExpire(admin, P);
    if (P.statut === "en_attente") {
      await admin.from("paiements").update({
        data: {
          ...P,
          statut: ev.type.endsWith("failed") ? "échoué" : "expiré",
        },
        updated_at: new Date().toISOString(),
      }).eq("id", s.id);
    }
    return new Response("ok");
  }
  const paid =
    (ev.type === "checkout.session.completed" && s.payment_status === "paid") ||
    ev.type === "checkout.session.async_payment_succeeded";
  if (!paid) return new Response("ok");
  if (P.statut === "payé") return new Response("deja");
  // verrou : on marque d'abord comme payé (évite un double traitement)
  const { data: lock } = await admin.from("paiements").update({
    data: {
      ...P,
      statut: "payé",
      payeLe: new Date().toISOString(),
      montantRecu: r2(num(s.amount_total) / 100),
    },
    updated_at: new Date().toISOString(),
  }).eq("id", s.id).eq("data->>statut", "en_attente").select("id");
  if (!lock || !lock.length) return new Response("deja");

  const cd = s.customer_details || {};
  const ship = s.collected_information?.shipping_details ||
    s.shipping_details || null;
  const nom = (P.test ? "[TEST] " : "") +
    (P.client?.nom || cd.name || "Cliente");
  const email = P.client?.email || cd.email || "";
  const tel = cd.phone || P.client?.telephone || "";
  const now = new Date().toISOString(), d0 = today();
  const prenom = salut(P.client?.nom || cd.name || "");

  if (P.type === "rdv") { await rdvAcompte(admin, P, s.id, r2(num(s.amount_total) / 100)); return new Response("ok"); }
  if (P.type === "commande") {
    const a = ship?.address || {};
    const adresse = P.livraison === "retrait"
      ? "Retrait sur rendez-vous"
      : [ship?.name && ship.name !== nom ? ship.name : "", a.line1, a.line2]
        .filter(Boolean).join(", ");
    const ville = P.livraison === "retrait"
      ? ""
      : [a.postal_code, a.city].filter(Boolean).join(" ");
    const destination = P.livraison === "retrait"
      ? "France métropolitaine"
      : (PAYS[a.country] || "France métropolitaine");
    const y = d0.slice(0, 4);
    const { data: nums } = await admin.from("ventes").select("data->>numero")
      .like("data->>numero", `EC-${y}-%`);
    let max = 0;
    for (const n of (nums || []) as any[]) {
      const m = String(n.numero || "").match(/^EC-\d{4}-(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    const ventes: any[] = [];
    const ids: string[] = [];
    P.details.forEach((d: any, i: number) => {
      const port = i === 0 ? num(P.port) : 0;
      const stock = d.mode === "stock";
      const id = crypto.randomUUID();
      ids.push(id);
      ventes.push({
        id,
        data: {
          date: d0,
          client: nom,
          email,
          telephone: tel,
          produitId: d.id,
          designation: d.titre,
          quantite: d.qte,
          prixTTC: num(d.prixInitial) || d.prix,
          remise: d.remise ?? r2(((num(d.prixInitial) || d.prix) - d.prix) * d.qte),
          ...(P.promo?.type === "parrainage"
            ? {
              codePromo: P.promo.code,
              parrainPct: P.promo.pct,
              parrainGainPct: P.promo.gain,
            }
            : {}),
          ...(P.promo?.type === "cagnotte"
            ? {
              cagnotteCode: P.promo.code,
              cagnotteMontant: num(d.remise),
              cagnotteLe: d0,
            }
            : {}),
          port,
          packaging: "Standard",
          statut: stock ? "Payée" : "En attente de paiement",
          paiement: "Carte bancaire",
          dateEncaissement: stock ? d0 : "",
          avanceType: stock ? "Aucune" : "Acompte",
          avanceMontant: stock ? "" : r2(d.paye + port),
          avanceDate: stock ? "" : d0,
          adresse,
          ville,
          destination,
          commentaire: `Commande en ligne (Stripe ${s.id.slice(-8)})${
            stock ? "" : " · création sur commande, acompte payé"
          }${
            P.promo && num(d.remise) > 0
              ? P.promo.type === "cagnotte"
                ? ` · cagnotte −${eur(num(d.remise))}`
                : P.promo.type === "lot"
                ? ` · remise lot de ${P.promo.taille} bundles`
                : ` · code ${P.promo.code} −${P.promo.pct} %`
              : ""
          }`,
          numero: `EC-${y}-${String(++max).padStart(3, "0")}`,
          origine: "site",
          paiementId: s.id,
          creeLe: now,
          modifieLe: now,
          excel: "nouveau",
        },
      });
    });
    await admin.from("ventes").insert(ventes);
    await admin.from("reservations").update({ statut: "payee" }).eq(
      "session_id",
      s.id,
    );
    const recap = P.details.map((d: any) =>
      `- ${d.titre}${d.qte > 1 ? " × " + d.qte : ""} : ${
        d.mode === "stock"
          ? eur(d.paye)
          : "acompte " + eur(d.paye) + " (prix " + eur(d.prix * d.qte) +
            ", solde avant l'expédition)"
      }`
    ).join("\n") + (P.promo
      ? P.promo.type === "cagnotte"
        ? `\nCagnotte utilisée : −${eur(num(P.promo.montant))}`
        : P.promo.type === "lot"
        ? `\nRemise lot de ${P.promo.taille} bundles : −${eur(num(P.promo.montant))}`
        : `\nCode ${P.promo.code} : −${P.promo.pct} % (−${eur(num(P.promo.montant))})`
      : "");
    const livTxt = P.livraison === "retrait"
      ? "Retrait sur rendez-vous : nous vous contactons pour fixer le créneau."
      : `Livraison : ${
        eur(num(P.port))
      }\nAdresse : ${adresse}, ${ville} (${destination})`;
    await admin.from("paiements").update({
      data: {
        ...P,
        statut: "payé",
        payeLe: now,
        montantRecu: r2(num(s.amount_total) / 100),
        venteIds: ids,
      },
      updated_at: now,
    }).eq("id", s.id);
    await admin.from("demandes").insert({
      id: crypto.randomUUID(),
      data: {
        type: "paiement",
        nom,
        email,
        telephone: tel,
        statut: "Nouvelle",
        envoyeLe: now,
        paiementId: s.id,
        montant: r2(num(s.amount_total) / 100),
        message: `Commande payée en ligne : ${
          eur(num(s.amount_total) / 100)
        }\n${recap}\n${livTxt}`,
      },
    });
    await mail(
      email,
      "EUGCEO · Votre commande est confirmée",
      `Bonjour ${prenom},\n\nNous avons bien reçu votre commande et votre paiement de ${
        eur(num(s.amount_total) / 100)
      }. Nous vous remercions sincèrement de votre confiance.\n\n${recap}\n\n${livTxt}\n\nLes créations disponibles vous sont expédiées sous 48 heures ouvrées. Les créations sur commande sont préparées avec soin en 15 à 30 jours ; nous vous inviterons à régler le solde avant leur expédition.\n\nAvec toute notre attention,\nLa Maison EUGCEO`,
    );
    return new Response("ok");
  }
  if (P.type === "devis") {
    const { data: dv } = await admin.from("devis").select("id,data").eq("id", P.devisId).maybeSingle();
    let payeAvant = 0, totalD = 0, token = "";
    if (dv) {
      const D: any = dv.data;
      payeAvant = devisPayeD(D); totalD = devisTotalD(D); token = D.token || "";
      const recus = [...(Array.isArray(D.paiementsRecus) ? D.paiementsRecus : D.acomptePaye ? [{ montant: num(D.acomptePaye.montant), le: D.acomptePaye.le, paiementId: D.acomptePaye.paiementId }] : []), { montant: P.total, le: now, paiementId: s.id }];
      await admin.from("devis").update({ data: { ...D, paiementsRecus: recus, acomptePaye: D.acomptePaye || { montant: P.total, le: now, paiementId: s.id }, paiementEnCours: null }, updated_at: now }).eq("id", dv.id);
    }
    const reste = r2(totalD - payeAvant - num(P.total));
    const solde = payeAvant > 0;
    await admin.from("demandes").insert({ id: crypto.randomUUID(), data: { type: "paiement", nom, email, telephone: tel, statut: "Nouvelle", envoyeLe: now, paiementId: s.id, devisId: P.devisId, montant: P.total,
      message: reste > 0.009 ? `${solde ? "Paiement" : "Acompte"} du devis ${P.numero} payé en ligne : ${eur(P.total)} (reste ${eur(reste)}).` : `Devis ${P.numero} entièrement réglé en ligne : ${eur(P.total)}${solde ? " (solde)" : ""}.` } });
    if (reste > 0.009) {
      await mail(email, "EUGCEO · Votre acompte est bien reçu",
        `Bonjour ${prenom},\n\nNous avons bien reçu votre ${solde ? "paiement" : "acompte"} de ${eur(P.total)} pour le devis ${P.numero}. Votre commande est confirmée, et nous vous remercions sincèrement de votre confiance.\n\nNous prenons dès à présent le plus grand soin de votre création. Le solde de ${eur(reste)} peut être réglé à votre convenance, à tout moment, depuis votre devis :\n\n${token ? `[[Régler le solde|${SITE}/#/devis/${encodeURIComponent(token)}]]` : ""}\n\nNous reviendrons vers vous dès que votre création sera prête à vous rejoindre.\n\nAvec toute notre attention,\nLa Maison EUGCEO`);
    } else {
      await mail(email, "EUGCEO · Votre règlement est bien reçu",
        `Bonjour ${prenom},\n\nNous avons bien reçu votre ${solde ? "solde" : "règlement"} de ${eur(P.total)} pour le devis ${P.numero}. Votre commande est désormais entièrement réglée, et nous vous remercions sincèrement de votre confiance.\n\nNous prenons le plus grand soin de votre création et reviendrons vers vous dès qu'elle sera prête à vous rejoindre.\n\nAvec toute notre attention,\nLa Maison EUGCEO`);
    }
    return new Response("ok");
  }
  if (P.type === "solde") {
    const { data: v } = await admin.from("ventes").select("id,data").eq(
      "id",
      P.venteId,
    ).maybeSingle();
    if (v) {
      await admin.from("ventes").update({
        data: {
          ...v.data,
          statut: "Payée",
          dateEncaissement: d0,
          paiement: "Carte bancaire",
          modifieLe: now,
          soldePaiementId: s.id,
        },
        updated_at: now,
      }).eq("id", v.id);
    }
    await admin.from("demandes").insert({
      id: crypto.randomUUID(),
      data: {
        type: "paiement",
        nom,
        email,
        telephone: tel,
        statut: "Nouvelle",
        envoyeLe: now,
        paiementId: s.id,
        montant: P.total,
        message: P.origine === "facture"
          ? `Facture réglée en ligne : ${eur(P.total)}${P.numero ? " (facture " + P.numero + ")" : ""}.`
          : `Solde payé en ligne : ${eur(P.total)}${
            P.numero ? " (facture " + P.numero + ")" : ""
          }. La création peut être expédiée.`,
      },
    });
    await mail(
      email,
      P.origine === "facture" ? "EUGCEO · Paiement reçu" : "EUGCEO · Solde reçu",
      P.origine === "facture"
        ? `Bonjour ${prenom},\n\nNous avons bien reçu votre règlement de ${eur(P.total)}${P.numero ? " pour la facture " + P.numero : ""}, et nous vous remercions sincèrement de votre confiance.\n\nAvec toute notre attention,\nLa Maison EUGCEO`
        : `Bonjour ${prenom},

Nous avons bien reçu le solde de ${eur(P.total)}. Votre création s'apprête à vous rejoindre : nous vous transmettrons son suivi dès l'expédition.

Avec toute notre attention,
La Maison EUGCEO`,
    );
    return new Response("ok");
  }
  return new Response("ok");
});

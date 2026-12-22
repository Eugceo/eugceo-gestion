import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { qontoAuth } from "./qonto-auth.ts";

const ORIGINS = [
  "https://eugceo.fr",
  "https://www.eugceo.fr",
  "https://gestion.eugceo.fr",
  "https://eugceo.github.io",
];
const SITE = "https://eugceo.fr";
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
const num = (v: unknown) => {
  const x = Number(String(v ?? "").replace(",", "."));
  return isFinite(x) ? x : 0;
};
const r2 = (x: number) => Math.round(x * 100) / 100;
const cents = (x: number) => Math.round(x * 100);
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
function titre(p: any) {
  const s = p.site || {};
  if (s.titre) return String(s.titre);
  return [
    p.modele,
    p.longueur ? p.longueur + "″" : "",
    p.couleur && p.couleur !== "Noir Naturel" ? p.couleur : "",
  ].filter(Boolean).join(" · ") || "Création EUGCEO";
}
function form(obj: any, prefix = "", out: string[] = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v, key, out);
    else {out.push(
        encodeURIComponent(key) + "=" + encodeURIComponent(String(v)),
      );}
  }
  return out.join("&");
}
async function stripeSession(params: any) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("non_configure");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    // carte seulement (Apple Pay et Google Pay compris) : pas de paiement en plusieurs fois sans les mentions obligatoires
    body: form({ payment_method_types: { 0: "card" }, ...params }),
  });
  const j = await r.json();
  if (!r.ok) {
    console.error("stripe", r.status, JSON.stringify(j).slice(0, 600));
    throw new Error("stripe");
  }
  return j;
}
const DOM = ["GP", "MQ", "GF", "RE", "YT"];
const fr = (x: number) => x.toFixed(2).replace(".", ",");

// --- connexion Qonto : OAuth (prioritaire) ou ancienne clé API, renvoie l'en-tête Authorization ---

// lien de paiement Qonto (si Qonto est connecté à l'app) ; sinon null et on passe par Stripe
async function qontoLien(admin: any, titre: string, montant: number): Promise<{ id: string; url: string; expire: string } | null> {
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
  return pl?.url ? { id: pl.id, url: pl.url, expire: pl.expiration_date || "" } : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors(req) });
  }
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  let b: any;
  try {
    b = await req.json();
  } catch {
    return json(req, { error: "invalide" }, 400);
  }
  if (!Deno.env.get("STRIPE_SECRET_KEY")) {
    return json(req, { error: "non_configure" });
  }
  const now = Math.floor(Date.now() / 1000);
  const expires = now + 31 * 60;
  try {
    /* ---------- commande depuis le panier ---------- */
    if (b?.type === "commande") {
      const { data: ouvert } = await admin.rpc("site_ouvert");
      if (ouvert !== true) {
        const { data: ap } = await admin.rpc("apercu_ok", {
          p_code: String(b.apercu || ""),
        });
        if (ap !== true) return json(req, { error: "ferme" }, 409);
      }
      const c = b.client || {};
      const nom = String(c.nom || "").trim().slice(0, 120),
        email = String(c.email || "").trim().slice(0, 200),
        tel = String(c.telephone || "").trim().slice(0, 40);
      if (nom.length < 2 || !EMAIL.test(email)) {
        return json(req, { error: "client" }, 400);
      }
      if (b.cgv !== true) return json(req, { error: "cgv" }, 400);
      const liv = ["fr", "dom", "retrait"].includes(b.livraison)
        ? b.livraison
        : null;
      if (!liv) return json(req, { error: "livraison" }, 400);
      const items = Array.isArray(b.items) ? b.items.slice(0, 10) : [];
      if (!items.length) return json(req, { error: "panier_vide" }, 400);
      const { data: cat, error: e1 } = await admin.rpc("catalogue_interne");
      if (e1) throw e1;
      const { data: R } = await admin.rpc("reglages_boutique");
      const pct = num(R?.acomptePct) || 40;
      const byId = new Map((cat || []).map((p: any) => [p.id, p]));
      // 1) lignes au prix plein
      const base: any[] = [];
      for (const it of items) {
        const p: any = byId.get(String(it.id));
        const qte = Math.max(1, Math.min(5, Math.floor(num(it.qte)) || 1));
        if (!p) return json(req, { error: "indisponible", id: it.id }, 409);
        const prix = num(p.site?.prix);
        if (!(prix > 0)) return json(req, { error: "prix", id: it.id }, 409);
        base.push({ p, qte, prix });
      }
      const sousTotal = r2(base.reduce((s, x) => s + x.prix * x.qte, 0));
      // 2) code d'ambassadrice ou cagnotte (pas de cumul), jamais sous le prix plancher
      const { data: pl } = await admin.from("produits").select(
        "id, plancher:data->>plancherSite",
      ).in("id", base.map((x) => x.p.id));
      const plancher = new Map((pl || []).map((r: any) => [r.id, num(r.plancher)]));
      // marge disponible par ligne (sans plancher connu : 50 % du prix au plus)
      const room = base.map((x) => {
        const f = plancher.get(x.p.id) || x.prix * 0.5;
        return Math.max(0, r2((x.prix - f) * x.qte));
      });
      // remise automatique par lot de bundles (ex. 15 € par lot de 3)
      const isB = (p: any) => /^Bundle/.test(p.construction || "");
      const nbB = base.reduce((a, x) => a + (isB(x.p) ? x.qte : 0), 0);
      // remise en % (prioritaire) : sur tous les bundles dès N bundles ; sinon montant fixe par lot complet
      const lotT = num(R?.lotTaille) || 3, lotR = num(R?.lotRemise), lotP = num(R?.lotPct);
      const lotPctOk = lotP > 0 && nbB >= lotT;
      const lotTotal = lotP > 0 ? (lotPctOk ? 1 : 0) : (lotR > 0 ? Math.floor(nbB / lotT) * lotR : 0);
      const lotLigne = base.map((x, i) =>
        !isB(x.p) || !(lotTotal > 0) ? 0
          : lotP > 0 ? Math.min(r2(x.prix * x.qte * lotP / 100), room[i])
          : Math.min(r2(lotTotal * x.qte / nbB), room[i])
      );
      const remiseLigne = base.map(() => 0);
      let promo: any = null;
      const code = String(b.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "")
        .slice(0, 20);
      if (code) {
        const { data: e } = await admin.rpc("_parrainage_etat", {
          p_code: code,
        });
        if (!e || e.actif === false) {
          return json(req, { error: "code_inconnu" }, 400);
        }
        // titulaire : même e-mail, ou même téléphone, ou même nom si ni e-mail ni téléphone connus
        const { data: proprio } = await admin.rpc("est_titulaire", {
          c: e,
          p_nom: nom,
          p_email: email,
          p_tel: tel,
        });
        if (b.cagnotte === true) {
          if (!proprio) return json(req, { error: "cagnotte_autre" }, 400);
          const solde = num(e.solde);
          if (!(solde > 0)) return json(req, { error: "cagnotte_vide" }, 400);
          const roomTot = room.reduce((a, x) => a + x, 0);
          const montant = r2(Math.min(solde, roomTot));
          if (!(montant > 0)) return json(req, { error: "cagnotte_plancher" }, 400);
          let reste = montant;
          base.forEach((_, i) => {
            const v = i === base.length - 1
              ? reste
              : r2(montant * room[i] / roomTot);
            remiseLigne[i] = Math.min(v, room[i]);
            reste = r2(reste - remiseLigne[i]);
          });
          promo = { type: "cagnotte", code: e.code };
        } else {
          if (proprio) return json(req, { error: "code_perso" }, 400);
          if (sousTotal < num(e.min)) {
            return json(req, { error: "code_min", min: num(e.min) }, 400);
          }
          const { data: deja } = await admin.rpc("deja_parrainee", {
            p_nom: nom,
            p_email: email,
            p_tel: tel,
          });
          if (deja === true) return json(req, { error: "code_deja" }, 400);
          const pf = num(e.remise) || 10;
          base.forEach((x, i) => {
            remiseLigne[i] = Math.min(r2(x.prix * x.qte * pf / 100), room[i]);
          });
          promo = {
            type: "parrainage",
            code: e.code,
            pct: pf,
            gain: num(e.gain) || 10,
          };
        }
      }
      // un seul avantage par commande : on garde le plus intéressant pour la cliente
      const somme = (t: number[]) => t.reduce((a, x) => a + x, 0);
      if (lotTotal > 0 && somme(lotLigne) > somme(remiseLigne)) {
        lotLigne.forEach((v, i) => remiseLigne[i] = v);
        promo = { type: "lot", lots: Math.floor(nbB / lotT), taille: lotT, ...(lotP > 0 ? { pct: lotP } : {}) };
      }
      // remise sur les lots déjà composés (ex. Pixie Curly 18″ + 18″ + 20″) : seulement pour un lot complet
      // chaque lot a sa propre remise (rem, en euros), déjà filtrée par dates côté base
      const lotsC: any[] = (Array.isArray(R?.lotsCompo) ? R.lotsCompo : []).filter((L: any) => num(L?.rem) > 0);
      let lotsNom = "";
      if (lotsC.length) {
        const dispo = base.map((x) => x.qte);
        const part = base.map(() => 0);
        let nLots = 0;
        for (const L of lotsC) {
          const lotsR = num(L.rem);
          // lot composé par la Maison : liste d'articles précis (items), ou ancien format modèle + longueurs
          const its = Array.isArray(L?.items) && L.items.length
            ? L.items.map((it: any) => ({ id: String(it.produitId), q: Math.max(1, Math.floor(num(it.qte)) || 1) }))
            : null;
          const lgs = its ? [] : (Array.isArray(L?.lg) ? L.lg : []).map(num).filter((v: number) => v > 0);
          if (!its && !lgs.length) continue;
          const nbU = its ? its.reduce((t: number, x: any) => t + x.q, 0) : lgs.length;
          for (let garde = 0; garde < 20; garde++) {
            const pris = base.map(() => 0);
            let ok = true;
            if (its) {
              for (const it of its) {
                const k = base.findIndex((x, j) => String(x.p.id) === it.id && dispo[j] - pris[j] >= it.q);
                if (k < 0) { ok = false; break; }
                pris[k] += it.q;
              }
            } else for (const lg of lgs) {
              const k = base.findIndex((x, j) =>
                isB(x.p) && (x.p.modele || "") === L.m && num(x.p.longueur) === lg && dispo[j] - pris[j] > 0
              );
              if (k < 0) { ok = false; break; }
              pris[k]++;
            }
            if (!ok) break;
            pris.forEach((q, j) => { dispo[j] -= q; part[j] += q * lotsR / nbU; });
            nLots++;
            if (!lotsNom && L.nom) lotsNom = String(L.nom);
          }
        }
        const lotsLigne = base.map((_, i) => Math.min(r2(part[i]), room[i]));
        if (nLots > 0 && somme(lotsLigne) > somme(remiseLigne)) {
          lotsLigne.forEach((v, i) => remiseLigne[i] = v);
          promo = { type: "lot", lots: nLots, taille: lotT, compo: true, ...((lotsNom || R?.lotsNom) ? { nom: String(lotsNom || R.lotsNom) } : {}) };
        }
      }
      // 3) lignes Stripe
      const lines: any[] = [], resv: any[] = [], details: any[] = [];
      base.forEach(({ p, qte, prix: prixInitial }, i) => {
        const prix = r2(prixInitial - remiseLigne[i] / qte);
        const remise = r2((prixInitial - prix) * qte);
        const promoTxt = remise > 0
          ? (promo.type === "cagnotte"
            ? ` · cagnotte −${fr(remise)} €`
            : promo.type === "lot"
            ? (promo.compo ? ` · ${promo.nom ? promo.nom + " : " : ""}remise lot` : promo.pct ? ` · −${promo.pct} % dès ${promo.taille} bundles` : ` · remise lot de ${promo.taille} bundles`)
            : ` · code ${promo.code} −${promo.pct} %`)
          : "";
        const t = titre(p);
        const surCommande = p.site?.mode === "commande" || p.disponible < qte;
        if (!surCommande) {
          lines.push({
            price_data: {
              currency: "eur",
              unit_amount: cents(prix),
              product_data: {
                name: t,
                ...(remise > 0
                  ? { description: `Prix ${fr(prixInitial)} €${promoTxt}` }
                  : {}),
              },
            },
            quantity: qte,
          });
          resv.push({ produit_id: p.id, quantite: qte });
          details.push({
            id: p.id,
            titre: t,
            qte,
            prix,
            prixInitial,
            remise,
            mode: "stock",
            paye: r2(prix * qte),
          });
        } else {
          const ac = r2(prix * pct / 100);
          lines.push({
            price_data: {
              currency: "eur",
              unit_amount: cents(ac),
              product_data: {
                name: `${t} · acompte ${pct} %`,
                description: `Création sur commande (prix ${fr(prix)} €${
                  remise > 0 ? ", au lieu de " + fr(prixInitial) + " €" : ""
                }). Solde à régler avant l'expédition.${promoTxt}`,
              },
            },
            quantity: qte,
          });
          details.push({
            id: p.id,
            titre: t,
            qte,
            prix,
            prixInitial,
            remise,
            mode: "commande",
            acompte: ac,
            paye: r2(ac * qte),
          });
        }
      });
      if (promo) promo.montant = r2(details.reduce((a, d) => a + d.remise, 0));
      const port = liv === "fr"
        ? num(R?.livraisonFR)
        : liv === "dom"
        ? num(R?.livraisonDOM)
        : 0;
      if (port > 0) {
        lines.push({
          price_data: {
            currency: "eur",
            unit_amount: cents(port),
            product_data: {
              name: liv === "fr"
                ? "Livraison France métropolitaine"
                : "Livraison outre-mer",
            },
          },
          quantity: 1,
        });
      }
      const total = r2(details.reduce((s, d) => s + d.paye, 0) + port);
      // création entièrement offerte : rien à payer en ligne, on passe par la Maison
      if (total < 1) return json(req, { error: "offert" }, 400);
      // coordonnées de livraison et téléphone, saisis sur le site (le lien Qonto ne les demande pas)
      const ad = b.adresse || {};
      const adr = {
        ligne1: String(ad.ligne1 || "").trim().slice(0, 200),
        ligne2: String(ad.ligne2 || "").trim().slice(0, 200),
        cp: String(ad.cp || "").replace(/\s/g, "").slice(0, 10),
        ville: String(ad.ville || "").trim().slice(0, 100),
      };
      if (String(tel).replace(/\D/g, "").length < 9) return json(req, { error: "telephone" }, 400);
      if (liv !== "retrait") {
        if (adr.ligne1.length < 3 || !/^\d{5}$/.test(adr.cp) || adr.ville.length < 2) return json(req, { error: "adresse" }, 400);
        if (liv === "dom" && !/^97[1-6]/.test(adr.cp)) return json(req, { error: "adresse_dom" }, 400);
        if (liv === "fr" && /^97/.test(adr.cp)) return json(req, { error: "adresse_fr" }, 400);
      }
      // paiement par lien Qonto ; Stripe seulement en secours (Qonto indisponible) ou si demandé
      if (b?.via !== "stripe") {
        const ql = await qontoLien(admin, `Commande EUGCEO · ${nom}`, total);
        if (ql) {
          const pid = "qonto_" + ql.id;
          await admin.from("paiements").insert({
            id: pid,
            data: {
              type: "commande", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente",
              client: { nom, email, telephone: tel }, livraison: liv, adresse: liv === "retrait" ? null : adr,
              port, details, sousTotal, promo, total, creeLe: new Date().toISOString(),
              test: /^\s*\[test\]/i.test(nom),
            },
          });
          if (resv.length) {
            await admin.from("reservations").insert(resv.map((r) => ({ ...r, session_id: pid, expire_le: new Date(Date.now() + 60 * 60 * 1000).toISOString() })));
          }
          return json(req, { url: ql.url, suivi: pid });
        }
      }
      const params: any = {
        mode: "payment",
        locale: "fr",
        customer_email: email,
        expires_at: expires,
        success_url: `${SITE}/#/merci?s={CHECKOUT_SESSION_ID}`,
        cancel_url: `${SITE}/#/panier`,
        phone_number_collection: { enabled: true },
        line_items: Object.fromEntries(lines.map((l, i) => [i, l])),
        metadata: { type: "commande", ...(promo?.code ? { code: promo.code } : {}) },
        payment_intent_data: {
          description: "Commande EUGCEO",
          metadata: { type: "commande" },
        },
      };
      if (liv !== "retrait") {
        params.shipping_address_collection = {
          allowed_countries: Object.fromEntries(
            (liv === "fr" ? ["FR"] : DOM).map((c, i) => [i, c]),
          ),
        };
      }
      const s = await stripeSession(params);
      await admin.from("paiements").insert({
        id: s.id,
        data: {
          type: "commande",
          statut: "en_attente",
          client: { nom, email, telephone: tel },
          livraison: liv,
          port,
          details,
          sousTotal,
          promo,
          total,
          creeLe: new Date().toISOString(),
          test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test"),
        },
      });
      if (resv.length) {
        await admin.from("reservations").insert(
          resv.map((r) => ({
            ...r,
            session_id: s.id,
            expire_le: new Date((expires + 300) * 1000).toISOString(),
          })),
        );
      }
      return json(req, { url: s.url });
    }
    /* ---------- acompte d'un devis ---------- */
    if (b?.type === "devis") {
      const token = String(b.token || "");
      if (token.length < 20) return json(req, { error: "invalide" }, 400);
      const { data: rows } = await admin.from("devis").select("id,data").eq(
        "data->>token",
        token,
      ).limit(1);
      const d: any = rows && rows[0];
      if (!d) return json(req, { error: "introuvable" }, 404);
      const D: any = d.data;
      if (D.statut !== "Accepté") return json(req, { error: "indisponible" }, 409);
      // la vente existe déjà : on règle le reste de la vente (même lien que la facture)
      if (D.venteId) {
        const { data: vv } = await admin.from("ventes").select("id,data").eq("id", D.venteId).maybeSingle();
        if (!vv) return json(req, { error: "introuvable" }, 404);
        const V: any = vv.data;const qv = Math.max(1, num(V.quantite) || 1);
        const tv = r2(qv * num(V.prixTTC) + num(V.supplements) - num(V.remise) + num(V.port));
        const rv = r2(tv - (V.avanceType && V.avanceType !== "Aucune" ? num(V.avanceMontant) : 0));
        if (V.statut !== "En attente de paiement" || !(rv > 0)) return json(req, { error: "rien_a_payer" }, 409);
        const lib = `Solde · ${V.designation || "commande"}${V.numero ? " · facture " + V.numero : ""}`;
        const ql = await qontoLien(admin, lib, rv);
        if (ql) {
          await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "solde", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", venteId: vv.id, numero: V.numero || "",
            client: { nom: V.client, email: V.email || "", telephone: V.telephone || "" }, total: rv, creeLe: new Date().toISOString(), test: false } });
          return json(req, { url: ql.url });
        }
        const sp: any = { mode: "payment", locale: "fr", expires_at: expires, success_url: `${SITE}/#/devis/${encodeURIComponent(token)}`, cancel_url: `${SITE}/#/devis/${encodeURIComponent(token)}`,
          line_items: { 0: { price_data: { currency: "eur", unit_amount: cents(rv), product_data: { name: lib } }, quantity: 1 } }, metadata: { type: "solde" }, payment_intent_data: { description: `Solde ${V.numero || ""}` } };
        if (EMAIL.test(V.email || "")) sp.customer_email = V.email;
        const ss = await stripeSession(sp);
        await admin.from("paiements").insert({ id: ss.id, data: { type: "solde", statut: "en_attente", venteId: vv.id, numero: V.numero || "", client: { nom: V.client, email: V.email || "", telephone: V.telephone || "" },
          total: rv, creeLe: new Date().toISOString(), test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test") } });
        return json(req, { url: ss.url });
      }
      const totalD = r2((Array.isArray(D.lignes) ? D.lignes : []).reduce((t: number, l: any) => t + (num(l.qte) || 1) * num(l.prix), 0) - num(D.remise) + num(D.port));
      const payeD = Array.isArray(D.paiementsRecus) ? r2(D.paiementsRecus.reduce((t: number, x: any) => t + num(x.montant), 0)) : D.acomptePaye ? num(D.acomptePaye.montant) : 0;
      const resteD = r2(totalD - payeD);
      const acD = num(D.acompte);
      const veutAcompte = b.montant === "acompte" && payeD === 0 && acD > 0 && acD < resteD;
      const ac = veutAcompte ? acD : resteD;
      if (!(ac > 0)) return json(req, { error: "rien_a_payer" }, 409);
      const quoi = veutAcompte ? "Acompte" : payeD > 0 ? "Solde" : "Règlement";
      const params: any = {
        mode: "payment",
        locale: "fr",
        expires_at: expires,
        success_url: `${SITE}/#/devis/${encodeURIComponent(token)}`,
        cancel_url: `${SITE}/#/devis/${encodeURIComponent(token)}`,
        line_items: {
          0: {
            price_data: {
              currency: "eur",
              unit_amount: cents(ac),
              product_data: { name: `${quoi} · devis ${d.data.numero}` },
            },
            quantity: 1,
          },
        },
        metadata: { type: "devis" },
        payment_intent_data: { description: `${quoi} devis ${d.data.numero}` },
      };
      const ql = b?.via === "stripe" ? null : await qontoLien(admin, `${quoi} · devis ${d.data.numero}`, ac);
      if (ql) {
        await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "devis", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", devisId: d.id, numero: d.data.numero,
          client: { nom: d.data.client, email: d.data.email || "", telephone: d.data.telephone || "" }, total: ac, creeLe: new Date().toISOString(), test: false } });
        return json(req, { url: ql.url });
      }
      if (EMAIL.test(d.data.email || "")) params.customer_email = d.data.email;
      const s = await stripeSession(params);
      await admin.from("paiements").insert({
        id: s.id,
        data: {
          type: "devis",
          statut: "en_attente",
          devisId: d.id,
          numero: d.data.numero,
          client: {
            nom: d.data.client,
            email: d.data.email || "",
            telephone: d.data.telephone || "",
          },
          total: ac,
          creeLe: new Date().toISOString(),
          test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test"),
        },
      });
      return json(req, { url: s.url });
    }
    /* ---------- rendez-vous réservé sur le site : acompte de 40 %, créneau retenu 30 minutes ---------- */
    if (b?.type === "rdv") {
      const R0: any = b.rdv || {};
      const s = (x: unknown, m: number) => String(x ?? "").trim().slice(0, m);
      const nom = s(R0.nom, 120), tel = s(R0.telephone, 30), email = s(R0.email, 160), date = s(R0.date, 10), heure = s(R0.heure, 5), message = s(R0.message, 1000);
      if (nom.length < 2 || tel.replace(/\D/g, "").length < 9 || (email && !EMAIL.test(email)) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return json(req, { error: "invalide" }, 400);
      const { data: sc } = await admin.from("site_contenu").select("data").eq("id", "rdv").maybeSingle();
      const C: any = sc?.data || {};
      const Pr = (Array.isArray(C.prestations) ? C.prestations : []).find((x: any) => x && x.nom === R0.prestation);
      if (!Pr) return json(req, { error: "invalide" }, 400);
      const { data: tarifs } = await admin.rpc("rdv_tarifs");
      const prix = num((tarifs || {})[Pr.nom]);
      if (!(prix > 0)) return json(req, { error: "sans_prix" });
      const duree = num(Pr.duree) || 60;
      const domicile = R0.lieu === "domicile";
      let frais = 0, km = 0;
      if (domicile) {
        const K: any = { tranche: 5, prix: 3, allerRetour: false, max: 0, ...(C.km || {}) };
        km = Math.round(num(R0.km));
        if (!(km >= 1 && km <= 2000) || s(R0.adresse, 200).length < 6) return json(req, { error: "invalide" }, 400);
        if (num(K.max) > 0 && km > num(K.max)) return json(req, { error: "indisponible" }, 409);
        frais = num(K.forfait) > 0 ? num(K.forfait) : Math.ceil((K.allerRetour ? km * 2 : km) / (num(K.tranche) || 5)) * num(K.prix);
      }
      // créneau : ouvert, assez tôt, et libre (rendez-vous confirmés, à confirmer, ou en attente d'acompte)
      const paris = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
      if (`${date} ${heure}` < paris(Date.now() + num(C.delaiH) * 3600e3)) return json(req, { error: "indisponible" }, 409);
      const mn = (h: string) => { const [a, c] = String(h).split(":"); return Number(a) * 60 + Number(c || 0); };
      const t = mn(heure), wd = new Date(date + "T12:00:00Z").getUTCDay() || 7;
      const plages = ((C.jours || {})[wd] || []) as string[][];
      if ((C.fermes || []).includes(date) || !plages.some((p) => p && p[0] && p[1] && mn(p[0]) <= t && t + duree <= mn(p[1]))) return json(req, { error: "indisponible" }, 409);
      const { data: occ } = await admin.rpc("rdv_occupes");
      const marge = num(C.marge);
      if ((occ || []).some((o: any) => o.jour === date && t < mn(o.heure) + (num(o.duree) || 60) + marge && t + duree + marge > mn(o.heure))) return json(req, { error: "indisponible" }, 409);
      const { data: rp } = await admin.from("reglages").select("data").eq("id", "prix").maybeSingle();
      const pct = num(rp?.data?.acomptePct) || 40;
      const acompte = Math.round((prix + frais) * pct) / 100;
      const id = crypto.randomUUID(), maint = new Date().toISOString();
      const D = { type: "rdv", origine: "site", nom, email, telephone: tel, message, statut: "Nouvelle", envoyeLe: maint, page: "#/rendezvous",
        prestation: Pr.nom, duree, date, heure, lieu: domicile ? "domicile" : "cesson", rdvStatut: "Attente acompte", expireLe: new Date(Date.now() + 30 * 60e3).toISOString(),
        prixPrestation: prix, acomptePct: pct, acompteDu: acompte, ...(domicile ? { adresseCliente: s(R0.adresse, 200), kmEstime: km, fraisDeplacement: frais } : {}) };
      const { error: e1 } = await admin.from("demandes").insert({ id, data: D });
      if (e1) throw new Error("rdv " + e1.message);
      const lib = `Acompte · ${Pr.nom} · ${date.split("-").reverse().join("/")} à ${heure}`;
      const client = { nom, email, telephone: tel };
      try {
        const ql = b?.via === "stripe" ? null : await qontoLien(admin, lib, acompte);
        if (ql) {
          await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "rdv", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", rdvId: id, client, total: acompte, creeLe: maint, test: false } });
          await admin.from("demandes").update({ data: { ...D, paiementId: "qonto_" + ql.id } }).eq("id", id);
          return json(req, { url: ql.url, suivi: "qonto_" + ql.id, acompte });
        }
        const sp: any = { mode: "payment", locale: "fr", expires_at: expires, success_url: `${SITE}/#/rendezvous`, cancel_url: `${SITE}/#/rendezvous`,
          line_items: { 0: { price_data: { currency: "eur", unit_amount: cents(acompte), product_data: { name: lib } }, quantity: 1 } }, metadata: { type: "rdv" }, payment_intent_data: { description: lib } };
        if (EMAIL.test(email)) sp.customer_email = email;
        const ss = await stripeSession(sp);
        await admin.from("paiements").insert({ id: ss.id, data: { type: "rdv", statut: "en_attente", rdvId: id, client, total: acompte, creeLe: maint, test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test") } });
        await admin.from("demandes").update({ data: { ...D, paiementId: ss.id } }).eq("id", id);
        return json(req, { url: ss.url, suivi: ss.id, acompte });
      } catch (e) {
        await admin.from("demandes").delete().eq("id", id);
        throw e;
      }
    }
    /* ---------- reste d'une facture (lien imprimé sur la facture, sans connexion) ---------- */
    if (b?.type === "facture") {
      const token = String(b.token || "");
      if (token.length < 20) return json(req, { error: "invalide" }, 400);
      const { data: rows } = await admin.from("ventes").select("id,data").eq(
        "data->>payToken",
        token,
      ).limit(1);
      const v: any = rows && rows[0];
      if (!v) return json(req, { error: "introuvable" }, 404);
      const d: any = v.data;
      const q = Math.max(1, num(d.quantite) || 1);
      const total = r2(
        q * num(d.prixTTC) + num(d.supplements) - num(d.remise) + num(d.port),
      );
      const av = d.avanceType && d.avanceType !== "Aucune"
        ? num(d.avanceMontant)
        : 0;
      const reste = r2(total - av);
      if (d.statut !== "En attente de paiement" || !(reste > 0)) {
        return json(req, { error: "rien_a_payer" }, 409);
      }
      const params: any = {
        mode: "payment",
        locale: "fr",
        expires_at: expires,
        success_url: `${SITE}/#/regler/${encodeURIComponent(token)}?ok=1`,
        cancel_url: `${SITE}/#/regler/${encodeURIComponent(token)}`,
        line_items: {
          0: {
            price_data: {
              currency: "eur",
              unit_amount: cents(reste),
              product_data: {
                name: `${av > 0 ? "Reste à payer" : "Règlement"} · ${d.designation || "facture"}${
                  d.numero ? " · facture " + d.numero : ""
                }`,
              },
            },
            quantity: 1,
          },
        },
        metadata: { type: "solde" },
        payment_intent_data: { description: `Facture ${d.numero || ""}` },
      };
      {
        const ql = b?.via === "stripe" ? null : await qontoLien(admin, `${av > 0 ? "Reste à payer" : "Règlement"} · ${d.designation || "facture"}${d.numero ? " · facture " + d.numero : ""}`, reste);
        if (ql) {
          await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "solde", origine: "facture", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", venteId: v.id, numero: d.numero || "",
            client: { nom: d.client, email: d.email || "", telephone: d.telephone || "" }, total: reste, creeLe: new Date().toISOString(), test: false } });
          return json(req, { url: ql.url });
        }
      }
      if (EMAIL.test(d.email || "")) params.customer_email = d.email;
      const s = await stripeSession(params);
      await admin.from("paiements").insert({
        id: s.id,
        data: {
          type: "solde",
          origine: "facture",
          statut: "en_attente",
          venteId: v.id,
          numero: d.numero || "",
          client: {
            nom: d.client,
            email: d.email || "",
            telephone: d.telephone || "",
          },
          total: reste,
          creeLe: new Date().toISOString(),
          test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test"),
        },
      });
      return json(req, { url: s.url });
    }
    /* ---------- solde d'une vente (depuis l'app, membres seulement) ---------- */
    if (b?.type === "solde") {
      const user = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        {
          global: {
            headers: { Authorization: req.headers.get("Authorization") || "" },
          },
        },
      );
      const { data: ok } = await user.rpc("est_membre");
      if (ok !== true) return json(req, { error: "interdit" }, 403);
      const { data: v } = await admin.from("ventes").select("id,data").eq(
        "id",
        String(b.venteId || ""),
      ).maybeSingle();
      if (!v) return json(req, { error: "introuvable" }, 404);
      const d: any = v.data;
      const q = Math.max(1, num(d.quantite) || 1);
      const total = r2(
        q * num(d.prixTTC) + num(d.supplements) - num(d.remise) + num(d.port),
      );
      const av = d.avanceType && d.avanceType !== "Aucune"
        ? num(d.avanceMontant)
        : 0;
      const reste = r2(total - av);
      if (d.statut !== "En attente de paiement" || !(reste > 0)) {
        return json(req, { error: "rien_a_payer" }, 409);
      }
      const params: any = {
        mode: "payment",
        locale: "fr",
        expires_at: now + 23 * 3600,
        success_url: `${SITE}/#/merci?solde=1`,
        cancel_url: `${SITE}/`,
        line_items: {
          0: {
            price_data: {
              currency: "eur",
              unit_amount: cents(reste),
              product_data: {
                name: `Solde · ${d.designation || "commande"}${
                  d.numero ? " · facture " + d.numero : ""
                }`,
              },
            },
            quantity: 1,
          },
        },
        metadata: { type: "solde" },
        payment_intent_data: { description: `Solde ${d.numero || ""}` },
      };
      {
        const ql = b?.via === "stripe" ? null : await qontoLien(admin, `Solde · ${d.designation || "commande"}${d.numero ? " · facture " + d.numero : ""}`, reste);
        if (ql) {
          await admin.from("paiements").insert({ id: "qonto_" + ql.id, data: { type: "solde", fournisseur: "qonto", qontoId: ql.id, statut: "en_attente", venteId: v.id, numero: d.numero || "",
            client: { nom: d.client, email: d.email || "", telephone: d.telephone || "" }, total: reste, creeLe: new Date().toISOString(), test: false } });
          return json(req, { url: ql.url, montant: reste, expire: ql.expire });
        }
      }
      if (EMAIL.test(d.email || "")) params.customer_email = d.email;
      const s = await stripeSession(params);
      await admin.from("paiements").insert({
        id: s.id,
        data: {
          type: "solde",
          statut: "en_attente",
          venteId: v.id,
          numero: d.numero || "",
          client: {
            nom: d.client,
            email: d.email || "",
            telephone: d.telephone || "",
          },
          total: reste,
          creeLe: new Date().toISOString(),
          test: (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_test"),
        },
      });
      return json(req, {
        url: s.url,
        montant: reste,
        expire: new Date((now + 23 * 3600) * 1000).toISOString(),
      });
    }
    return json(req, { error: "invalide" }, 400);
  } catch (e) {
    const m = String((e as Error)?.message || e);
    console.error("paiement", m);
    return json(req, {
      error: m === "non_configure" ? "non_configure" : "erreur",
    }, m === "non_configure" ? 200 : 500);
  }
});

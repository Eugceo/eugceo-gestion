// Fausse base de données : tout se passe en mémoire, rien ne sort de la page.
import { expect } from "@playwright/test";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jour = (n = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + n * 864e5));
const bundle = (code, lg, prix, stock) => ({ code, type: "Marchandise", modele: "Pixie Curly", construction: "Bundle (Tissage)", longueur: lg, cheveux: "Virgin Hair", couleur: "Noir Naturel", statut: "Actif", prixAchat: 30, prixBase: prix, stockDepart: stock, excel: "ok", site: { mode: "auto", prix, photos: [], enLigne: false } });
export const AN = jour().slice(0, 4);
export function donnees() {
  return {
    membres: { m: { email: "robot@example.com" } },
    produits: { b18: bundle("PC-BU18", 18, 75, 5), b20: bundle("PC-BU20", 20, 85, 2) },
    ventes: {
      v1: { numero: `EC-${AN}-001`, date: jour(-3), client: "Anna Test", email: "anna@example.com", telephone: "0600000001", adresse: "1 rue du Test", ville: "35000 Rennes", produitId: "b18", designation: "Pixie Curly 18″", quantite: 1, prixTTC: 75, remise: 0, port: 12.99, statut: "Payée", paiement: "Carte bancaire", dateEncaissement: "", avanceType: "Aucune", destination: "France métropolitaine", packaging: "Bundle", etape: "À préparer", excel: "ok" },
      v2: { numero: `EC-${AN}-002`, date: jour(-2), client: "Bella Test", email: "bella@example.com", telephone: "0600000002", adresse: "2 rue du Test", ville: "97300 Cayenne", produitId: "b20", designation: "Pixie Curly 20″", quantite: 1, prixTTC: 85, remise: 0, port: 19, statut: "En attente de paiement", paiement: "Carte bancaire", dateEncaissement: "", avanceType: "Aucune", destination: "Guyane", packaging: "Bundle", etape: "À préparer", excel: "ok" },
    },
    achats: {}, depenses: { d1: { ref: "D-00001", date: jour(-5), fournisseur: "La Poste", description: "Envoi", categorie: "Expédition des commandes", montant: 12, datePaiement: jour(-5), justificatif: "Oui", excel: "ok" } },
    financement: {}, abonnements: {}, mouvements: {}, matieres: {}, devis: {}, demandes: {}, codes_promo: {}, visuels: {}, banque: {}, stripe: {}, site_contenu: { attente: { ouvert: false } },
    reglages: {
      prix: { lotsCompo: [{ m: "Pixie Curly", items: [{ produitId: "b18", qte: 2 }, { produitId: "b20", qte: 1 }], rem: 15, nom: "" }], livraisonFR: 12.99, livraisonDOM: 19, acomptePct: 40, pose_simple: 35, pose_layers: 65, pose_tissage: 70, multPrix: 2, multMin: 2, fraisVente: 0.05, margeMin: 0.2, margeMinBundle: 0.3, arrondi: 5 },
      societe: { denomination: "EUGCEO", forme: "SASU", capital: 1000, adresse: "8 bis rue Abel", cpVille: "75012 Paris", siren: "131 506 990", villeRcs: "Paris", president: "Eugène Arnaud SAITI", email: "contact@eugceo.fr", site: "eugceo.fr", tva: "Non" },
    },
  };
}
export async function ouvrirApp(page, { base = donnees(), verrou = false, accueil = true } = {}) {
  const env = { base, erreurs: [], appels: [], inconnus: [] };
  let ouvert = !verrou;
  page.on("pageerror", (e) => env.erreurs.push(String(e)));
  const H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
  const exp = Math.floor(Date.now() / 1000) + 3600, user = { id: "u1", aud: "authenticated", role: "authenticated", email: "robot@example.com" };
  const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", exp, session_id: "s1", email: user.email, role: "authenticated" })}.x`, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: exp, user };
  // pas de mise en cache de l'app pendant le test
  await page.addInitScript(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register = () => new Promise(() => {}); });
  await page.routeWebSocket(/supabase\.co/, () => {});
  await page.route(/^https:\/\/(?!127\.)/, async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method();
    const rep = (b, status = 200) => r.fulfill({ status, headers: H, body: b === undefined ? "" : JSON.stringify(b) });
    if (m === "OPTIONS") return rep();
    if (!/supabase\.co$/.test(u.hostname)) { env.inconnus.push(u.hostname); return r.abort(); }
    const p = u.pathname;
    if (p.includes("/auth/")) return rep(p.endsWith("/user") ? user : session);
    if (p.includes("/functions/")) {
      const f = p.split("/").pop(), c = q.postDataJSON() || {}; env.appels.push({ f, c });
      if (f === "coffre") {
        if (c.action === "verrouiller" && verrou) ouvert = false;
        if (c.action === "code") { if (c.code !== "123456") return rep({ error: "code" }); ouvert = true; return rep({ ok: true, jusqua: new Date(exp * 1000).toISOString() }); }
        return rep({ ok: true, code: true, cles: 0, appareils: [], jusqua: ouvert ? new Date(exp * 1000).toISOString() : null });
      }
      return rep({ ok: true });
    }
    if (p.includes("/rpc/")) return rep(null);
    if (p.includes("/storage/")) return rep({ Key: "x", signedURL: "/x" });
    const t = p.split("/").pop(), T = (base[t] = base[t] || {});
    const cond = [...u.searchParams].filter(([, v]) => v.startsWith("eq.")).map(([k, v]) => [k, v.slice(3)]);
    const lignes = () => Object.entries(T).map(([id, data]) => (t === "membres" ? { id, ...data } : { id, data })).filter((x) => cond.every(([k, v]) => String(x[k]) === v));
    if (m === "GET" || m === "HEAD") { const L = lignes(); return rep((q.headers().accept || "").includes("pgrst.object") ? L[0] ?? null : L, (q.headers().accept || "").includes("pgrst.object") && !L[0] ? 406 : 200); }
    if (m === "POST") for (const x of [].concat(q.postDataJSON())) T[x.id] = x.data;
    if (m === "PATCH") { const x = q.postDataJSON(); for (const l of lignes()) if (x.data) T[l.id] = x.data; }
    if (m === "DELETE") for (const l of lignes()) delete T[l.id];
    await rep(undefined, 201);
    // la vraie base prévient l'app à chaque changement : ici on lui demande de relire
    setTimeout(() => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))).catch(() => {}), 30);
  });
  await page.goto("/");
  await page.fill("#lgEmail", "robot@example.com"); await page.fill("#lgPw", "motdepasse");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.locator("#login")).toBeHidden();
  if (accueil) await expect(page.locator("#view")).toContainText(/Bonjour|Bonsoir/);
  if (accueil) await page.waitForFunction(() => S.loaded.size >= COLS.length && S.reglagesOk && COFFRE.charge);
  else await page.waitForFunction(() => dbState === "refus");
  return env;
}

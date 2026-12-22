// Robot de l'app de gestion : il fait les gestes du quotidien à votre place, sur une fausse base.
import { test, expect } from "@playwright/test";
import { ouvrirApp, donnees, AN } from "./faux.js";

const PAGES = "aide ambassadrices banque bilan caisse compta controles demandes dettes devis encaisser expeditions factures inventaire justificatifs notifs plus prix rdv rdvreglages referentiel reglages resultat securite services site societe stripe tresorerie tva vendre visuels".split(" ");
const tel = (i) => i.project.name === "telephone";
const page_ = (page, p, id) => page.evaluate(([p, id]) => { closeSheet(true); S.page = p; S.pageId = id || null; render(); }, [p, id]);
const enregistrer = (page) => page.locator("#sheet form button[type=submit]").last().click();
const sansErreur = (env) => expect(env.erreurs, "erreurs dans l'app").toEqual([]);
const nouvelle = (env) => Object.entries(env.base.ventes).find(([id]) => !["v1", "v2"].includes(id))?.[1];

async function remplirPanier(page, i, cat, nom) {
  await page_(page, "vendre");
  await page.locator(`[data-act="k-cat"][data-c="${cat}"]`).click();
  await page.locator('[data-act="k-add"]', { hasText: nom }).first().click();
  if (tel(i)) await page.locator('.kbar[data-act="k-vue"]').click();
}
const payer = (page, v) => page.locator(`#sheet [data-act="pay-choix"][data-v="${v}"]`).click();
async function modifierVente(page, id, f) {
  await page.evaluate((id) => openForm("ventes", id), id);
  await f();
  await enregistrer(page);
}

test("connexion : adresse non autorisée refusée", async ({ page }) => {
  const base = donnees(); base.membres = {};
  await ouvrirApp(page, { base, accueil: false });
  await expect(page.locator("#view")).toContainText("n'est pas autorisée");
  expect(await page.evaluate(() => [dbState, S.ventes.length])).toEqual(["refus", 0]);
});

test("accueil : les chiffres du mois sont justes", async ({ page }) => {
  const env = await ouvrirApp(page);
  await expect(page.locator("#view")).toContainText("104 €");
  sansErreur(env);
});

test("espace protégé : fermé sans le code, ouvert avec", async ({ page }) => {
  const env = await ouvrirApp(page, { verrou: true });
  await page_(page, "reglages");
  await expect(page.locator("#lkCode")).toBeVisible();
  await expect(page.locator("#view")).not.toContainText("Se déconnecter");
  await page.fill("#lkCode", "123456");
  await expect(page.locator("#view")).toContainText("Se déconnecter");
  sansErreur(env);
});

test("caisse : vendre un bundle", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Bundles", "18″");
  await page.locator('[data-act="k-suite"]').click();
  await page.fill("#client", "Clara Test");
  await payer(page, "Carte bancaire");
  await enregistrer(page);
  await expect.poll(() => nouvelle(env)?.numero).toBe(`EC-${AN}-003`);
  expect(nouvelle(env)).toMatchObject({ client: "Clara Test", produitId: "b18", quantite: 1, prixTTC: 75 });
  await expect.poll(() => page.evaluate(() => stockQty(prod("b18")))).toBe(3);
  sansErreur(env);
});

test("caisse : vendre un lot retire chaque bundle du stock", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Lots", "Pixie");
  await expect(page.locator("#view")).toContainText("220 €");
  await page.locator('[data-act="k-suite"]').click();
  await page.fill("#client", "Clara Test");
  await payer(page, "Carte bancaire");
  await enregistrer(page);
  await expect.poll(() => nouvelle(env)?.prixTTC).toBe(220);
  expect(nouvelle(env).lotItems).toEqual([{ produitId: "b18", qte: 2 }, { produitId: "b20", qte: 1 }]);
  await expect.poll(() => page.evaluate(() => [stockQty(prod("b18")), stockQty(prod("b20"))])).toEqual([2, 0]);
  sansErreur(env);
});

test("caisse : une remise baisse le total et apparaît sur la facture", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Bundles", "18″");
  await page.locator('[data-act="k-rem"][data-i="0"]').click();
  await page.fill('[data-krem="0"]', "10");
  await expect(page.locator("#kTot")).toContainText("65 €");
  await page.locator('[data-act="k-suite"]').click();
  await page.fill("#client", "Clara Test");
  await payer(page, "Carte bancaire");
  await enregistrer(page);
  await expect.poll(() => nouvelle(env)?.remise).toBe(10);
  const id = Object.keys(env.base.ventes).find((k) => !["v1", "v2"].includes(k));
  await page_(page, "facture", id);
  await expect(page.locator("#invoice .iv-total")).toContainText("65,00 €");
  sansErreur(env);
});

test("caisse : enregistrer sans choisir le paiement est refusé", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Bundles", "18″");
  await page.locator('[data-act="k-suite"]').click();
  await page.fill("#client", "Clara Test");
  await enregistrer(page);
  await expect(page.locator("#formErr")).toContainText("comment la cliente paie");
  expect(nouvelle(env)).toBeUndefined();
});

test("caisse : espèces ou pas encore payée, bien notés", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  for (const [v, statut, moyen] of [["Espèces", "Payée", "Espèces"], ["Pas encore payée", "En attente de paiement", null]]) {
    await remplirPanier(page, i, "Bundles", "18″");
    await page.locator('[data-act="k-suite"]').click();
    await page.fill("#client", "Test " + v);
    await payer(page, v);
    await enregistrer(page);
    await expect.poll(() => Object.values(env.base.ventes).find((x) => x.client === "Test " + v)?.statut).toBe(statut);
    const x = Object.values(env.base.ventes).find((x) => x.client === "Test " + v);
    if (moyen) expect(x.paiement).toBe(moyen); else expect(x.dateEncaissement).toBe("");
    await page.waitForFunction(() => S.page !== "vendre" && !CAISSE.items.length); // la caisse a fini de se vider
  }
  sansErreur(env);
});

test("caisse : Tap to Pay propose d'ouvrir Qonto avec le montant", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Bundles", "18″");
  await page.locator('[data-act="k-suite"]').click();
  await page.fill("#client", "Clara Test");
  await page.locator('[data-act="vente-go"][data-m="tap"]').click();
  await expect(page.locator('#sheet [data-act="tap-qonto"]')).toHaveAttribute("data-m", "75,00");
  expect(nouvelle(env).statut).toBe("En attente de paiement");
  await page.locator('#sheet [data-act="tap-ok"]').click();
  await expect.poll(() => nouvelle(env).statut).toBe("Payée");
  expect(nouvelle(env).paiement).toBe("Carte bancaire");
  sansErreur(env);
});

test("vente sans nom de cliente : refusée", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await remplirPanier(page, i, "Bundles", "18″");
  await page.locator('[data-act="k-suite"]').click();
  await enregistrer(page);
  await expect(page.locator("#formErr")).toBeVisible();
  expect(nouvelle(env)).toBeUndefined();
});

test("facture payée : compléter la date d'encaissement ne crée pas d'avoir", async ({ page }) => {
  const env = await ouvrirApp(page);
  await modifierVente(page, "v1", () => page.fill("#dateEncaissement", `${AN}-12-01`));
  await expect.poll(() => env.base.ventes.v1.dateEncaissement).toBe(`${AN}-12-01`);
  expect(env.base.ventes.v1.numero).toBe(`EC-${AN}-001`);
  expect(env.base.ventes.v1.avoirs).toBeUndefined();
  sansErreur(env);
});

test("facture payée : corriger le moyen de paiement ne crée pas d'avoir", async ({ page }) => {
  const env = await ouvrirApp(page);
  await modifierVente(page, "v1", () => page.selectOption("#paiement", "Espèces"));
  await expect.poll(() => env.base.ventes.v1.paiement).toBe("Espèces");
  expect(env.base.ventes.v1.numero).toBe(`EC-${AN}-001`);
  expect(env.base.ventes.v1.avoirs).toBeUndefined();
});

test("facture payée : changer le prix crée un avoir et une nouvelle facture", async ({ page }) => {
  const env = await ouvrirApp(page);
  await modifierVente(page, "v1", () => page.fill("#prixTTC", "70"));
  await expect.poll(() => env.base.ventes.v1.numero).toBe(`EC-${AN}-003`);
  const v = env.base.ventes.v1;
  expect(v.avoirs).toHaveLength(1);
  expect(v.avoirs[0]).toMatchObject({ numero: `AV-${AN}-001`, facture: `EC-${AN}-001`, montant: 87.99 });
  await page_(page, "avoir", `v1|AV-${AN}-001`);
  sansErreur(env);
});

test("facture payée : renommer la fiche produit ne touche pas aux factures déjà faites", async ({ page }) => {
  const base = donnees(); base.produits.b18.modele = "Deep Wave";
  const env = await ouvrirApp(page, { base });
  await modifierVente(page, "v1", () => page.selectOption("#etape", "Livrée"));
  await expect.poll(() => env.base.ventes.v1.etape).toBe("Livrée");
  expect(env.base.ventes.v1.designation).toBe("Pixie Curly 18″");
  expect(env.base.ventes.v1.avoirs).toBeUndefined();
});

test("enregistrer du premier coup, même juste après une saisie", async ({ page }, i) => {
  const env = await ouvrirApp(page);
  await page.evaluate(() => openForm("ventes", "v1"));
  await page.fill("#prixTTC", "70");
  const b = page.locator("#sheet form button[type=submit]").last();
  if (tel(i)) await b.tap(); else await b.click();
  await expect.poll(() => env.base.ventes.v1.remise).toBe(5);
  await page.waitForTimeout(900);
  expect(Object.keys(env.base.ventes)).toHaveLength(2);
  expect(env.base.ventes.v1.avoirs).toHaveLength(1); // une seule fois, pas deux
});

test("facture en attente : la passer en payée garde son numéro", async ({ page }) => {
  const env = await ouvrirApp(page);
  await modifierVente(page, "v2", async () => { await page.selectOption("#statut", "Payée"); await page.fill("#dateEncaissement", `${AN}-12-02`); });
  await expect.poll(() => env.base.ventes.v2.statut).toBe("Payée");
  expect(env.base.ventes.v2.numero).toBe(`EC-${AN}-002`);
  expect(env.base.ventes.v2.avoirs).toBeUndefined();
});

test("facture : total, société, TVA et médiateur affichés", async ({ page }) => {
  const base = donnees(); base.ventes.v1.date = `${Number(AN) + 1}-01-05`;
  const env = await ouvrirApp(page, { base });
  await page_(page, "facture", "v1");
  const f = page.locator("#invoice");
  for (const t of ["Anna Test", "87,99 €", "131 506 990", "article 293 B", "CM2C", `EC-${AN}-001`]) await expect(f).toContainText(t);
  sansErreur(env);
});

test("devis : le créer, l'afficher, rien n'est envoyé", async ({ page }) => {
  const env = await ouvrirApp(page);
  await page.evaluate(() => openDevis());
  await page.fill("#dv_client", "Dora Test"); await page.fill("#dv_email", "dora@example.com");
  await page.selectOption("#dvPrestaAdd", "b18");
  await page.fill("#dv_port", "19");
  await expect(page.locator("#dvTot")).toContainText("94,00 €");
  await enregistrer(page);
  await expect.poll(() => Object.values(env.base.devis).length).toBe(1);
  expect(Object.values(env.base.devis)[0]).toMatchObject({ numero: `DV-${AN}-001`, statut: "Brouillon", total: 94 });
  const d = page.locator("#view article.invoice");
  for (const t of ["Dora Test", "94,00 €", "CM2C"]) await expect(d).toContainText(t);
  expect(env.appels.filter((a) => /mail/.test(a.f))).toEqual([]);
  sansErreur(env);
});

test("devis sans ligne : refusé", async ({ page }) => {
  const env = await ouvrirApp(page);
  await page.evaluate(() => openDevis());
  await page.fill("#dv_client", "Dora Test");
  await enregistrer(page);
  await expect(page.locator("#formErr")).toBeVisible();
  expect(Object.keys(env.base.devis)).toHaveLength(0);
});

test("devis accepté : il devient une vente au bon montant", async ({ page }) => {
  const base = donnees();
  base.devis.q1 = { numero: `DV-${AN}-001`, date: new Date().toISOString().slice(0, 10), client: "Dora Test", email: "dora@example.com", ville: "35000 Rennes", lignes: [{ qte: 1, libelle: "Pixie Curly 18″", prix: 75, produitId: "b18" }], port: 12.99, remise: "", total: 87.99, statut: "Accepté", accepteLe: new Date().toISOString(), token: "t" };
  const env = await ouvrirApp(page, { base });
  await page_(page, "devisv", "q1");
  await page.locator('#view [data-act="dv-vente"]').first().click();
  await expect(page.locator("#sheet #client")).toHaveValue("Dora Test");
  await expect(page.locator("#sheet #payBox")).toHaveCount(0); // déjà « à encaisser » : pas de question
  await enregistrer(page);
  await expect.poll(() => nouvelle(env)?.client).toBe("Dora Test");
  expect(nouvelle(env).statut).toBe("En attente de paiement");
  await expect.poll(() => page.evaluate(() => venteTotal(S.ventes.find((v) => v.client === "Dora Test") || {}))).toBe(87.99);
  await expect.poll(() => env.base.devis.q1.venteId).toBeTruthy();
  sansErreur(env);
});

test("tous les écrans s'ouvrent sans erreur et sans déborder", async ({ page }) => {
  test.setTimeout(90000);
  const env = await ouvrirApp(page);
  const soucis = [];
  const ecrans = [["", "accueil"], ["", "ventes"], ["", "stock"], ["", "frais"], ["", "carnet"], ...PAGES.map((p) => [p, "accueil"])];
  for (const [p, t] of ecrans) {
    await page.evaluate(([p, t]) => { closeSheet(true); S.page = p || null; S.tab = t; S.pageId = null; render(); }, [p, t]);
    await page.waitForTimeout(120);
    const r = await page.evaluate(() => ({ txt: document.querySelector("#view").innerText.trim(), large: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    const nom = p || t;
    if (r.txt.length < 5) soucis.push(nom + " : vide");
    if (/undefined|NaN|\[object/.test(r.txt)) soucis.push(nom + " : " + r.txt.match(/.{0,30}(undefined|NaN|\[object).{0,30}/)[0]);
    if (r.large > 2) soucis.push(`${nom} : déborde de ${r.large} px`);
    for (const e of env.erreurs.splice(0)) soucis.push(nom + " : " + e);
  }
  expect(soucis).toEqual([]);
});

// ---------- rendez-vous ----------
const hier = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() - 864e5));
const rdv = (nom, extra = {}) => ({ type: "rdv", avec: "cliente", nom, telephone: "06 11 22 33 44", email: nom.split(" ")[0].toLowerCase() + "@example.com", prestation: "Pose simple", duree: 90, date: hier, heure: "10:00", lieu: "salon", rdvStatut: "Confirmé", statut: "Traitée", ...extra });
const ouvrirJour = (page, id) => page.evaluate(([j, id]) => { closeSheet(true); S.page = "rdv"; S.rdvFilter = "mois"; S.rdvMois = j.slice(0, 7); S.rdvJour = j; render(); }, [hier, id]);

test("rendez-vous passé ouvert depuis le calendrier : honoré, vente créée, il sort du calendrier", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Rita Test");
  const env = await ouvrirApp(page, { base });
  await ouvrirJour(page);
  const ligne = page.locator('#view .ag-j [data-act="rdv-edit"][data-id="r1"]');
  await expect(ligne).toContainText("honoré ?");
  await ligne.click();
  await expect(page.locator("#sheet")).toContainText("Le rendez-vous a-t-il été honoré ?");
  await page.locator('#sheet [data-act="rdv-vente"]').click();
  await expect(page.locator("#sheet #client")).toHaveValue("Rita Test");
  await expect(page.locator("#sheet .psPrix").first()).toHaveValue("35");
  await payer(page, "Carte bancaire");
  await enregistrer(page);
  await expect.poll(() => env.base.demandes.r1.venteId).toBeTruthy();
  expect(env.base.demandes.r1.honore).toBe(true);
  expect(env.base.ventes[env.base.demandes.r1.venteId]).toMatchObject({ client: "Rita Test", statut: "Payée" });
  await ouvrirJour(page);
  await expect(page.locator('#view [data-act="rdv-edit"][data-id="r1"]')).toHaveCount(0);
  await page.evaluate(() => { S.rdvFilter = "passes"; render(); });
  await expect(page.locator("#view")).toContainText("Rita Test");
  sansErreur(env);
});

test("rendez-vous non honoré : avertissement, puis cliente à surveiller au 2e", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Nina Test", { date: "2026-11-02" }); base.demandes.r2 = rdv("Nina Test");
  const env = await ouvrirApp(page, { base });
  const msgs = []; page.on("dialog", (d) => { msgs.push(d.message()); d.accept(); });
  await page.evaluate(() => openRdvNouveau(rdvListe().find((x) => x.id === "r1")));
  await page.locator('#sheet [data-act="rdv-honore"][data-v="0"]').click();
  await expect.poll(() => env.base.demandes.r1.honore).toBe(false);
  expect(msgs[0]).toContain("Au 2e rendez-vous non honoré");
  await page.evaluate(() => openRdvNouveau(rdvListe().find((x) => x.id === "r2")));
  await expect(page.locator("#sheet")).toContainText("n'est pas venue à un rendez-vous");
  await page.locator('#sheet [data-act="rdv-honore"][data-v="0"]').click();
  await expect.poll(() => env.base.demandes.r2.honore).toBe(false);
  expect(msgs[1]).toContain("clientes à surveiller");
  await ouvrirJour(page);
  await expect(page.locator('#view [data-act="rdv-edit"][data-id="r2"]')).toHaveCount(0); // non honoré : sorti du calendrier
  await page_(page, "rdv"); await page.evaluate(() => { S.rdvFilter = "surveiller"; render(); });
  await expect(page.locator("#view .cards")).toContainText("Nina Test");
  await page.evaluate(() => openRdvNouveau());
  await page.fill("#rn_nom", "Nina Test");
  await expect(page.locator("#rn_alerte")).toContainText("Cliente à surveiller");
  sansErreur(env);
});

test("rendez-vous passé dont la vente est payée : honoré tout seul et sorti du calendrier", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Paula Test", { venteId: "v1" });
  const env = await ouvrirApp(page, { base });
  expect(await page.evaluate(() => { const d = rdvListe()[0]; return [rdvHon(d), rdvAMarquer(d), rdvHorsCal(d)]; })).toEqual([true, false, true]);
  await ouvrirJour(page);
  await expect(page.locator('#view [data-act="rdv-edit"][data-id="r1"]')).toHaveCount(0);
  sansErreur(env);
});

// ---------- acompte des rendez-vous ----------
const dans = (h) => { const d = new Date(Date.now() + h * 3600e3); const j = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d); return { date: j, heure: "10:00" }; };
const acompte = { acomptePaye: { montant: 14, le: new Date().toISOString(), paiementId: "qonto_x" }, origine: "site" };

test("acompte : déduit de la vente créée depuis le rendez-vous", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Alba Test", acompte);
  const env = await ouvrirApp(page, { base });
  await page.evaluate(() => openRdvNouveau(rdvListe()[0]));
  await expect(page.locator("#sheet")).toContainText("acompte payé 14,00");
  await page.locator('#sheet [data-act="rdv-vente"]').click();
  await expect(page.locator("#sheet #payBox")).toHaveCount(0);
  await enregistrer(page);
  await expect.poll(() => env.base.demandes.r1.venteId).toBeTruthy();
  const v = env.base.ventes[env.base.demandes.r1.venteId];
  expect(v).toMatchObject({ statut: "En attente de paiement", avanceType: "Acompte", avanceMontant: 14 });
  expect(await page.evaluate((id) => venteReste(S.ventes.find((x) => x.id === id)), env.base.demandes.r1.venteId)).toBe(21);
  sansErreur(env);
});

test("acompte : annulation par la cliente, gardé à moins de 48 h, remboursé au-delà", async ({ page }) => {
  const base = donnees();
  base.demandes.tard = rdv("Tara Test", { ...acompte, ...dans(30) });
  base.demandes.tot = rdv("Tina Test", { ...acompte, ...dans(24 * 5) });
  const env = await ouvrirApp(page, { base });
  page.on("dialog", (d) => d.accept());
  await page_(page, "rdv"); await page.evaluate(() => { S.rdvFilter = "avenir"; render(); });
  for (const id of ["tard", "tot"]) {
    await page.evaluate(() => { S.rdvFilter = "avenir"; render(); });
    await page.locator(`#view [data-act="rdv-st"][data-id="${id}"][data-par="cliente"]`).click();
    await expect.poll(() => env.base.demandes[id].rdvStatut).toBe("Annulé");
  }
  await expect.poll(() => [env.base.demandes.tard.rdvStatut, env.base.demandes.tot.rdvStatut]).toEqual(["Annulé", "Annulé"]);
  await expect.poll(() => page.evaluate(() => rdvListe().map((d) => [d.id, rdvAcompteEtat(d).etat]).sort())).toEqual([["tard", "garde"], ["tot", "rembourser"]]);
  await page.evaluate(() => { S.rdvFilter = "autres"; render(); });
  await expect(page.locator("#view")).toContainText("1 acompte à rembourser");
  await page.locator('#view [data-act="rdv-rembourse"][data-id="tot"]').click();
  await expect.poll(() => env.base.demandes.tot.rembourseLe).toBeTruthy();
  await page.locator('#view [data-act="rdv-garde-vente"][data-id="tard"]').click();
  await enregistrer(page);
  await expect.poll(() => env.base.demandes.tard.venteId).toBeTruthy();
  expect(env.base.ventes[env.base.demandes.tard.venteId]).toMatchObject({ statut: "Payée", client: "Tara Test" });
  sansErreur(env);
});

test("acompte : rendez-vous refusé par nous, acompte à rembourser", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Rosa Test", { ...acompte, ...dans(24 * 3), rdvStatut: "À confirmer" });
  const env = await ouvrirApp(page, { base });
  page.on("dialog", (d) => d.accept());
  await page_(page, "rdv"); await page.evaluate(() => { S.rdvFilter = "confirmer"; render(); });
  await page.locator('#view [data-act="rdv-st"][data-id="r1"][data-st="Refusé"]').click();
  await expect.poll(() => env.base.demandes.r1.rdvStatut).toBe("Refusé");
  await expect.poll(() => page.evaluate(() => rdvAcompteEtat(rdvListe()[0]).etat)).toBe("rembourser");
  sansErreur(env);
});

test("lien de solde : le message parle de prestation pour une pose, de création pour un article", async ({ page }) => {
  const base = donnees();
  base.produits.pose = { code: "PS-POSE", type: "Prestation", modele: "Pose simple", statut: "Actif", prixBase: 35, site: { mode: "auto", prix: 35 } };
  base.ventes.v3 = { ...base.ventes.v2, numero: `EC-${AN}-003`, produitId: "pose", designation: "Pose simple", prixTTC: 35, port: 0, adresse: "", ville: "" };
  const env = await ouvrirApp(page, { base });
  expect(await page.evaluate(() => [venteGenre(S.ventes.find((v) => v.id === "v3")), venteGenre(S.ventes.find((v) => v.id === "v2"))])).toEqual(["prestation", "envoi"]);
  expect(await page.evaluate(() => slTexte(S.ventes.find((v) => v.id === "v3"), "ask"))).not.toContain("création est prête");
  expect(await page.evaluate(() => slTexte(S.ventes.find((v) => v.id === "v2"), "ask"))).toContain("création est prête");
  await page.evaluate(() => openForm("ventes", "v3"));
  await page.locator('#sheet [data-act="solde-link"]').first().click();
  await expect(page.locator("#sheet")).toContainText("Lien prêt (35,00");
  const t = await page.evaluate(() => window.__slShare.text);
  expect(t).toContain("eugceo.fr/#/regler/"); expect(t).toContain("*35,00"); expect(t).toContain("prestation"); expect(t).not.toContain("qonto");
  expect(env.appels.filter((a) => a.f === "paiement-creer")).toEqual([]); // aucun paiement créé tant que la cliente n'a pas cliqué
  sansErreur(env);
});

test("rendez-vous : une vente faite à part, même cliente même jour, le sort aussi du calendrier", async ({ page }) => {
  const base = donnees(); base.demandes.r1 = rdv("Anna Test", { date: base.ventes.v1.date, honore: true });
  const env = await ouvrirApp(page, { base });
  expect(await page.evaluate(() => { const d = rdvListe()[0]; return [rdvVente(d)?.id, rdvHorsCal(d)]; })).toEqual(["v1", true]);
  sansErreur(env);
});

test("retrait en main propre : la cliente signe, la remise est notée", async ({ page }, i) => {
  const base = donnees(); base.ventes.v1 = { ...base.ventes.v1, adresse: "Retrait sur rendez-vous", ville: "", port: 0 };
  const env = await ouvrirApp(page, { base });
  await page_(page, "expedition", "v1");
  await expect(page.locator("#view")).toContainText("Retrait en main propre");
  await expect(page.locator("#view")).not.toContainText("Numéro de suivi");
  await page.waitForTimeout(600);
  const c = page.locator("#sigPad"); await c.scrollIntoViewIfNeeded(); const bb = await c.boundingBox();
  await page.mouse.move(bb.x + 20, bb.y + 40); await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(bb.x + 20 + k * 15, bb.y + 40 + (k % 2) * 30);
  await page.mouse.up();
  await page.evaluate(() => render()); // l'écran se redessine : la signature doit rester
  expect(await page.evaluate(() => SIG.traits > 5 && !!SIG.img)).toBe(true);
  await page.locator('[data-act="remise-ok"]').click();
  await expect.poll(() => env.base.ventes.v1.etape).toBe("Retirée en main propre");
  expect(env.base.ventes.v1.exp.signature.p).toMatch(/^v1\/signature-/);
  expect(env.base.ventes.v1.remiseLe).toBeTruthy();
  await expect(page.locator("#view")).toContainText("Remis le");
  sansErreur(env);
});

test("retrait sans signature : il faut confirmer une seconde fois", async ({ page }) => {
  const base = donnees(); base.ventes.v1 = { ...base.ventes.v1, adresse: "Retrait sur rendez-vous", ville: "", port: 0 };
  const env = await ouvrirApp(page, { base });
  await page_(page, "expedition", "v1");
  const b = page.locator('[data-act="remise-ok"]');
  await b.click(); await expect(b).toContainText("sans signature");
  expect(env.base.ventes.v1.etape).toBe("À préparer");
  await b.click();
  await expect.poll(() => env.base.ventes.v1.remiseSansSignature).toBe(true);
});

test("rendez-vous : ambiance enregistrée, temps bloqué respecté", async ({ page }) => {
  const base = donnees();
  base.site_contenu.rdv = { prestations: [{ nom: "Pose simple", duree: 90, bloc: 180 }, { nom: "Pose de tissage", duree: 240, heures: ["10:00", "14:00"] }], jours: {}, marge: 0 };
  base.demandes.r1 = rdv("Lina Test", { date: "2030-03-04", heure: "10:00", bloc: 180 });
  const env = await ouvrirApp(page, { base });
  expect(await page.evaluate(() => [!!rdvChevauche("2030-03-04", "12:00", 90, null), !!rdvChevauche("2030-03-04", "13:00", 90, null)])).toEqual([true, false]);
  await page.evaluate(() => openRdvNouveau());
  await page.fill("#rn_nom", "Mia Test"); await page.fill("#rn_date", "2030-03-05"); await page.fill("#rn_heure", "10:00");
  await page.selectOption("#rn_amb", "Un petit Papotin");
  await enregistrer(page);
  await expect.poll(() => Object.values(env.base.demandes).find((d) => d.nom === "Mia Test")?.ambiance).toBe("Un petit Papotin");
  expect(Object.values(env.base.demandes).find((d) => d.nom === "Mia Test").bloc).toBe(180);
  sansErreur(env);
});

test("réglages des rendez-vous : temps bloqué et heures imposées gardés", async ({ page }) => {
  const base = donnees();
  base.site_contenu.rdv = { prestations: [{ nom: "Pose simple", duree: 90, bloc: 180 }, { nom: "Pose de tissage", duree: 240, heures: ["10:00", "14:00"] }], jours: {}, marge: 0 };
  const env = await ouvrirApp(page, { base });
  await page_(page, "rdvreglages");
  await expect(page.locator(".rdvp .rpH").nth(1)).toHaveValue("10:00, 14:00");
  await page.locator(".rdvp .rpH").nth(1).fill("10h, 14h30");
  await page.locator("#rdvForm button[type=submit], #rdvForm [data-act=save]").first().click();
  await expect.poll(() => env.base.site_contenu.rdv.prestations?.[1]?.heures).toEqual(["10:00", "14:30"]);
  expect(env.base.site_contenu.rdv.prestations[0]).toMatchObject({ nom: "Pose simple", duree: 90, bloc: 180 });
});


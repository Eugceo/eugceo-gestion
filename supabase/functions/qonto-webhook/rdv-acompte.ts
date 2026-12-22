// Rendez-vous réservé sur le site : acompte reçu.
// Confirmé tout de suite si le créneau est vraiment libre ; sinon « à confirmer », avec une alerte.
// Partagé par qonto-webhook et stripe-webhook (les outils d'e-mail viennent de la fonction qui appelle).
export type Outils = { num: (v: unknown) => number; eur: (x: number) => string; salut: (x: string) => string; mail: (to: string, sujet: string, texte: string) => Promise<void> };
const jourRdv = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const minRdv = (h: string) => { const [a, b] = String(h || "0:0").split(":"); return Number(a) * 60 + Number(b || 0); };
const heureTxt = (h: string) => String(h || "").replace(":", " h ");

export async function rdvAcompte(admin: any, P: any, pid: string, recu: number, o: Outils) {
  const { data: r } = await admin.from("demandes").select("id,data").eq("id", P.rdvId).maybeSingle();
  if (!r) return;
  const D: any = r.data;
  if (D.acomptePaye) return;
  const now = new Date().toISOString();
  // le créneau est-il toujours libre ? (paiement arrivé après les 30 minutes, ou autre réservation entre-temps)
  const { data: sc } = await admin.from("site_contenu").select("data").eq("id", "rdv").maybeSingle();
  const marge = o.num(sc?.data?.marge);
  const bloc = (x: any) => o.num(x.bloc) || o.num(x.duree) || 60;
  const { data: memeJour } = await admin.from("demandes").select("id,data").eq("data->>type", "rdv").eq("data->>date", D.date);
  const t = minRdv(D.heure), fin = t + bloc(D);
  const conflit = (memeJour || []).some((x: any) => {
    const X = x.data || {};
    if (x.id === r.id) return false;
    const actif = ["À confirmer", "Confirmé"].includes(X.rdvStatut || "À confirmer") || (X.rdvStatut === "Attente acompte" && String(X.expireLe || "") > now);
    return actif && minRdv(X.heure) < fin + marge && t < minRdv(X.heure) + bloc(X) + marge;
  });
  const ok = !conflit;
  await admin.from("demandes").update({ data: { ...D, rdvStatut: ok ? "Confirmé" : "À confirmer", statut: ok ? "Traitée" : "Nouvelle", ...(ok ? { traiteLe: now, confirmeAuto: now, prevenue: now } : { conflit: true }),
    expireLe: null, acomptePaye: { montant: recu, le: now, paiementId: pid } }, updated_at: now }).eq("id", r.id);
  const quand = `${jourRdv(D.date)} à ${heureTxt(D.heure)}`;
  await admin.from("demandes").insert({ id: crypto.randomUUID(), data: { type: "paiement", nom: D.nom || "Cliente", email: D.email || "", telephone: D.telephone || "", statut: "Nouvelle", envoyeLe: now,
    paiementId: pid, montant: recu, rdvId: r.id, alerte: !ok,
    message: ok
      ? `Rendez-vous confirmé automatiquement (acompte de ${o.eur(recu)} reçu) : ${D.nom || "la cliente"}, ${D.prestation || ""}, ${quand}${D.lieu === "domicile" ? ", chez elle" : ""}${D.ambiance ? " · " + D.ambiance : ""}.`
      : `Acompte de ${o.eur(recu)} reçu pour ${D.nom || "la cliente"}, ${D.prestation || ""}, ${quand}, mais ce créneau n'est plus libre (paiement arrivé après les 30 minutes). Proposez un autre horaire, ou remboursez l'acompte.` } });
  try { await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/notifier-rdv`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }) }); } catch (_) { /* facultatif */ }
  let ou = "";
  if (D.lieu === "domicile") ou = `Nous viendrons chez vous : ${D.adresseCliente || ""}.`;
  else {
    const { data: rg } = await admin.from("reglages").select("data").eq("id", "rdv").maybeSingle();
    const adr = String(rg?.data?.adresse || "").trim();
    ou = adr ? `Adresse : ${adr}` : "L'adresse exacte vous sera envoyée par message avant le rendez-vous.";
  }
  const regle = "En cas d'empêchement, prévenez-nous au moins 48 heures avant : l'acompte vous est remboursé. Pour une annulation moins de 48 heures avant, ou une absence, il reste acquis.";
  await o.mail(D.email || "", ok ? "EUGCEO · Votre rendez-vous est confirmé" : "EUGCEO · Acompte reçu pour votre rendez-vous",
    ok
      ? `Bonjour ${o.salut(D.nom || "")},\n\nVotre rendez-vous est confirmé : ${D.prestation || ""}, ${quand}.\n${ou}${D.ambiance ? `\nAmbiance choisie : ${D.ambiance}.` : ""}\n\nNous avons bien reçu votre acompte de ${o.eur(recu)}, déduit du prix le jour du rendez-vous.\n\n${regle}\n\nNous avons hâte de vous recevoir.\n\nAvec toute notre attention,\nLa Maison EUGCEO`
      : `Bonjour ${o.salut(D.nom || "")},\n\nNous avons bien reçu votre acompte de ${o.eur(recu)} pour votre rendez-vous : ${D.prestation || ""}, ${quand}.\n\nCe créneau vient d'être réservé pendant votre paiement. Nous revenons vers vous très vite, par WhatsApp ou par e-mail, pour vous proposer un autre horaire. Si aucun ne vous convient, l'acompte vous est remboursé en totalité.\n\nAvec toute notre attention,\nLa Maison EUGCEO`);
}

export async function rdvExpire(admin: any, P: any) {
  const { data: r } = await admin.from("demandes").select("id,data").eq("id", P.rdvId).maybeSingle();
  if (r && r.data?.rdvStatut === "Attente acompte") await admin.from("demandes").update({ data: { ...r.data, rdvStatut: "Expirée", statut: "Traitée" }, updated_at: new Date().toISOString() }).eq("id", r.id);
}

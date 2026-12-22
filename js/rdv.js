"use strict";
/* ---------- rendez-vous pris sur le site ---------- */
const RDV_DEF={actif:true,ville:"Cesson-Sévigné",prestations:[{nom:"Pose simple",duree:90},{nom:"Pose avec Layers",duree:150},{nom:"Pose de tissage",duree:240}],jours:{},fermes:[],pas:30,delaiH:24,horizonJ:45,marge:30,domicile:true,km:{tranche:5,prix:3,allerRetour:false,max:0}};
const JOURS_SEM=[[1,"Lundi"],[2,"Mardi"],[3,"Mercredi"],[4,"Jeudi"],[5,"Vendredi"],[6,"Samedi"],[7,"Dimanche"]];
/* frais de déplacement : forfait s'il est rempli, sinon prix par tranche de km */
function fraisDep(km){const k=rdvCfg().km;km=n(km);if(!(km>0))return 0;if(n(k.forfait)>0)return n(k.forfait);return Math.ceil((k.allerRetour?km*2:km)/(n(k.tranche)||5))*n(k.prix)}
function depTexte(){const k=rdvCfg().km;return n(k.forfait)>0?eurLot(n(k.forfait)):n(k.prix)+" € / "+k.tranche+" km"}
function rdvCfg(){const c={...RDV_DEF,...((S.siteContenu||{}).rdv||{})};c.km={...RDV_DEF.km,...(((S.siteContenu||{}).rdv||{}).km||{})};return c}
const AMBIANCES=["Rendez-vous silencieux","Rendez-vous en musique","Un petit Papotin"];
/* temps bloqué dans l'agenda (ex. 3 h pour une pose annoncée « à partir de 1 h 30 ») */
function rdvBloc(d){return Number(d.bloc)||Number(d.duree)||60}
function rdvHeuresTxt(t){const out=[];for(const x of String(t||"").split(/[,;\s]+/).filter(Boolean)){const m=x.match(/^(\d{1,2})(?:[:hH.](\d{2})?)?$/);if(!m)return null;const h=+m[1],mi=+(m[2]||0);if(h>23||mi>59)return null;out.push(String(h).padStart(2,"0")+":"+String(mi).padStart(2,"0"))}return[...new Set(out)].sort()}
function rdvListe(){return(S.demandes||[]).filter(d=>d.type==="rdv"&&d.date)}
function rdvSt(d){return d.rdvStatut||"À confirmer"}
function rdvFin(d){const[a,b]=String(d.heure||"0:0").split(":");const m=Number(a)*60+Number(b||0)+(Number(d.duree)||60);return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
function rdvPasse(d){return(d.date+" "+rdvFin(d))<(today()+" "+new Date().toTimeString().slice(0,5))}
function rdvJour(s){return new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
function rdvDuree(m){m=Number(m)||0;const h=Math.floor(m/60),r=m%60;return h?(h+" h"+(r?" "+String(r).padStart(2,"0"):"")):r+" min"}
/* suivi après le rendez-vous : honoré ou non, vente liée, clientes qui ne viennent pas */
function rdvCliente(d){return!d.avec||d.avec==="cliente"}
function rdvMemePers(a,b){const ea=String(a.email||"").trim().toLowerCase(),eb=String(b.email||"").trim().toLowerCase();if(ea&&ea===eb)return true;
  const ta=telSimple(a.telephone),tb=telSimple(b.telephone);if(ta&&ta===tb)return true;return!!nomSimple(a.nom)&&nomSimple(a.nom)===nomSimple(b.nom)}
function rdvAbsences(x){return rdvListe().filter(r=>rdvCliente(r)&&r.honore===false&&rdvMemePers(r,x)).sort((a,b)=>a.date.localeCompare(b.date))}
function clientesASurveiller(){const out=[];for(const r of rdvListe().filter(r=>rdvCliente(r)&&r.honore===false)){if(out.some(o=>rdvMemePers(o.d,r)))continue;const X=rdvAbsences(r);if(X.length>=2)out.push({d:X[X.length-1],X})}return out}
/* vente liée au rendez-vous ; à défaut, une vente de la même cliente le même jour (vente faite sans passer par le bouton du rendez-vous) */
function rdvVente(d){const V=S.ventes||[];if(d.venteId)return V.find(v=>v.id===d.venteId)||null;
  if(!rdvCliente(d)||!d.date||nomSimple(d.nom).length<2)return null;
  return V.find(v=>v.date===d.date&&v.statut!=="Annulée"&&nomSimple(v.client)===nomSimple(d.nom))||null}
/* honoré : ce qui a été noté ; sinon, une fois l'heure passée, une vente liée payée vaut « honoré » */
function rdvHon(d){if(d.honore!=null)return d.honore;const v=rdvVente(d);return rdvPasse(d)&&v&&v.statut==="Payée"?true:null}
function rdvAMarquer(d){return rdvCliente(d)&&rdvSt(d)==="Confirmé"&&rdvPasse(d)&&rdvHon(d)==null}
/* passé, honoré et payé : il sort du calendrier (il reste dans « Passés ») */
function rdvFini(d){const v=rdvVente(d);return rdvCliente(d)&&rdvPasse(d)&&rdvHon(d)===true&&!!v&&v.statut==="Payée"}
/* retiré du calendrier : terminé (honoré et payé) ou non honoré ; il reste dans « Passés » */
function rdvHorsCal(d){return rdvFini(d)||(rdvCliente(d)&&d.honore===false)}
function rdvAlerte(d){if(!rdvCliente(d))return"";const X=rdvAbsences(d);if(!X.length)return"";
  const dates=X.map(r=>dfr(r.date)).join(", ");
  return X.length>=2?`<div class="banner" style="background:var(--bad-bg);color:var(--bad)"><b>Cliente à surveiller</b> : ${X.length} rendez-vous non honorés (${dates}). Pensez à demander un acompte.</div>`:`<div class="banner">Cette cliente n'est pas venue à un rendez-vous (${dates}).</div>`}
function rdvPuces(d){if(!rdvCliente(d))return"";const X=rdvAbsences(d);return(rdvAMarquer(d)?'<span class="chip warn">honoré ?</span>':"")+(d.honore===false?'<span class="chip bad">non honoré</span>':"")+(X.length>=2&&d.honore!==false?'<span class="chip bad">à surveiller</span>':"")}
function rdvSuivi(d){if(!rdvCliente(d))return"";const ro=!(db&&canWrite);const st=rdvSt(d);let h=rdvAlerte(d)+rdvAcompteHtml(d);
  if(st==="Confirmé"&&rdvPasse(d)){
    if(rdvHon(d)==null)h+=ro?"":`<div class="field"><span class="lbl">Le rendez-vous a-t-il été honoré ?</span><span class="chips"><button type="button" class="btn small" data-act="rdv-honore" data-id="${esc(d.id)}" data-v="1">Oui, elle est venue</button><button type="button" class="btn ghost small" data-act="rdv-honore" data-id="${esc(d.id)}" data-v="0">Non, pas venue</button></span></div>`;
    else if(rdvHon(d)===true)h+=`<p><span class="chip ok">honoré</span></p>`;
    else h+=`<p><span class="chip bad">non honoré</span>${ro?"":` <button type="button" class="linkbtn" data-act="rdv-honore" data-id="${esc(d.id)}" data-v="1">Corriger : elle est venue</button>`}</p>`}
  if(st==="Confirmé"&&d.honore!==false){const v=rdvVente(d);
    h+=v?`<p class="kvline"><span>Vente ${esc(v.numero||"")} · ${v.statut==="Payée"?"payée":"à encaisser"}</span><button type="button" class="btn ghost small" data-act="edit" data-col="ventes" data-id="${esc(v.id)}">Voir la vente</button></p>`
      :ro?"":`<button type="button" class="btn" data-act="rdv-vente" data-id="${esc(d.id)}">Créer la vente</button>`}
  return`<div id="rn_suivi" style="display:flex;flex-direction:column;gap:10px">${h}</div>`}
async function rdvHonore(b){const d=rdvListe().find(x=>x.id===b.dataset.id);if(!d)return;const oui=b.dataset.v==="1";
  if(!oui){const deja=rdvAbsences(d).filter(r=>r.id!==d.id).length;
    if(!confirm(`Noter que ${d.nom||"la cliente"} n'est pas venue au rendez-vous du ${dfr(d.date)} ?\n\n`+(deja>=1?`Ce sera son ${deja+1}e rendez-vous non honoré : elle sera ajoutée aux clientes à surveiller.`:"Au 2e rendez-vous non honoré, elle sera ajoutée aux clientes à surveiller.")))return}
  b.disabled=true;
  try{await db.collection("demandes").doc(d.id).update({honore:oui,honoreLe:new Date().toISOString()});d.honore=oui;
    toast(oui?"Noté : honoré":"Noté : non honoré");const z=$("#rn_suivi");if(z&&current&&current.id===d.id)z.outerHTML=rdvSuivi(d);else render()}
  catch(e){b.disabled=false;toast(dbErr(e))}}
function rdvVersVente(d){const C=psCatalogue();const c=C.find(x=>sansAcc(x[0])===sansAcc(d.prestation));
  openForm("ventes",null,{client:d.nom,email:d.email||"",telephone:d.telephone||"",date:rdvPasse(d)?today():d.date,port:d.lieu==="domicile"?d.fraisDeplacement||"":"",
    prestas:d.prestation?[{nom:c?c[0]:d.prestation,prix:c?c[1]:""}]:[],commentaire:"Rendez-vous du "+dfr(d.date)+" à "+d.heure+" · "+(d.prestation||"")+(d.acomptePaye?" · acompte payé en ligne":""),
    ...(d.acomptePaye&&n(d.acomptePaye.montant)>0?{statut:"En attente de paiement",avanceType:"Acompte",avanceMontant:n(d.acomptePaye.montant),avanceDate:String(d.acomptePaye.le||"").slice(0,10),paiement:"Carte bancaire"}:{})});
  if(current)current.rdvId=d.id}
/* acompte payé à la réservation : déduit, gardé ou à rembourser selon ce qui s'est passé */
function rdvDebut(d){return new Date(d.date+"T"+(d.heure||"00:00")+":00").getTime()}
function rdvAcompteEtat(d){const a=d.acomptePaye;if(!a||!(n(a.montant)>0))return null;const m=n(a.montant),st=rdvSt(d);
  if(d.rembourseLe)return{etat:"rembourse",m};
  if(st==="Refusé")return{etat:"rembourser",m,pourquoi:"rendez-vous refusé"};
  if(st==="Annulé"){if(d.annulePar==="eugceo")return{etat:"rembourser",m,pourquoi:"annulé par EUGCEO"};
    const avance=d.annuleLe?rdvDebut(d)-Date.parse(d.annuleLe):0;
    return avance>=48*3600e3?{etat:"rembourser",m,pourquoi:"annulé par la cliente au moins 48 h avant"}:{etat:"garde",m,pourquoi:"annulé par la cliente moins de 48 h avant"}}
  if(d.honore===false)return{etat:"garde",m,pourquoi:"rendez-vous non honoré"};
  return{etat:"deduire",m}}
function rdvARembourser(){return rdvListe().filter(d=>(rdvAcompteEtat(d)||{}).etat==="rembourser")}
function rdvAcompteHtml(d){const e=rdvAcompteEtat(d);if(!e)return"";const ro=!(db&&canWrite);const le=d.acomptePaye.le?" le "+new Date(d.acomptePaye.le).toLocaleDateString("fr-FR"):"";
  if(e.etat==="deduire")return`<p><span class="chip ok">acompte payé ${eur(e.m)}${esc(le)}</span> <small class="note">déduit de la vente</small></p>`;
  if(e.etat==="rembourse")return`<p><span class="chip">acompte de ${eur(e.m)} remboursé le ${esc(new Date(d.rembourseLe).toLocaleDateString("fr-FR"))}</span></p>`;
  if(e.etat==="rembourser")return`<div class="banner"><b>Acompte à rembourser : ${eur(e.m)}</b> (${esc(e.pourquoi)}). Faites le remboursement dans Qonto, puis notez-le ici.${ro?"":` <button type="button" class="linkbtn" data-act="rdv-rembourse" data-id="${esc(d.id)}">Remboursement fait</button>`}</div>`;
  return`<p><span class="chip">acompte gardé : ${eur(e.m)}</span> <small class="note">${esc(e.pourquoi)}</small>${!ro&&!d.venteId?` <button type="button" class="linkbtn" data-act="rdv-garde-vente" data-id="${esc(d.id)}">Enregistrer en vente</button>`:d.venteId?` <small class="note">enregistré en vente</small>`:""}</p>`}
async function rdvRembourse(b){const d=rdvListe().find(x=>x.id===b.dataset.id);if(!d)return;
  if(!confirm(`Confirmer que l'acompte de ${eur(n(d.acomptePaye.montant))} a bien été remboursé à ${d.nom||"la cliente"} dans Qonto ?`))return;
  b.disabled=true;try{await db.collection("demandes").doc(d.id).update({rembourseLe:new Date().toISOString()});d.rembourseLe=new Date().toISOString();toast("Remboursement noté");render()}catch(e){b.disabled=false;toast(dbErr(e))}}
function rdvGardeVente(d){const a=d.acomptePaye;const le=String(a.le||"").slice(0,10)||today();
  openForm("ventes",null,{client:d.nom,email:d.email||"",telephone:d.telephone||"",date:le,prestas:[{nom:"Acompte conservé · rendez-vous du "+dfr(d.date),prix:n(a.montant)}],
    statut:"Payée",paiement:"Carte bancaire",dateEncaissement:le,avanceType:"Aucune",commentaire:"Acompte gardé ("+(rdvAcompteEtat(d)||{}).pourquoi+")"});
  if(current)current.rdvId=d.id}
function rdvAConfirmer(){return rdvListe().filter(d=>rdvSt(d)==="À confirmer"&&!rdvPasse(d))}
function rdvMessage(d,kind){
  const pr=salut(d.nom);const quand=rdvJour(d.date)+" à "+String(d.heure).replace(":"," h ");const adr=(S.rdvPrive||{}).adresse||"";
  if(kind==="ok")return`Bonjour ${pr},\n\nVotre rendez-vous est confirmé : ${d.prestation}, ${quand} (environ ${rdvDuree(d.duree)}).\n${d.lieu==="domicile"?`Nous viendrons chez vous : ${d.adresseCliente||""}\nFrais de déplacement : ${eur(n(d.fraisDeplacement))}`:`Adresse : ${adr||"[adresse]"}`}\n\nÀ bientôt,\nEUGCEO`;
  if(kind==="non")return`Bonjour ${pr},\n\nMerci pour votre demande. Le créneau du ${quand} n'est malheureusement pas disponible. Vous pouvez choisir une autre date sur https://eugceo.fr/#/rendezvous ou nous répondre avec vos disponibilités.\n\nÀ bientôt,\nEUGCEO`;
  return`Bonjour ${pr},\n\nNous sommes désolés, nous devons annuler votre rendez-vous du ${quand}. Vous pouvez en choisir un autre sur https://eugceo.fr/#/rendezvous ou nous répondre avec vos disponibilités.\n\nÀ bientôt,\nEUGCEO`}
function rdvCarte(d){
  const st=rdvSt(d),ro=!(db&&canWrite);const tel=d.telephone?waNum(d.telephone):"";
  const kind=st==="Confirmé"?"ok":st==="Refusé"?"non":st==="Annulé"?"annule":"";
  const msg=kind?rdvMessage(d,kind):"";
  const prev=kind&&!rdvPasse(d)?`<span class="chips">${tel?`<a class="sitebtn" href="https://wa.me/${esc(tel)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Prévenir par WhatsApp</a>`:""}${d.email&&!ro?`<button type="button" class="sitebtn" data-act="rdv-mail" data-id="${esc(d.id)}" data-k="${kind}">Prévenir par e-mail</button>`:""}${d.prevenue?`<span class="chip ok">e-mail envoyé ${new Date(d.prevenue).toLocaleDateString("fr-FR")}</span>`:""}</span>`:"";
  const chip=st==="Confirmé"?"ok":st==="À confirmer"?"warn":"bad";
  return`<div class="card"><span class="top"><b>${esc(d.prestation||"Rendez-vous")}</b><span class="chips"><span class="chip ${chip}">${esc(st.toLowerCase())}</span>${rdvPuces(d)}</span></span>
    <span class="lines"><span style="color:var(--fg);font-size:14.5px;text-transform:capitalize">${esc(rdvJour(d.date))} · ${esc(d.heure)}–${esc(rdvFin(d))}</span>
    <span>${d.lieu==="domicile"?`Chez la cliente : ${esc(d.adresseCliente||"adresse à demander")}${d.kmEstime!=null&&d.kmEstime!==""?` · environ ${esc(d.kmEstime)} km`:""} · frais ${eur(n(d.fraisDeplacement))}`:"À "+esc(rdvCfg().ville)}</span>
    ${d.ambiance?`<span>Ambiance : ${esc(d.ambiance)}</span>`:""}<span><b style="color:var(--fg);font-weight:500">${esc(d.nom||"")}</b>${d.telephone?` · <a href="tel:${esc(String(d.telephone).replace(/[^\d+]/g,""))}">${esc(d.telephone)}</a>`:""}${d.email?" · "+esc(d.email):""}</span>
    ${d.message?`<span>« ${esc(d.message)} »</span>`:""}</span>${rdvAlerte(d)}${d.conflit?`<div class="banner" style="background:var(--bad-bg);color:var(--bad)">Acompte payé après les 30 minutes : ce créneau a été pris entre-temps. Proposez un autre horaire, ou refusez (l'acompte sera à rembourser).</div>`:""}${rdvAcompteHtml(d)}
    ${ro?"":`<span class="chips">${st==="À confirmer"?`<button type="button" class="btn small" data-act="rdv-st" data-id="${esc(d.id)}" data-st="Confirmé">Confirmer</button><button type="button" class="btn ghost small" data-act="rdv-st" data-id="${esc(d.id)}" data-st="Refusé">Refuser</button>`:""}${st==="Confirmé"&&!rdvPasse(d)?(d.acomptePaye?`<button type="button" class="btn ghost small" data-act="rdv-st" data-id="${esc(d.id)}" data-st="Annulé" data-par="cliente">Annulé par la cliente</button><button type="button" class="btn ghost small" data-act="rdv-st" data-id="${esc(d.id)}" data-st="Annulé" data-par="eugceo">Annulé par nous</button>`:`<button type="button" class="btn ghost small" data-act="rdv-st" data-id="${esc(d.id)}" data-st="Annulé">Annuler</button>`):""}${rdvAMarquer(d)?`<button type="button" class="btn small" data-act="rdv-honore" data-id="${esc(d.id)}" data-v="1">Honoré</button><button type="button" class="btn ghost small" data-act="rdv-honore" data-id="${esc(d.id)}" data-v="0">Pas venue</button>`:""}${st==="Confirmé"&&d.honore!==false?(rdvVente(d)?`<button type="button" class="btn ghost small" data-act="edit" data-col="ventes" data-id="${esc(d.venteId)}">Voir la vente</button>`:`<button type="button" class="btn ghost small" data-act="rdv-vente" data-id="${esc(d.id)}">Créer la vente</button>`):""}${st!=="À confirmer"&&!rdvPasse(d)?`<button type="button" class="linkbtn" data-act="rdv-st" data-id="${esc(d.id)}" data-st="À confirmer">Remettre à confirmer</button>`:""}<button type="button" class="linkbtn" data-act="rdv-edit" data-id="${esc(d.id)}">Modifier</button><button type="button" class="linkbtn" data-act="rdv-del" data-id="${esc(d.id)}">Supprimer</button></span>`}
    ${prev}</div>`}
function pRdv(){
  const f=S.rdvFilter||"mois";const L=rdvListe();
  let X=f==="marquer"?L.filter(rdvAMarquer):f==="surveiller"?[]:f==="confirmer"?L.filter(d=>rdvSt(d)==="À confirmer"&&!rdvPasse(d)):f==="avenir"?L.filter(d=>rdvSt(d)==="Confirmé"&&!rdvPasse(d)):f==="passes"?L.filter(d=>rdvSt(d)==="Confirmé"&&rdvPasse(d)):L.filter(d=>["Refusé","Annulé"].includes(rdvSt(d))||(rdvSt(d)==="À confirmer"&&rdvPasse(d)));
  X.sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure));if(f==="passes"||f==="autres")X.reverse();
  const nb=L.filter(d=>rdvSt(d)==="À confirmer"&&!rdvPasse(d)).length,nm=L.filter(rdvAMarquer).length,SV=clientesASurveiller();
  const cfg=rdvCfg();const ouvert=Object.values(cfg.jours||{}).some(x=>x&&x.length);
  return`${pageHead("Agenda","Touchez un jour pour voir ses rendez-vous ou en ajouter un : cliente, fournisseur ou autre.")}
  ${ouvert?"":`<div class="banner">Aucun horaire n'est ouvert : le site affiche encore l'ancien formulaire. <button class="linkbtn" data-act="page" data-p="rdvreglages">Régler les jours et les heures</button></div>`}
  ${filterBar("rdvFilter",f,[["mois","Mois"],["semaine","Semaine"],["confirmer","À confirmer"+(nb?" ("+nb+")":"")],["avenir","À venir"],["passes","Passés"],...(nm||f==="marquer"?[["marquer","Honoré ? ("+nm+")"]]:[]),...(SV.length||f==="surveiller"?[["surveiller","À surveiller ("+SV.length+")"]]:[]),["autres","Refusés, annulés"]])}
  ${(()=>{const R=rdvARembourser();return R.length?`<div class="banner"><b>${R.length} acompte${R.length>1?"s":""} à rembourser</b> : ${R.map(d=>esc(d.nom||"")+" "+eur(n(d.acomptePaye.montant))).join(", ")}. <button class="linkbtn" data-act="filter" data-name="rdvFilter" data-val="autres">Voir</button></div>`:""})()}
  ${nm&&f!=="marquer"?`<div class="banner">${nm} rendez-vous passé${nm>1?"s":""} à marquer : honoré ou non. <button class="linkbtn" data-act="filter" data-name="rdvFilter" data-val="marquer">Voir</button></div>`:""}
  ${f==="surveiller"?`<p class="note">Clientes avec au moins 2 rendez-vous non honorés. Un avertissement s'affiche aussi sur chacun de leurs rendez-vous.</p><div class="cards">${SV.map(({d,X})=>`<div class="card"><span class="top"><b>${esc(d.nom||"")}</b><span class="chip bad">${X.length} non honorés</span></span><span class="lines"><span>${d.telephone?`<a href="tel:${esc(String(d.telephone).replace(/[^\d+]/g,""))}">${esc(d.telephone)}</a>`:""}${d.email?" · "+esc(d.email):""}</span><span>${X.map(r=>dfr(r.date)+" · "+esc(r.prestation||"")).join("<br>")}</span></span></div>`).join("")||`<div class="empty">Aucune.</div>`}</div>`:f==="mois"?rdvMoisVue():f==="semaine"?rdvSemaine():`<div class="cards">${X.map(rdvCarte).join("")||`<div class="empty">Rien ici.</div>`}</div>`}
  ${moreLinks([['data-act="page" data-p="rdvreglages"',"Jours, heures et prestations"]])}`}
/* rendez-vous pris par téléphone, WhatsApp ou en direct : confirmé tout de suite, créneau bloqué sur le site */
/* clientes connues : ventes, ambassadrices et anciens rendez-vous, sans doublon (même e-mail, téléphone ou nom) */
function clientesConnues(){const L=[];const deja=(nom,tel,em)=>L.find(x=>(em&&x.email&&x.email.toLowerCase()===em.toLowerCase())||(tel&&telSimple(x.tel)===telSimple(tel))||(nomSimple(x.nom)===nomSimple(nom)));
  const add=(nom,tel,em,adr,amb)=>{nom=String(nom||"").trim();if(nom.length<2)return;const x=deja(nom,tel,em);if(x){if(!x.tel&&tel)x.tel=tel;if(!x.email&&em)x.email=em;if(!x.adresse&&adr)x.adresse=adr;if(amb)x.amb=amb;return}L.push({nom,tel:tel||"",email:em||"",adresse:adr||"",amb:amb||""})};
  (S.codes||[]).forEach(c=>add(c.cliente,c.telephone,c.email,"",c.id));
  try{clientesListe().forEach(c=>add(c.nom,c.tel,c.email,[c.adresse,c.ville].filter(Boolean).join(", ")))}catch(_){}
  rdvListe().filter(d=>!d.avec||d.avec==="cliente").forEach(d=>add(d.nom,d.telephone,d.email,d.adresseCliente||""));
  return L.sort((a,b)=>a.nom.localeCompare(b.nom,"fr"))}
function openRdvNouveau(d,pre){d=d||null;pre=pre||{};const avec=(d&&d.avec)||pre.avec||"cliente";const c=rdvCfg();const P=(c.prestations||[]).filter(x=>x&&x.nom);current={col:"rdvNew",id:d?d.id:null,orig:d};const sh=$("#sheet");const p0=P[0]||{nom:"",duree:60};
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>${d?"Modifier le rendez-vous":"Nouveau rendez-vous"}</h2></div></div>
  <div class="wrap"><form class="f" id="form" novalidate>
   ${d?rdvSuivi(d):`<div id="rn_alerte"></div>`}
   ${(()=>{const PC=clientesConnues();VIS.rnPers=PC;return PC.length&&!d?F("rn_qui","Cliente déjà enregistrée",`<select id="rn_qui"><option value="">Nouvelle cliente (je remplis)</option>${PC.map((x,i)=>`<option value="${i}">${esc(x.nom)}${x.amb?" · ambassadrice":""}${x.tel?" · "+esc(x.tel):""}</option>`).join("")}</select>`,"Choisis-la pour remplir son nom, son téléphone et son e-mail tout seuls."):""})()}
   ${F("rn_nom","Nom de la cliente",inp("rn_nom","",'autocomplete="off" required'))}
   <div class="two">${F("rn_tel","Téléphone",inp("rn_tel","",'type="tel"'))}${F("rn_email","E-mail (facultatif)",inp("rn_email","",'type="email" autocomplete="off"'))}</div>
   <div class="two">${F("rn_prest","Prestation",`<select id="rn_prest">${P.map(x=>`<option value="${esc(x.nom)}" data-d="${n(x.duree)||60}">${esc(x.nom)}</option>`).join("")}<option value="" data-d="60">Autre…</option></select>`)}${F("rn_duree","Durée (minutes)",inp("rn_duree",String(n(p0.duree)||60),'inputmode="numeric"'))}</div>
   <div id="rn_autreBox" hidden>${F("rn_autre","Laquelle ?",inp("rn_autre","",'placeholder="ex. Remise en forme"'))}</div>
   <div class="two">${F("rn_date","Date",dateI("rn_date",today()))}${F("rn_heure","Heure",`<input type="time" id="rn_heure" step="900" value="10:00">`)}</div>
   ${F("rn_amb","Ambiance",`<select id="rn_amb"><option value="">Pas précisée</option>${AMBIANCES.map(a=>`<option>${esc(a)}</option>`).join("")}</select>`)}
   ${F("rn_lieu","Lieu",`<select id="rn_lieu"><option value="salon">À ${esc(c.ville||"Cesson-Sévigné")}</option><option value="domicile">Chez la cliente</option></select>`)}
   <div id="rn_domBox" hidden>${F("rn_adr","Adresse de la cliente",inp("rn_adr","",'autocomplete="off"'))}
    <div class="two">${F("rn_km","Distance (km, facultatif)",inp("rn_km","",'inputmode="decimal"'))}${F("rn_frais","Frais de déplacement (€)",inp("rn_frais",String(fraisDep(1)||""),'inputmode="decimal"'))}</div></div>
   ${F("rn_msg","Note (facultatif)",`<textarea id="rn_msg" rows="2"></textarea>`)}
   <p class="note">${d?"Si tu changes la date ou l'heure, pense à prévenir la cliente depuis sa carte.":"Le rendez-vous est enregistré comme confirmé et le créneau est bloqué sur le site. Tu pourras prévenir la cliente par WhatsApp ou par e-mail depuis sa carte."}</p>
   <p class="err" id="formErr" hidden></p>
   <button class="btn" type="submit">Enregistrer</button>
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";
  {const f=$("#form");const h=document.createElement("input");h.type="hidden";h.id="rn_avec";h.value=avec;f.appendChild(h);
   if(pre.date&&!d){const e=$("#rn_date");if(e)e.value=pre.date}
   const t=sh.querySelector(".sheet-head h2");if(t&&avec!=="cliente")t.textContent=(d?"Modifier":"Nouveau")+" rendez-vous · "+(avec==="fournisseur"?"fournisseur":"autre");
   if(avec!=="cliente"){const q=$("#rn_qui");if(q)q.closest(".field").hidden=true;const ln=sh.querySelector('label[for="rn_nom"]')||($("#rn_nom")&&$("#rn_nom").closest(".field").querySelector("label,.l"));if(ln)ln.textContent=avec==="fournisseur"?"Fournisseur":"Avec qui ou quoi";
     const ps=$("#rn_prest");if(ps){ps.value="";ps.closest(".field").hidden=true}const ab=$("#rn_autreBox");if(ab){ab.hidden=false;const la=ab.querySelector("label,.l");if(la)la.textContent="Objet";const ai=$("#rn_autre");if(ai)ai.placeholder=avec==="fournisseur"?"ex. visio, visite d'usine, échantillons":"ex. comptable, banque"}if(!d){const du=$("#rn_duree");if(du)du.value="60"}
     const li=$("#rn_lieu");if(li)li.closest(".field").hidden=true;const am=$("#rn_amb");if(am)am.closest(".field").hidden=true;const em=$("#rn_email");if(em)em.closest(".field").hidden=true;
     const nt=sh.querySelector("form .note");if(nt)nt.textContent="Le créneau est aussi bloqué sur le site, pour qu'aucune cliente ne le réserve."}}
  if(d){const set=(k,v)=>{const e=$("#"+k);if(e)e.value=v==null?"":v};set("rn_nom",d.nom);set("rn_tel",d.telephone);set("rn_email",d.email);
    const ps=$("#rn_prest");const known=[...ps.options].some(o=>o.value&&o.value===d.prestation);ps.value=known?d.prestation:"";$("#rn_autreBox").hidden=known;if(!known)set("rn_autre",d.prestation);
    set("rn_duree",String(n(d.duree)||60));set("rn_amb",d.ambiance||"");set("rn_date",d.date);set("rn_heure",d.heure);set("rn_lieu",d.lieu==="domicile"?"domicile":"salon");$("#rn_domBox").hidden=d.lieu!=="domicile";
    if(d.lieu==="domicile"){set("rn_adr",d.adresseCliente);set("rn_km",d.kmEstime);set("rn_frais",d.fraisDeplacement)}set("rn_msg",d.message)}
  else{setTimeout(()=>{const e=$("#rn_nom");if(e)e.focus()},50);
    const maj=()=>{const z=$("#rn_alerte");if(!z||avec!=="cliente")return;const x={nom:($("#rn_nom")||{}).value,telephone:($("#rn_tel")||{}).value,email:($("#rn_email")||{}).value};z.innerHTML=nomSimple(x.nom).length>=2||telSimple(x.telephone)||x.email?rdvAlerte(x):""};
    $("#form").addEventListener("input",maj);$("#form").addEventListener("change",()=>setTimeout(maj,0))}}
function rdvSemaine(){const off=S.rdvWk||0;const now=new Date();const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7)+off*7);
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const days=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return iso(d)});
  const L=rdvListe().filter(d=>["À confirmer","Confirmé"].includes(rdvSt(d))&&!rdvHorsCal(d));const t=today();
  const lab=x=>new Date(x+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long"});
  return`<div class="wkbar"><button class="btn ghost small" data-act="rdv-wk" data-d="-1">‹ Semaine précédente</button><button class="btn ghost small" data-act="rdv-wk" data-d="0"${off?"":" disabled"}>Cette semaine</button><button class="btn ghost small" data-act="rdv-wk" data-d="1">Semaine suivante ›</button></div>
  ${days.map(d=>{const X=L.filter(x=>x.date===d).sort((a,b)=>String(a.heure).localeCompare(String(b.heure)));const w=new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long"});
    return`<div class="wday${d===t?" today":""}"><div class="wdn"><b>${w.charAt(0).toUpperCase()+w.slice(1)}</b><small>${lab(d)}${d===t?" · aujourd'hui":""}</small></div><div>${X.map(x=>`<button class="wslot" data-act="${rdvSt(x)==="À confirmer"?"filter\" data-name=\"rdvFilter\" data-val=\"confirmer":"rdv-edit"}" data-id="${esc(x.id)}"><span class="atime">${esc(x.heure||"")}</span><span class="at"><b>${esc(x.nom||"")} — ${esc(x.prestation||"")}</b><small>jusqu'à ${esc(rdvFin(x))} · ${x.lieu==="domicile"?"chez la cliente":"à "+esc(rdvCfg().ville||"")}</small></span>${rdvSt(x)==="À confirmer"?'<span class="chip warn">à confirmer</span>':""}${rdvPuces(x)}</button>`).join("")||`<div class="wfree">Libre${d>=t&&db&&canWrite?` <button class="alnk" data-act="rdv-new">+ Ajouter</button>`:""}</div>`}</div></div>`}).join("")}`}
function rdvChevauche(date,heure,duree,sauf){const deb=h=>{const[a,b]=String(h).split(":");return Number(a)*60+Number(b||0)};const d0=deb(heure),d1=d0+duree;
  return rdvListe().find(x=>x.id!==sauf&&x.date===date&&["À confirmer","Confirmé"].includes(rdvSt(x))&&deb(x.heure)<d1&&d0<deb(x.heure)+rdvBloc(x))}
async function saveRdvNouveau(){const v=id=>String(($("#"+id)||{}).value||"").trim();const eb=$("#formErr");const err=t=>{eb.textContent=t;eb.hidden=false};
  const nom=v("rn_nom"),tel=v("rn_tel"),email=v("rn_email"),date=v("rn_date"),heure=v("rn_heure"),duree=Math.max(15,Math.round(n(v("rn_duree")))||60),lieu=v("rn_lieu");
  const prest=v("rn_prest")||v("rn_autre")||"Rendez-vous";
  const miss=[];if(nom.length<2)miss.push("le nom");if(!/^\d{4}-\d{2}-\d{2}$/.test(date))miss.push("la date");if(!/^\d{2}:\d{2}$/.test(heure))miss.push("l'heure");
  if(miss.length)return err("Il manque "+miss.join(", ")+".");
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return err("L'e-mail semble incomplet.");
  const cp=(rdvCfg().prestations||[]).find(x=>x&&x.nom===prest);const bloc=Math.max(duree,cp?n(cp.bloc):0);const ambiance=v("rn_amb");
  const ch=rdvChevauche(date,heure,bloc,current&&current.id);const fm=$("#form");
  if(ch&&fm.dataset.force!=="1"){fm.dataset.force="1";return err(`Ce créneau croise déjà le rendez-vous de ${ch.nom||"une cliente"} (${ch.heure}–${rdvFin(ch)}). Appuie encore sur « Enregistrer » pour le garder quand même.`)}
  const now=new Date().toISOString();
  const avec=v("rn_avec")||"cliente";const data={type:"rdv",origine:"app",avec,nom,telephone:tel,email,message:v("rn_msg"),prestation:prest,duree,bloc,ambiance,date,heure,lieu,rdvStatut:"Confirmé",statut:"Traitée",envoyeLe:now,traiteLe:now,par:myId||"",
    ...(lieu==="domicile"?{adresseCliente:v("rn_adr"),kmEstime:v("rn_km")?n(v("rn_km")):null,fraisDeplacement:n(v("rn_frais"))}:{})};
  const bt=fm.querySelector("button[type=submit]");if(bt)bt.disabled=true;
  try{if(current&&current.id){const o=current.orig||{};const patch={avec:v("rn_avec")||"cliente",nom,telephone:tel,email,message:v("rn_msg"),prestation:prest,duree,bloc,ambiance,date,heure,lieu,modifieLe:now,
        adresseCliente:lieu==="domicile"?v("rn_adr"):"",kmEstime:lieu==="domicile"&&v("rn_km")?n(v("rn_km")):null,fraisDeplacement:lieu==="domicile"?n(v("rn_frais")):0};
      if((o.date!==date||o.heure!==heure)&&o.prevenue)patch.prevenue=null;
      await db.collection("demandes").doc(current.id).update(patch);closeSheet();toast("Rendez-vous modifié");render()}
    else{await db.collection("demandes").doc().set(data);closeSheet();S.rdvFilter="avenir";toast("Rendez-vous enregistré");render()}}
  catch(e){if(bt)bt.disabled=false;err(dbErr(e))}}
async function rdvStatut(b){const d=rdvListe().find(x=>x.id===b.dataset.id);if(!d)return;const st=b.dataset.st;
  if(d.acomptePaye&&(st==="Refusé"||b.dataset.par==="eugceo")&&!confirm(`L'acompte de ${eur(n(d.acomptePaye.montant))} sera à rembourser à ${d.nom||"la cliente"}. Continuer ?`))return;
  if(d.acomptePaye&&b.dataset.par==="cliente"){const tard=rdvDebut(d)-Date.now()<48*3600e3;if(!confirm(tard?`Annulation moins de 48 h avant : l'acompte de ${eur(n(d.acomptePaye.montant))} est gardé. Continuer ?`:`Annulation au moins 48 h avant : l'acompte de ${eur(n(d.acomptePaye.montant))} sera à rembourser. Continuer ?`))return}
  b.disabled=true;const now=new Date().toISOString();
  try{await db.collection("demandes").doc(d.id).update({rdvStatut:st,statut:st==="À confirmer"?"Nouvelle":"Traitée",traiteLe:now,prevenue:null,...(st==="Annulé"||st==="Refusé"?{annuleLe:now,annulePar:st==="Refusé"?"eugceo":(b.dataset.par||"")}:{annuleLe:null,annulePar:null})});
    toast(st==="Confirmé"?"Confirmé : préviens la cliente":st==="Refusé"?"Refusé : préviens la cliente":st==="Annulé"?"Annulé : préviens la cliente":"Remis à confirmer");
    if(st==="Confirmé")S.rdvFilter="avenir";if(st==="Refusé"||st==="Annulé")S.rdvFilter="autres";render()}catch(e){b.disabled=false;toast(dbErr(e))}}
async function rdvMail(b){const d=rdvListe().find(x=>x.id===b.dataset.id);if(!d||!d.email)return;const k=b.dataset.k;b.disabled=true;
  const sub=k==="ok"?"Votre rendez-vous EUGCEO est confirmé":k==="non"?"Votre demande de rendez-vous EUGCEO":"Annulation de votre rendez-vous EUGCEO";
  try{await sendMail({to:d.email,subject:sub,text:rdvMessage(d,k)});await db.collection("demandes").doc(d.id).update({prevenue:new Date().toISOString()});toast("E-mail envoyé")}
  catch(e){b.disabled=false;toast(e&&e.code==="non_configure"?"L'envoi d'e-mails n'est pas configuré":"L'e-mail n'est pas parti. Utilise WhatsApp.")}}
/* réglages : jours, heures, prestations, déplacement, notification */
function pRdvReglages(){
  const c=rdvCfg(),P=S.rdvPrive||{},ro=!(db&&canWrite);
  const pl=(j,i)=>((c.jours||{})[j]||[])[i]||["",""];
  const t=(name,v)=>`<input type="time" step="900" name="${name}" value="${esc(v||"")}" aria-label="${name}">`;
  return`${pageHead("Rendez-vous : réglages","Ce qui s'affiche sur la page Rendez-vous du site. Les clientes ne voient que les créneaux libres.")}
  <form class="f" id="rdvForm" novalidate>
   <fieldset><legend>Jours et heures d'ouverture</legend>
    <p class="note">Laisse vide un jour fermé. Deuxième plage facultative (ex. 9 h–12 h puis 14 h–18 h).</p>
    <div class="rdv-h">${JOURS_SEM.map(([j,l])=>`<div class="rdv-hl"><b>${l}</b><span>${t("j"+j+"a0",pl(j,0)[0])}<i>à</i>${t("j"+j+"b0",pl(j,0)[1])}</span><span>${t("j"+j+"a1",pl(j,1)[0])}<i>à</i>${t("j"+j+"b1",pl(j,1)[1])}</span></div>`).join("")}</div>
    ${F("fermes","Jours fermés (congés, jours pris)",`<textarea id="fermes" name="fermes" placeholder="Une date par ligne, ex. 24/12/2026">${esc((c.fermes||[]).map(x=>dfr(x)).join("\n"))}</textarea>`,"Une date par ligne. Ces jours-là, aucun créneau n'est proposé.")}
   </fieldset>
   <fieldset><legend>Prestations</legend>
    <div id="rdvPrest">${(c.prestations||[]).map(p=>rdvPrestLigne(p)).join("")}</div>
    ${ro?"":`<button type="button" class="linkbtn addline" data-act="rdvp-add">+ Ajouter une prestation</button>`}
    <p class="note">En minutes : 90 = 1 h 30, 180 = 3 h. La durée annoncée s'affiche sur le site (« à partir de… ») ; le temps bloqué est ce qui est réservé dans l'agenda (laisse vide s'il est pareil). Heures imposées : la cliente ne peut choisir que celles-là (ex. tissage à 10:00 ou 14:00).</p>
   </fieldset>
   <fieldset><legend>Créneaux</legend>
    <div class="two">${F("pas","Un créneau toutes les (minutes)",inp("pas",c.pas,'inputmode="numeric"'))}${F("marge","Temps libre entre deux rendez-vous (minutes)",inp("marge",c.marge,'inputmode="numeric"'),"Pour la route ou le rangement.")}</div>
    <div class="two">${F("delaiH","Délai minimum avant un rendez-vous (heures)",inp("delaiH",c.delaiH,'inputmode="numeric"'),"24 = pas de rendez-vous pour le lendemain matin pris la veille au soir.")}${F("horizonJ","Réservable jusqu'à (jours)",inp("horizonJ",c.horizonJ,'inputmode="numeric"'))}</div>
   </fieldset>
   <fieldset><legend>Lieu et déplacement</legend>
    ${F("ville","Ville affichée sur le site",inp("ville",c.ville))}
    ${F("adresse","Adresse exacte (jamais affichée sur le site)",inp("adresse",P.adresse),"Envoyée à la cliente seulement dans le message de confirmation.")}
    <label class="chk"><input type="checkbox" name="domicile" ${c.domicile!==false?"checked":""}> Proposer le rendez-vous chez la cliente</label>
    ${F("kmForfait","Forfait déplacement (€)",money("kmForfait",c.km.forfait||""),"Rempli = ce prix, quelle que soit la distance. Vide = prix par tranche de km ci-dessous.")}
     <div class="two">${F("kmPrix","Prix par tranche (€)",money("kmPrix",c.km.prix))}${F("kmTranche","Tranche (km)",inp("kmTranche",c.km.tranche,'inputmode="numeric"'))}</div>
    <div class="two">${F("kmMax","Distance maximum (km)",inp("kmMax",c.km.max||"",'inputmode="numeric"'),"Vide = pas de limite.")}<label class="chk" style="align-self:end"><input type="checkbox" name="allerRetour" ${c.km.allerRetour?"checked":""}> Compter l'aller-retour</label></div>
    <p class="note">Exemple avec ces réglages : 12 km ${c.km.allerRetour?"(24 km aller-retour) ":""}→ ${n(c.km.forfait)>0?eur(n(c.km.forfait))+" (forfait)":eur(Math.ceil((c.km.allerRetour?24:12)/(n(c.km.tranche)||5))*n(c.km.prix))}. La distance est estimée par le site à partir de l'adresse de la cliente : tu peux ajuster avant de confirmer.</p>
   </fieldset>
   <fieldset><legend>Être prévenu</legend>
    <p class="note">Chaque demande de rendez-vous arrive en notification dans l'app (cloche et téléphone).</p>
    <div class="two">${F("whatsappTel","Ton numéro WhatsApp",inp("whatsappTel",P.whatsappTel||"",'inputmode="tel" placeholder="+33 6 …"'))}${F("callmebotKey","Clé CallMeBot",inp("callmebotKey",P.callmebotKey||"",'autocomplete="off" spellcheck="false"'),"Facultatif : pour recevoir aussi un WhatsApp à chaque demande.")}</div>
   </fieldset>
   <label class="chk"><input type="checkbox" name="actif" ${c.actif!==false?"checked":""}> Prise de rendez-vous en ligne active</label>
   <p class="err" id="rdvMsg" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form>`}
function rdvPrestLigne(p){p=p||{};return`<div class="rdvp" style="display:flex;flex-direction:column;gap:8px;padding:12px 0;border-bottom:1px solid var(--line)"><div class="line"><input class="rpNom" value="${esc(p.nom||"")}" placeholder="Prestation" aria-label="Prestation"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>
   <div class="two"><label class="field"><span class="hint">Durée annoncée (min)</span><input class="rpDur" inputmode="numeric" value="${esc(p.duree||"")}" placeholder="ex. 90"></label><label class="field"><span class="hint">Temps bloqué (min)</span><input class="rpBloc" inputmode="numeric" value="${esc(p.bloc||"")}" placeholder="pareil"></label></div>
   <label class="field"><span class="hint">Heures de début imposées (facultatif)</span><input class="rpH" value="${esc((p.heures||[]).join(", "))}" placeholder="ex. 10:00, 14:00"></label></div>`}
async function saveRdvReglages(form){
  const m=$("#rdvMsg");const E=form.elements;const v=k=>E[k]?String(E[k].value||"").trim():"";
  const jours={};for(const[j]of JOURS_SEM){const pl=[];for(const i of[0,1]){const a=v("j"+j+"a"+i),b=v("j"+j+"b"+i);if(a&&b){if(b<=a){m.textContent="Heures incohérentes le "+JOURS_SEM[j-1][1].toLowerCase()+" : la fin doit être après le début.";m.hidden=false;return}pl.push([a,b])}}if(pl.length)jours[j]=pl}
  const fermes=[];for(const l of v("fermes").split(/\n+/).map(x=>x.trim()).filter(Boolean)){const x=l.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/)||l.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!x){m.textContent="Date non comprise : « "+l+" ». Écris-la comme 24/12/2026.";m.hidden=false;return}
    fermes.push(x[1].length===4?`${x[1]}-${x[2]}-${x[3]}`:`${x[3].length===2?"20"+x[3]:x[3]}-${x[2].padStart(2,"0")}-${x[1].padStart(2,"0")}`)}
  const prestations=[];for(const l of form.querySelectorAll(".rdvp")){const nom=l.querySelector(".rpNom").value.trim(),duree=Math.round(n(l.querySelector(".rpDur").value));if(!nom||!(duree>0))continue;
    const bloc=Math.round(n((l.querySelector(".rpBloc")||{}).value));const H=rdvHeuresTxt((l.querySelector(".rpH")||{}).value);
    if(H===null){m.textContent="Heures de début non comprises pour « "+nom+" ». Écris-les comme 10:00, 14:00.";m.hidden=false;return}
    prestations.push({nom,duree,...(bloc>duree?{bloc}:{}),...(H.length?{heures:H}:{})})}
  if(!prestations.length){m.textContent="Indique au moins une prestation avec sa durée.";m.hidden=false;return}
  const cfg={...rdvCfg(),actif:!!E.actif.checked,ville:v("ville")||"Cesson-Sévigné",prestations,jours,fermes:[...new Set(fermes)].sort(),pas:Math.max(15,Math.round(n(v("pas")))||30),marge:Math.max(0,Math.round(n(v("marge")))),delaiH:Math.max(0,Math.round(n(v("delaiH")))),horizonJ:Math.min(180,Math.max(7,Math.round(n(v("horizonJ")))||45)),domicile:!!E.domicile.checked,
    km:{forfait:n(v("kmForfait")),prix:n(v("kmPrix")),tranche:Math.max(1,Math.round(n(v("kmTranche")))||5),allerRetour:!!E.allerRetour.checked,max:Math.max(0,Math.round(n(v("kmMax"))))}};
    try{await db.collection("site_contenu").doc("rdv").set(cfg);await db.doc("reglages/rdv").set({...(S.rdvPrive||{}),adresse:v("adresse"),whatsappTel:v("whatsappTel"),callmebotKey:v("callmebotKey"),modifieLe:new Date().toISOString()});
    delete form.dataset.dirty;m.hidden=true;toast("Rendez-vous : réglages enregistrés, en ligne")}catch(e){m.textContent=dbErr(e);m.hidden=false}}


/* ---------- agenda : vue du mois, jour choisi à droite ---------- */
function rdvCouleur(d){return d.avec==="fournisseur"?"var(--fg)":d.avec==="autre"?"#6b625b":"var(--marron)"}
function rdvMoisVue(){
  const k=S.rdvMois||today().slice(0,7);const sel=S.rdvJour&&S.rdvJour.startsWith(k)?S.rdvJour:(today().startsWith(k)?today():k+"-01");
  const [Y,M]=k.split("-").map(Number);const first=new Date(Y,M-1,1),nbj=new Date(Y,M,0).getDate(),dec=(first.getDay()+6)%7;
  const L=rdvListe().filter(d=>["À confirmer","Confirmé"].includes(rdvSt(d))&&!rdvHorsCal(d));const par={};L.forEach(d=>{(par[d.date]=par[d.date]||[]).push(d)});
  Object.values(par).forEach(x=>x.sort((a,b)=>String(a.heure).localeCompare(String(b.heure))));
  let c="";for(let i=0;i<dec;i++)c+=`<span class="ag-v"></span>`;
  for(let j=1;j<=nbj;j++){const iso=k+"-"+String(j).padStart(2,"0");const X=par[iso]||[];
    c+=`<button type="button" class="ag-d${iso===sel?" sel":""}${iso===today()?" auj":""}" data-act="agenda-sel" data-d="${iso}" aria-label="${j} ${monthName(k)}${X.length?", "+X.length+" rendez-vous":""}"><span class="ag-n">${j}</span>${X.slice(0,3).map(x=>`<span class="ag-e" style="background:${rdvCouleur(x)}">${esc(x.heure||"")} ${esc(x.prestation||x.nom||"")}</span>`).join("")}${X.length>3?`<small>+${X.length-3}</small>`:""}</button>`}
  while((dec+nbj)%7&&(c.match(/class="ag-/g)||[]).length%7)c+=`<span class="ag-v"></span>`;
  const J=par[sel]||[];const jl=new Date(sel+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  const ro=!(db&&canWrite);
  return`<div class="ag-bar"><button type="button" class="iconbtn" data-act="agenda-mois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(k))}</strong><button type="button" class="iconbtn" data-act="agenda-mois" data-d="1" aria-label="Mois suivant">›</button>${k!==today().slice(0,7)?`<button type="button" class="alnk" data-act="agenda-mois" data-d="0">Aujourd'hui</button>`:""}<span class="mc-leg" style="margin:0 0 0 auto"><span><em style="background:var(--marron)"></em>Cliente</span><span><em style="background:var(--fg)"></em>Fournisseur</span><span><em style="background:#6b625b"></em>Autre</span></span></div>
  <div class="ag"><div class="ag-g">${["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"].map(x=>`<span class="ag-h">${x}</span>`).join("")}${c}</div>
  <aside class="dk ag-j"><span class="dk-l">${esc(jl.charAt(0).toUpperCase()+jl.slice(1))}</span>
   <div class="nlist">${J.map(d=>`<button type="button" class="arow" data-act="rdv-edit" data-id="${esc(d.id)}"><span class="dk-bar" style="background:${rdvCouleur(d)}"></span><span class="at"><b>${esc(d.heure||"")}${d.duree?" – "+esc(rdvFin(d)):""} · ${esc(d.prestation||"Rendez-vous")}</b><small>${esc(d.nom||"")}${rdvSt(d)==="À confirmer"?" · à confirmer":""}${d.lieu==="domicile"?" · chez la cliente":""}${d.ambiance?" · "+esc(d.ambiance.replace(/^Rendez-vous /,"").replace(/^Un petit /,"")):""}</small></span>${rdvPuces(d)}</button>`).join("")||`<div class="empty" style="padding:12px 0">Aucun rendez-vous ce jour-là.</div>`}</div>
   ${ro?"":`<p class="dk-l" style="margin-top:14px">Ajouter un rendez-vous</p><div class="ag-avec"><button type="button" class="btn ghost small" data-act="rdv-new-avec" data-avec="cliente" data-d="${sel}"><em style="background:var(--marron)"></em>Cliente</button><button type="button" class="btn ghost small" data-act="rdv-new-avec" data-avec="fournisseur" data-d="${sel}"><em style="background:var(--fg)"></em>Fournisseur</button><button type="button" class="btn ghost small" data-act="rdv-new-avec" data-avec="autre" data-d="${sel}"><em style="background:#6b625b"></em>Autre</button></div>`}
  </aside></div>`}

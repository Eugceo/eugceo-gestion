"use strict";
/* ---------- pages de gestion ---------- */
function pageHead(t,sub){const top=["rdv","visuels","reglages","devis","expeditions","banque","stripe","encaisser"].includes(S.page);const r=["societe","referentiel","controles","site","demandes","rdvreglages"].includes(S.page);
  if(S.page==="rdv"){t="Agenda";const off=S.rdvWk||0;const now=new Date();const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7)+off*7);const sun=new Date(mon);sun.setDate(mon.getDate()+6);const o={day:"numeric",month:"long"};sub=(S.rdvFilter||"semaine")==="semaine"?"Semaine du "+mon.toLocaleDateString("fr-FR",o)+" – "+sun.toLocaleDateString("fr-FR",o):"Rendez-vous pris sur le site ou ajoutés par vous."}
  if(S.page==="devis")t=BUREAU()?"Devis":"Ventes et devis";if(S.page==="visuels")t="Visuels";
  const seg=S.page==="devis"&&!BUREAU()?`<div class="vbar"><div class="seg vseg"><button data-act="goto" data-tab="ventes" data-filter="tout" aria-pressed="false">Ventes · ${S.ventes.filter(v=>!/^\s*\[test\]/i.test(v.client||"")).length}</button><button aria-pressed="true">Devis · ${(S.devis||[]).length}</button></div></div>`:S.page==="visuels"&&db&&canWrite?`<div class="morel"><button type="button" class="sitebtn" data-act="page" data-p="visuel">+ Visuel réseaux</button><button type="button" class="sitebtn" data-act="page" data-p="fichePrix">+ Fiche de prix</button></div>`:"";
  const btn=S.page==="rdv"&&db&&canWrite?`<button type="button" class="btn phb" data-act="rdv-new">+ Nouveau rendez-vous</button>`:"";
  return`${top?"":`<div class="pagehead noprint"><button class="linkbtn back" data-act="page" data-p="${r?"reglages":""}">‹ Retour</button></div>`}<div class="ph"><div><h1 class="pt">${esc(t)}</h1>${sub?`<p class="note">${sub}</p>`:""}</div>${btn}</div>${seg}`}
function table(head,rows,foot){return`<div class="tbl-wrap"><table class="tbl"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")||`<tr><td colspan="${head.length}" class="muted">Rien pour l'instant.</td></tr>`}</tbody>${foot?`<tfoot>${foot}</tfoot>`:""}</table></div>`}

function pResultat(){
  const s=soc();const {ca,caM,caP,cmv,arrhes,charges,totCh,res,is}=calcResultat();
  const line=(l,v,cls)=>`<tr class="${cls||""}"><td>${l}</td><td class="r num">${eur(v)}</td></tr>`;
  return`${pageHead("Résultat de l'exercice","Du "+dfr(s.debutExercice)+" au "+dfr(s.finExercice)+". Montants sans TVA (franchise).")}
  <div class="tbl-wrap"><table class="tbl">
   <tbody>
    <tr class="grp"><td colspan="2">Produits</td></tr>
    ${line("Ventes de perruques et produits",caM)}${line("Prestations",caP)}${arrhes?line("Arrhes gardées (ventes annulées)",arrhes):""}
    ${line("Total des produits",ca+arrhes,"sub")}
    <tr class="grp"><td colspan="2">Charges</td></tr>
    ${line("Coût des pièces vendues",cmv)}
    ${Object.entries(charges).sort((a,b)=>b[1]-a[1]).map(([k,v])=>line(esc(k),v)).join("")}
    ${line("Total des charges",cmv+totCh,"sub")}
   </tbody>
   <tfoot>${line("Résultat avant impôt",res,"tot "+(res<0?"neg":"pos"))}${line("Impôt sur les sociétés estimé",is)}${line("Résultat après impôt (estimé)",res-is,"tot")}</tfoot>
  </table></div>
  <p class="note">Estimation de gestion, pas des comptes officiels. Le coût des pièces vendues utilise le coût moyen d'achat. Le matériel de plus de 500 € (téléphone, ordinateur…) est compté par parts sur sa durée d'utilisation : c'est la ligne « Amortissement du matériel ». L'impôt est calculé à ${String(n(s.isTauxReduit)*100).replace(".",",")} % jusqu'à ${eur(n(s.isPlafond))}, puis ${String(n(s.isTauxNormal)*100).replace(".",",")} % (taux réduit PME, sous conditions).</p>`;
}
function pTresorerie(){
  const s=soc();const mv=mouvementsArgent().filter(x=>x.d&&x.c!=="caisse");
  let start=ym(s.debutExercice);const end=ym(today())>ym(s.finExercice)?ym(s.finExercice):ym(today());
  const months=[];let k=start;while(k<=end&&months.length<60){months.push(k);k=addMonths(k,1)}
  let solde=n(s.banqueDebut);const before=mv.filter(x=>ym(x.d)<start).reduce((a,x)=>a+x.m,0);solde+=before;
  const rows=months.map(m=>{const ins=mv.filter(x=>ym(x.d)===m&&x.m>0).reduce((a,x)=>a+x.m,0);const outs=mv.filter(x=>ym(x.d)===m&&x.m<0).reduce((a,x)=>a+x.m,0);solde+=ins+outs;
    return`<tr><td class="cap">${esc(monthName(m))}</td><td class="r num pos">${ins?eur(ins):"—"}</td><td class="r num">${outs?eur(-outs):"—"}</td><td class="r num"><b>${eur(solde)}</b></td></tr>`});
  const cats={};for(const x of mv.filter(x=>ym(x.d)>=start)){cats[x.k]=(cats[x.k]||0)+x.m}
  return`${pageHead("Trésorerie","Argent entré et sorti mois par mois, d'après les dates de paiement.")}
  ${table(["Mois","Entrées","Sorties","Solde"],rows)}
  <h3>Par nature, depuis le début</h3>
  ${table(["Nature","Montant"],Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="r num ${v>0?"pos":""}">${eur(v)}</td></tr>`))}
  <p class="note">Le solde doit correspondre au relevé Qonto. S'il y a un écart, il manque un paiement ou une date de paiement.</p>`;
}
function pTva(){
  const y=today().slice(0,4);let m=0,p=0;
  for(const v of S.ventes){if(!dansCA(v)||(v.date||"").slice(0,4)!==y)continue;const pr=prod(v.produitId);if(pr&&isPrestation(pr))p+=venteTotal(v);else m+=venteTotal(v)}
  const bar=(val,seuil,maj)=>{const pc=Math.min(100,val/maj*100);const st=val>maj?"bad":val>seuil?"warn":"ok";return`<div class="gauge"><div class="gfill ${st}" style="width:${pc}%"></div><div class="gmark" style="left:${seuil/maj*100}%"></div></div>`};
  const s=soc();
  return`${pageHead("Franchise de TVA","Année "+y+". La société ne facture pas la TVA tant qu'elle reste sous les seuils.")}
  <div class="kv-card"><div class="kvline"><span>Ventes de marchandises</span><b class="num">${eur(m)}</b></div>${bar(m,85000,93500)}<p class="note">Seuil 85 000 € · seuil majoré 93 500 €</p></div>
  <div class="kv-card"><div class="kvline"><span>Prestations (pose, remise en forme…)</span><b class="num">${eur(p)}</b></div>${bar(p,37500,41250)}<p class="note">Seuil 37 500 € · seuil majoré 41 250 €</p></div>
  <p class="note">Mention obligatoire sur chaque facture : « TVA non applicable, article 293 B du CGI » (ajoutée automatiquement). Si un seuil est dépassé, il faut facturer la TVA : prévenez un comptable avant. Seuils 2026, identiques à 2025 ; à revérifier chaque année.${s.tva==="Oui"?" <b>Attention : les paramètres indiquent que la société facture la TVA.</b>":""}</p>`;
}
function pInventaire(){
  const ps=S.produits.filter(p=>!isPrestation(p)&&p.statut!=="Archivé").sort((a,b)=>a.code.localeCompare(b.code));
  let val=0;
  const rows=ps.map(p=>{const q=stockQty(p);const cu=coutMoyen(p);if(q>0)val+=q*cu;
    return`<tr><td><span class="code">${esc(p.code)}</span></td><td class="r num">${q}</td><td class="r"><input class="inv" data-id="${esc(p.id)}" data-q="${q}" inputmode="numeric" aria-label="Quantité comptée ${esc(p.code)}" placeholder="${q}"></td><td class="r num">${eur(Math.max(0,q)*cu)}</td></tr>`});
  return`${pageHead("Inventaire","Compte les pièces réellement présentes. Ne remplis que les lignes où le compte diffère.")}
  ${table(["Code","Calculé","Compté","Valeur"],rows,`<tr><td colspan="3"><b>Valeur totale du stock</b></td><td class="r num"><b>${eur(val)}</b></td></tr>`)}
  <p class="err" id="invMsg" hidden></p>
  ${db&&canWrite?`<button class="btn" data-act="inv-save">Enregistrer les écarts</button>`:""}
  <p class="note">Chaque écart crée une correction de stock datée d'aujourd'hui (« Inventaire : surplus trouvé » ou « manquant »). À faire au moins à la clôture de l'exercice (${dfr(soc().finExercice)}), signé par le président.</p>`;
}
async function saveInventaire(){
  const diffs=[...document.querySelectorAll("input.inv")].filter(i=>i.value.trim()!=="").map(i=>({id:i.dataset.id,d:n(i.value)-n(i.dataset.q)})).filter(x=>x.d!==0);
  const msg=$("#invMsg");if(!diffs.length){msg.textContent="Aucun écart saisi.";msg.hidden=false;return}
  try{for(const x of diffs){await db.collection("mouvements").add({date:today(),produitId:x.id,motif:x.d>0?"Inventaire : surplus trouvé":"Inventaire : manquant",quantite:Math.abs(x.d),commentaire:"Inventaire du "+dfr(today()),excel:"nouveau",creeLe:new Date().toISOString(),par:myId||""})}
    toast(diffs.length+" écart"+(diffs.length>1?"s":"")+" enregistré"+(diffs.length>1?"s":""));render()}catch(e){msg.textContent=dbErr(e);msg.hidden=false}
}
function controles(){
  const out=[];const t=today();const s=soc();
  const ago=(d,days)=>{if(!d)return false;const x=new Date(d);return (Date.now()-x.getTime())/864e5>days};
  for(const k of ["siren","adresse","cpVille","president"])if(!s[k]){out.push({lvl:"warn",t:"Paramètres de la société incomplets",s:"Il manque des informations obligatoires sur les factures.",act:"societe"});break}
  for(const v of S.ventes){
    if(v.statut==="En attente de paiement"&&ago(v.date,30))out.push({lvl:"warn",t:"Vente en attente depuis plus de 30 jours",s:esc(v.client)+" · "+dfr(v.date)+" · reste "+eur(venteReste(v)),col:"ventes",id:v.id});
    if(dansCA(v)&&n(v.plancher)&&(venteBrut(v)-n(v.remise))/Math.max(1,n(v.quantite)||1)<n(v.plancher))out.push({lvl:"warn",t:"Vente sous le prix plancher",s:esc(v.client)+" · "+dfr(v.date),col:"ventes",id:v.id});
    if(v.statut==="Payée"&&!v.dateEncaissement)out.push({lvl:"info",t:"Vente payée sans date d'encaissement",s:esc(v.client)+" · "+dfr(v.date),col:"ventes",id:v.id});
  }
  for(const d of S.depenses)if(!d.justificatif&&!d.sansJustif&&!d.commentaire)out.push({lvl:"info",t:"Dépense sans justificatif",s:esc(d.fournisseur)+" · "+dfr(d.date)+" · "+eur(n(d.montant)),col:"depenses",id:d.id});
  for(const a of S.achats){if(!a.dateReception&&ago(a.date,30))out.push({lvl:"warn",t:"Achat pas encore reçu après 30 jours",s:esc(a.fournisseur)+" · "+dfr(a.date),col:"achats",id:a.id});}
  for(const x of [...S.achats.map(a=>({...a,_c:"achats",_m:achatTotal(a),_t:"Achat"})),...S.depenses.map(d=>({...d,_c:"depenses",_m:n(d.montant),_t:"Dépense"}))]){
    if(x.datePaiement||!x.echeance||!x._m)continue;const j=Math.round((new Date(x.echeance)-new Date(t))/864e5);
    if(j<0)out.push({lvl:"bad",t:x._t+" en retard de paiement",s:esc(x.fournisseur||"")+" · "+eur(x._m)+" · à payer avant le "+dfr(x.echeance),col:x._c,id:x.id});
    else if(j<=7)out.push({lvl:"warn",t:x._t+" à payer bientôt",s:esc(x.fournisseur||"")+" · "+eur(x._m)+" · avant le "+dfr(x.echeance),col:x._c,id:x.id})}
  for(const p of S.produits){const q=stockQty(p);if(q!==null&&q<0)out.push({lvl:"bad",t:"Stock négatif",s:esc(p.code)+" : "+q+" (une vente sans pièce en stock ?)",col:"produits",id:p.id})}
  for(const a of S.abonnements){const cur=ym(t);if(aboOccurrences(a).includes(cur)&&!(a.mois||[]).includes(cur)&&Number(t.slice(8))>n(a.jour)+3)out.push({lvl:"info",t:"Abonnement non pointé ce mois-ci",s:esc(a.fournisseur),page:"frais"})}
  return out;
}
function pControles(){
  const c=controles();const ico={bad:"bad",warn:"warn",info:""};
  const rows=c.map(x=>`<button class="row" ${x.col?`data-act="edit" data-col="${x.col}" data-id="${esc(x.id)}"`:x.act==="societe"?`data-act="page" data-p="societe"`:`data-act="goto" data-tab="frais" data-filter="abonnements"`}><span class="t">${x.t}</span><span class="v"><span class="chip ${ico[x.lvl]}">${x.lvl==="bad"?"à corriger":x.lvl==="warn"?"à vérifier":"info"}</span></span><span class="s">${x.s}</span></button>`).join("");
  const k=S.controleNuit,kp=(k&&k.problemes)||[];
  const nuit=`<h2 class="ah2" style="margin-top:24px">Contrôle de nuit</h2>
   <p class="note">Chaque nuit, l'app vérifie les données, Qonto, Stripe, le site et le parcours d'achat. Elle vous prévient seulement s'il y a un problème.${k&&k.le?` Dernier passage : ${new Date(k.le).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}.`:""}</p>
   <div class="list">${kp.map(x=>`<div class="row" style="cursor:default"><span class="t">${esc(x.titre)}</span><span class="v"><span class="chip ${x.niveau==="grave"?"bad":"warn"}">${x.niveau==="grave"?"à corriger":"à vérifier"}</span></span><span class="s">${esc(x.detail)}</span></div>`).join("")||`<div class="empty">${k?"Rien à signaler. Vérifié : "+esc((k.faits||[]).join(", "))+".":"Pas encore passé."}</div>`}</div>
   ${db&&canWrite?`<button type="button" class="btn ghost" style="margin-top:12px" data-act="controle-go">Lancer le contrôle maintenant</button>`:""}`;
  return`${pageHead("Vérifications","Ce qui manque ou paraît anormal. Touchez une ligne pour la corriger.")}<div class="list">${rows||`<div class="empty">Tout est en ordre.</div>`}</div>${nuit}`;
}
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="controle-go"]');if(!b)return;b.disabled=true;b.textContent="Contrôle en cours…";
  const{data,error}=await sb.functions.invoke("controle",{body:{}});if(error||!data||!data.ok){b.disabled=false;b.textContent="Lancer le contrôle maintenant";toast("Le contrôle n'a pas pu se faire. Réessayez.");return}
  S.controleNuit={...(S.controleNuit||{}),le:new Date().toISOString(),problemes:data.problemes,faits:data.faits};render();toast(data.problemes.length?data.problemes.length+" point"+(data.problemes.length>1?"s":"")+" à voir":"Rien à signaler")});
function pFactures(){
  /* toutes les pièces : factures en cours, factures annulées et avoirs, pour vérifier que les numéros se suivent */
  const L=[];for(const v of S.ventes){if(v.numero)L.push({num:v.numero,html:`<button class="row" data-act="facture" data-id="${esc(v.id)}"><span class="t">${esc(v.numero)} · ${esc(v.client)}</span><span class="v num">${eur(venteTotal(v))}</span><span class="s">${dfr(v.dateFacture||v.date)} · ${esc(v.statut)}</span></button>`});
    for(const a of (v.anciennes||[]))L.push({num:a.numero,html:`<button class="row" data-act="fancienne" data-id="${esc(v.id)}" data-k="${esc(a.numero)}"><span class="t">${esc(a.numero)} · ${esc(v.client)}</span><span class="v num">${eur(n(a.montant))}</span><span class="s">${dfr(a.date)} · <span class="chip">annulée par l'avoir ${esc(a.avoir)}</span></span></button>`});
    for(const a of (v.avoirs||[]))L.push({num:a.numero,html:`<button class="row" data-act="avoir" data-id="${esc(v.id)}" data-k="${esc(a.numero)}"><span class="t">${esc(a.numero)} · ${esc(v.client)}</span><span class="v num">− ${eur(n(a.montant))}</span><span class="s">${dfr(a.date)} · avoir de la facture ${esc(a.facture)}</span></button>`})}
  L.sort((a,b)=>b.num.localeCompare(a.num));const rows=L.map(x=>x.html).join("");
  return`${pageHead("Factures","Une facture par vente, numérotée automatiquement à l'enregistrement.")}<div class="list">${rows||`<div class="empty">Aucune facture. Elles apparaissent dès qu'une vente est enregistrée.</div>`}</div>`;
}
/* lien de paiement de la facture : jeton secret enregistré sur la vente, page eugceo.fr/#/regler/<jeton> */
const PAY_SITE="https://eugceo.fr/#/regler/";
function factAPayer(v){if(!v||v.statut!=="En attente de paiement")return 0;const av=v.avanceType&&v.avanceType!=="Aucune"?n(v.avanceMontant):0;return Math.max(0,r2(venteTotal(v)-av))}
async function assurerJeton(v){if(!v||v.payToken||!(db&&canWrite)||!factAPayer(v))return v&&v.payToken;
  const a=new Uint8Array(18);crypto.getRandomValues(a);const t=[...a].map(x=>x.toString(36).padStart(2,"0")).join("").slice(0,28);
  try{await db.collection("ventes").doc(v.id).update({payToken:t});v.payToken=t;return t}catch(_){return""}}
function ibanEspaces(x){return String(x||"").replace(/\s+/g,"").replace(/(.{4})/g,"$1 ").trim()}
async function qrRemplir(){const els=[...document.querySelectorAll("img[data-qr]")];if(!els.length)return;try{await loadLib("vendor/qrcode.js",()=>window.qrcode)}catch(_){return}
  els.forEach(el=>{try{const q=qrcode(0,"M");q.addData(el.dataset.qr);q.make();el.src=q.createDataURL(5,2);el.hidden=false}catch(_){}})}
function factPayBloc(v,s,reste){if(!(reste>0)||v.statut!=="En attente de paiement")return"";const url=v.payToken?PAY_SITE+v.payToken:"";const t=s.titulaire||s.denomination||"EUGCEO";
  const avOk=v.avanceType&&v.avanceType!=="Aucune"&&n(v.avanceMontant)>0;
  return`<section class="iv-pay"><div class="iv-lbl">${avOk?"Reste à régler":"À régler"} · ${eur(reste)}</div>
   <div class="iv-pay-g">${url?`<div class="iv-pay-cb"><div><b>En ligne, par carte</b><div class="iv-small"><a data-paylink class="iv-paybtn" href="${esc(url)}">Payer ici</a><br>ou scannez le code</div></div><img data-qr="${esc(url)}" alt="" hidden></div>`:(db&&canWrite?`<div class="iv-small noprint">Lien de paiement en préparation…</div>`:"")}
   ${s.iban?`<div><b>Par virement</b><div class="iv-small">${esc(t)}<br>IBAN ${esc(ibanEspaces(s.iban))}${s.bic?`<br>BIC ${esc(s.bic)}`:""}<br>Référence ${esc(v.numero||"")}</div></div>`:""}</div></section>`}
function pFacture(id,mode){
  let v0=S.ventes.find(x=>x.id===String(id).split("|")[0]);if(!v0)return pageHead("Facture")+`<div class="empty">Vente introuvable.</div>`;
  /* mode « avoir » ou « ancienne » : on affiche l'ancienne facture telle qu'elle était, depuis sa copie */
  let doc=null,v=v0;if(mode){const k=String(id).split("|")[1];const an=(v0.anciennes||[]).find(a=>mode==="avoir"?a.avoir===k:a.numero===k);if(!an||!an.avant)return pageHead("Facture")+`<div class="empty">Document introuvable.</div>`;
    v={...an.avant,id:v0.id};doc={mode,an,av:(v0.avoirs||[]).find(a=>a.numero===an.avoir)||{numero:an.avoir,date:an.avoirDate}}}
  const AV=doc&&doc.mode==="avoir";
  /* remises rattachées à leur ligne (vente faite à la caisse) ; sinon une seule ligne « Remise » en bas, comme avant */
  const RD=Array.isArray(v.remisesDetail)&&Math.abs(v.remisesDetail.reduce((t,r)=>t+n(r.montant),0)-n(v.remise))<0.02?v.remisesDetail:[];
  const remRows=c=>RD.filter(r=>r.cible===c).map(r=>`<tr class="iv-rem${c==="global"?" g":""}"><td><div class="iv-small">${esc(r.motif||"Remise")}</div></td><td></td><td></td><td class="r num">− ${eur(n(r.montant))}</td></tr>`).join("");
  const s=soc();const p=prod(v.produitId);const q=Math.max(1,n(v.quantite)||1);const tot=venteTotal(v);
  const av=v.avanceType&&v.avanceType!=="Aucune"?n(v.avanceMontant):0;const paid=v.statut==="Payée";
  const des=(v.designation||designation(p)||"");
  const perso=(Array.isArray(v.travaux)?v.travaux:[]).map(t=>t.nom).filter(x=>x&&x!=="Préparation de base"&&x!=="Pose");
  const persoTxt=[v.couleurSpe&&v.couleurSpe!=="Naturelle"?"couleur "+v.couleurSpe:"",...perso.map(x=>x.toLowerCase())].filter(Boolean);
  const nature=!v.produitId||p&&isPrestation(p)?"Prestation de services":(v.supDetail||[]).some(x=>x.presta&&!x.article)?"Vente de biens et prestations":"Vente de biens";
  const poseH=isPose(p)?((Array.isArray(v.travaux)?v.travaux:[]).filter(t=>/pose/i.test(t.nom||"")).reduce((a,t)=>a+n(t.heures),0)||n(v.heures)):0;
  const poseTxt=poseH?`Durée de la pose : ${hTxt(poseH)}.`:"";
  const tvaLine=s.tva==="Oui"?"":"TVA non applicable, article 293 B du CGI";
  const reste=paid?0:Math.max(0,r2(tot-av));
  if(!doc)setTimeout(()=>{if(factAPayer(v)&&!v.payToken){assurerJeton(v).then(t=>{if(t&&S.page==="facture")render()});return}if(FPDF.file&&FPDF.key===factCle(v))factLien();qrRemplir().then(()=>setTimeout(()=>{const p=factPreparer();if(p)p.catch(e=>{const bx=$("#factDl");if(bx)bx.textContent="Le PDF n'a pas pu être préparé : "+String(e&&e.message||e).slice(0,100)})},400))},0);
  return`<div class="noprint" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
    <button class="linkbtn back" data-act="page" data-p="factures">‹ Retour</button>${p&&!isPrestation(p)?`<button class="btn ghost small" style="width:auto" data-act="page" data-p="expedition" data-id="${esc(v.id)}">Expédition · ${expEtapes(v)}/4${v.numeroSuivi?" · "+esc(v.numeroSuivi):""}</button>`:""}
    <span style="display:flex;gap:8px;flex-wrap:wrap">${doc?"":`<button class="btn ghost" style="width:auto" data-act="fact-pdf" data-id="${esc(v.id)}">Télécharger le PDF</button>`}<button class="btn ghost" style="width:auto" data-act="print">${doc?"Imprimer ou enregistrer en PDF":"Imprimer"}</button></span></div>
  ${(()=>{if(doc)return`<p class="note noprint">${AV?`Cet avoir annule la facture ${esc(doc.an.numero)}. <button class="alnk" data-act="fancienne" data-id="${esc(v.id)}" data-k="${esc(doc.an.numero)}">Voir la facture annulée</button>`:`Facture annulée par l'avoir ${esc(doc.an.avoir)}. <button class="alnk" data-act="avoir" data-id="${esc(v.id)}" data-k="${esc(doc.an.avoir)}">Voir l'avoir</button>`} · <button class="alnk" data-act="facture" data-id="${esc(v.id)}">Facture actuelle ${esc(v0.numero)}</button></p>`;const an=(v0.anciennes||[]);return an.length?`<p class="note noprint">Remplace ${an.map(a=>`la facture <button class="alnk" data-act="fancienne" data-id="${esc(v.id)}" data-k="${esc(a.numero)}">${esc(a.numero)}</button> (annulée par l'avoir <button class="alnk" data-act="avoir" data-id="${esc(v.id)}" data-k="${esc(a.avoir)}">${esc(a.avoir)}</button>)`).join(", ")}.</p>`:""})()}
  <div class="noprint" id="factDl" style="text-align:right;margin:-4px 0 8px;font-size:13px"></div>
  <div class="noprint" id="factMail"${doc?" hidden":""}>${v.email?`<button class="btn${FMAIL.id===v.id&&Date.now()-FMAIL.t<15000?" armed":""}" data-act="fact-mail" data-id="${esc(v.id)}"${FMAIL.envoi?" disabled":""}>${FMAIL.envoi?"Envoi en cours…":FMAIL.id===v.id&&Date.now()-FMAIL.t<15000?"Confirmer l'envoi à "+esc(v.email):(v.factureEnvoyeeLe?"Renvoyer":"Envoyer")+" par e-mail à "+esc(v.email)}</button>`:`<p class="note">Pour l'envoyer par e-mail, ajoute l'e-mail de la cliente dans la vente (Coordonnées et adresse).</p>`}${v.factureEnvoyeeLe?`<p class="note">Envoyée le ${dfr(String(v.factureEnvoyeeLe).slice(0,10))} à ${esc(v.factureEnvoyeeA||"")}.</p>`:""}</div>
  <article class="invoice" id="invoice">
   <header class="iv-top"><svg class="iv-ec" viewBox="29 39 42 25" aria-hidden="true"><path fill="#C4A046" d="M45.1 62H30.62Q30.52 62 30.52 61.8Q30.52 61.59 30.62 61.59Q31.78 61.59 32.37 61.42Q32.97 61.25 33.17 60.74Q33.37 60.23 33.37 59.25V43.5Q33.37 42.52 33.17 42.02Q32.97 41.53 32.37 41.34Q31.78 41.16 30.62 41.16Q30.52 41.16 30.52 40.95Q30.52 40.75 30.62 40.75H44.49Q44.83 40.75 44.83 41.06L44.9 45.34Q44.9 45.44 44.71 45.46Q44.53 45.48 44.49 45.37Q44.25 43.5 43.17 42.53Q42.08 41.57 40.31 41.57H38.58Q37.56 41.57 37.01 41.74Q36.47 41.91 36.26 42.36Q36.06 42.82 36.06 43.64V59.11Q36.06 59.93 36.25 60.39Q36.43 60.84 36.94 61.03Q37.45 61.22 38.37 61.22H40.62Q42.55 61.22 43.81 60.08Q45.07 58.94 45.55 56.83Q45.55 56.73 45.75 56.76Q45.95 56.8 45.95 56.9Q45.82 57.82 45.72 59.11Q45.61 60.4 45.61 61.49Q45.61 62 45.1 62ZM43.2 54.18Q43.2 52.72 42.37 52.02Q41.53 51.32 39.7 51.32H34.77V50.54H39.8Q41.53 50.54 42.35 49.95Q43.17 49.35 43.17 48.09Q43.17 48.03 43.35 48.03Q43.54 48.03 43.54 48.09Q43.54 49.15 43.52 49.73Q43.51 50.3 43.51 50.95Q43.51 51.73 43.56 52.51Q43.61 53.3 43.61 54.18Q43.61 54.25 43.4 54.25Q43.2 54.25 43.2 54.18ZM61.73 40.38Q63.02 40.38 64.13 40.49Q65.23 40.61 66.2 40.89Q67.17 41.16 68.05 41.6Q68.33 41.7 68.38 41.82Q68.43 41.94 68.46 42.35L68.9 46.63Q68.9 46.7 68.72 46.75Q68.53 46.8 68.5 46.67Q67.65 43.84 65.91 42.4Q64.18 40.95 61.49 40.95Q58.77 40.95 56.73 42.21Q54.69 43.47 53.54 45.77Q52.38 48.06 52.38 51.19Q52.38 53.5 53.09 55.44Q53.81 57.38 55.08 58.82Q56.36 60.27 58.04 61.05Q59.72 61.83 61.66 61.83Q64.38 61.83 66.06 60.47Q67.75 59.11 68.77 56.32Q68.84 56.22 69.01 56.25Q69.18 56.29 69.18 56.39L68.8 60.27Q68.77 60.67 68.68 60.78Q68.6 60.88 68.36 61.01Q66.63 61.8 65.05 62.12Q63.46 62.44 61.66 62.44Q58.06 62.44 55.25 61.03Q52.45 59.62 50.85 57.12Q49.25 54.62 49.25 51.32Q49.25 48.88 50.19 46.87Q51.12 44.86 52.82 43.4Q54.52 41.94 56.78 41.16Q59.04 40.38 61.73 40.38Z"/></svg><div class="iv-brand">${esc(s.denomination||"EUGCEO")}</div><div class="iv-tag">La Maison</div></header>
   <div class="iv-rule"></div>
   <section class="iv-row">
    <div><div class="iv-lbl">Facturé à</div><div class="iv-client">${esc(v.client)}</div><div class="iv-small">${esc(v.adresse||"")}${v.adresse?"<br>":""}${v.complement?esc(v.complement)+"<br>":""}${esc(v.ville||"")}${v.email?(v.adresse||v.ville?"<br>":"")+esc(v.email):""}</div></div>
    <div class="iv-right"><div class="iv-lbl">${AV?"Facture d'avoir":"Facture"}</div><div class="iv-num">${esc(AV?doc.av.numero:v.numero||"(non numérotée)")}</div><div class="iv-small">Le ${dfr(AV?doc.av.date:v.dateFacture||v.date)}<br>${AV?"Annule la facture "+esc(doc.an.numero)+" du "+dfr(doc.an.date):nature}</div>${doc&&!AV?`<div class="iv-paid" style="color:#9b2f27;border-color:#9b2f27">Annulée par l'avoir ${esc(doc.an.avoir)}</div>`:""}${paid&&!AV?`<div class="iv-paid">Payée le ${dfr(v.dateEncaissement||v.date)}</div>${v.paiement?`<div class="iv-mini">${esc(v.paiement.toLowerCase())}</div>`:""}`:""}${!doc&&(v0.anciennes||[]).length?`<div class="iv-mini">Remplace la facture ${esc(v0.anciennes[v0.anciennes.length-1].numero)}</div>`:""}</div>
   </section>
   <table class="iv-tbl"><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">Prix unitaire</th><th class="r">Montant</th></tr></thead>
    <tbody>${v.produitId?`<tr><td><div class="iv-des">${esc(des)}</div>${Array.isArray(v.lotItems)&&v.lotItems.length?`<div class="iv-small">Composé de : ${esc(v.lotItems.map(it=>{const pi=prod(it.produitId);return(it.qte>1?it.qte+" × ":"")+(pi?designation(pi):"bundle")}).join(" ; "))}</div>`:""}${poseTxt?`<div class="iv-small">${esc(poseTxt)}</div>`:""}${persoTxt.length?`<div class="iv-small">Personnalisation incluse : ${esc(persoTxt.join(", "))}</div>`:""}${p?`<div class="iv-small iv-code">Réf. ${esc(p.code)}</div>`:""}</td><td class="r">${q}</td><td class="r num">${eur(n(v.prixTTC))}</td><td class="r num">${eur(q*n(v.prixTTC))}</td></tr>${remRows("main")}`:""}
    ${(Array.isArray(v.supDetail)&&v.supDetail.length?v.supDetail:(n(v.supplements)?[{nom:"Suppléments",montant:n(v.supplements)}]:[])).map(x=>(x.article?`<tr><td><div class="iv-des">${esc(x.nom)}</div>${x.code?`<div class="iv-small iv-code">Réf. ${esc(x.code)}</div>`:""}</td><td class="r">${n(x.qte)||1}</td><td class="r num">${eur(n(x.pu)||n(x.montant))}</td><td class="r num">${eur(n(x.montant))}</td></tr>`:x.presta?`<tr><td><div class="iv-des">${esc(x.nom)}</div><div class="iv-small">Prestation</div></td><td class="r">1</td><td class="r num">${eur(n(x.montant))}</td><td class="r num">${eur(n(x.montant))}</td></tr>`:`<tr><td>${esc(x.nom)}</td><td></td><td></td><td class="r num">${eur(n(x.montant))}</td></tr>`)+(x.cible?remRows(x.cible):"")).join("")}
    ${n(v.port)?`<tr><td>${p&&isPrestation(p)?"Frais de déplacement":"Frais de livraison"}</td><td></td><td></td><td class="r num">${eur(n(v.port))}</td></tr>`:""}
    ${RD.length?remRows("global"):n(v.remise)?`<tr><td>Remise${v.codePromo?" (code "+esc(v.codePromo)+")":v.cagnotteCode?" (cagnotte)":v.remiseMotif?" ("+esc(v.remiseMotif)+")":""}</td><td></td><td></td><td class="r num">− ${eur(n(v.remise))}</td></tr>`:""}</tbody></table>
   <div class="iv-total"><span>${AV?"Total de l'avoir":"Total"}${s.tva==="Oui"?" TTC":""}</span><b class="num">${AV?"− ":""}${eur(tot)}</b></div>
   ${AV?`<p class="iv-small" style="margin-top:8px">Cet avoir annule entièrement la facture ${esc(doc.an.numero)} du ${dfr(doc.an.date)}. ${v0.numero?"Elle est remplacée par la facture "+esc(v0.numero)+"."+"":""}</p>`:""}
   ${!AV&&(av||!paid)?`<div class="iv-sub">${(()=>{const E=encaissements(v).filter(x=>n(x.m)>0);if(!E.length)return"";return`<div class="iv-regl-t"><span>Règlements</span><span></span></div>`+E.map(x=>`<div><span>${x.av?esc(v.avanceType==="Arrhes"?"Arrhes":"Acompte"):"Solde"} versé${x.av&&v.avanceType==="Arrhes"?"es":""} le ${dfr(x.d)}${x.moyen?`<span class="iv-mini">${esc(String(x.moyen).toLowerCase())}</span>`:""}</span><span class="num">− ${eur(n(x.m))}</span></div>`).join("")})()}<div class="iv-reste"><span>Reste à payer</span><span class="num">${eur(reste)}</span></div></div>`:""}
   ${doc?"":factPayBloc(v,s,reste)}
   <p class="iv-merci">Merci pour votre confiance.</p>
   <footer class="iv-f"><div class="iv-rule"></div>
    ${paid?"":`${s.conditions?`<p>${esc(s.conditions)}</p>`:""}${s.iban&&!(reste>0&&v.statut==="En attente de paiement")?`<p>IBAN : ${esc(ibanEspaces(s.iban))}${s.bic?" · BIC "+esc(s.bic):""}</p>`:""}`}
    <p>${esc(s.denomination)} · ${esc(s.forme)} au capital de ${eur(n(s.capital))} · ${esc(s.adresse)}, ${esc(s.cpVille)}</p>
    <p>SIREN ${esc(s.siren)} · RCS ${esc(s.villeRcs)}${s.tvaIntra?" · TVA "+esc(s.tvaIntra):""}${tvaLine?" · "+tvaLine:""}</p>${(v.date||"")>="2026-12-17"&&!AV?`<p>${MEDIATEUR}</p>`:""}
    <p>${esc(s.email)}${s.site?" · "+esc(s.site):""}</p>
    ${s.mention?`<p>${esc(s.mention)}</p>`:""}</footer>
  </article>`;
}
function pSociete(){
  const s=soc();const ro=!(db&&canWrite);
  const f=(id,l,h,attrs)=>F("s_"+id,l,`<input id="s_${id}" name="${id}" value="${esc(s[id]??"")}" ${attrs||""}>`,h);
  return`${pageHead("Société","Ces informations apparaissent sur les factures.")}
  <form class="f" id="socForm" novalidate>
   <div class="two">${f("denomination","Dénomination")}${f("forme","Forme juridique")}</div>
   <div class="two">${f("capital","Capital (€)","",'inputmode="decimal"')}${f("siren","SIREN")}</div>
   ${f("adresse","Adresse du siège")}${f("cpVille","Code postal et ville")}
   <div class="two">${f("villeRcs","Ville du greffe (RCS)")}${f("tvaIntra","N° TVA intracommunautaire","Seulement si la société en a un.")}</div>
   <div class="two">${f("siret","SIRET","Le SIREN + les 5 chiffres du siège.")}${f("eori","N° EORI","Pour les envois hors Union européenne et outre-mer (déclaration en douane).")}</div>
   ${f("president","Président(e)")}
   <div class="two">${f("email","E-mail")}${f("site","Site internet")}</div>
   ${f("iban","IBAN","Celui du compte Qonto (commence par FR76). Affiché sur les factures pas encore payées.",'autocomplete="off" autocapitalize="characters" spellcheck="false" autocorrect="off" placeholder="FR76 …"')}
   <div class="two">${f("bic","BIC","Sur ton RIB Qonto (en général QNTOFRP1XXX).",'autocomplete="off" autocapitalize="characters" spellcheck="false" autocorrect="off" placeholder="QNTOFRP1XXX"')}${f("titulaire","Titulaire du compte","Vide = la dénomination de la société.")}</div>
   <fieldset><legend>Exercice</legend><div class="two">${f("debutExercice","Début","",'type="date"')}${f("finExercice","Fin","",'type="date"')}</div>${f("banqueDebut","Argent en banque au début (€)","0 pour le premier exercice.",'inputmode="decimal"')}</fieldset>
   <fieldset><legend>Factures</legend>${f("conditions","Conditions de paiement")}${f("mention","Mention en bas de facture")}</fieldset>
   <p class="err" id="socMsg" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form>`;
}
async function saveSociete(form){
  const o={};form.querySelectorAll("input[name]").forEach(i=>{o[i.name]=["capital","banqueDebut"].includes(i.name)?n(i.value):i.value.trim()});
  try{await db.doc("reglages/societe").set({...soc(),...o,modifieLe:new Date().toISOString()});delete form.dataset.dirty;$("#socMsg").hidden=true;toast("Enregistré")}catch(e){const m=$("#socMsg");m.textContent=dbErr(e);m.hidden=false}
}
function lxLine(x,i){i=i||{};const cl="lx"+(1+(x.c?1:0)+(x.b?1:0));
  return`<div class="line ${cl}"><input class="lxNom" value="${esc(i.nom||"")}" placeholder="Nom" aria-label="Nom">${x.c?`<input class="lxCode" value="${esc(i.code||"")}" placeholder="CODE" aria-label="Code">`:""}${x.b?`<input class="lxBonus" inputmode="decimal" value="${String(i.bonus??0).replace(".",",")}" aria-label="Bonus">`:""}<button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
function fqLine(f){f=f||{cat:"SD",lmin:"",lmax:"",min:"",max:""};const F=f.lmax!==""?fourchetteDe(f.cat,(n(f.lmin)+n(f.lmax))/2):null;
  const eff=F&&!F.vide?`${eur(F.min)} – ${eur(F.max)} · moy. ${eur(F.moy)}${F.nb?" · "+F.nb+" pc":""}${F.hors&&F.hors.length?" · "+F.hors.length+" hors":""}`:"—";
  return`<div class="line fq"><select class="fqCat" aria-label="Type">${FCATS.map(c=>`<option${c===f.cat?" selected":""}>${c}</option>`).join("")}</select><input class="fqA" inputmode="numeric" value="${esc(String(f.lmin??""))}" aria-label="De"><input class="fqB" inputmode="numeric" value="${esc(String(f.lmax??""))}" aria-label="À"><input class="fqMin" inputmode="decimal" value="${esc(String(f.min??"").replace(".",","))}" aria-label="Min"><input class="fqMax" inputmode="decimal" value="${esc(String(f.max??"").replace(".",","))}" aria-label="Max"><input class="fqVmin" inputmode="decimal" value="${esc(String(f.venteMin??"").replace(".",","))}" aria-label="Vente marché min"><input class="fqVmax" inputmode="decimal" value="${esc(String(f.venteMax??"").replace(".",","))}" aria-label="Vente marché max"><span class="pxu">${eff}</span><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
function pReferentiel(){
  const ro=!(db&&canWrite);
  const cl=refCouleurs().map((c,i)=>`<div class="line rf"><input class="rfNom" value="${esc(c.nom)}" aria-label="Couleur"><input class="rfCode" value="${esc(c.code)}" aria-label="Code"><input class="rfBonus" inputmode="decimal" value="${String(c.bonus).replace(".",",")}" aria-label="Bonus"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`).join("");
  const ml=refModeles().map(m=>`<div class="line rm3"><input class="rmNom" value="${esc(m.nom)}" aria-label="Modèle"><input class="rmCode" value="${esc(m.code)}" aria-label="Code"><input class="rmBonus" inputmode="decimal" value="${String(bonusModele(m.nom)).replace(".",",")}" aria-label="Bonus"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`).join("");
  const lx=LISTES.map(x=>{const cl="lx"+(1+(x.c?1:0)+(x.b?1:0));
    const rows=refListe(x.k).map(i=>lxLine(x,i)).join("");
    return`<details class="lxd"><summary>${esc(x.t)} <span class="muted">(${refListe(x.k).length})</span></summary><fieldset>${x.k==="constructions"?`<p class="note">Pour un bundle, garde « Bundle » au début du nom : c'est ce qui fait calculer le prix comme un bundle.</p>`:""}<div class="line ${cl} head"><span>Nom</span>${x.c?"<span>Code</span>":""}${x.b?"<span>Bonus</span>":""}<span></span></div><div class="lines lxLines" data-k="${x.k}">${rows}</div>${ro?"":`<button type="button" class="linkbtn addline" data-act="lx-add" data-k="${x.k}">+ Ajouter</button>`}</fieldset></details>`}).join("");
  return`${pageHead("Référentiel","Les listes de l'app : noms, codes et bonus de prix.")}
  <form class="f" id="refForm" novalidate>
   <p class="note" style="margin:0">Touchez une liste pour l'ouvrir.</p>
   <details class="lxd"><summary>Couleurs <span class="muted">(${refCouleurs().length})</span></summary><fieldset><div class="line rf head"><span>Nom</span><span>Code</span><span>Bonus</span><span></span></div><div class="lines" id="rfLines">${cl}</div>${ro?"":`<button type="button" class="linkbtn addline" data-act="rf-add">+ Ajouter une couleur</button>`}
    <p class="note">Bonus : 0 pour une couleur naturelle, 0,05 pour un blond, 0,1 pour une couleur fantaisie.</p></fieldset></details>
   <details class="lxd"><summary>Modèles <span class="muted">(${refModeles().length})</span></summary><fieldset><div class="line rm3 head"><span>Nom</span><span>Code</span><span>Bonus</span><span></span></div><div class="lines" id="rmLines">${ml}</div>${ro?"":`<button type="button" class="linkbtn addline" data-act="rm-add">+ Ajouter un modèle</button>`}</fieldset></details>
   ${lx}
   <details class="lxd"><summary>Fourchettes d'achat <span class="muted">(${fourchettesRef().length})</span></summary><fieldset>
    <p class="note">Prix d'achat normal d'un article (en €, par pièce ou par bundle de 100 g), par type et par longueur. Tes achats l'ajustent tout seuls ; un prix à plus de 30 % hors des bornes n'est pas pris en compte. Pour les bundles, le prix minimum et le plancher se calculent sur la moyenne.</p>
    <div class="line fq head"><span>Type</span><span>De (″)</span><span>À (″)</span><span>Achat min €</span><span>Achat max €</span><span>Vente marché min €</span><span>Vente marché max €</span><span>Avec tes achats</span><span></span></div>
    <div class="lines" id="fqLines">${fourchettesRef().map(fqLine).join("")}</div>${ro?"":`<button type="button" class="linkbtn addline" data-act="fq-add">+ Ajouter une fourchette</button>`}</fieldset></details>
   <p class="note">Bonus : ce qui s'ajoute au coefficient de prix (0,06 = +6 %). Changer ou retirer un élément ne modifie pas les produits déjà créés.</p>
   <p class="err" id="refMsg" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form>`;
}
document.addEventListener("input",e=>{const f=e.target.closest&&e.target.closest("#view form");if(f)f.dataset.dirty="1"});
async function saveReferentiel(form){
  const couleurs=[...form.querySelectorAll("#rfLines .line")].map(l=>({nom:l.querySelector(".rfNom").value.trim(),code:l.querySelector(".rfCode").value.trim().toUpperCase(),bonus:n(l.querySelector(".rfBonus").value)})).filter(x=>x.nom&&x.code);
  const modeles=[...form.querySelectorAll("#rmLines .line")].map(l=>({nom:l.querySelector(".rmNom").value.trim(),code:l.querySelector(".rmCode").value.trim().toUpperCase(),bonus:n(l.querySelector(".rmBonus").value)})).filter(x=>x.nom&&x.code);
  const listes={};let err="";
  form.querySelectorAll(".lxLines").forEach(box=>{const x=LISTES.find(y=>y.k===box.dataset.k);if(!x)return;
    const v=[...box.querySelectorAll(".line")].map(l=>{const o={nom:l.querySelector(".lxNom").value.trim()};if(x.c)o.code=l.querySelector(".lxCode").value.trim().toUpperCase().replace(/\s/g,"");if(x.b)o.bonus=n(l.querySelector(".lxBonus").value);return o}).filter(o=>o.nom);
    const nd=v.find((o,i)=>v.findIndex(y=>y.nom.toLowerCase()===o.nom.toLowerCase())!==i);if(nd&&!err)err=x.t+" : « "+nd.nom+" » est en double.";
    if(x.c){const sc=v.find(o=>!o.code);if(sc&&!err)err=x.t+" : il manque le code de « "+sc.nom+" ».";const cd=v.find((o,i)=>o.code&&v.findIndex(y=>y.code===o.code)!==i);if(cd&&!err)err=x.t+" : deux éléments ont le même code ("+cd.code+").";}
    if(!v.length&&!err)err=x.t+" : la liste ne peut pas être vide.";
    listes[x.k]=v});
  const dup=a=>a.find((x,i)=>a.findIndex(y=>y.code===x.code)!==i);
  const fourchettes=[...form.querySelectorAll("#fqLines .line")].map(l=>({cat:l.querySelector(".fqCat").value,lmin:n(l.querySelector(".fqA").value),lmax:n(l.querySelector(".fqB").value),min:l.querySelector(".fqMin").value.trim()===""?"":n(l.querySelector(".fqMin").value),max:l.querySelector(".fqMax").value.trim()===""?"":n(l.querySelector(".fqMax").value),venteMin:l.querySelector(".fqVmin").value.trim()===""?"":n(l.querySelector(".fqVmin").value),venteMax:l.querySelector(".fqVmax").value.trim()===""?"":n(l.querySelector(".fqVmax").value)})).filter(f=>f.lmax>0);
  if(!err){const bad=fourchettes.find(f=>f.lmin>f.lmax||(f.min!==""&&f.max!==""&&f.min>f.max));if(bad)err="Fourchette "+bad.cat+" : le début doit être avant la fin, et le minimum sous le maximum."}
  const m=$("#refMsg");if(err){m.textContent=err;m.hidden=false;return}if(dup(couleurs)){m.textContent="Deux couleurs ont le même code ("+dup(couleurs).code+").";m.hidden=false;return}if(dup(modeles)){m.textContent="Deux modèles ont le même code ("+dup(modeles).code+").";m.hidden=false;return}
  try{await db.doc("reglages/referentiel").set({couleurs,modeles,listes,fourchettes,modifieLe:new Date().toISOString()});m.hidden=true;delete form.dataset.dirty;toast("Référentiel enregistré")}catch(e){m.textContent=dbErr(e);m.hidden=false}
}

/* ---------- export Excel ---------- */
/* ville automatique à partir du code postal (base officielle geo.api.gouv.fr) */
let villeT=null;
function villeAuto(el){
  clearTimeout(villeT);const v0=el.value.trim();
  /* dans l'autre sens : on tape la ville, l'app propose « 95200 Sarcelles » */
  if(!/\d/.test(v0)&&v0.length>=3){villeT=setTimeout(async()=>{try{const r=await fetch("https://geo.api.gouv.fr/communes?nom="+encodeURIComponent(v0)+"&fields=nom,codesPostaux&boost=population&limit=6&format=json");const L=await r.json();if(el.value.trim()!==v0||!Array.isArray(L)||!L.length)return;
    const opts=[];L.forEach(c=>(c.codesPostaux||[]).slice(0,3).forEach(cp=>opts.push(cp+" "+c.nom)));
    let dl=document.getElementById("dlVilles");if(!dl){dl=document.createElement("datalist");dl.id="dlVilles";document.body.appendChild(dl)}
    dl.innerHTML=opts.slice(0,10).map(x=>`<option value="${esc(x)}">`).join("");el.setAttribute("list","dlVilles")}catch(_){}},350);return}
  const m=el.value.match(/^\s*(\d{5})\s*$/);if(!m)return;
  villeT=setTimeout(async()=>{
    try{const r=await fetch("https://geo.api.gouv.fr/communes?codePostal="+m[1]+"&fields=nom&format=json");const L=await r.json();
      if(el.value.trim()!==m[1]||!Array.isArray(L)||!L.length)return;
      const noms=[...new Set(L.map(x=>x.nom))].sort((a,b)=>a.localeCompare(b,"fr"));
      if(noms.length===1){el.value=m[1]+" "+noms[0];el.dispatchEvent(new Event("input",{bubbles:true}));return}
      let dl=document.getElementById("dlVilles");if(!dl){dl=document.createElement("datalist");dl.id="dlVilles";document.body.appendChild(dl)}
      dl.innerHTML=noms.map(x=>`<option value="${esc(m[1]+" "+x)}">`).join("");el.setAttribute("list","dlVilles");
      toast(noms.length+" communes pour "+m[1]+" : choisis dans la liste");el.blur();el.focus();
    }catch(_){}
  },350);
}
/* « Ajouter au site » depuis la liste du stock */
async function siteAdd(b){
  const p=S.produits.find(x=>x.id===b.dataset.id);if(!p)return;const st=p.site||{};
  const ouvrir=(msg)=>{openForm("produits",p.id);setTimeout(()=>{const box=$("#siteBox");if(box){const c=$("#site_enLigne");if(c&&!st.enLigne)c.checked=true;
    const pr=$("#site_prix");if(pr&&!pr.value){try{const pc=prixConseille(p,coutVente(p,{packaging:isBundle(p)?"Bundle":"Standard",travaux:[]}),"Naturelle","Standard","Basique");if(pc&&pc.prix)pr.value=String(pc.prix).replace(".",",")}catch(_){}}
    box.scrollIntoView({behavior:"smooth",block:"start"});if(msg)toast(msg,6000)}},120)};
  if(st.enLigne){ouvrir("");return}
  if(!(n(st.prix)>0)){ouvrir("Vérifie le prix proposé, ajoute des photos, puis Enregistrer : la création sera en ligne.");return}
  b.disabled=true;
  try{await db.collection("produits").doc(p.id).update({site:{...st,enLigne:true},modifieLe:new Date().toISOString()});toast(Array.isArray(st.photos)&&st.photos.length?"En ligne sur eugceo.fr":"En ligne sur eugceo.fr · pense à ajouter des photos",5000)}catch(e){b.disabled=false;toast(dbErr(e))}
}
/* livraison ajoutée après coup (cliente qui avait choisi le retrait) : frais + lien de paiement */
function livPossible(v){if(!v||v.statut!=="Payée")return false;const sib=v.paiementId?S.ventes.filter(x=>x.paiementId===v.paiementId):[v];return!sib.some(x=>n(x.port)>0)}
async function ajouterLivraison(b){
  const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v||!livPossible(v))return;
  if(!v.adresse){toast("Ajoute d'abord son adresse dans « Coordonnées et adresse », enregistre, puis recommence.",8000);return}
  const dom=v.destination&&v.destination!=="France métropolitaine";const R=S.reglages||{};const frais=n(dom?R.livraisonDOM:R.livraisonFR)||(dom?19:12.99);
  if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Confirmer : ajouter "+eur(frais)+" de livraison";return}
  b.disabled=true;const deja=venteTotal(v);
  try{await db.collection("ventes").doc(v.id).update({port:frais,avanceType:"Acompte",avanceMontant:deja,avanceDate:v.dateEncaissement||v.date,avanceDetail:[],statut:"En attente de paiement",dateEncaissement:"",livraisonAjoutee:frais,
      commentaire:((v.commentaire||"")+" · livraison ajoutée après coup ("+eur(frais)+")").replace(/^ · /,""),modifieLe:new Date().toISOString()});
    const i=S.ventes.findIndex(x=>x.id===v.id);if(i>=0)S.ventes[i]={...v,port:frais,avanceType:"Acompte",avanceMontant:deja,statut:"En attente de paiement"};
    b.textContent="Livraison ajoutée";b.dataset.box="livBox";b.dataset.liv="1";await lienSolde(b);
  }catch(e){b.disabled=false;toast(dbErr(e))}
}
/* ---------- expédition et suivi de commande ---------- */
const ETAPES=["À préparer","Préparée","Expédiée","Livrée","Retirée en main propre"];
const TRANSPORTEURS=["Colissimo","Chronopost","Mondial Relay","Lettre suivie (La Poste)","DHL","UPS","Autre"];
function suiviUrl(t,num){const c=encodeURIComponent(String(num||"").replace(/\s/g,""));if(!c)return"";
  return t==="Chronopost"?"https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT="+c:t==="Mondial Relay"?"https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition="+c:t==="DHL"?"https://www.dhl.com/fr-fr/home/suivi.html?tracking-id="+c:t==="UPS"?"https://www.ups.com/track?loc=fr_FR&tracknum="+c:t==="Autre"?"":"https://www.laposte.fr/outils/suivre-vos-envois?code="+c}
/* ---------- Expéditions : photos, numéro lu sur la photo, e-mail récapitulatif ---------- */
const EXPE=[["prepa","Prêt à emballer","Les articles et la facture, avant de fermer le colis."],["emballe","Colis emballé","Le colis fermé, avec son étiquette."],["depot","Déposé","La preuve de dépôt ou l'étiquette : le numéro de suivi est lu tout seul."]];
const EXP_URL={};
function expDe(v){return v.exp&&typeof v.exp==="object"?v.exp:{}}
function expPhotos(v,k){const x=expDe(v)[k]||{};return Array.isArray(x.ps)&&x.ps.length?x.ps:x.p?[x.p]:[]}
function expEtapes(v){if(etapeVente(v)==="Livrée"||etapeVente(v)==="Retirée en main propre")return 4;if(estRetrait(v))return(expPhotos(v,"prepa").length?1:0)+(expPhotos(v,"remise").length?1:0);return EXPE.filter(([k])=>expPhotos(v,k).length).length+(etapeVente(v)==="Expédiée"?1:0)}
function expAFaire(v){const p=prod(v.produitId);return v.statut!=="Annulée"&&!!v.produitId&&!(p&&isPrestation(p))&&!/^\s*\[test\]/i.test(v.client||"")&&["À préparer","Préparée"].includes(etapeVente(v))}
function suiviLien(v){if(!v.numeroSuivi)return"";const u=suiviUrl(v.transporteur,v.numeroSuivi);return u?`<a class="suivi" data-act="suivi-ext" href="${esc(u)}" target="_blank" rel="noopener" title="${esc((v.transporteur||"")+" "+v.numeroSuivi)}">Suivre le colis ›</a>`:`<span class="suivi">${esc(v.numeroSuivi)}</span>`}
function expPoints(v){const liv=etapeVente(v)==="Livrée",fait=liv||etapeVente(v)==="Expédiée";
  return`<span class="xdots">${EXPE.map(([k],i)=>{const n0=expPhotos(v,k).length;const c=liv||n0?"on":fait||(i===0&&etapeVente(v)==="Préparée")?"warn":"";return`<i class="${c}" title="${n0?n0+" photo"+(n0>1?"s":""):"photo conseillée"}"></i>`}).join("")}<i class="${fait?"on":""}"></i></span>`}
function pExpeditions(){
  const k=S.xMois||today().slice(0,7);let f=S.expFilter==="litiges"?"litiges":"mois";const q=(S.q||"").trim().toLowerCase();
  const L0=S.ventes.filter(v=>v.statut!=="Annulée"&&!/^\s*\[test\]/i.test(v.client||"")&&(v.numeroSuivi||!(prod(v.produitId)&&isPrestation(prod(v.produitId)))&&(v.produitId||(v.lignes||[]).length)));
  const aF=L0.filter(expAFaire).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  const parties=q?L0.filter(v=>((v.client||"")+" "+(v.numeroSuivi||"")+" "+(v.numero||"")+" "+(v.designation||"")).toLowerCase().includes(q)):f==="litiges"?L0.filter(litDe):L0.filter(v=>["Expédiée","Livrée"].includes(etapeVente(v))&&ym(String(v.expedieLe||v.date).slice(0,10))===k);
  parties.sort((a,b)=>((b.expedieLe||b.date||"")).localeCompare(a.expedieLe||a.date||""));
  const dc=d=>d?new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short"}):"";
  const nLit=L0.filter(v=>litDe(v)&&litDe(v).statut!=="Résolu").length;
  const tb=L=>`<div class="tbx"><table class="bt2 vt3"><thead><tr><th>Cliente</th><th>Facture</th><th>Date</th><th>Étapes</th><th>N° de suivi</th><th>Statut</th></tr></thead><tbody>${L.map(v=>{const r=venteReste(v);const et=etapeVente(v);const manque=EXPE.filter(([kk])=>!expPhotos(v,kk).length).length&&et!=="Livrée";
    return`<tr data-act="page" data-p="${f==="litiges"?"litige":"expedition"}" data-id="${esc(v.id)}" tabindex="0"><td><b>${esc(v.client||"Cliente")}</b><small class="note" style="display:block">${esc(v.designation||"")}</small></td><td class="mono">${esc(v.numero||"")}</td><td>${dc(v.expedieLe||v.date)}</td><td>${expPoints(v)}${manque&&et!=="À préparer"?` <small style="color:var(--warn)">photo conseillée</small>`:""}${litDe(v)?` <span class="chip ${litDe(v).statut==="Résolu"?"ok":"bad"}">litige</span>`:""}</td><td>${v.numeroSuivi?(suiviUrl(v.transporteur,v.numeroSuivi)?`<a class="mono" data-act="suivi-ext" href="${esc(suiviUrl(v.transporteur,v.numeroSuivi))}" target="_blank" rel="noopener">${esc(v.numeroSuivi)}</a>`:`<span class="mono">${esc(v.numeroSuivi)}</span>`):`<span class="note">—</span>`}</td><td><span class="chip ${et==="Livrée"?"ok":et==="Expédiée"?"":r?"bad":"warn"}">${esc(et==="À préparer"&&r?"Solde à régler":et==="Livrée"?"Livré":et==="Expédiée"?(v.colisStatut||"En cours"):et)}</span></td></tr>`}).join("")}</tbody></table></div>`;
  /* téléphone : une carte par colis, avec les étapes et un gros bouton photo */
  const cards=(L,top)=>`<div class="mvl">${L.map(v=>{const et=etapeVente(v);const st=v.colisStatut||et;
    return`<button type="button" class="mvc" data-act="page" data-p="${f==="litiges"?"litige":"expedition"}" data-id="${esc(v.id)}"><span class="l1"><b>${esc(v.client||"Cliente")}</b><span class="chip ${/livr/i.test(st)?"ok":/préparer|relais|attente/i.test(st)?"warn":""}">${esc(st)}</span></span><small>${esc(v.numero||"")}${v.designation?" · "+esc(v.designation):""}${v.numeroSuivi?" · "+esc(v.numeroSuivi):""}</small><span>${expPoints(v)}</span>${top&&et!=="Livrée"?`<span class="btn" style="justify-content:center;min-height:48px">📷 ${expEtapes(v)?"Continuer les photos":"Prendre une photo"}</span>`:""}</button>`}).join("")}</div>`;
  const tbM=(L,top)=>BUREAU()?tb(L):cards(L,top);
  const majS=S.ventes.map(v=>v.colisMajLe||"").sort().pop();
  return`${pageHead(BUREAU()?"Expéditions":"Colis","Le protocole photo protège en cas de litige : avant emballage, après emballage, preuve de dépôt.")}
  ${(()=>{const so=S.societe||{};return so.eori||so.siret?`<p class="note" style="margin:-6px 0 6px">Pour la douane : ${so.eori?`EORI <b class="mono">${esc(so.eori)}</b> <button type="button" class="linkbtn" data-act="copier" data-v="${esc(so.eori)}">Copier</button>`:""}${so.siret?` · SIRET <b class="mono">${esc(so.siret)}</b> <button type="button" class="linkbtn" data-act="copier" data-v="${esc(so.siret)}">Copier</button>`:""}</p>`:""})()}
  <p class="note" style="margin:-6px 0 12px">Suivi La Poste lu tout seul toutes les 3 heures${majS?" · dernière lecture "+depuis(majS):""} · <button type="button" class="linkbtn" data-act="colis-maj">Actualiser</button></p>
  <div class="vh"><div class="ag-bar" style="margin:0"><button type="button" class="iconbtn" data-act="xmois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(k))}</strong><button type="button" class="iconbtn" data-act="xmois" data-d="1" aria-label="Mois suivant">›</button></div>${nLit||f==="litiges"?`<button class="btn ghost small" data-act="filter" data-name="expFilter" data-val="${f==="litiges"?"mois":"litiges"}">${f==="litiges"?"‹ Retour aux colis":"Litiges · "+nLit}</button>`:""}</div>
  <div class="vh" style="margin:0 0 16px"><input class="search" id="q" type="search" placeholder="Rechercher : cliente, n° de suivi, n° de facture…" value="${esc(S.q||"")}" aria-label="Rechercher dans tous les colis" style="max-width:460px"><span class="note">${q?"Résultats dans tous les mois":""}</span></div>
  ${loadingOr("ventes",`${!q&&f!=="litiges"?`<p class="dk-l" style="margin:0 0 10px">À expédier · toujours en haut ${aF.length?`<span class="chip warn">${aF.length}</span>`:""}</p>${aF.length?tbM(aF,true):`<div class="empty" style="margin-bottom:8px">Rien à expédier.</div>`}<p class="dk-l" style="margin:26px 0 10px">Partis en ${esc(monthName(k))}</p>`:""}${parties.length?tbM(parties,false):`<div class="empty">${q?"Aucun colis ne correspond.":"Aucun colis parti ce mois-ci."}</div>`}`)}`;
}
/* ---------- retrait en main propre : remise notée, avec photo et signature de la cliente ---------- */
function estRetrait(v){return /retrait/i.test(v.adresse||"")||etapeVente(v)==="Retirée en main propre"}
function pRemise(v){
  const e=expDe(v),r=venteReste(v),fait=etapeVente(v)==="Retirée en main propre",ro=!(db&&canWrite)||fait;setTimeout(expVignettes,0);setTimeout(sigInit,0);
  const dh=s=>s?new Date(s).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):"";
  const p=prod(v.produitId);const comp=Array.isArray(v.lotItems)&&v.lotItems.length?v.lotItems.map(x=>{const pp=prod(x.produitId);return(x.qte>1?x.qte+" × ":"")+(pp?designation(pp):"")}).join(" + "):"";
  const photos=(k,t,sub,i)=>{const ps=expPhotos(v,k);const ok=ps.length||fait;return`<section class="xstep${ok?" ok":""}"><div class="xn">${ok?"✓":i}</div><div class="xb"><b>${t}</b><small>${ps.length?ps.length+" / 4 · "+dh((e[k]||{}).le):sub}</small>
    ${ps.length?`<div class="xphs">${ps.map(pp=>`<img class="xph" data-xp="${esc(pp)}" alt="${esc(t)}">`).join("")}</div>`:""}
    ${ro||ps.length>=4?"":`<label class="btn ${ps.length?"ghost":""} small xup"><input type="file" accept="image/*" multiple capture="environment" data-xstep="${k}" data-id="${esc(v.id)}" hidden>${ps.length?"Ajouter une photo ("+ps.length+"/4)":"Prendre une photo (facultatif)"}</label>`}</div></section>`};
  const sig=(e.signature||{}).p;
  return`<div class="pagehead noprint"><button class="linkbtn back" data-act="page" data-p="expeditions">‹ Expéditions</button></div>
  <div class="ph"><div><h1 class="pt">Retrait en main propre</h1><p class="note">${esc(v.client||"")} · facture ${esc(v.numero||"—")}</p></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost phb" data-act="page" data-p="facture" data-id="${esc(v.id)}">Voir la facture</button></span></div>
  ${r&&!fait?`<div class="banner warn">Le solde n'est pas réglé : <b>${eur(r)}</b> restent à payer. Encaissez-le avant de remettre la création.</div>`:""}
  <dl class="kv xkv"><dt>Contenu</dt><dd>${esc(v.designation||(p?designation(p):""))}${comp?`<small>${esc(comp)}</small>`:""}</dd><dt>Cliente</dt><dd>${esc(v.client||"")}${v.telephone?`<br><a href="tel:${esc(String(v.telephone).replace(/[^\d+]/g,""))}">${esc(v.telephone)}</a>`:""}</dd></dl>
  ${photos("prepa","Prête à remettre","Les articles et la facture, avant la remise.",1)}
  ${photos("remise","Au moment de la remise","Par exemple la création entre les mains de la cliente, si elle est d'accord.",2)}
  <section class="xstep${fait?" ok":""}"><div class="xn">${fait?"✓":3}</div><div class="xb"><b>Remis à la cliente</b>
   ${fait?`<small>Remis le ${dh(v.remiseLe||v.livreLe)}${v.remiseSansSignature?" · sans signature":""}</small>${sig?`<div class="xphs"><img class="xph" data-xp="${esc(sig)}" alt="Signature de la cliente" style="background:#fff"></div>`:""}${db&&canWrite?`<button class="linkbtn" data-act="remise-annuler" data-id="${esc(v.id)}">Annuler la remise</button>`:""}`
   :ro?"":`<small>La cliente signe avec le doigt pour confirmer qu'elle a bien reçu sa création.</small>
    <canvas id="sigPad" data-id="${esc(v.id)}" width="900" height="300" style="width:100%;height:150px;background:#fff;border:1px solid var(--line);border-radius:12px;touch-action:none;margin-top:8px"></canvas>
    <div style="display:flex;gap:12px;align-items:center;margin-top:8px;flex-wrap:wrap"><button type="button" class="linkbtn" data-act="sig-effacer">Effacer la signature</button></div>
    <button class="btn" style="margin-top:10px" data-act="remise-ok" data-id="${esc(v.id)}">${r?"Remis malgré le solde non réglé":"Remis à la cliente"}</button>`}
  </div></section>`}
let SIG=null;
function sigInit(){const c=$("#sigPad");if(!c||c.dataset.ok)return;c.dataset.ok="1";const g=c.getContext("2d");g.lineWidth=5;g.lineCap="round";g.lineJoin="round";g.strokeStyle="#111";
  /* l'écran peut se redessiner pendant la signature (données mises à jour) : on reprend le dessin déjà fait */
  const avant=SIG&&SIG.vid===c.dataset.id?SIG:null;SIG={c,vid:c.dataset.id,traits:avant?avant.traits:0,img:avant?avant.img:""};
  if(SIG.img){const im=new Image();im.onload=()=>g.drawImage(im,0,0);im.src=SIG.img}let actif=false,dernier=null;
  const pt=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
  c.addEventListener("pointerdown",e=>{actif=true;dernier=pt(e);c.setPointerCapture(e.pointerId);e.preventDefault()});
  c.addEventListener("pointermove",e=>{if(!actif)return;const p=pt(e);g.beginPath();g.moveTo(...dernier);g.lineTo(...p);g.stroke();dernier=p;SIG.traits++});
  const fin=()=>{if(actif&&SIG&&SIG.c===c)SIG.img=c.toDataURL();actif=false};c.addEventListener("pointerup",fin);c.addEventListener("pointercancel",fin)}
function sigEffacer(){if(!SIG)return;SIG.c.getContext("2d").clearRect(0,0,SIG.c.width,SIG.c.height);SIG.traits=0;SIG.img=""}
async function remiseOk(v,b){
  const signe=SIG&&SIG.c.isConnected&&SIG.traits>5;
  if(!signe&&b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Pas de signature : touchez encore pour noter la remise sans signature";return}
  if(venteReste(v)&&b.dataset.solde!=="1"&&signe){b.dataset.solde="1";b.textContent="Le solde n'est pas réglé : touchez encore pour confirmer";return}
  b.disabled=true;b.textContent="Enregistrement…";const now=new Date().toISOString();
  try{const up={etape:"Retirée en main propre",livreLe:now,remiseLe:now,remisePar:myId||""};
    if(signe){const bl=await new Promise(r=>SIG.c.toBlob(r,"image/png"));const path=`${v.id}/signature-${Date.now()}.png`;
      const{error}=await sb.storage.from("expeditions").upload(path,bl,{contentType:"image/png"});if(error)throw error;EXP_URL[path]=URL.createObjectURL(bl);up.exp={...expDe(v),signature:{p:path,le:now}}}
    else up.remiseSansSignature=true;
    await db.collection("ventes").doc(v.id).update(up);Object.assign(v,up);SIG=null;toast("Remise notée");render()}
  catch(e){b.disabled=false;b.textContent="Remis à la cliente";toast("La remise n'a pas pu être enregistrée. Réessayez.",5000)}}
async function remiseAnnuler(v,b){if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Touchez encore pour annuler la remise";return}
  const exp={...expDe(v)};delete exp.signature;const up={etape:"Préparée",livreLe:null,remiseLe:null,remiseSansSignature:null,exp};
  try{await db.collection("ventes").doc(v.id).update(up);Object.assign(v,up);toast("Remise annulée");render()}catch(e){toast(dbErr(e))}}
function pExpedition(id){
  const v=S.ventes.find(x=>x.id===id);if(!v)return pageHead("Expédition")+`<div class="empty">Vente introuvable.</div>`;
  if(estRetrait(v))return pRemise(v);
  const e=expDe(v),r=venteReste(v),et=etapeVente(v),fait=et==="Expédiée"||et==="Livrée",ro=!(db&&canWrite)||fait;
  const p=prod(v.produitId);const comp=Array.isArray(v.lotItems)&&v.lotItems.length?v.lotItems.map(x=>{const pp=prod(x.produitId);return(x.qte>1?x.qte+" × ":"")+(pp?designation(pp):"")}).join(" + "):"";
  const dh=s=>s?new Date(s).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):"";
  setTimeout(expVignettes,0);
  const liv=et==="Livrée";
  const step=(k,t,sub,i)=>{const x=e[k]||{};const ps=expPhotos(v,k);const ok=ps.length||liv;return`<section class="xstep${ok?" ok":""}"><div class="xn">${ok?"✓":i}</div><div class="xb"><b>${t}</b><small>${ps.length?ps.length+" / 4 · "+dh(x.le):liv?"livré · sans photo":sub+(fait||k!=="prepa"?"":"")}</small>${!ps.length&&!liv?`<span class="chip warn" style="margin-left:6px">photo conseillée</span>`:""}
    ${ps.length?`<div class="xphs">${ps.map(pp=>/\.pdf$/i.test(pp)?`<a class="chip xpdf" data-xp="${esc(pp)}" href="${esc(EXP_URL[pp]||"#")}" target="_blank" rel="noopener">📄 Preuve de dépôt (PDF)</a>`:`<img class="xph" data-xp="${esc(pp)}" alt="${esc(t)}">`).join("")}</div>`:""}
    ${!ro&&k==="depot"&&ps.length?`<label class="linkbtn xup" style="display:inline-block;margin:6px 0 0"><input type="file" accept="image/*,application/pdf" capture="environment" data-xstep="depot" data-remplacer="1" data-id="${esc(v.id)}" hidden>Remplacer la preuve de dépôt (redressée, en PDF)</label>`:""}
    ${ro||ps.length>=4||(k==="depot"&&ps.length)?"":`<label class="btn ${ps.length?"ghost":""} small xup"><input type="file" accept="${k==="depot"?"image/*,application/pdf":"image/*"}" ${k==="depot"?"":"multiple"} capture="environment" data-xstep="${k}" data-id="${esc(v.id)}" hidden>${ps.length?"Ajouter une photo ("+ps.length+"/4)":k==="depot"?"Photo ou PDF de la preuve de dépôt (enregistrée en PDF)":"Prendre les photos (jusqu'à 4)"}</label>`}
    ${k==="depot"?`<div class="two" style="margin-top:12px">${F("x_trans","Transporteur",ro?sel("x_trans",TRANSPORTEURS,v.transporteur||"Colissimo").replace("<select","<select disabled"):sel("x_trans",TRANSPORTEURS,v.transporteur||"Colissimo"))}${F("x_num","Numéro de suivi",`<input id="x_num" value="${esc(v.numeroSuivi||"")}" autocomplete="off" ${ro?"disabled":""} style="font-family:var(--mono,monospace);letter-spacing:.04em">`,`<span id="x_lu">${v.numeroSuivi?"":"Lu automatiquement sur la photo, sinon tapez-le."}</span>`)}</div>`:""}
  </div></section>`};
  return`<div class="pagehead noprint"><button class="linkbtn back" data-act="page" data-p="expeditions">‹ Expéditions</button></div>
  <div class="ph"><div><h1 class="pt">Expédition</h1><p class="note">${esc(v.client||"")} · facture ${esc(v.numero||"—")}</p></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost phb" data-act="page" data-p="facture" data-id="${esc(v.id)}">Voir la facture</button><button class="btn ghost phb" data-act="page" data-p="litige" data-id="${esc(v.id)}">${litDe(v)?"Dossier litige":"Dossier de preuves / litige"}</button></span></div>${litDe(v)&&litDe(v).statut!=="Résolu"?`<div class="banner">Litige ouvert : ${esc(litDe(v).motif||"")}. <button class="alnk" data-act="page" data-p="litige" data-id="${esc(v.id)}">Ouvrir le dossier ›</button></div>`:""}
  ${r&&!fait&&v.paiementEnCours?`<div class="banner warn">Le paiement du solde est en cours chez Qonto, pas encore validé. Préparez la commande, mais attendez « Payée » pour l'envoyer.</div>`:r&&!fait?`<div class="banner warn">Le solde n'est pas réglé : <b>${eur(r)}</b> restent à payer. Les commandes ne partent qu'une fois le solde payé.</div>`:""}
  <dl class="kv xkv"><dt>Contenu</dt><dd>${esc(v.designation||(p?designation(p):""))}${comp?`<small>${esc(comp)}</small>`:""}</dd><dt>Livrer à</dt><dd>${esc(v.client||"")}${v.adresse?"<br>"+esc(v.adresse):""}${v.complement?"<br>"+esc(v.complement):""}${v.ville?"<br>"+esc(v.ville):""}${!v.adresse&&!v.ville?` <span class="chip warn">adresse manquante</span>`:""}</dd><dt>E-mail</dt><dd>${v.email?esc(v.email):`<span class="chip warn">manquant : pas d'e-mail de suivi</span>`}</dd></dl>
  ${EXPE.map(([k,t,s],i)=>step(k,t,s,i+1)).join("")}
  <section class="xstep${fait?" ok":""}"><div class="xn">${fait?"✓":4}</div><div class="xb"><b>Expédition confirmée</b>
   ${fait?`<small>${liv?"Livré"+(v.livreLe?" le "+dh(v.livreLe):"")+" · ":""}Expédiée le ${dh(v.expedieLe)||dfr(v.date)}${v.mailExpeditionLe?" · e-mail envoyé à la cliente le "+dh(v.mailExpeditionLe):""}</small>${v.numeroSuivi&&suiviUrl(v.transporteur,v.numeroSuivi)?`<p><a href="${esc(suiviUrl(v.transporteur,v.numeroSuivi))}" target="_blank" rel="noopener">Voir le suivi du colis ›</a></p>`:""}${db&&canWrite?`<button class="linkbtn" data-act="exp-annuler" data-id="${esc(v.id)}">Annuler la confirmation</button>`:""}`
   :`<small>La vente passe en « Expédiée » et la cliente reçoit un e-mail récapitulatif avec le lien de suivi. Les photos restent dans le dossier, elles ne sont pas envoyées.</small>
   ${ro?"":`
   <button class="btn" data-act="exp-ok" data-id="${esc(v.id)}">${r?"Confirmer malgré le solde non réglé":"Confirmer l'expédition"}</button>`}`}
  ${fait&&!liv&&db&&canWrite?`<button class="btn ghost small" style="margin-top:10px" data-act="exp-livre" data-id="${esc(v.id)}">Marquer livré</button>`:""}
  </div></section>`}
async function expVignettes(){const im=[...document.querySelectorAll("img[data-xp],a[data-xp]")];const need=im.map(i=>i.dataset.xp).filter(p=>!EXP_URL[p]);
  if(need.length){try{const{data}=await sb.storage.from("expeditions").createSignedUrls(need,3600*6);(data||[]).forEach(x=>{if(x.signedUrl)EXP_URL[x.path]=x.signedUrl})}catch(_){}}
  im.forEach(i=>{if(EXP_URL[i.dataset.xp]){if(i.tagName==="A")i.href=EXP_URL[i.dataset.xp];else i.src=EXP_URL[i.dataset.xp]}})}
/* l'image passe par <img> : le navigateur applique le sens de la photo du téléphone ; ang = quart de tour en plus (redresser un ticket) */
async function expImg(f){const url=URL.createObjectURL(f);const img=new Image();img.src=url;try{await img.decode()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}return img}
async function expCanvas(f,ang){const img=await expImg(f);const m=1600,w0=img.naturalWidth,h0=img.naturalHeight,s=Math.min(1,m/Math.max(w0,h0));const a=((Math.round((ang||0)/90)*90)%360+360)%360;
  const w=Math.round(w0*s),h=Math.round(h0*s);const c=document.createElement("canvas");c.width=a%180?h:w;c.height=a%180?w:h;const g=c.getContext("2d");g.translate(c.width/2,c.height/2);g.rotate(a*Math.PI/180);g.drawImage(img,-w/2,-h/2,w,h);return c}
async function expReduire(f,ang){const c=await expCanvas(f,ang);return await new Promise(r=>c.toBlob(r,"image/jpeg",.82))}
/* preuve de dépôt : la photo redressée devient un PDF d'une page */
async function expEnPdf(f,ang){const c=await expCanvas(f,ang);await loadLib("vendor/jspdf.umd.min.js",()=>window.jspdf);const W=595.28,H=841.89,mg=28;const r=Math.min((W-2*mg)/c.width,(H-2*mg)/c.height);const w=c.width*r,h=c.height*r;
  const pdf=new jspdf.jsPDF({unit:"pt",format:"a4"});pdf.addImage(c.toDataURL("image/jpeg",.85),"JPEG",(W-w)/2,mg,w,h);return pdf.output("blob")}
function expExtraire(t){t=String(t||"").toUpperCase().replace(/\s/g,"");const m=t.match(/[0-9][A-Z][0-9]{11}/)||t.match(/[A-Z]{2}[0-9]{9}[A-Z]{2}/)||t.match(/[0-9]{8,14}/);return m?m[0]:t}
function expTransp(num){if(/^[0-9][A-Z][0-9]{11}$/.test(num))return/^1[KL]/.test(num)?"Lettre suivie (La Poste)":"Colissimo";if(/^X[A-Z][0-9]{9}FR$/.test(num))return"Chronopost";if(/^[A-Z]{2}[0-9]{9}FR$/.test(num))return"Colissimo";if(/^[0-9]{8}$/.test(num))return"Mondial Relay";if(/^1Z/.test(num))return"UPS";return""}
async function expLire(f){
  try{if("BarcodeDetector" in window){const bd=new BarcodeDetector();const im=await expImg(f);const r=await bd.detect(im);if(r&&r.length){const cp=r[0].cornerPoints||[];let ang=0;if(cp.length>=2){const d=Math.atan2(cp[1].y-cp[0].y,cp[1].x-cp[0].x)*180/Math.PI;ang=-Math.round(d/90)*90}const o=r.map(x=>x.rawValue);o.ang=ang;return o}}}catch(_){}
  await loadLib("vendor/zxing.min.js",()=>window.ZXing);const Z=window.ZXing;const url=URL.createObjectURL(f);const out=[];
  let angOk=0;try{const img=new Image();img.src=url;await img.decode();
    const hints=new Map();hints.set(Z.DecodeHintType.TRY_HARDER,true);const rd=new Z.BrowserMultiFormatReader(hints);
    const rot=ang=>{const s=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));const w=img.naturalWidth*s,h=img.naturalHeight*s,r=ang*Math.PI/180;const W=Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)),H=Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r));const c=document.createElement("canvas");c.width=Math.round(W);c.height=Math.round(H);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.translate(W/2,H/2);g.rotate(r);g.drawImage(img,-w/2,-h/2,w,h);return c};
    for(const ang of [0,-3,3,-6,6,-10,10,90,-90,87,93,-87,-93,180]){try{const res=rd.decodeBitmap(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(rot(ang)))));if(res){out.push(res.getText());const pts=res.getResultPoints&&res.getResultPoints()||[];angOk=ang+(pts.length>=2&&pts[pts.length-1].getX()<pts[0].getX()?180:0);break}}catch(_){}}
  }finally{URL.revokeObjectURL(url)}out.ang=angOk;return out}
document.addEventListener("change",async e=>{const t=e.target;if(!t.dataset||!t.dataset.xstep)return;const fs=[...(t.files||[])];if(!fs.length)return;
  const v=S.ventes.find(x=>x.id===t.dataset.id);if(!v)return;const k=t.dataset.xstep;const lab=t.closest("label");if(lab)lab.classList.add("busy");toast(fs.length>1?"Envoi des photos…":"Envoi…");
  try{const deja=t.dataset.remplacer?[]:expPhotos(v,k);const place=Math.max(0,4-deja.length);const nouv=[];let lu=null;const up={};
    for(const f of fs.slice(0,place)){const pdf=/pdf/i.test(f.type||"")||/\.pdf$/i.test(f.name||"");let ang=0;
      /* preuve de dépôt : on lit d'abord le code-barres (il donne aussi le sens du ticket), puis la photo est redressée et enregistrée en PDF */
      if(k==="depot"&&!pdf){try{const L=await expLire(f);if(L.length&&!lu)lu=expExtraire(L[0]);ang=n(L.ang)}catch(err){console.warn("lecture",err)}}
      const enPdf=pdf||k==="depot";const bl=pdf?f:k==="depot"?await expEnPdf(f,ang):await expReduire(f);const path=`${v.id}/${k}-${Date.now()}-${nouv.length}.${enPdf?"pdf":"jpg"}`;
      const{error}=await sb.storage.from("expeditions").upload(path,bl,{contentType:enPdf?"application/pdf":"image/jpeg"});if(error)throw error;nouv.push(path);EXP_URL[path]=URL.createObjectURL(bl);
      if(k==="depot"&&!lu&&pdf){try{if(pdf){const{p}=await pdfjsLoad();const doc=await p.getDocument({data:await f.arrayBuffer()}).promise;let tx="";for(let i=1;i<=Math.min(doc.numPages,2);i++){const pg=await doc.getPage(i);tx+=(await pg.getTextContent()).items.map(x=>x.str).join(" ")+" "}
          const m=tx.replace(/\s+/g," ").match(/\b([0-9][A-Z][0-9]{11}|[A-Z]{2}[0-9]{9}[A-Z]{2}|[0-9]{13,15}|[A-Z]{2}[0-9]{11})\b/);if(m)lu=expExtraire(m[1])}
        else{const L=await expLire(f);if(L.length)lu=expExtraire(L[0])}}catch(err){console.warn("lecture",err)}}}
    const all=[...deja,...nouv];up.exp={...expDe(v),[k]:{p:all[0],ps:all,le:new Date().toISOString()}};if(k==="emballe"&&etapeVente(v)==="À préparer")up.etape="Préparée";
    if(lu){up.numeroSuivi=lu;const tr=expTransp(lu);if(tr)up.transporteur=tr}
    await db.collection("ventes").doc(v.id).update(up);Object.assign(v,up);render();
    toast(k==="depot"?(lu?"Numéro lu : "+lu+" — vérifiez-le":"Numéro non lu : tapez-le"):(fs.length>place?"Photos enregistrées (4 au maximum)":"Photo"+(nouv.length>1?"s":"")+" enregistrée"+(nouv.length>1?"s":"")),5000);
  }catch(err){console.error(err);toast("La photo n'a pas pu être enregistrée. Réessayez.",5000)}finally{if(lab)lab.classList.remove("busy")}});
async function expConfirmer(v,b){
  const num=($("#x_num")||{}).value.trim().replace(/\s/g,"").toUpperCase(),tr=($("#x_trans")||{}).value||"Colissimo";
  if(!num){toast("Ajoutez le numéro de suivi avant de confirmer");$("#x_num")&&$("#x_num").focus();return}
  if(venteReste(v)&&b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Le solde n'est pas réglé : touchez encore pour confirmer";return}
  b.disabled=true;b.textContent="Envoi…";const now=new Date().toISOString();const up={etape:"Expédiée",transporteur:tr,numeroSuivi:num,expedieLe:now};
  try{await db.collection("ventes").doc(v.id).update(up);Object.assign(v,up);
    if(v.email){try{await mailExpeditionRecap(v);await db.collection("ventes").doc(v.id).update({mailExpeditionLe:new Date().toISOString()});v.mailExpeditionLe=new Date().toISOString();toast("Expédition confirmée · e-mail envoyé à "+v.email,5000)}
      catch(err){console.error(err);toast("Expédition confirmée, mais l'e-mail n'est pas parti. Réessayez plus tard.",6000)}}
    else toast("Expédition confirmée (pas d'e-mail : adresse manquante)",5000);
  }catch(err){console.error(err);toast("Enregistrement refusé. Réessayez.",5000)}render()}
async function mailExpeditionRecap(v){
  const prenom=salut(v.client);const url=suiviUrl(v.transporteur,v.numeroSuivi);
  const comp=Array.isArray(v.lotItems)&&v.lotItems.length?v.lotItems.map(x=>{const pp=prod(x.produitId);return"  - "+(x.qte>1?x.qte+" × ":"")+(pp?designation(pp):"")}).join("\n"):"";
  const adr=[v.adresse,v.complement,v.ville].filter(Boolean).join(", ");const d=new Date(v.expedieLe||Date.now()).toLocaleDateString("fr-FR",{day:"numeric",month:"long"});
  const text=`Bonjour ${prenom},\n\nVotre commande EUGCEO${v.numero?" (facture "+v.numero+")":""} a été expédiée le ${d}.\n\nContenu du colis :\n  - ${v.designation||""}${comp?"\n"+comp:""}\n${adr?"\nLivraison à : "+adr+"\n":""}\nTransporteur : ${v.transporteur||""}\nNuméro de suivi : ${v.numeroSuivi||""}${url?"\nSuivre votre colis : "+url:""}\n\nÀ réception, prenez quelques minutes pour lire nos conseils d'entretien : https://eugceo.fr/#/entretien\n\nMerci pour votre confiance et à très vite,\nEUGCEO`;
  await sendMail({to:v.email,subject:"EUGCEO · Votre commande est expédiée",text})}

/* ---------- Dossier litige : tout le protocole d'expédition, avec les preuves ---------- */
const LMOTIFS=["Colis non reçu","Colis abîmé","Article manquant","Article non conforme","Contestation du paiement","Autre"];
function litDe(v){return v.litige&&typeof v.litige==="object"?v.litige:null}
function pLitige(id){
  const v=S.ventes.find(x=>x.id===id);if(!v)return pageHead("Dossier")+`<div class="empty">Vente introuvable.</div>`;
  const L=litDe(v),e=expDe(v),p=prod(v.produitId),E=encaissements(v).filter(x=>x.m>0);
  const dh=s=>s?new Date(s).toLocaleString("fr-FR",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
  const dl=d=>d?new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}):"—";
  const comp=Array.isArray(v.lotItems)&&v.lotItems.length?v.lotItems.map(x=>{const pp=prod(x.produitId);return(x.qte>1?x.qte+" × ":"")+(pp?designation(pp)+" ("+pp.code+")":"")}).join(" ; "):"";
  const ro=!(db&&canWrite);setTimeout(expVignettes,0);
  const ev=[["Commande",dl(v.date),"Facture "+(v.numero||"—")+" · "+eur(venteTotal(v))],...E.map(x=>["Paiement reçu",dl(x.d),eur(x.m)+(x.moyen?" · "+x.moyen:"")+(x.av?" · acompte":"")]),
    ...EXPE.map(([k,t])=>[t,e[k]?dh(e[k].le):"—",e[k]?"Photo horodatée ci-dessous":"Pas de photo"]),
    ["Expédiée",dh(v.expedieLe),[v.transporteur,v.numeroSuivi].filter(Boolean).join(" · ")||"—"],["E-mail de suivi envoyé",dh(v.mailExpeditionLe),v.email||"—"]];
  return`<div class="pagehead noprint"><button class="linkbtn back" data-act="page" data-p="expedition" data-id="${esc(v.id)}">‹ Expédition</button></div>
  <div class="ph"><div><h1 class="pt">Dossier ${L?"litige":"de preuves"}</h1><p class="note">${esc(v.client||"")} · facture ${esc(v.numero||"—")}${L?` · ouvert le ${dl(L.ouvertLe)}`:""}</p></div><button class="btn ghost phb noprint" data-act="print">Imprimer / PDF</button></div>
  ${L?`<div class="lbox ${L.statut==="Résolu"?"ok":""}"><b>${esc(L.motif||"Litige")}</b> · <span class="chip ${L.statut==="Résolu"?"ok":"bad"}">${esc(L.statut||"Ouvert")}</span>${L.desc?`<p>${esc(L.desc)}</p>`:""}</div>`:`<p class="note">Ce dossier rassemble toutes les preuves de la commande. Ouvrez un litige si la cliente conteste (colis non reçu, abîmé, incomplet…).</p>`}
  <h2 class="ah2">Commande</h2>
  <dl class="kv xkv"><dt>Cliente</dt><dd>${esc(v.client||"")}${v.email?"<br>"+esc(v.email):""}${v.telephone?"<br>"+esc(v.telephone):""}</dd><dt>Adresse de livraison</dt><dd>${esc([v.adresse,v.complement,v.ville].filter(Boolean).join(", ")||"—")}</dd><dt>Contenu</dt><dd>${esc(v.designation||(p?designation(p):""))}${comp?`<small>${esc(comp)}</small>`:""}</dd><dt>Montant</dt><dd>${eur(venteTotal(v))} · reste ${eur(venteReste(v))}</dd><dt>Transporteur</dt><dd>${esc(v.transporteur||"—")}${v.numeroSuivi?" · "+esc(v.numeroSuivi):""}${v.numeroSuivi&&suiviUrl(v.transporteur,v.numeroSuivi)?`<br><a class="noprint" href="${esc(suiviUrl(v.transporteur,v.numeroSuivi))}" target="_blank" rel="noopener">Suivi du transporteur ›</a>`:""}</dd></dl>
  <h2 class="ah2">Chronologie</h2>
  <table class="vt lt"><tbody>${ev.map(x=>`<tr><td><b>${esc(x[0])}</b></td><td>${esc(x[1])}</td><td>${esc(x[2])}</td></tr>`).join("")}</tbody></table>
  <h2 class="ah2">Photos du protocole</h2>
  <div class="lph">${EXPE.map(([k,t])=>e[k]&&e[k].p?`<figure>${/\.pdf$/i.test(e[k].p)?`<a class="chip xpdf" data-xp="${esc(e[k].p)}" href="${esc(EXP_URL[e[k].p]||"#")}" target="_blank" rel="noopener">📄 PDF</a>`:`<img class="xph" data-xp="${esc(e[k].p)}" alt="${esc(t)}">`}<figcaption><b>${esc(t)}</b><br>${dh(e[k].le)}</figcaption></figure>`:`<figure class="vide"><div class="xph"></div><figcaption><b>${esc(t)}</b><br>pas de photo</figcaption></figure>`).join("")}</div>
  ${L?`<h2 class="ah2">Suivi du litige</h2><div class="list">${(L.notes||[]).map(x=>`<div class="row" style="cursor:default"><span class="t">${esc(x.t)}</span><span class="s">${dh(x.le)}</span></div>`).join("")||`<div class="empty">Aucune note pour l'instant.</div>`}</div>
   ${ro?"":`<div class="noprint lnote"><textarea id="l_note" rows="2" placeholder="Ex. : réclamation déposée chez Colissimo n° …, réponse de la cliente…"></textarea><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small" style="width:auto" data-act="lit-note" data-id="${esc(v.id)}">Ajouter la note</button>${L.statut!=="Résolu"?`<button class="btn ghost small" style="width:auto" data-act="lit-statut" data-id="${esc(v.id)}" data-s="Résolu">Marquer résolu</button>`:`<button class="btn ghost small" style="width:auto" data-act="lit-statut" data-id="${esc(v.id)}" data-s="Ouvert">Rouvrir</button>`}</div></div>`}`
  :ro?"":`<div class="noprint lopen"><h2 class="ah2">Ouvrir un litige</h2><div class="two">${F("l_motif","Motif",sel("l_motif",LMOTIFS,"Colis non reçu"))}</div>${F("l_desc","Ce que dit la cliente",`<textarea id="l_desc" rows="3"></textarea>`)}<button class="btn" style="width:auto" data-act="lit-open" data-id="${esc(v.id)}">Ouvrir le litige</button></div>`}`}
async function litMaj(v,up,msg){try{await db.collection("ventes").doc(v.id).update(up);Object.assign(v,up);render();toast(msg)}catch(e){console.error(e);toast("Enregistrement refusé. Réessayez.")}}
function pLitiges(){return""}

function etapeVente(v){return v.etape||"À préparer"}
function aExpedier(v){const p=prod(v.produitId);return dansCA(v)&&!(p&&isPrestation(p))&&["À préparer","Préparée"].includes(etapeVente(v))}
async function mailExpedition(v){
  const prenom=salut(v.client);const url=suiviUrl(v.transporteur,v.numeroSuivi);
  const text=`Bonjour ${prenom},\n\nBonne nouvelle : votre commande EUGCEO${v.numero?" ("+v.numero+")":""} est en route !\n\n${v.designation?"Création : "+v.designation+"\n":""}Transporteur : ${v.transporteur||""}\nNuméro de suivi : ${v.numeroSuivi||""}${url?"\nSuivre votre colis : "+url:""}\n\nÀ réception, prenez quelques minutes pour lire nos conseils d'entretien : https://eugceo.fr/#/entretien\n\nMerci pour votre confiance,\nEUGCEO`;
  await sendMail({to:v.email,subject:"EUGCEO · Votre commande est en route",text});
}
function loadLib(src,ok){return ok()?Promise.resolve():new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=src;sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)})}
/* facture en PDF (A4), à partir de la facture affichée */
async function facturePdf(){
  await loadLib("vendor/html2canvas.min.js",()=>window.html2canvas);await loadLib("vendor/jspdf.umd.min.js",()=>window.jspdf);
  if(document.fonts&&document.fonts.ready)await document.fonts.ready;
  try{const id=(document.querySelector("[data-act=fact-pdf]")||{}).dataset;const v=id&&S.ventes.find(x=>x.id===id.id);if(v&&factAPayer(v)&&!v.payToken){await assurerJeton(v);render();await new Promise(r=>setTimeout(r,60))}await qrRemplir()}catch(e){console.warn("prépa PDF",e)}
  const src=$("#invoice");const box=document.createElement("div");box.style.cssText="position:fixed;left:-10000px;top:0;width:794px;background:#fff";
  const c=src.cloneNode(true);c.removeAttribute("id");c.style.cssText="border:0;border-radius:0;padding:56px 60px 40px;min-height:1123px;box-sizing:border-box";box.appendChild(c);document.body.appendChild(box);
  /* une image pas encore chargée (ou cassée) fait échouer la capture sur Safari (erreur 11) : on la retire de la copie */
  const imgs0=[...src.querySelectorAll("img")],imgs1=[...c.querySelectorAll("img")];imgs1.forEach((im,i)=>{const o=imgs0[i];if(!o||o.hidden||!o.complete||!o.naturalWidth)im.remove()});
  /* une image copiée se recharge : on attend qu'elle soit prête, sinon on la retire (QR code du paiement, etc.) */
  await Promise.all([...c.querySelectorAll("img")].map(im=>(im.decode?im.decode():new Promise((ok,ko)=>{if(im.complete&&im.naturalWidth)ok();else{im.onload=ok;im.onerror=ko}})).catch(()=>im.remove())));
  try{let cv;try{cv=await html2canvas(c,{scale:2,backgroundColor:"#ffffff",useCORS:true,logging:false})}catch(e1){console.warn("pdf x2",e1);try{cv=await html2canvas(c,{scale:1.25,backgroundColor:"#ffffff",useCORS:true,logging:false})}catch(e2){console.warn("pdf sans images",e2);cv=await html2canvas(c,{scale:1.25,backgroundColor:"#ffffff",logging:false,ignoreElements:el=>/^(IMG|CANVAS|svg)$/i.test(el.tagName),onclone:d=>d.querySelectorAll("*").forEach(el=>{el.style.backgroundImage="none"})})}}
    const pdf=new jspdf.jsPDF({unit:"pt",format:"a4"});const W=595.28,H=841.89;const h=cv.height*W/cv.width;const img=cv.toDataURL("image/jpeg",0.92);
    let y=0;pdf.addImage(img,"JPEG",0,0,W,h);while(h-y>H+2){y+=H;pdf.addPage();pdf.addImage(img,"JPEG",0,-y,W,h)}
    try{const k=W/c.offsetWidth,r0=c.getBoundingClientRect();const nb=pdf.getNumberOfPages();c.querySelectorAll("[data-paylink],img[data-qr]").forEach(el=>{const r=el.getBoundingClientRect();if(!r.width)return;const url=el.getAttribute("href")||el.dataset.qr;const yy=(r.top-r0.top)*k;const pg=Math.min(nb-1,Math.max(0,Math.floor(yy/H)));pdf.setPage(pg+1);pdf.link((r.left-r0.left)*k,yy-pg*H,r.width*k,r.height*k,{url})});pdf.setPage(1)}catch(e){console.warn("lien PDF",e)}
    return pdf}finally{box.remove()}
}
function nomFacture(v){return"Facture_"+String(v.numero||"EUGCEO").replace(/[^A-Za-z0-9-]/g,"_")+".pdf"}
/* PDF préparé à l'avance : sur iPhone, la feuille « Enregistrer dans Fichiers » ne s'ouvre que si l'appui sur le bouton la lance tout de suite */
const FPDF={key:"",file:null,enCours:null};
function factCle(v){return v?v.id+"|"+(v.modifieLe||"")+"|"+(v.payToken||"")+"|"+v.statut:""}
function factPreparer(){if(S.page!=="facture")return null;const v=S.ventes.find(x=>x.id===S.pageId);if(!v||!$("#invoice"))return null;const k=factCle(v);
  if(FPDF.key===k&&(FPDF.file||FPDF.enCours))return FPDF.enCours||Promise.resolve(FPDF.file);
  FPDF.key=k;FPDF.file=null;const pr=(async()=>{try{const pdf=await facturePdf();const f=new File([pdf.output("blob")],nomFacture(v),{type:"application/pdf"});if(FPDF.key===k)FPDF.file=f;return f}catch(e){console.error(e);if(FPDF.key===k)FPDF.key="";throw e}finally{if(FPDF.key===k)FPDF.enCours=null;const bt=document.querySelector("[data-act=fact-pdf]");if(bt&&FPDF.file)bt.textContent="Télécharger le PDF";factLien()}})();
  FPDF.enCours=pr;return pr}
/* partager seulement sur téléphone ou tablette ; sur ordinateur, téléchargement classique */
function surMobile(){return/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
/* lien réel vers le fichier : un clic direct dessus marche sur tous les navigateurs */
function factLien(){const box=$("#factDl");if(!box)return;if(!FPDF.file){box.innerHTML="";return}if(FPDF.url)URL.revokeObjectURL(FPDF.url);FPDF.url=URL.createObjectURL(FPDF.file);
  box.innerHTML=`<a class="linkbtn" href="${FPDF.url}" download="${esc(FPDF.file.name)}">Si rien ne se passe : clique ici pour enregistrer ${esc(FPDF.file.name)}</a>`}
function factOffrir(file){
  if(surMobile()&&navigator.canShare&&navigator.canShare({files:[file]})){return navigator.share({files:[file],title:file.name}).catch(e=>{if(e&&e.name==="AbortError")return;factOuvrir(file)})}
  factOuvrir(file)}
function factOuvrir(file){const u=URL.createObjectURL(file);const a=document.createElement("a");a.href=u;a.download=file.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},60000)}
async function factPdfDl(b){const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;
  if(FPDF.file&&FPDF.key===factCle(v)){factOffrir(FPDF.file);return}
  const t="Télécharger le PDF";b.disabled=true;b.textContent="Préparation du PDF…";
  try{await factPreparer();b.disabled=false;b.textContent="PDF prêt : appuie pour l'enregistrer";b.classList.add("pret");
    /* sur ordinateur le téléchargement part tout de suite ; sur iPhone il faut un nouvel appui */
    if(!(surMobile()&&navigator.canShare&&FPDF.file&&navigator.canShare({files:[FPDF.file]}))){factOuvrir(FPDF.file);b.textContent=t;b.classList.remove("pret")}}
  catch(e){b.disabled=false;b.textContent=t;toast("Le PDF n'a pas pu être créé ("+String(e&&e.message||e).slice(0,80)+")")}}
const FMAIL={id:"",t:0,envoi:false};
async function factMail(b){
  const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v||!v.email)return;if(FMAIL.envoi)return;
  /* deux appuis : le premier arme (gardé même si la page se redessine entre-temps) */
  if(!(FMAIL.id===v.id&&Date.now()-FMAIL.t<15000)){FMAIL.id=v.id;FMAIL.t=Date.now();b.classList.add("armed");b.textContent="Confirmer l'envoi à "+v.email;return}
  FMAIL.id="";FMAIL.envoi=true;const bt=()=>document.querySelector("[data-act=fact-mail]")||b;bt().disabled=true;bt().textContent="Envoi en cours…";
  try{let file=FPDF.file&&FPDF.key===factCle(v)?FPDF.file:null;if(!file){const pr=factPreparer();file=pr?await pr:null}if(!file){const pdf=await facturePdf();file=new File([pdf.output("blob")],nomFacture(v),{type:"application/pdf"})}
    const content=await new Promise((ok,ko)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(",")[1]);fr.onerror=()=>ko(fr.error);fr.readAsDataURL(file)});
    const tot=venteTotal(v);const paid=v.statut==="Payée";const reste=paid?0:Math.max(0,r2(tot-(v.avanceType&&v.avanceType!=="Aucune"?n(v.avanceMontant):0)));
    const prenom=salut(v.client);
    const s0=soc();const lien=v.payToken&&factAPayer(v)?PAY_SITE+v.payToken:"";
    const text=`Bonjour ${prenom},\n\nVeuillez trouver ci-joint votre facture n° ${v.numero||""}, d'un montant de ${eur(tot)}.${paid?"\n\nElle est entièrement réglée ; nous vous remercions sincèrement de votre confiance.":reste?`\n\nLe solde de ${eur(reste)} peut être réglé à votre convenance${lien?" :\n\n[[Régler ici|"+lien+"]]":" ; les coordonnées de règlement figurent sur la facture."}`:""}\n\nAvec toute notre attention,\nLa Maison EUGCEO`;
    await sendMail({to:v.email,subject:"EUGCEO · Votre facture "+(v.numero||""),text,attachments:[{filename:nomFacture(v),content}]});
    try{await db.collection("ventes").doc(v.id).update({factureEnvoyeeLe:new Date().toISOString(),factureEnvoyeeA:v.email})}catch(_){}
    toast("Facture envoyée à "+v.email);FMAIL.envoi=false;const b2=bt();b2.disabled=false;b2.classList.remove("armed");b2.textContent="Renvoyer par e-mail à "+v.email;
  }catch(e){console.error(e);FMAIL.envoi=false;const b2=bt();b2.disabled=false;b2.classList.remove("armed");b2.textContent="Envoyer par e-mail à "+v.email;toast(e&&e.code==="non_configure"?"L'envoi d'e-mails n'est pas configuré":"L'envoi n'a pas marché ("+String(e&&(e.message||e.name||e.code)||e).slice(0,80)+")",8000)}
}
function loadXlsx(){return window.XLSX?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement("script");s.src="vendor/xlsx.full.min.js";s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
async function exportExcel(){
  try{await loadXlsx()}catch(_){toast("Export impossible hors connexion");return}
  const X=window.XLSX;const wb=X.utils.book_new();const add=(name,rows)=>X.utils.book_append_sheet(wb,X.utils.json_to_sheet(rows.length?rows:[{"(vide)":""}]),name);
  add("Factures annulées et avoirs",S.ventes.flatMap(v=>[...(v.anciennes||[]).map(a=>({"N°":a.numero,Type:"Facture annulée",Date:a.date,Cliente:v.client,Montant:n(a.montant),"Annulée par":a.avoir,"Remplacée par":v.numero||""})),...(v.avoirs||[]).map(a=>({"N°":a.numero,Type:"Avoir",Date:a.date,Cliente:v.client,Montant:-n(a.montant),"Annule la facture":a.facture}))]));
  add("Ventes",S.ventes.map(v=>{const p=prod(v.produitId);return{"N° facture":v.numero||"",Date:v.date,Cliente:v.client,Code:p?p.code:"",Désignation:v.designation||"",Quantité:n(v.quantite)||1,"Prix unitaire":n(v.prixTTC),Suppléments:n(v.supplements),"Détail suppléments":supTexte(v.supDetail),Remise:n(v.remise),Port:n(v.port),Total:venteTotal(v),Statut:v.statut,"Moyen":v.paiement||"","Encaissé le":v.dateEncaissement||"","Avance":v.avanceType||"","Montant avance":n(v.avanceMontant),"Détail avance":detailAv(v),"Date avance":v.avanceDate||"","Heures":n(v.heures),"Matières (€)":matieresVente(v),"Prix de revient":n(v.revient),"Prix plancher":n(v.plancher),Commentaire:v.commentaire||""}}));
  add("Achats",S.achats.map(a=>{const p=prod(a.produitId);return{"N°":a.ref||"",Date:a.date,Fournisseur:a.fournisseur,"N° facture":a.numFacture||"",Pays:a.pays||"",Code:p?p.code:"",Quantité:n(a.quantite),"Prix unitaire":n(a.prixUnit),Devise:a.devise||"EUR",Taux:n(a.taux)||"","Frais d'approche":n(a.frais),"Coût total (€)":achatTotal(a),"Payé le":a.datePaiement||"",Moyen:a.moyen||"","Reçu le":a.dateReception||"",Commentaire:a.commentaire||""}}));
  add("Dépenses",S.depenses.map(d=>({"N°":d.ref||"",Date:d.date,Fournisseur:d.fournisseur,"N° facture":d.numFacture||"",Catégorie:d.categorie||"",Description:d.description||"",Montant:n(d.montant),"Payé le":d.datePaiement||"",Moyen:d.moyen||"",Justificatif:d.justificatif?"Oui":"Non",Commentaire:d.commentaire||""})));
  add("Abonnements",S.abonnements.map(a=>({Fournisseur:a.fournisseur,Description:a.description||"",Catégorie:a.categorie||"",Montant:n(a.montant),Fréquence:a.frequence||"",Jour:a.jour||"",Début:a.debut||"",Fin:a.fin||"","Mois payés":(a.mois||[]).join(", "),"Total payé":aboPaid(a),"Montants particuliers":Object.entries(a.montantsMois||{}).map(([k,v])=>k+" : "+n(v)+" €").join(", ")})));
  add("Financement",S.financement.map(f=>({Date:f.date,Nature:f.nature,Description:f.description||"",Montant:n(f.montant)*(L.natures[f.nature]||1),Commentaire:f.commentaire||""})));
  add("Stock",S.produits.map(p=>({Code:p.code,Désignation:designation(p),Statut:p.statut||"",Type:isPrestation(p)?"Prestation":"Marchandise","Prix d'achat":n(p.prixAchat),"Stock de départ":n(p.stockDepart),"En stock":stockQty(p)??"","Coût moyen":isPrestation(p)?"":r2(coutMoyen(p))})));
  add("Corrections stock",S.mouvements.map(m=>{const p=prod(m.produitId);return{Date:m.date,Code:p?p.code:"",Motif:m.motif,Quantité:n(m.quantite)*(L.motifs[m.motif]||-1),Commentaire:m.commentaire||""}}));
  add("Matières",S.matieres.map(m=>({Nom:m.nom,Prix:n(m.prix),Unité:m.unite||"",Fournisseur:m.fournisseur||""})));
  const out=X.write(wb,{bookType:"xlsx",type:"array"});
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));a.download="EUGCEO_export_"+today()+".xlsx";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

/* ---------- export pour le comptable : un mois, un fichier .zip (Excel + justificatifs) ---------- */
function pCompta(){const k=S.comptaMois||ym(addDays(today(),-28));const mois=[];{const d=new Date();for(let i=0;i<15;i++){const x=new Date(d.getFullYear(),d.getMonth()-i,1);mois.push(x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"))}}
  return`${pageHead("Export pour le comptable","Un fichier par mois : le tableau des ventes, encaissements, dépenses et achats, avec tous les justificatifs.")}
  <div class="f" style="max-width:520px">${F("comptaMois","Mois",`<select id="comptaMois">${mois.map(m=>`<option value="${m}"${m===k?" selected":""}>${esc(monthName(m))}</option>`).join("")}</select>`)}
  <button type="button" class="btn" data-act="compta-dl">Télécharger l'export du mois</button><div id="comptaOut"></div>
  <p class="note">Le fichier .zip contient un tableau Excel (une feuille par sujet) et un dossier « justificatifs » avec chaque facture nommée par date, fournisseur et montant.${ouvert()?" Les opérations bancaires du mois sont incluses.":" Ouvrez l'espace protégé avant pour inclure aussi les opérations bancaires."}</p></div>`}
async function exportCompta(b){const k=($("#comptaMois")||{}).value||ym(today());S.comptaMois=k;const out=$("#comptaOut");b.disabled=true;const dire=t=>{if(out)out.innerHTML=`<p class="note">${t}</p>`};
  try{dire("Préparation…");await loadXlsx();await loadLib("vendor/jszip.min.js",()=>window.JSZip);
    const X=window.XLSX,wb=X.utils.book_new(),zip=new JSZip(),dos=zip.folder("justificatifs");const add=(nom,rows)=>X.utils.book_append_sheet(wb,X.utils.json_to_sheet(rows.length?rows:[{"(rien ce mois-ci)":""}]),nom);
    const pieces=[];const nomFic=(d,f,m,p)=>{const ext=(String(p).split(".").pop()||"pdf").toLowerCase();return`${d||k}_${String(f||"piece").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)}_${String(r2(m)).replace(".",",")}EUR.${ext}`};
    const vm=S.ventes.filter(v=>ym(v.date)===k&&!/^\s*\[test\]/i.test(v.client||""));
    add("Ventes",vm.map(v=>({"N° facture":v.numero||"",Date:dfr(v.date),Cliente:v.client||"",Désignation:v.designation||"",Total:venteTotal(v),Statut:v.statut||"",Moyen:v.paiement||""})));
    {const avm=[];for(const v of S.ventes)for(const x of (v.avoirs||[]))if(ym(x.date)===k)avm.push({"N° avoir":x.numero,Date:dfr(x.date),Cliente:v.client||"","Annule la facture":x.facture,Montant:-n(x.montant),"Nouvelle facture":v.numero||""});if(avm.length)add("Avoirs",avm)}
    const enc=[];for(const v of S.ventes){if(/^\s*\[test\]/i.test(v.client||""))continue;for(const e of encaissements(v))if(e.d&&ym(e.d)===k&&e.m)enc.push({Date:dfr(e.d),Cliente:v.client||"","N° facture":v.numero||"",Montant:r2(e.m),Moyen:e.moyen||"",Nature:e.av?"Acompte":"Règlement"})}
    add("Encaissements",enc.sort((a,b)=>a.Date.split("/").reverse().join("").localeCompare(b.Date.split("/").reverse().join(""))));
    const dm=S.depenses.filter(d=>ym(d.date)===k).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
    add("Dépenses",dm.map(d=>{const f=d.justificatif?nomFic(d.date,d.fournisseur,n(d.montant),d.justificatif):"";if(f)pieces.push([d.justificatif,f]);return{Date:dfr(d.date),Fournisseur:d.fournisseur||"",Catégorie:d.categorie||"",Description:d.description||"",Montant:n(d.montant),"N° facture":d.numFacture||"","Payé le":dfr(d.datePaiement||""),Moyen:d.moyen||"",Justificatif:f||(d.sansJustif?"facultatif":"MANQUANT")}}));
    const am=S.achats.filter(a=>ym(a.date)===k).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
    add("Achats",am.map(a=>{const p=prod(a.produitId);const f=a.justificatif?nomFic(a.date,a.fournisseur,achatTotal(a),a.justificatif):"";if(f&&!pieces.some(x=>x[0]===a.justificatif))pieces.push([a.justificatif,f]);return{Date:dfr(a.date),Fournisseur:a.fournisseur||"","N° facture":a.numFacture||"",Article:p?designation(p):"",Quantité:n(a.quantite),"Coût total (€)":achatTotal(a),"Payé le":dfr(a.datePaiement||""),Justificatif:f||(a.sansJustif?"facultatif":"MANQUANT")}}));
    if(ouvert()&&S.banqueCfg)add("Banque",(S.banque||[]).filter(t=>ym(t.date)===k).sort((a,b)=>(a.date||"").localeCompare(b.date||"")).map(t=>{const li=bqLien(t);return{Date:dfr(t.date),Libellé:t.libelle||"",Montant:n(t.montant),"Associé à":li?(li.col==="multi"?"plusieurs":li.col):(t.ignore?"ignoré":"À ASSOCIER")}}));
    zip.file(`EUGCEO_${k}.xlsx`,X.write(wb,{type:"array",bookType:"xlsx"}));
    let ok=0,ko=0;for(const[p,f]of pieces){dire(`Justificatifs : ${ok+ko+1} / ${pieces.length}…`);try{const{data,error}=await sb.storage.from(BUCKET).download(p);if(error||!data)throw error;dos.file(f,data);ok++}catch(_){ko++}}
    const blob=await zip.generateAsync({type:"blob"});const nom=`Export_comptable_EUGCEO_${k}.zip`;const file=new File([blob],nom,{type:"application/zip"});
    if(!BUREAU()&&navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:nom}).catch(()=>{});
    else{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
    dire(`Export prêt : ${vm.length} vente${vm.length>1?"s":""}, ${dm.length} dépense${dm.length>1?"s":""}, ${am.length} achat${am.length>1?"s":""}, ${ok} justificatif${ok>1?"s":""}${ko?` (${ko} introuvable${ko>1?"s":""})`:""}.`)}
  catch(e){console.error(e);dire("L'export n'a pas pu être préparé (connexion ?). Réessayez.")}finally{b.disabled=false}}
async function sauvegardeMail(b){b.disabled=true;toast("Sauvegarde en cours…");try{const{data,error}=await sb.functions.invoke("sauvegarde",{body:{}});if(error||!data||!data.envoye)throw error||new Error("x");toast("Sauvegarde envoyée sur contact@eugceo.fr ("+data.elements+" éléments)")}catch(_){toast("La sauvegarde n'a pas pu partir. Réessayez.")}finally{b.disabled=false}}

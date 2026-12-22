"use strict";
/* ---------- exercice, encaissements ---------- */
function inExercice(d){const s=soc();return d&&d>=s.debutExercice&&d<=s.finExercice}
function encaissements(v){
  const out=[];const t=venteTotal(v);const av=v.avanceType&&v.avanceType!=="Aucune"?n(v.avanceMontant):0;
  const avs=d=>{const det=Array.isArray(v.avanceDetail)?v.avanceDetail.filter(x=>n(x.montant)>0):[];if(det.length)det.forEach(x=>out.push({d:x.date||d,m:n(x.montant),moyen:x.moyen,av:1}));else out.push({d,m:av,moyen:v.avanceMoyen||v.paiement,av:1})};
  if(v.statut==="Payée"){if(av){avs(v.avanceDate||v.date);out.push({d:v.dateEncaissement||v.date,m:r2(t-av),moyen:v.paiement})}else out.push({d:v.dateEncaissement||v.date,m:t,moyen:v.paiement})}
  else if(v.statut==="En attente de paiement"||(v.statut==="Annulée"&&v.avanceType==="Arrhes")){if(av)avs(v.avanceDate||v.date)}
  return out;
}
function mouvementsArgent(){
  const L2=[];
  for(const f of S.financement){const m=n(f.montant);
    if(f.nature==="Dépôt d'espèces à la banque"){L2.push({d:f.date,m,k:"Dépôts d'espèces",c:"banque",o:f},{d:f.date,m:-m,k:"Dépôts d'espèces",c:"caisse",o:f});continue}
    if(f.nature==="Retrait d'espèces pour la caisse"){L2.push({d:f.date,m:-m,k:"Retraits pour la caisse",c:"banque",o:f},{d:f.date,m,k:"Retraits pour la caisse",c:"caisse",o:f});continue}
    const s=L.natures[f.nature]||1;L2.push({d:f.date,m:s*m,k:s>0?"Apports et emprunts":"Remboursements et impôts",c:f.compte==="Caisse"?"caisse":"banque",o:f})}
  for(const v of S.ventes)for(const e of encaissements(v))L2.push({d:e.d,m:e.m,k:"Ventes encaissées",c:estEsp(e.moyen)?"caisse":"banque",o:v,col:"ventes"});
  for(const d of S.depenses)if(d.datePaiement)L2.push({d:d.datePaiement,m:-n(d.montant),k:"Dépenses",c:estEsp(d.moyen)?"caisse":"banque",o:d,col:"depenses"});
  for(const a of S.achats)if(a.datePaiement)L2.push({d:a.datePaiement,m:-achatTotal(a),k:"Achats de marchandises",c:estEsp(a.moyen)?"caisse":"banque",o:a,col:"achats"});
  for(const a of S.abonnements)for(const k of (a.mois||[])){const j=String(Math.min(28,n(a.jour)||1)).padStart(2,"0");L2.push({d:k+"-"+j,m:-aboMontant(a,k),k:"Abonnements"})}
  return L2;
}

/* ---------- site internet : produits en ligne, pages, demandes ---------- */
const SITE_PAGES=[["accueil","Accueil"],["creations","Créations (introduction)"],["maison","La Maison"],["prestations","Prestations"],["rendezvous","Rendez-vous"],["entretien","Entretien"],["contact","Contact"],["legal","Mentions légales"],["confidentialite","Confidentialité"],["cgv","Conditions générales de vente"]];
const SITE_URL="https://eugceo.fr";
const SITE_PAGES_ALL=[...SITE_PAGES,["attente","Page d'attente"]];
function pubUrl(path){return path?sb.storage.from("site").getPublicUrl(path).data.publicUrl:""}
async function uploadSite(file){
  const type=file.type||"";if(!/^image\/|^video\//.test(type))throw{code:"unsupported_type"};
  if(file.size>50*1024*1024)throw{code:"too_large"};
  const ext=(file.name.split(".").pop()||type.split("/")[1]||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=(type.startsWith("video/")?"videos/":"photos/")+crypto.randomUUID()+"."+ext;
  const{error}=await sb.storage.from("site").upload(path,file,{contentType:type,cacheControl:"31536000",upsert:false});
  if(error)throw{code:"upload_failed",message:error.message};return path;
}
function mediaThumb(path,i,group){const u=pubUrl(path);const vid=/^videos\//.test(path);
  return`<div class="mthumb">${vid?`<video src="${esc(u)}" muted playsinline preload="metadata"></video>`:`<img src="${esc(u)}" alt="">`}
   <div class="mctl">${group==="photos"?`<button type="button" class="linkbtn" data-act="m-left" data-g="${group}" data-i="${i}" aria-label="Avancer">←</button><button type="button" class="linkbtn" data-act="m-right" data-g="${group}" data-i="${i}" aria-label="Reculer">→</button>`:""}<button type="button" class="linkbtn" data-act="m-rm" data-g="${group}" data-i="${i}" aria-label="Retirer">✕</button></div></div>`}
/* champs « Sur le site » dans la fiche produit */
function siteFields(d){
  const s=d.site||{};const photos=Array.isArray(s.photos)?s.photos:[];
  const pp=isPrestation(d)?null:prixPlancher(d,"",d.packaging||"Standard");
  return`<fieldset id="siteBox"><legend>Sur le site</legend>
   <label class="check"><input type="checkbox" id="site_enLigne" ${s.enLigne?"checked":""}> Afficher cette création sur eugceo.fr</label>
   ${F("site_titre","Titre sur le site",inp("site_titre",s.titre||"",`placeholder="${esc(designation(d))}"`),"Vide = la désignation automatique.")}
   ${F("site_description","Description",`<textarea id="site_description" rows="4">${esc(s.description||"")}</textarea>`,"Ce que la cliente doit savoir : rendu, longueur, ce qui est inclus.")}
   <div class="two">${F("site_prix","Prix affiché (€)",money("site_prix",s.prix),pp?"Prix plancher actuel : "+eur(pp.plancher):"")}${F("site_mode","Disponibilité affichée",`<select id="site_mode"><option value="auto"${s.mode!=="commande"&&s.mode!=="masque"?" selected":""}>Selon le stock</option><option value="commande"${s.mode==="commande"?" selected":""}>Toujours « sur commande »</option></select>`,"Selon le stock : « disponible » s'il en reste, sinon « sur commande ».")}</div>
   <div class="field"><span class="lbl">Photos (la première est la photo principale)</span><div class="mgrid" id="mPhotos">${photos.map((p,i)=>mediaThumb(p,i,"photos")).join("")}</div>
    ${assets?`<button type="button" class="linkbtn addline" data-act="m-add" data-g="photos">+ Ajouter des photos</button>`:""}</div>
   <div class="field"><span class="lbl">Vidéo (facultatif)</span><div class="mgrid" id="mVideo">${s.video?mediaThumb(s.video,0,"video"):""}</div>
    ${assets?`<button type="button" class="linkbtn addline" data-act="m-add" data-g="video">${s.video?"Remplacer la vidéo":"+ Ajouter une vidéo"}</button><span class="hint">50 Mo maximum. Une vidéo courte (10 à 20 secondes) suffit.</span>`:""}</div>
   <input type="hidden" id="site_photos" value="${esc(JSON.stringify(photos))}"><input type="hidden" id="site_video" value="${esc(s.video||"")}">
   ${s.enLigne&&d.id?`<p class="note">En ligne : <a href="${SITE_URL}/#/creation/${esc(d.id)}" target="_blank" rel="noopener">voir sur le site</a></p>`:""}
  </fieldset>`;
}
function readSiteFields(){
  if(!$("#siteBox"))return null;
  let photos=[];try{photos=JSON.parse($("#site_photos").value||"[]")}catch(_){}
  const _pc=n(($("#remisePct")||{}).value),_b=n(($("#prixBase")||{}).value);
  return{remisePct:_pc>0?_pc:"",avant:_pc>0&&_b>0?_b:"",enLigne:$("#site_enLigne").checked,titre:$("#site_titre").value.trim(),description:$("#site_description").value.trim(),prix:$("#site_prix").value.trim()===""?"":n($("#site_prix").value),mode:$("#site_mode").value,photos,video:$("#site_video").value};
}
let mediaTarget=null;
function pickMedia(group,target){mediaTarget={group,target:target||"produit"};let i=$("#mediaFile");if(!i){i=document.createElement("input");i.type="file";i.id="mediaFile";i.hidden=true;document.body.appendChild(i)}i.accept=group==="photos"||group==="image"?"image/*":"video/*";i.multiple=group==="photos";i.value="";i.click()}
async function mediaChosen(files){
  const t=mediaTarget;mediaTarget=null;if(!t||!files.length)return;toast("Envoi en cours…");
  try{
    const paths=[];for(const f of files)paths.push(await uploadSite(f));
    if(t.target==="produit"){
      if(t.group==="photos"){const h=$("#site_photos");const arr=JSON.parse(h.value||"[]").concat(paths);h.value=JSON.stringify(arr);$("#mPhotos").innerHTML=arr.map((p,i)=>mediaThumb(p,i,"photos")).join("")}
      else{$("#site_video").value=paths[0];$("#mVideo").innerHTML=mediaThumb(paths[0],0,"video")}
    }else{const h=$("#pg_"+t.group);if(h){h.value=paths[0];$("#pgm_"+t.group).innerHTML=mediaThumb(paths[0],0,"pg_"+t.group)}}
    toast("Ajouté. Pense à enregistrer.");
  }catch(e){toast(e&&e.code==="unsupported_type"?"Format refusé.":e&&e.code==="too_large"?"Fichier trop lourd (50 Mo max).":"L'envoi a échoué.")}
}
function mediaAction(a,b){
  const g=b.dataset.g,i=Number(b.dataset.i);
  if(g==="photos"){const h=$("#site_photos");const arr=JSON.parse(h.value||"[]");
    if(a==="m-rm")arr.splice(i,1);if(a==="m-left"&&i>0)[arr[i-1],arr[i]]=[arr[i],arr[i-1]];if(a==="m-right"&&i<arr.length-1)[arr[i+1],arr[i]]=[arr[i],arr[i+1]];
    h.value=JSON.stringify(arr);$("#mPhotos").innerHTML=arr.map((p,k)=>mediaThumb(p,k,"photos")).join("")}
  else if(g==="video"&&a==="m-rm"){$("#site_video").value="";$("#mVideo").innerHTML=""}
  else if(g.startsWith("pg_")&&a==="m-rm"){const k=g.slice(3);$("#pg_"+k).value="";$("#pgm_"+k).innerHTML=""}
}
/* pages du site */
function pSite(){
  const ps=S.produits.filter(p=>p.site&&p.site.enLigne&&p.statut!=="Archivé");
  const nd=(S.demandes||[]).filter(d=>d.type!=="liste"&&(d.statut||"Nouvelle")==="Nouvelle").length;
  const at=(S.siteContenu||{}).attente||{};const ferme=at.ouvert===false;const ins=listeAttente();const prev=ins.filter(d=>d.annonceLe).length;
  return`${pageHead("Site internet",`Ce que tu modifies ici apparaît sur <a href="${SITE_URL}" target="_blank" rel="noopener">eugceo.fr</a> en quelques secondes.`)}
  <h3>Ouverture</h3>
  <div class="list">
   <div class="row" style="cursor:default"><span class="t">${ferme?"Site fermé : page d'attente":"Site ouvert à tous"}</span><span class="v">${ferme?`<span class="chip warn">bientôt</span>`:`<span class="chip ok">ouvert</span>`}</span>
    <span class="s">${ferme?"Les visiteurs voient seulement la page « Bientôt » et peuvent s'inscrire. Les liens de devis, les CGV et les mentions restent accessibles.":"Tout le site et la boutique sont visibles."}</span>
    ${db&&canWrite?`<span class="s" style="margin-top:8px">${ferme?`<button type="button" class="btn small" data-act="site-open">Ouvrir le site</button>`:`<button type="button" class="btn ghost small" data-act="site-close">Remettre la page d'attente</button>`}</span>`:""}</div>
   <button class="row" data-act="site-page" data-k="attente"><span class="t">Page d'attente</span><span class="v">›</span><span class="s">${esc((at.titre||"")+(at.texte?" · "+at.texte.slice(0,60)+(at.texte.length>60?"…":""):""))}</span></button>
   <button class="row" data-act="page" data-p="liste"><span class="t">Liste d'attente</span><span class="v">${ins.length?`<span class="chip">${ins.length} inscrite${ins.length>1?"s":""}</span>`:"›"}</span><span class="s">${ins.length?(prev?prev+" déjà prévenue"+(prev>1?"s":"")+" · ":"")+"Envoie l'annonce le jour de l'ouverture.":"Les inscriptions de la page d'attente arrivent ici."}</span></button>
   ${ferme?`<button class="row" data-act="apercu-copy"><span class="t">Lien d'aperçu privé</span><span class="v">Copier</span><span class="s">Pour voir le vrai site pendant qu'il est fermé (toi et Eugène). Ne le partage pas : il ouvre tout le site et la boutique.</span></button>`:""}
  </div>
  <h3>Demandes</h3>
  <div class="list"><button class="row" data-act="page" data-p="demandes"><span class="t">Demandes reçues</span><span class="v">${nd?`<span class="chip warn">${nd} nouvelle${nd>1?"s":""}</span>`:"›"}</span><span class="s">Commandes, rendez-vous et messages envoyés depuis le site.</span></button></div>
  <h3>Pages</h3>
  <div class="list">${SITE_PAGES.map(([k,l])=>{const c=(S.siteContenu||{})[k]||{};return`<button class="row" data-act="site-page" data-k="${k}"><span class="t">${esc(l)}</span><span class="v">›</span><span class="s">${esc((c.titre||"")+(c.texte?" · "+c.texte.slice(0,60)+(c.texte.length>60?"…":""):""))}</span></button>`}).join("")}</div>
  <h3>Créations en ligne (${ps.length})</h3>
  <div class="list">${ps.map(p=>`<button class="row" data-act="edit" data-col="produits" data-id="${esc(p.id)}"><span class="t">${esc(p.site.titre||designation(p))}</span><span class="v num">${p.site.prix?eur(n(p.site.prix)):"prix ?"}</span><span class="s"><span class="code">${esc(p.code)}</span> · ${(p.site.photos||[]).length} photo${(p.site.photos||[]).length>1?"s":""}${!p.site.prix?' <span class="chip warn">sans prix</span>':""}</span></button>`).join("")||`<div class="empty">Aucune création en ligne. Ouvre une fiche dans Stock, puis coche « Afficher cette création sur eugceo.fr ».</div>`}</div>`;
}
function openSitePage(k){
  const c={...((S.siteContenu||{})[k]||{})};const L0=SITE_PAGES_ALL.find(x=>x[0]===k);const ro=!(db&&canWrite);
  current={col:"site",id:k,orig:c};
  const sec=Array.isArray(c.sections)?c.sections:[];
  const media=(key,label,accept)=>`<div class="field"><span class="lbl">${label}</span><div class="mgrid" id="pgm_${key}">${c[key]?mediaThumb(c[key],0,"pg_"+key):""}</div><input type="hidden" id="pg_${key}" value="${esc(c[key]||"")}">${!ro&&assets?`<button type="button" class="linkbtn addline" data-act="pg-media" data-g="${key}" data-accept="${accept}">${c[key]?"Remplacer":"+ Ajouter"}</button>`:""}</div>`;
  const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>${esc(L0?L0[1]:k)}</h2>${ro?"":`<button class="linkbtn" data-act="site-save">Enregistrer</button>`}</div></div>
  <div class="wrap"><form class="f" id="siteForm" novalidate>
   ${k==="attente"?`<p class="note">Ce que voient les visiteurs tant que le site est fermé. Le formulaire d'inscription s'ajoute tout seul sous le texte.</p>`:""}
   ${k==="accueil"||k==="attente"?F("pg_surTitre","Petit titre (au-dessus)",`<input id="pg_surTitre" value="${esc(c.surTitre||"")}">`):""}
   ${F("pg_titre","Titre",`<input id="pg_titre" value="${esc(c.titre||"")}">`)}
   ${F("pg_texte","Texte",`<textarea id="pg_texte" rows="6">${esc(c.texte||"")}</textarea>`,"Une ligne vide entre deux paragraphes.")}
   ${k==="contact"?`<div class="two">${F("pg_email","E-mail affiché",`<input id="pg_email" value="${esc(c.email||"")}">`)}${F("pg_telephone","Téléphone affiché",`<input id="pg_telephone" value="${esc(c.telephone||"")}">`)}</div>`:""}
   ${k==="attente"?media("image","Photo (à droite sur ordinateur, en haut sur téléphone)","image"):["legal","confidentialite","cgv"].includes(k)?"":media("image","Photo de la page","image")+media("video","Vidéo de la page (remplace la photo en haut de page, sur l'accueil)","video")}
   ${k==="attente"?"":`<fieldset><legend>Blocs</legend><div class="lines" id="secLines">${sec.map(secLine).join("")}</div>${ro?"":`<button type="button" class="linkbtn addline" data-act="sec-add">+ Ajouter un bloc</button>`}</fieldset>`}
   <p class="err" id="formErr" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
   <p class="note">${k==="attente"?`Pour la voir telle quelle, ouvre <a href="${SITE_URL}" target="_blank" rel="noopener">eugceo.fr</a> dans une fenêtre de navigation privée.`:`<a href="${SITE_URL}/#/${k==="accueil"?"":k}" target="_blank" rel="noopener">Voir la page sur le site</a>`}</p>
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;
}
function secLine(x){x=x||{};return`<div class="secline"><input class="secT" placeholder="Titre du bloc" value="${esc(x.titre||"")}"><textarea class="secX" rows="3" placeholder="Texte">${esc(x.texte||"")}</textarea><div class="mctl"><button type="button" class="linkbtn" data-act="sec-up">↑</button><button type="button" class="linkbtn" data-act="sec-down">↓</button><button type="button" class="linkbtn" data-act="line-rm2">Retirer</button></div></div>`}
async function saveSitePage(){
  const k=current.id;const o={...current.orig};
  const v=id=>{const e=$("#"+id);return e?e.value.trim():undefined};
  for(const f of ["surTitre","titre","texte","email","telephone","image","video"]){const x=v("pg_"+f);if(x!==undefined)o[f]=x}
  if($("#secLines"))o.sections=[...document.querySelectorAll("#secLines .secline")].map(l=>({titre:l.querySelector(".secT").value.trim(),texte:l.querySelector(".secX").value.trim()})).filter(x=>x.titre||x.texte);
  try{await db.collection("site_contenu").doc(k).set(o);closeSheet(true);toast("Page enregistrée : en ligne")}catch(e){const m=$("#formErr");m.textContent=dbErr(e);m.hidden=false}
}
/* ouverture du site, liste d'attente */
function listeAttente(){const seen=new Set();return(S.demandes||[]).filter(d=>d.type==="liste").sort((a,b)=>(a.envoyeLe||"").localeCompare(b.envoyeLe||"")).filter(d=>{const k=String(d.email||"").toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})}
function openOuverture(ouvrir){
  current={col:"ouverture"};const ins=listeAttente().filter(d=>!d.annonceLe).length;const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>${ouvrir?"Ouvrir le site":"Page d'attente"}</h2><span></span></div></div>
  <div class="wrap"><div class="f">
   ${ouvrir?`<p>Le site complet devient visible pour tout le monde : créations, prestations, rendez-vous et boutique en ligne avec paiement.</p>
   <p class="note">Avant d'ouvrir : vérifie avec le lien d'aperçu que les créations en ligne ont leurs photos et leurs prix.</p>
   ${ins?`<p>Ensuite, envoie l'annonce aux <b>${ins}</b> inscrite${ins>1?"s":""} de la liste d'attente (l'app te le proposera).</p>`:""}`:
   `<p>Les visiteurs ne verront plus que la page « Bientôt » avec l'inscription. La boutique en ligne est suspendue.</p><p class="note">Les liens de devis déjà envoyés, les CGV et les mentions légales restent accessibles.</p>`}
   <p class="err" id="formErr" hidden></p>
   <button type="button" class="btn" data-act="${ouvrir?"site-open-ok":"site-close-ok"}">${ouvrir?"Ouvrir le site maintenant":"Remettre la page d'attente"}</button>
  </div></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;
}
async function setOuvert(v,b){
  b.disabled=true;
  try{const at={...((S.siteContenu||{}).attente||{}),ouvert:v,[v?"ouvertLe":"fermeLe"]:new Date().toISOString()};
    await db.collection("site_contenu").doc("attente").set(at);
    S.siteContenu={...(S.siteContenu||{}),attente:at};closeSheet(true);
    if(v){const ins=listeAttente().filter(d=>!d.annonceLe).length;toast("Le site est ouvert");if(ins){S.page="liste";window.scrollTo(0,0);render()}}else toast("Page d'attente remise")}
  catch(e){b.disabled=false;const m=$("#formErr");m.textContent=dbErr(e);m.hidden=false}
}
async function apercuCopy(){
  try{const{data,error}=await sb.from("reglages").select("data").eq("id","apercu").maybeSingle();if(error||!data)throw 0;
    const url=SITE_URL+"/?apercu="+encodeURIComponent(data.data.code);
    if(navigator.clipboard){await navigator.clipboard.writeText(url);toast("Lien d'aperçu copié")}else prompt("Lien d'aperçu",url)}
  catch(_){toast("Lien indisponible pour le moment")}
}
function pListe(){
  const L2=listeAttente();const prev=L2.filter(d=>d.annonceLe).length;const reste=L2.length-prev;const ouvert=((S.siteContenu||{}).attente||{}).ouvert!==false;
  return`${pageHead("Liste d'attente","Les personnes inscrites sur la page « Bientôt ». Elles ont accepté de recevoir un seul e-mail : l'annonce de l'ouverture.")}
  <div class="list"><div class="row" style="cursor:default"><span class="t">${L2.length} inscrite${L2.length>1?"s":""}</span><span class="v">${prev?`<span class="chip ok">${prev} prévenue${prev>1?"s":""}</span>`:""}</span>
   <span class="s">${!L2.length?"Personne pour l'instant.":reste?(ouvert?`${reste} à prévenir.`:`${reste} à prévenir le jour de l'ouverture. Ouvre d'abord le site, puis envoie l'annonce.`):"Tout le monde a reçu l'annonce."}</span>
   ${db&&canWrite&&L2.length?`<span class="s" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${reste&&ouvert?`<button type="button" class="btn small" data-act="annonce">Envoyer l'annonce d'ouverture</button>`:""}<button type="button" class="btn ghost small" data-act="liste-copy">Copier les e-mails</button></span>`:""}</div></div>
  <div class="list">${[...L2].reverse().map(d=>`<div class="row" style="cursor:default"><span class="t">${esc(d.nom||"")}</span><span class="v">${d.annonceLe?`<span class="chip ok">prévenue</span>`:""}</span><span class="s">${esc(d.email||"")} · inscrite le ${d.envoyeLe?new Date(d.envoyeLe).toLocaleDateString("fr-FR"):""}</span></div>`).join("")||`<div class="empty">Aucune inscription pour l'instant.</div>`}</div>
  <p class="note">Après l'annonce, n'écris plus à ces personnes sans leur accord (sauf si elles commandent ou te contactent).</p>`;
}
function openAnnonce(){
  const L2=listeAttente().filter(d=>!d.annonceLe);current={col:"annonce",ids:L2.map(d=>d.id)};const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>Annonce d'ouverture</h2><span></span></div></div>
  <div class="wrap"><form class="f" id="anForm" novalidate>
   <p class="note">À : <b>${L2.length}</b> inscrite${L2.length>1?"s":""} pas encore prévenue${L2.length>1?"s":""}. Chacune reçoit son propre e-mail, avec ta carte de visite en signature.</p>
   ${F("an_sujet","Objet",`<input id="an_sujet" value="La Maison EUGCEO est ouverte">`)}
   ${F("an_texte","Message",`<textarea id="an_texte" rows="12">${esc(`Bonjour {prénom},

Vous vous étiez inscrite pour être prévenue : la Maison EUGCEO est ouverte.

Découvrez les premières créations, préparées et personnalisées une à une :
https://eugceo.fr

À très vite,
EUGCEO`)}</textarea>`,"{prénom} est remplacé par le prénom de chaque inscrite.")}
   <p class="note" id="anProg" hidden></p>
   <p class="err" id="formErr" hidden></p>
   <button type="button" class="btn" data-act="annonce-send">Envoyer à ${L2.length} personne${L2.length>1?"s":""}</button>
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;
}
async function sendAnnonce(b){
  const sujet=$("#an_sujet").value.trim(),texte=$("#an_texte").value.trim(),eb=$("#formErr"),pg=$("#anProg");
  if(!sujet||texte.length<10){eb.textContent="Écris l'objet et le message.";eb.hidden=false;return}
  const L2=listeAttente().filter(d=>!d.annonceLe&&current.ids.includes(d.id));const MAX=95;
  b.disabled=true;eb.hidden=true;pg.hidden=false;let ok=0,ko=0;
  for(const d of L2.slice(0,MAX)){
    pg.textContent=`Envoi ${ok+ko+1} sur ${Math.min(L2.length,MAX)}…`;
    const prenom=salut(d.nom);
    try{await sendMail({to:d.email,subject:sujet,text:texte.replace(/\{pr[ée]nom\}/gi,prenom).replace(/Bonjour ,/,"Bonjour,"),demandeId:d.id});
      const le=new Date().toISOString();const same=(S.demandes||[]).filter(x=>x.type==="liste"&&String(x.email||"").toLowerCase()===String(d.email).toLowerCase());
      for(const x of same){x.annonceLe=le;try{await db.collection("demandes").doc(x.id).update({annonceLe:le,statut:"Traitée",traiteLe:le})}catch(_){}}
      ok++}
    catch(e){ko++;if(e&&e.code==="non_configure"){eb.textContent="L'envoi d'e-mails depuis l'app n'est pas activé.";eb.hidden=false;break}}
    await new Promise(r=>setTimeout(r,650));
  }
  const rest=listeAttente().filter(d=>!d.annonceLe).length;
  pg.textContent=`${ok} e-mail${ok>1?"s":""} envoyé${ok>1?"s":""}${ko?`, ${ko} en échec`:""}.${rest?` Il en reste ${rest} : ${L2.length>MAX?"l'offre gratuite d'envoi est limitée à 100 e-mails par jour, reprends demain. ":""}les personnes déjà prévenues ne recevront rien une deuxième fois.`:" Tout le monde est prévenu."}`;
  b.disabled=false;b.textContent=rest?"Continuer l'envoi":"Fermer";if(!rest)b.dataset.act="close";else current.ids=listeAttente().filter(d=>!d.annonceLe).map(d=>d.id);render();
}

/* demandes */
const NOTIF_T=["paiement","devis","controle"];
function pushOk(){return"serviceWorker"in navigator&&"PushManager"in window&&"Notification"in window}
function pushIosHorsEcran(){return/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia("(display-mode: standalone)").matches)}
function b64k(s){const p="=".repeat((4-s.length%4)%4);const b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...b].map(c=>c.charCodeAt(0)))}
async function pushEtat(){const el=$("#pushBox");if(!el)return;
  if(pushIosHorsEcran()){el.innerHTML=`<p class="note">Sur iPhone, les notifications ne marchent que depuis l'app installée : dans Safari, touchez Partager puis « Sur l'écran d'accueil », et ouvrez l'app depuis cette icône.</p>`;return}
  if(!pushOk()){el.innerHTML=`<p class="note">Cet appareil ou ce navigateur ne permet pas les notifications.</p>`;return}
  let sub=null;try{const r=await navigator.serviceWorker.ready;sub=await r.pushManager.getSubscription()}catch(_){}
  const perm=Notification.permission;
  el.innerHTML=perm==="denied"?`<p class="note">Les notifications sont bloquées pour cette app. Autorisez-les dans les réglages du téléphone (Réglages → Notifications → EUGCEO), puis revenez ici.</p>`
   :sub&&perm==="granted"?`<p class="note">Notifications activées sur cet appareil : paiements en cours et reçus, réponses aux devis, nouvelles demandes.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn ghost small" data-act="push-test">Envoyer une notification de test</button><button type="button" class="linkbtn" data-act="push-off">Désactiver sur cet appareil</button></div>`
   :`<p class="note">Recevez une notification sur cet appareil à chaque paiement (en cours ou reçu), réponse à un devis ou nouvelle demande.</p><button type="button" class="btn small" data-act="push-on">Activer les notifications</button>`}
async function pushOn(b){b.disabled=true;try{const perm=await Notification.requestPermission();if(perm!=="granted"){toast("Notifications refusées");pushEtat();return}
  const r=await navigator.serviceWorker.ready;const{data,error}=await sb.functions.invoke("notifier",{body:{action:"cle"}});if(error||!data||!data.publicKey)throw new Error("cle");
  let sub=await r.pushManager.getSubscription();if(!sub)sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64k(data.publicKey)});
  const a=await sb.functions.invoke("notifier",{body:{action:"abonner",sub:sub.toJSON(),appareil:navigator.userAgent}});if(a.error)throw a.error;
  toast("Notifications activées");await sb.functions.invoke("notifier",{body:{action:"test",endpoint:sub.endpoint}})}
  catch(e){console.warn("push",e);toast("L'activation n'a pas marché. Réessayez.")}finally{b.disabled=false;pushEtat()}}
async function pushOff(){try{const r=await navigator.serviceWorker.ready;const sub=await r.pushManager.getSubscription();if(sub){await sb.functions.invoke("notifier",{body:{action:"desabonner",endpoint:sub.endpoint}});await sub.unsubscribe()}toast("Notifications désactivées sur cet appareil")}catch(_){}pushEtat()}
const NOTIF_VUES=new Set();
function pNotifs(){
  const L2=(S.demandes||[]).filter(d=>NOTIF_T.includes(d.type)).sort((a,b)=>(b.envoyeLe||"").localeCompare(a.envoyeLe||"")).slice(0,80);
  const nv=L2.filter(d=>(d.statut||"Nouvelle")==="Nouvelle").length;setTimeout(pushEtat,0);
  /* ouvrir la page suffit : les nouvelles passent en « lues » après quelques secondes (elles restent surlignées jusqu'à la prochaine visite) */
  if(nv&&db&&canWrite){const ids=L2.filter(d=>(d.statut||"Nouvelle")==="Nouvelle"&&!NOTIF_VUES.has(d.id)).map(d=>d.id);ids.forEach(i=>NOTIF_VUES.add(i));
    if(ids.length)setTimeout(()=>{if(S.page!=="notifs")return ids.forEach(i=>NOTIF_VUES.delete(i));const t=new Date().toISOString();Promise.all(ids.map(i=>db.collection("demandes").doc(i).update({statut:"Traitée",traiteLe:t}))).catch(()=>ids.forEach(i=>NOTIF_VUES.delete(i)))},2500)}
  const vente=d=>d.paiementId&&S.ventes.find(v=>v.paiementId===d.paiementId||v.soldePaiementId===d.paiementId);
  return`${pageHead("Notifications","Paiements et réponses aux devis : ce qui se passe sans vous.")}
  <div id="pushBox" class="list" style="padding:12px;display:flex;flex-direction:column;gap:8px"></div>
  <div>${L2.map(d=>{const v=vente(d);const titre=d.type==="controle"?"Contrôle de nuit":d.type==="devis"?({attente:"Devis en attente",refus:"Devis décliné",renouvellement:"Renouvellement demandé"}[d.action]||"Devis"):/en cours chez Qonto/i.test(d.message||"")?"Paiement en cours":"Paiement reçu";
    return`<div class="nt${(d.statut||"Nouvelle")==="Nouvelle"?" nv":""}"><b>${esc(titre)} · ${esc(d.nom||"")}${n(d.montant)?" · "+eur(n(d.montant)):""}</b><span>${d.envoyeLe?new Date(d.envoyeLe).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):""}</span>${d.message?`<p style="white-space:pre-line">${esc(d.message)}</p>`:""}
     <div class="ac">${d.type==="controle"?`<button type="button" class="linkbtn" data-act="page" data-p="controles">Ouvrir les vérifications</button>`:""}${d.devisId?`<button type="button" class="linkbtn" data-act="page" data-p="devisv" data-id="${esc(d.devisId)}">Voir le devis</button>`:""}${v?`<button type="button" class="linkbtn" data-act="vfact" data-id="${esc(v.id)}">Voir la vente</button>`:""}</div></div>`}).join("")||`<div class="empty">Aucune notification pour l'instant.</div>`}</div>`}
function pDemandes(){
  const f=S.demFilter||"nouvelles";let L2=(S.demandes||[]).filter(d=>d.type!=="liste"&&!NOTIF_T.includes(d.type)&&!(d.type==="rdv"&&d.date));
  if(f==="nouvelles")L2=L2.filter(d=>(d.statut||"Nouvelle")==="Nouvelle");
  if(f==="traitees")L2=L2.filter(d=>d.statut==="Traitée");
  L2.sort((a,b)=>(b.envoyeLe||"").localeCompare(a.envoyeLe||""));
  const typ={retractation:"Rétractation",commande:"Commande",rdv:"Rendez-vous",contact:"Message",paiement:"Paiement en ligne",devis:"Devis"};
  return`${pageHead("Demandes reçues","Envoyées depuis le site. Réponds par e-mail ou par téléphone, puis marque la demande comme traitée.")}
  ${filterBar("demFilter",f,[["nouvelles","Nouvelles"],["traitees","Traitées"],["toutes","Toutes"]])}
  <div class="list">${L2.map(d=>{const p=d.produitId?prod(d.produitId):null;return`<div class="dem row" style="cursor:default">
    <div class="docinfo"><b>${esc(typ[d.type]||"Demande")} · ${esc(d.nom||"")}</b>
     <span>${d.envoyeLe?new Date(d.envoyeLe).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):""}${p?" · "+esc(p.site&&p.site.titre||designation(p)):""}${d.prestation?" · "+esc(d.prestation):""}</span>
     <span class="sel">${d.email?esc(d.email):""}${d.email&&d.telephone?" · ":""}${d.telephone?esc(d.telephone):""}</span>
     ${d.disponibilites?`<span>Disponibilités : ${esc(d.disponibilites)}</span>`:""}
     ${d.message?`<p class="msg">${esc(d.message)}</p>`:""}
     ${d.type==="retractation"?`<span>${d.accuseLe?"Accusé de réception envoyé à la cliente.":"Accusé de réception non parti : répondez-lui vite par e-mail."} À vérifier : moins de 14 jours depuis la réception, création non personnalisée. Si elle est valable, remboursement au plus tard le ${new Date(new Date(d.envoyeLe).getTime()+14*864e5).toLocaleDateString("fr-FR")} ; vous pouvez attendre le retour du colis, ou la preuve de son envoi.</span>`:""}${d.type==="retractation"&&d.venteId&&S.ventes.some(x=>x.id===d.venteId)?`<button type="button" class="linkbtn" style="align-self:flex-start;padding-left:0" data-act="vfact" data-id="${esc(d.venteId)}">Voir la vente</button>`:""}
     ${(d.messages||[]).map(m=>`<p class="msg rep"><b>Réponse du ${new Date(m.le).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}</b><br>${esc(m.texte)}</p>`).join("")}
     ${d.devisId?`<button type="button" class="linkbtn" style="align-self:flex-start;padding-left:0" data-act="page" data-p="devisv" data-id="${esc(d.devisId)}">Voir le devis</button>`:""}</div>
    <div class="docctl">${(d.statut||"Nouvelle")==="Nouvelle"?`<span class="chip warn">nouvelle</span>`:`<span class="chip ok">${esc(d.statut)}</span>`}
     ${db&&canWrite?`${d.email?`<button type="button" class="btn small" data-act="dem-reply" data-id="${esc(d.id)}">Répondre</button>`:""}${d.devisId||["paiement","devis","retractation"].includes(d.type)?"":`<button type="button" class="btn ghost small" data-act="dem-devis" data-id="${esc(d.id)}">Faire un devis</button>`}${d.type==="commande"&&p?`<button type="button" class="btn ghost small" data-act="dem-vente" data-id="${esc(d.id)}">Créer la vente</button>`:""}${(d.statut||"Nouvelle")==="Nouvelle"?`<button type="button" class="btn ghost small" data-act="dem-ok" data-id="${esc(d.id)}">Marquer traitée</button>`:`<button type="button" class="linkbtn" data-act="dem-re" data-id="${esc(d.id)}">Remettre en nouvelle</button>`}`:""}</div></div>`}).join("")||`<div class="empty">Aucune demande ${f==="nouvelles"?"nouvelle":"ici"}.</div>`}</div>
  <p class="note">Les demandes de plus de trois ans doivent être effacées (règle annoncée dans la page Confidentialité du site).</p>`;
}
async function demStatut(id,statut){try{await db.collection("demandes").doc(id).update({statut,traiteLe:new Date().toISOString()});toast(statut==="Traitée"?"Marquée traitée":"Remise en nouvelle")}catch(e){toast(dbErr(e))}}

/* ---------- devis ---------- */
const DEVIS_STATUTS=["Brouillon","Envoyé","Accepté","Refusé","Annulé"];
function addDays(s,k){const d=new Date(s+"T12:00:00");d.setDate(d.getDate()+k);return d.toISOString().slice(0,10)}
function devisTotal(d){return r2((d.lignes||[]).reduce((t,l)=>t+n(l.qte||1)*n(l.prix),0)-n(d.remise)+n(d.port))}
function devisLien(d){return SITE_URL+"/#/devis/"+encodeURIComponent(d.token||"")}
function devisClos(d){return["Envoyé","En attente"].includes(d.statut)&&!!d.limite&&Date.parse(d.limite)<Date.now()}
function devisExpire(d){return devisClos(d)||(!d.limite&&d.statut==="Envoyé"&&d.validite&&d.validite<today())}
function devisPaye(d){return Array.isArray(d.paiementsRecus)?r2(d.paiementsRecus.reduce((t,x)=>t+n(x.montant),0)):d.acomptePaye?n(d.acomptePaye.montant):0}
function devisRenouv(d){return devisClos(d)&&d.renouvLe&&!d.renouvReponse}
function devisResa(d){if(d.resaLevee||d.venteId||!d.limite)return false;if(d.statut==="Accepté")return true;return["Envoyé","En attente"].includes(d.statut)&&!devisClos(d)}
function devisStockLignes(lignes){return(lignes||[]).filter(l=>{const p=l.produitId&&prod(l.produitId);return p&&!isPrestation(p)})}
const dhTxt=x=>new Date(x).toLocaleString("fr-FR",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"});
function devisChip(d){if(d.paiementEnCours&&!d.acomptePaye)return`<span class="chip warn">paiement en cours</span>`;if(devisRenouv(d))return`<span class="chip warn">renouvellement demandé</span>`;if(devisExpire(d))return`<span class="chip">clos</span>`;
  if(d.statut==="Accepté"){const pa=devisPaye(d),t=devisTotal(d);return pa>0&&pa>=t-0.009?`<span class="chip ok">payé</span>`:pa>0?`<span class="chip ok">acompte reçu</span>`:`<span class="chip ok">accepté</span>`}
  if(d.statut==="En attente")return`<span class="chip warn">en réflexion</span>`;if(d.statut==="Refusé"&&d.refusPar==="cliente")return`<span class="chip bad">décliné</span>`;
  const c={Brouillon:"",Envoyé:"warn",Accepté:"ok",Refusé:"bad",Annulé:"bad"}[d.statut||"Brouillon"];return`<span class="chip ${c}">${esc((d.statut||"Brouillon").toLowerCase())}</span>`}
function newToken(){const a=new Uint8Array(18);crypto.getRandomValues(a);return[...a].map(x=>x.toString(16).padStart(2,"0")).join("")}
function prestaNom(p){return String(p.modele||designation(p)||p.code||"Prestation").replace(/\s*\(prestation\)\s*$/i,"")}
function prestaPrix(p){try{if(isPose(p))return n(posePrix(poseType(p)));if(isRemise(p))return n(S.reglages.remisePrix)}catch(_){}return prixRemise(p)||prixBaseDe(p)||0}
function dvLine(l){l=l||{};return`<div class="line dv"${l.lot?` data-lot="${esc(l.lot)}"`:""}${l.produitId?` data-prod="${esc(l.produitId)}"`:""}><input class="dvLib" placeholder="ex. Body Wave 26″, lace HD 13x4" value="${esc(l.libelle||"")}" aria-label="Désignation"><input class="dvQ" inputmode="decimal" value="${l.qte===undefined?"1":String(l.qte).replace(".",",")}" aria-label="Quantité"><input class="dvP" inputmode="decimal" placeholder="Prix €" value="${l.prix===undefined||l.prix===""?"":String(l.prix).replace(".",",")}" aria-label="Prix unitaire"><input class="dvR" inputmode="decimal" placeholder="Remise €" value="${n(l.rem)?String(l.rem).replace(".",","):""}" aria-label="Remise sur cette ligne (€)"><button type="button" class="linkbtn rm" data-act="dv-rm" aria-label="Retirer">✕</button></div>`}
function dvRead(){return dvAuto([...document.querySelectorAll("#dvLines .line")].map(l=>({libelle:l.querySelector(".dvLib").value.trim(),qte:n(l.querySelector(".dvQ").value)||1,prix:n(l.querySelector(".dvP").value),...(n((l.querySelector(".dvR")||{}).value)?{rem:n(l.querySelector(".dvR").value)}:{}),...(l.dataset.lot?{lot:l.dataset.lot}:{}),...(l.dataset.prod?{produitId:l.dataset.prod}:{})})).filter(x=>x.libelle||x.prix))}
/* promos en cours (lots, remise bundles) reconnues dans les lignes du devis, comme à la caisse : une ligne sous le dernier article concerné */
function dvAuto(L){L.forEach(l=>{delete l.remAuto;delete l.remAutoLib});
  const I=L.map(l=>{const p=l.produitId&&!l.lot&&prod(l.produitId);return p&&!isPrestation(p)?{type:"p",id:p.id,qte:n(l.qte)||1,prixU:n(l.prix)}:{type:"x",qte:n(l.qte)||1,prixU:n(l.prix)}});
  try{const A=caisseAuto(I);for(const [i,m] of Object.entries(A.parItem))if(m>0&&L[i]){L[i].remAuto=r2(m);L[i].remAutoLib=A.lib}}catch(_){}return L}
/* remise totale du devis = remises des lignes + promos automatiques + remise sur l'ensemble */
function dvRemTot(lignes,glob){return r2((lignes||[]).reduce((t,l)=>t+n(l.rem)+n(l.remAuto),0)+n(glob))}
function dvGlob(d){return d.remiseGlobale!==undefined?n(d.remiseGlobale):(d.lignes||[]).some(l=>n(l.rem)||n(l.remAuto))?0:n(d.remise)}
/* lignes de remise sous chaque ligne (tableau du devis) */
function dvRemRows(l,eurF){return`${n(l.remAuto)?`<tr class="iv-rem"><td><span class="iv-small">${esc(l.remAutoLib||"Promo")}</span></td><td></td><td></td><td class="r num">− ${eurF(n(l.remAuto))}</td></tr>`:""}${n(l.rem)?`<tr class="iv-rem"><td><span class="iv-small">Remise</span></td><td></td><td></td><td class="r num">− ${eurF(n(l.rem))}</td></tr>`:""}`}
function dvPreview(){const b=$("#dvTot");if(!b)return;const lg=dvRead();const d={lignes:lg,remise:dvRemTot(lg,$("#dv_remise").value),port:$("#dv_port").value};const au=lg.filter(l=>n(l.remAuto));
  b.innerHTML=`${au.map(l=>`${esc(l.remAutoLib)} : <b class="num">− ${eur(l.remAuto)}</b> (appliquée automatiquement, sous « ${esc(l.libelle)} »)<br>`).join("")}Total du devis : <b class="num">${eur(devisTotal(d))}</b>`;
  const h=$("#dvAcHint");if(!h)return;const st=r2(devisStockLignes(d.lignes).filter(l=>stockQty(prod(l.produitId))>0).reduce((t,l)=>t+(n(l.qte)||1)*n(l.prix),0));const ac=n(($("#dv_acompte")||{}).value);
  h.innerHTML=st>0?`Créations en stock dans ce devis : <b>${eur(st)}</b>. Elles se paient à l'acceptation : l'acompte doit couvrir au moins ce montant${ac&&ac<st?` <b style="color:var(--bad,#b3261e)">(acompte actuel trop bas)</b>`:""}. <button type="button" class="linkbtn" data-act="dv-ac" data-v="${st}">Mettre ${eur(st)}</button>`:"Laissez vide s'il n'y a pas d'acompte : la cliente paiera la totalité."}
function openDevis(id,prefill){
  const d=id?{...(S.devis.find(x=>x.id===id)||{})}:{date:today(),validite:addDays(today(),30),lignes:[{qte:1}],delai:"15 à 30 jours après réception de l'acompte.",conditions:"Acompte ou règlement total à l'acceptation ; solde à régler avant l'expédition ou au retrait.",...(prefill||{})};
  current={col:"devis",id:id||null,orig:d};const ro=!(db&&canWrite);
  const t=(k,l,h,attrs)=>F("dv_"+k,l,`<input id="dv_${k}" value="${esc(d[k]??"")}" ${attrs||""}>`,h);
  const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>Devis${d.numero?` <span class="chip">${esc(d.numero)}</span>`:""}</h2>${ro?"":`<button class="linkbtn" data-act="dv-save">Enregistrer</button>`}</div></div>
  <div class="wrap"><form class="f" id="dvForm" novalidate>
   <fieldset><legend>Cliente</legend>
    ${t("client","Nom et prénom")}
    <div class="two">${t("email","E-mail","",'type="email" autocomplete="off"')}${t("telephone","Téléphone","",'type="tel"')}</div>
    ${t("adresse","Adresse","Facultatif.")}${t("complement","Complément d'adresse","Bâtiment, appartement, résidence, lieu-dit…")}${t("ville","Code postal et ville")}</fieldset>
   ${t("objet","Précision (facultatif)","Seulement ce que les lignes ne disent pas, par ex. « Création sur mesure pour un mariage le 12 juin ». Vide : rien ne s'affiche.",'placeholder="Laisser vide si les lignes suffisent"')}
   ${F("dv_date","Date",`<input id="dv_date" type="date" value="${esc(d.date||today())}">`,"Une fois envoyé, le devis est réservé 48 h à la cliente.")}<input id="dv_validite" type="hidden" value="${esc(d.validite||"")}">
   <fieldset><legend>Détail</legend><div class="lines" id="dvLines">${(d.lignes&&d.lignes.length?d.lignes:[{qte:1}]).map(dvLine).join("")}</div>
    ${ro?"":`<button type="button" class="linkbtn addline" data-act="dv-add">+ Ajouter une ligne</button>${(()=>{const A=S.produits.filter(p=>p.statut!=="Archivé");const pr=A.filter(isPrestation).sort((a,b)=>prestaNom(a).localeCompare(prestaNom(b)));
      const mx=A.filter(p=>!isPrestation(p)).sort((a,b)=>(stockQty(b)>0)-(stockQty(a)>0)||designation(a).localeCompare(designation(b)));
      const opt=p=>{const px=isPrestation(p)?prestaPrix(p):(prixRemise(p)||prixBaseDe(p));const q=isPrestation(p)?null:stockQty(p);return`<option value="${esc(p.id)}">${esc(isPrestation(p)?prestaNom(p):designation(p)||p.code)}${px?" · "+eurC(px):""}${q===null?"":q>0?" · "+q+" en stock":" · sur commande"}</option>`};
      return`<select id="dvPrestaAdd" style="margin-top:6px"><option value="">+ Ajouter un article ou une prestation…</option>${mx.length?`<optgroup label="Perruques, bundles et créations">${mx.map(opt).join("")}</optgroup>`:""}${pr.length?`<optgroup label="Prestations">${pr.map(opt).join("")}</optgroup>`:""}<optgroup label="Prix à saisir"><option value="libre:Pose">Pose</option><option value="libre:Personnalisation (custom)">Personnalisation / custom</option><option value="libre:Remise en forme">Remise en forme</option></optgroup></select>`})()}${lotsInfos().length?`<select id="dvLotAdd" style="margin-top:6px"><option value="">+ Ajouter un lot de bundles…</option>${lotsInfos().map(x=>`<option value="lot:${x.i}">Lot ${esc(x.m)} ${esc(x.lab)} (${eurLot(x.tot)}${x.px<x.tot?", remise "+eurLot(x.tot-x.px):""})</option>`).join("")}</select>`:""}`}
    <div class="two">${F("dv_remise","Remise sur tout le devis (€)",money("dv_remise",dvGlob(d)||""))}${F("dv_port","Livraison (€)",money("dv_port",d.port))}</div>
    <p class="note" id="dvTot"></p></fieldset>
   ${F("dv_acompte","Acompte demandé (€)",money("dv_acompte",d.acompte),`<span id="dvAcHint">Laissez vide s'il n'y a pas d'acompte : la cliente paiera la totalité.</span>`)}
   ${t("delai","Délai de réalisation")}
   ${F("dv_conditions","Conditions",`<textarea id="dv_conditions" rows="3">${esc(d.conditions||"")}</textarea>`)}
   ${F("dv_notes","Notes internes",`<textarea id="dv_notes" rows="2">${esc(d.notes||"")}</textarea>`,"Jamais visibles par la cliente.")}
   <p class="err" id="formErr" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;dvPreview();
  if(ro)sh.querySelectorAll("input,select,textarea").forEach(e=>e.disabled=true);
}
async function saveDevis(){
  const o={...current.orig};const v=k=>$("#dv_"+k).value.trim();
  for(const k of["client","email","telephone","adresse","complement","ville","objet","date","validite","delai","conditions","notes"])o[k]=v(k);
  for(const k of["remise","port","acompte"])o[k]=v(k)===""?"":n(v(k));
  o.lignes=dvRead();o.remiseGlobale=o.remise===""?0:o.remise;o.remise=dvRemTot(o.lignes,o.remiseGlobale)||"";o.total=devisTotal(o);
  const eb=$("#formErr");const miss=[];if(!o.client)miss.push("le nom de la cliente");if(!o.lignes.length)miss.push("au moins une ligne");if(o.lignes.some(l=>!n(l.prix)))miss.push("le prix de chaque ligne");
  if(miss.length){eb.textContent="Il manque "+miss.join(", ")+".";eb.hidden=false;return}
  if(!o.numero)o.numero=nextRef("devis","DV-"+(o.date||today()).slice(0,4)+"-",3);
  if(!o.token)o.token=newToken();if(!o.statut)o.statut="Brouillon";
  o.modifieLe=new Date().toISOString();if(!current.id){o.creeLe=o.modifieLe;if(myId)o.par=myId}
  const demId=current.demId;
  try{const ref=current.id?db.collection("devis").doc(current.id):db.collection("devis").doc();await ref.set(o);
    if(demId){try{await db.collection("demandes").doc(demId).update({statut:"Traitée",devisId:ref.id,traiteLe:new Date().toISOString()})}catch(_){}}
    closeSheet(true);S.page="devisv";S.pageId=ref.id;if(!S.devis.some(x=>x.id===ref.id))S.devis.push({id:ref.id,...o});render();toast("Devis enregistré")}
  catch(e){eb.textContent=dbErr(e);eb.hidden=false}
}
/* état simple d'un devis : À envoyer, Envoyé, En attente, Accepté, Annulé (+ motif) */
function devisEtat(d){const st=d.statut||"Brouillon";
  if(st==="Brouillon")return["À envoyer","","n"];
  if(st==="Accepté"){const pa=devisPaye(d),t=devisTotal(d);return["Accepté",!d.venteId?"vente à créer"+(pa>0?" · acompte "+eurC(pa)+" reçu":""):pa>0&&pa>=t-0.009?"payé":pa>0?"acompte "+eurC(pa)+" reçu":"","ok"]}
  if(devisRenouv(d))return["En attente","renouvellement demandé","warn"];
  if(devisExpire(d))return["Annulé","sans réponse après 48 h","bad"];
  if(st==="En attente")return["En attente","la cliente réfléchit"+(d.limite?" · "+Math.max(0,Math.round((Date.parse(d.limite)-Date.now())/36e5))+" h":""),"warn"];
  if(st==="Envoyé")return["Envoyé",d.limite?"expire dans "+Math.max(0,Math.round((Date.parse(d.limite)-Date.now())/36e5))+" h":"","ink"];
  if(st==="Refusé"&&d.refusPar==="cliente")return["Annulé","refusé par la cliente"+(d.refusRaison?" · "+d.refusRaison:""),"bad"];
  return["Annulé","annulé par nous"+(d.refusRaison?" · "+d.refusRaison:""),"bad"]}
function pDevisListe(){
  const k=S.dvMois||today().slice(0,7);const f=S.dvFilter&&["tous","À envoyer","Envoyé","En attente","Accepté"].includes(S.dvFilter)?S.dvFilter:"tous";
  const q=(S.q||"").trim().toLowerCase();const tous=(S.devis||[]).filter(d=>devisEtat(d)[0]!=="Annulé");
  let L2=q?tous.filter(d=>((d.numero||"")+" "+(d.client||"")+" "+(d.objet||"")+" "+(d.lignes||[]).map(l=>l.libelle||"").join(" ")).toLowerCase().includes(q)):tous.filter(d=>ym(d.date||"")===k||(devisEtat(d)[0]==="À envoyer")||(devisEtat(d)[0]==="Accepté"&&!d.venteId));
  const cnt=e=>L2.filter(d=>devisEtat(d)[0]===e).length;
  const L3=f==="tous"?L2:L2.filter(d=>devisEtat(d)[0]===f);
  L3.sort((a,b)=>(b.numero||"").localeCompare(a.numero||""));
  return`${pageHead("Devis","Les devis du mois choisi. Sans réponse, un devis se clôt tout seul au bout de 48 h.")}
  <div class="vh"><div class="ag-bar" style="margin:0"><button type="button" class="iconbtn" data-act="dvmois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(k))}</strong><button type="button" class="iconbtn" data-act="dvmois" data-d="1" aria-label="Mois suivant">›</button></div>${db&&canWrite?`<button class="btn" data-act="dv-new">+ Nouveau devis</button>`:""}</div>
  <div class="vh" style="margin:0 0 12px"><input class="search" id="q" type="search" placeholder="Rechercher : cliente, n° de devis, création…" value="${esc(S.q||"")}" aria-label="Rechercher dans tous les devis" style="max-width:460px"><span class="note">${q?"Résultats dans tous les mois":"Les devis à envoyer et les ventes à créer restent toujours visibles"}</span></div>
  ${filterBar("dvFilter",f,[["tous","Tous · "+L2.length],["À envoyer","À envoyer"+(cnt("À envoyer")?" · "+cnt("À envoyer"):"")],["Envoyé","Envoyé"+(cnt("Envoyé")?" · "+cnt("Envoyé"):"")],["En attente","En attente"+(cnt("En attente")?" · "+cnt("En attente"):"")],["Accepté","Accepté"+(cnt("Accepté")?" · "+cnt("Accepté"):"")]])}
  ${sp(`<div class="list">${L3.map(d=>{const e=devisEtat(d);return`<button class="row" data-act="page" data-p="devisv" data-id="${esc(d.id)}"><span class="t">${esc(d.numero||"")} · ${esc(d.client||"")}</span><span class="v num">${eur(devisTotal(d))}</span><span class="s">${dfr(d.date)} · <span class="chip ${e[2]}">${e[0]}</span>${e[1]?" · "+esc(e[1]):""}${devisResume(d)?" · "+esc(devisResume(d)):""}</span></button>`}).join("")||`<div class="empty">Aucun devis ici.</div>`}</div>`,"devisv",L3[0]&&L3[0].id)}`;
}
function pDevis(id){
  const d=(S.devis||[]).find(x=>x.id===id);if(!d)return pageHead("Devis")+`<div class="empty">Devis introuvable.</div>`;
  const s=soc();const tot=devisTotal(d);const tvaLine=s.tva==="Oui"?"":"TVA non applicable, article 293 B du CGI";const w=db&&canWrite;
  return`<div class="noprint" style="display:flex;flex-direction:column;gap:10px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><button class="linkbtn back" data-act="page" data-p="devis">‹ Retour</button>${devisChip(d)}</div>
    ${d.statut==="Accepté"?`<p class="note">Accepté le ${dfr((d.accepteLe||"").slice(0,10))}${d.acceptePar?" par "+esc(d.acceptePar):""}.${(()=>{const pa=devisPaye(d);return pa>0?(pa>=tot-0.009?` Entièrement réglé en ligne (${eur(pa)}).`:` ${eur(pa)} payés en ligne, reste ${eur(r2(tot-pa))} (la cliente peut le régler quand elle veut depuis son devis).`):d.paiementEnCours?"":" Pas encore payé : la cliente choisit l'acompte ou la totalité sur son devis."})()}</p>`:""}
    ${d.statut==="En attente"&&!devisClos(d)?`<p class="note">La cliente a mis le devis en attente : il lui est réservé jusqu'au ${dhTxt(d.limite)}.</p>`:""}
    ${d.statut==="Envoyé"&&d.limite&&!devisClos(d)?`<p class="note">Envoyé. Sans réponse, il se clôt seul le ${dhTxt(d.limite)}.</p>`:""}
    ${devisClos(d)&&!devisRenouv(d)?`<p class="note">Clos le ${dhTxt(d.limite)} sans réponse${d.renouvReponse==="refusé"?" · renouvellement refusé"+(d.renouvRaison?" ("+esc(d.renouvRaison)+")":""):""}.</p>`:""}
    ${d.statut==="Refusé"&&d.refusPar==="cliente"?`<p class="note">La cliente a décliné ce devis${d.refusLe?" le "+dfr(String(d.refusLe).slice(0,10)):""}${d.refusRaison?" : « "+esc(d.refusRaison)+" »":""}.</p>`:""}
    ${devisRenouv(d)&&w?`<div class="banner warn">La cliente demande le renouvellement de ce devis (${dfr(String(d.renouvLe).slice(0,10))}).<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><button class="btn small" data-act="dv-renouv-ok" data-id="${esc(d.id)}">Renouveler pour 48 h</button><button class="btn ghost small" data-act="dv-renouv-non" data-id="${esc(d.id)}">Refuser</button></div></div>${S.dvRefus===d.id?dvRefusBox(d):""}`:""}
    ${w&&devisStockLignes(d.lignes).length&&(devisResa(d)||d.resaLevee)&&!d.venteId?`<p class="note">${devisResa(d)?`Créations en stock réservées pour ce devis. <button class="linkbtn" data-act="dv-resa" data-id="${esc(d.id)}" data-v="1">Débloquer</button>`:`Réservation débloquée. <button class="linkbtn" data-act="dv-resa" data-id="${esc(d.id)}" data-v="0">Réserver à nouveau</button>`}</p>`:""}
    ${d.paiementEnCours&&!d.acomptePaye?`<div class="banner warn">Paiement de ${eur(n(d.paiementEnCours.montant))} en cours chez Qonto depuis le ${new Date(d.paiementEnCours.le).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}. Vous pouvez lancer la préparation ; l'acompte sera confirmé dès que Qonto le valide.</div>`:""}
    <div class="actions2">
     ${w&&!["Accepté","Refusé","Annulé"].includes(d.statut)&&!devisClos(d)?`<button class="btn" data-act="dv-send" data-id="${esc(d.id)}">${["Envoyé","En attente"].includes(d.statut)?"Renvoyer le lien":"Envoyer à la cliente"}</button>`:""}
     ${w&&d.statut==="Accepté"&&!d.venteId?`<button class="btn" data-act="dv-vente" data-id="${esc(d.id)}">Créer la vente</button>`:""}
     ${d.venteId?`<button class="btn ghost" data-act="facture" data-id="${esc(d.venteId)}">Voir la facture</button>`:""}
     <button class="btn ghost" data-act="print">Imprimer / PDF</button>
     ${w&&!["Accepté"].includes(d.statut)?`<button class="btn ghost" data-act="dv-edit" data-id="${esc(d.id)}">Modifier</button>`:""}
    </div>
    ${S.dvShare&&S.dvShare.id===d.id?S.dvShare.html:""}
    ${w&&["Envoyé","En attente"].includes(d.statut)&&!devisClos(d)?`<div style="display:flex;gap:14px;flex-wrap:wrap"><button class="linkbtn" data-act="dv-st2" data-id="${esc(d.id)}" data-st="Refusé">La cliente refuse</button><button class="linkbtn" data-act="dv-st2" data-id="${esc(d.id)}" data-st="Annulé">Annuler le devis</button></div>`:""}
    ${w&&devisLibre(d)&&(estTest(d.client)||!(["Envoyé","En attente"].includes(d.statut)&&!devisClos(d)))?`<button class="linkbtn" style="color:var(--bad);align-self:flex-start" data-act="dv-st2" data-id="${esc(d.id)}" data-st="Annulé">Supprimer le devis</button>`:""}
    ${w&&d.statut==="Accepté"&&!devisPaye(d)&&!d.venteId?`<div style="display:flex;gap:14px;flex-wrap:wrap"><button class="linkbtn" data-act="dv-st" data-id="${esc(d.id)}" data-st="Envoyé">Annuler l'acceptation (remettre « Envoyé »)</button><button class="linkbtn" data-act="dv-st" data-id="${esc(d.id)}" data-st="Annulé">Annuler le devis</button></div>`:""}
    ${d.notes?`<p class="note">Notes internes : ${esc(d.notes)}</p>`:""}
  </div>
  <article class="invoice">
   <header class="inv-h"><div><div class="inv-brand">${esc(s.denomination)}</div><div class="inv-small">${esc(s.forme)} au capital de ${eur(n(s.capital))}<br>${esc(s.adresse)}<br>${esc(s.cpVille)}<br>SIREN ${esc(s.siren)} · RCS ${esc(s.villeRcs)}<br>${esc(s.email)}${s.site?" · "+esc(s.site):""}</div></div>
    <div class="inv-meta"><div class="inv-title">Devis</div><div>N° <b>${esc(d.numero)}</b></div><div>Date : ${dfr(d.date)}</div><div>${d.limite?"Réservé jusqu'au "+dfr(String(new Date(d.limite).toISOString()).slice(0,10)):"Valable jusqu'au "+dfr(d.validite)}</div></div></header>
   <section class="inv-client"><div class="inv-small">Pour</div><div><b>${esc(d.client)}</b>${d.adresse?"<br>"+esc(d.adresse):""}${d.complement?"<br>"+esc(d.complement):""}${d.ville?"<br>"+esc(d.ville):""}</div>${d.objet?`<div style="margin-top:8px">${esc(d.objet)}</div>`:""}</section>
   <table class="inv-tbl"><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">Prix unitaire</th><th class="r">Montant</th></tr></thead>
    <tbody>${(d.lignes||[]).map(l=>`<tr><td>${esc(l.libelle)}</td><td class="r">${String(n(l.qte||1)).replace(".",",")}</td><td class="r num">${eur(n(l.prix))}</td><td class="r num">${eur(n(l.qte||1)*n(l.prix))}</td></tr>${dvRemRows(l,eur)}`).join("")}
    ${dvGlob(d)?`<tr><td>${(d.lignes||[]).some(l=>n(l.rem)||n(l.remAuto))?"Remise sur l'ensemble":"Remise"}</td><td></td><td></td><td class="r num">− ${eur(dvGlob(d))}</td></tr>`:""}${n(d.port)?`<tr><td>Livraison</td><td></td><td></td><td class="r num">${eur(n(d.port))}</td></tr>`:""}</tbody>
    <tfoot><tr><td colspan="3" class="r"><b>Total${s.tva==="Oui"?" TTC":""}</b></td><td class="r num"><b>${eur(tot)}</b></td></tr>${n(d.acompte)?`<tr><td colspan="3" class="r">Acompte à la commande</td><td class="r num">${eur(n(d.acompte))}</td></tr>`:""}</tfoot></table>
   <footer class="inv-f">${d.delai?`<p>Délai : ${esc(d.delai)}</p>`:""}${d.conditions?`<p>${esc(d.conditions)}</p>`:""}${tvaLine?`<p>${tvaLine}</p>`:""}<p class="inv-small">${MEDIATEUR}</p><p class="inv-small">Devis gratuit. Bon pour accord : acceptation en ligne ou signature précédée de la mention « Bon pour accord ».</p></footer>
  </article>`;
}
const RAISONS_REFUS=[["stock","cette création n'est malheureusement plus disponible"],["prix","le prix de cette création a évolué"],["delai","le délai souhaité n'est plus réalisable"],["autre",""]];
function dvRefusTexte(d,k,libre){const r=k==="autre"?String(libre||"").trim():(RAISONS_REFUS.find(x=>x[0]===k)||["",""])[1];
  return`Bonjour ${salut(d.client)},\n\nNous vous remercions sincèrement de l'intérêt que vous portez à nos créations.\n\nNous ne sommes malheureusement pas en mesure de renouveler votre devis ${d.numero}${r?" : "+r.replace(/\.$/,""):""}.\n\nNous serions ravis d'imaginer avec vous une nouvelle création qui vous ressemble : il vous suffit de nous répondre, nous reviendrons vers vous avec plaisir.\n\nAvec toute notre attention,\nLa Maison EUGCEO`}
function dvRefusBox(d){return`<div class="list" style="padding:12px;gap:10px;display:flex;flex-direction:column" id="dvRefusBox"><b>Refuser le renouvellement</b>
  <select id="dvRefusK">${RAISONS_REFUS.map(([k,l])=>`<option value="${k}">${k==="autre"?"Autre raison…":esc(l.charAt(0).toUpperCase()+l.slice(1))}</option>`).join("")}</select>
  <input id="dvRefusLibre" placeholder="Votre raison (ex. la cliente souhaite une autre couleur)" hidden>
  <span class="lbl">E-mail à la cliente${d.email?" ("+esc(d.email)+")":" (pas d'e-mail enregistré : le devis sera seulement clos)"}</span>
  <textarea id="dvRefusTxt" rows="9">${esc(dvRefusTexte(d,"stock"))}</textarea>
  <button class="btn" data-act="dv-renouv-send" data-id="${esc(d.id)}">${d.email?"Envoyer et clore":"Clore le devis"}</button></div>`}
async function dvRefusEnvoyer(id,b){const d=S.devis.find(x=>x.id===id);if(!d)return;const k=$("#dvRefusK").value;const raison=k==="autre"?$("#dvRefusLibre").value.trim():(RAISONS_REFUS.find(x=>x[0]===k)||["",""])[1];
  b.disabled=true;try{if(d.email)await sendMail({to:d.email,subject:"EUGCEO · Votre devis "+d.numero,text:$("#dvRefusTxt").value});
    S.dvRefus=null;await devisSupprimer(id,true);toast(d.email?"Réponse envoyée à "+d.email+" · devis supprimé":"Devis supprimé");render()}
  catch(e){b.disabled=false;toast(e&&e.code==="non_configure"?"L'envoi d'e-mails n'est pas configuré":"L'envoi a échoué. Réessayez.")}}
async function devisEnvoyer(id){
  const d=S.devis.find(x=>x.id===id);if(!d)return;
  if(!["Envoyé","En attente"].includes(d.statut)||!d.limite||devisClos(d)){const now=new Date();const up={statut:d.statut==="En attente"&&!devisClos(d)?"En attente":"Envoyé",envoyeLe:now.toISOString(),limite:new Date(now.getTime()+48*3600e3).toISOString()};
    try{await db.collection("devis").doc(id).update(up);Object.assign(d,up)}catch(e){toast(dbErr(e));return}}
  const url=devisLien(d);const prenom=salut(d.client);
  const mailTxt=`Bonjour ${prenom},\n\nNous avons le plaisir de vous adresser votre devis ${d.numero}, d'un montant de ${eur(devisTotal(d))}.\n\nVous pouvez le découvrir en toute tranquillité, puis l'accepter, prendre 48 heures de réflexion ou nous faire part de vos remarques, directement en ligne. Cette proposition, et les créations qu'elle contient, vous sont réservées jusqu'au ${dhTxt(d.limite)}.\n\n[[Découvrir votre devis|${url}]]\n\nNous restons à votre entière disposition pour toute question.\n\nAvec toute notre attention,\nLa Maison EUGCEO`;
  const txt=mailTxt.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,"$2");
  const canMail=!!d.email;
  S.dvShare={id,html:`<div class="list" style="padding:12px;gap:10px;display:flex;flex-direction:column"><b>Envoyer le lien à ${esc(d.client)}</b>
    ${navigator.share?`<button class="btn" data-act="dv-share">Partager (WhatsApp, SMS…)</button>`:""}
    ${canMail?`<button class="btn ghost" data-act="dv-mail" data-id="${esc(id)}">Envoyer par e-mail</button>`:""}
    ${d.telephone?`<a class="btn ghost" href="https://wa.me/${esc(waNum(d.telephone))}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn ghost" href="sms:${esc(d.telephone.replace(/\s/g,""))}?&body=${encodeURIComponent(txt)}">SMS</a>`:""}
    <button class="linkbtn" data-act="dv-copy">Copier le lien</button>
    <span class="hint" style="overflow-wrap:anywhere">${esc(url)}</span></div>`};
  window.__dvShare={title:"Devis EUGCEO "+d.numero,text:txt,url,mail:mailTxt};
  render();
}
/* « Bonjour Prénom NOM » : nom complet ; si le nom de famille est écrit en premier en capitales (« PAPOE Elsie »), on le remet après le prénom */
function salut(x){const w=String(x||"").replace(/^\s*\[test\]\s*/i,"").trim().split(/\s+/).filter(Boolean);if(w.length<2)return w.join(" ");
  const maj=t=>t.length>1&&t===t.toUpperCase()&&/[A-ZÀ-Ý]/.test(t);let i=0;while(i<w.length-1&&maj(w[i]))i++;return i>0&&i<w.length&&!maj(w[i])?[...w.slice(i),...w.slice(0,i)].join(" "):w.join(" ")}
function waNum(t){let x=String(t).replace(/[^\d+]/g,"");if(x.startsWith("+"))return x.slice(1);if(x.startsWith("00"))return x.slice(2);if(x.startsWith("0"))return"33"+x.slice(1);return x}
/* un devis annulé ou refusé ne sert plus : il est supprimé (on libère d'abord le stock réservé) */
/* un devis lié à une vente ne se supprime pas, sauf un devis test, ou si sa vente a été supprimée */
function devisLibre(d){return!d.venteId||estTest(d.client)||!S.ventes.some(v=>v.id===d.venteId)}
async function devisSupprimer(id,silence){const d=(S.devis||[]).find(x=>x.id===id);if(!d||!devisLibre(d))return;
  try{await db.collection("devis").doc(id).update({statut:"Annulé",modifieLe:new Date().toISOString()});await db.collection("devis").doc(id).delete();
    S.devis=S.devis.filter(x=>x.id!==id);if(S.page==="devisv"&&S.pageId===id){S.page="devis";S.pageId=null}if(!silence)toast("Devis supprimé");render()}catch(e){if(!silence)toast(dbErr(e))}}
/* au chargement : refusés ou annulés → supprimés ; clos sans réponse depuis plus de 30 jours → supprimés */
let DV_PURGE=0;
function devisPurge(){if(!(db&&canWrite)||Date.now()-DV_PURGE<60000)return;DV_PURGE=Date.now();
  for(const d of [...(S.devis||[])]){if(d.venteId)continue;const lim=Date.parse(d.limite||"");
    if(["Refusé","Annulé"].includes(d.statut)||(devisExpire(d)&&!devisRenouv(d)&&lim&&Date.now()-lim>30*864e5)||(d.renouvReponse==="refusé"))devisSupprimer(d.id,true)}}
async function devisStatut(id,st){if(st==="Refusé"||st==="Annulé")return devisSupprimer(id);try{const d=(S.devis||[]).find(x=>x.id===id)||{};await db.collection("devis").doc(id).update({statut:st,modifieLe:new Date().toISOString(),...(d.statut==="Accepté"&&st==="Envoyé"?{accepteLe:null,acceptePar:null}:{})});toast("Devis : "+st.toLowerCase())}catch(e){toast(dbErr(e))}}

/* ---------- e-mails (réponses, devis) ---------- */
async function sendMail(o){
  const{data,error}=await sb.functions.invoke("envoyer-email",{body:o});
  if(error){let msg="";try{msg=(await error.context.json()).error||""}catch(_){}throw{code:msg||"envoi"}}
  if(data&&data.error)throw{code:data.error};return data;
}
function mailtoUrl(to,subject,body){return"mailto:"+encodeURIComponent(to)+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body)}
function openReply(id){
  const dm=(S.demandes||[]).find(x=>x.id===id);if(!dm)return;
  current={col:"reply",id,orig:dm};const prenom=salut(dm.nom);
  const sujet=dm.type==="commande"?"Votre demande pour "+(dm.produit||"une création EUGCEO"):dm.type==="rdv"?"Votre demande de rendez-vous":dm.type==="retractation"?"Votre demande de rétractation":"Votre message à EUGCEO";
  const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>Répondre</h2><button class="linkbtn" data-act="rp-send">Envoyer</button></div></div>
  <div class="wrap"><form class="f" id="rpForm" novalidate>
   <p class="note">À : <b>${esc(dm.nom)}</b> · ${esc(dm.email||"pas d'e-mail")}</p>
   ${dm.message?`<p class="note" style="white-space:pre-wrap;border-left:2px solid var(--line);padding-left:10px">${esc(dm.message)}</p>`:""}
   ${F("rp_sujet","Objet",`<input id="rp_sujet" value="${esc("EUGCEO · "+sujet)}">`)}
   ${F("rp_texte","Message",`<textarea id="rp_texte" rows="10">${esc(`Bonjour ${prenom},\n\nMerci pour votre message.\n\n\n\nÀ très vite,\nEUGCEO`)}</textarea>`)}
   <p class="err" id="formErr" hidden></p>
   <button class="btn" type="submit">Envoyer</button>
   ${dm.telephone?`<a class="btn ghost" href="https://wa.me/${esc(waNum(dm.telephone))}" target="_blank" rel="noopener">Répondre sur WhatsApp</a>`:""}
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;
}
async function sendReply(){
  const dm=current.orig;const sujet=$("#rp_sujet").value.trim();const texte=$("#rp_texte").value.trim();const eb=$("#formErr");
  if(!dm.email){eb.textContent="Cette cliente n'a pas laissé d'e-mail : réponds-lui par téléphone ou WhatsApp.";eb.hidden=false;return}
  if(texte.length<5){eb.textContent="Écris ton message.";eb.hidden=false;return}
  const btns=document.querySelectorAll('[data-act="rp-send"],#rpForm .btn[type=submit]');btns.forEach(b=>b.disabled=true);
  try{await sendMail({to:dm.email,subject:sujet,text:texte,demandeId:dm.id});
    const msgs=[...(dm.messages||[]),{le:new Date().toISOString(),par:myId,sujet,texte}];
    await db.collection("demandes").doc(dm.id).update({messages:msgs,statut:"Traitée",traiteLe:new Date().toISOString()});
    closeSheet(true);toast("Réponse envoyée")}
  catch(e){btns.forEach(b=>b.disabled=false);
    if(e&&e.code==="non_configure"){eb.innerHTML=`L'envoi depuis l'app n'est pas encore activé. <a href="${esc(mailtoUrl(dm.email,sujet,texte))}">Ouvrir ma messagerie avec ce message</a>`;eb.hidden=false}
    else{eb.textContent="L'envoi a échoué ("+esc(e&&e.code||"erreur")+"). Réessaie.";eb.hidden=false}}
}
async function devisMail(id){
  const d=S.devis.find(x=>x.id===id);if(!d||!S.dvShare)return;
  const sujet="EUGCEO · Votre devis "+d.numero;
  try{await sendMail({to:d.email,subject:sujet,text:window.__dvShare.mail||window.__dvShare.text,devisId:id});await db.collection("devis").doc(id).update({mailLe:new Date().toISOString()});toast("Devis envoyé par e-mail")}
  catch(e){if(e&&e.code==="non_configure")location.href=mailtoUrl(d.email,sujet,window.__dvShare.text);else toast("L'envoi a échoué. Réessaie.")}
}

/* ---------- transformer une pièce ---------- */
const TRANSFO_OUT="Transformation (sortie)",TRANSFO_IN="Transformation (entrée)";
function openTransfo(id){
  const p=prod(id);if(!p)return;const q=stockQty(p);
  if(!(q>0)){toast("Plus aucune pièce en stock pour cette fiche.");return}
  current={col:"transfo",id,orig:p};
  const L2=refModeles().map(m=>m.nom),colors=refCouleurs().map(c=>c.nom);
  const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="tf-back" data-id="${esc(id)}">‹ Retour</button><h2>Transformer une pièce</h2><button class="linkbtn" data-act="tf-save">Valider</button></div></div>
  <div class="wrap"><form class="f" id="tfForm" novalidate>
   <p class="note">Une pièce de <b>${esc(p.code)}</b> (${q} en stock) devient une nouvelle référence. Les autres pièces ne changent pas. La pièce garde son coût d'achat (${eur(r2(coutMoyen(p)))}).</p>
   <p class="note">Change seulement ce qui est différent après la transformation.</p>
   ${F("modele","Modèle",inp("modele",p.modele,'list="dlMod2" autocomplete="off"'))}<datalist id="dlMod2">${L2.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
   ${F("construction","Construction",sel("construction",L.constructions,p.construction,"—"))}
   <div class="two">${F("laceTaille","Taille de lace",sel("laceTaille",L.laceTailles,p.laceTaille,"Pas de lace"))}${F("laceQualite","Qualité de lace",sel("laceQualite",L.laceQualites,p.laceQualite,"—"))}</div>
   <div class="two">${F("longueur","Longueur (pouces)",inp("longueur",p.longueur,'inputmode="numeric"'))}${F("densite","Densité (%)",money("densite",p.densite?(n(p.densite)<10?n(p.densite)*100:n(p.densite)):""))}</div>
   ${F("cheveux","Qualité de cheveux",sel("cheveux",L.cheveux,p.cheveux,"—"))}
   ${F("couleur","Couleur",inp("couleur",p.couleur,'list="dlCol2" autocomplete="off"'),"Si la couleur n'existe pas, ajoute-la d'abord dans le Référentiel pour avoir un code propre.")}<datalist id="dlCol2">${colors.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
   ${F("tf_travaux","Ce qui a été fait",`<textarea id="tf_travaux" rows="2" placeholder="ex. coupe 12″ → 10″, coloration rouge et noir"></textarea>`)}
   ${F("tf_date","Date",`<input id="tf_date" type="date" value="${today()}">`)}
   <div class="preview" id="pvTf"></div>
   <p class="err" id="formErr" hidden></p>
   <button class="btn" type="submit">Valider la transformation</button>
   <p class="note">Le temps de travail et les produits utilisés se comptent au moment de la vente, dans la fiche de création, comme d'habitude.</p>
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;tfPreview();
}
function tfData(){
  const p=current.orig;const d={};
  for(const k of["modele","construction","laceTaille","laceQualite","longueur","densite","cheveux","couleur"]){const e=$("#tfForm #"+k);d[k]=e?e.value.trim():p[k]}
  d.densite=d.densite===""?"":n(d.densite);if(n(d.densite)>=10)d.densite=n(d.densite)/100;
  return d;
}
function tfPreview(){const b=$("#pvTf");if(!b||!current||current.col!=="transfo")return;const d=tfData();const base=baseCode({...current.orig,...d,type:"Marchandise"});
  const ex=S.produits.find(x=>x.id!==current.id&&x.code===base);
  b.innerHTML=base===current.orig.code?`<span class="err">Rien n'a changé : modifie au moins une caractéristique.</span>`:`<span>Nouvelle référence</span><span class="code">${esc(base)}</span><span>${esc(designation({...current.orig,...d}))}</span>${ex?`<span>Cette référence existe déjà${ex.statut==="Archivé"?" (archivée, elle sera réactivée)":""} : la pièce y sera ajoutée.</span>`:""}`}
async function saveTransfo(){
  const p=current.orig;const d=tfData();const eb=$("#formErr");
  const date=$("#tf_date").value||today();const trav=$("#tf_travaux").value.trim();
  const nouv={...p,...d,type:"Marchandise"};const base=baseCode(nouv);
  if(!d.modele){eb.textContent="Il manque le modèle.";eb.hidden=false;return}
  if(base===p.code){eb.textContent="Rien n'a changé : modifie au moins une caractéristique.";eb.hidden=false;return}
  if(!(stockQty(p)>0)){eb.textContent="Plus aucune pièce en stock pour cette fiche.";eb.hidden=false;return}
  const btns=document.querySelectorAll('[data-act="tf-save"],#tfForm .btn[type=submit]');btns.forEach(b=>b.disabled=true);
  const now=new Date().toISOString();const cout=r2(coutMoyen(p));
  try{
    let target=S.produits.find(x=>x.id!==p.id&&x.code===base);let tid;
    if(target){tid=target.id;if(target.statut==="Archivé")await db.collection("produits").doc(tid).update({statut:"Actif",modifieLe:now})}
    else{
      const body={modele:d.modele,construction:d.construction,laceTaille:d.laceTaille,laceQualite:d.laceQualite,longueur:d.longueur,densite:d.densite,cheveux:d.cheveux,couleur:d.couleur,
        type:"Marchandise",prixAchat:cout,seuil:0,stockDepart:0,statut:"Actif",code:"",origine:{produitId:p.id,code:p.code,date,travaux:trav},creeLe:now,modifieLe:now,excel:"nouveau"};
      if(myId)body.par=myId;body.code=codeFor(body,null,"");
      const ref=db.collection("produits").doc();await ref.set(body);tid=ref.id;S.produits.push({id:tid,...body});target={id:tid,...body};
    }
    const lien=crypto.randomUUID();
    await db.collection("mouvements").doc().set({date,produitId:p.id,motif:TRANSFO_OUT,quantite:1,commentaire:"Transformée en "+target.code+(trav?" : "+trav:""),lienTransfo:lien,versProduitId:tid,creeLe:now,modifieLe:now,par:myId||"",excel:"nouveau"});
    await db.collection("mouvements").doc().set({date,produitId:tid,motif:TRANSFO_IN,quantite:1,commentaire:"Issue de "+p.code+(trav?" : "+trav:""),lienTransfo:lien,deProduitId:p.id,coutUnitaire:cout,creeLe:now,modifieLe:now,par:myId||"",excel:"nouveau"});
    closeSheet(true);toast("Pièce transformée : "+target.code);openForm("produits",tid);
  }catch(e){btns.forEach(b=>b.disabled=false);eb.textContent=dbErr(e);eb.hidden=false}
}
function transfoBloc(p){
  const outs=S.mouvements.filter(m=>m.produitId===p.id&&(m.motif===TRANSFO_OUT||m.motif===TRANSFO_IN));
  const orig=p.origine&&p.origine.produitId?prod(p.origine.produitId):null;
  const lines=[];
  if(p.origine&&p.origine.code)lines.push(`<span>Issue de <button type="button" class="linkbtn" data-act="edit" data-col="produits" data-id="${esc(p.origine.produitId)}">${esc(p.origine.code)}</button> le ${dfr(p.origine.date)}${p.origine.travaux?" · "+esc(p.origine.travaux):""}</span>`);
  for(const m of outs.filter(m=>m.motif===TRANSFO_OUT)){const t=prod(m.versProduitId);lines.push(`<span>${dfr(m.date)} : 1 pièce transformée en ${t?`<button type="button" class="linkbtn" data-act="edit" data-col="produits" data-id="${esc(t.id)}">${esc(t.code)}</button>`:"une autre référence"}</span>`)}
  for(const m of outs.filter(m=>m.motif===TRANSFO_IN&&!(p.origine&&p.origine.produitId===m.deProduitId))){const t=prod(m.deProduitId);lines.push(`<span>${dfr(m.date)} : 1 pièce reçue de ${t?`<button type="button" class="linkbtn" data-act="edit" data-col="produits" data-id="${esc(t.id)}">${esc(t.code)}</button>`:"une autre référence"}</span>`)}
  const can=db&&canWrite&&!isPrestation(p)&&p.statut!=="Archivé"&&stockQty(p)>0;
  if(!lines.length&&!can)return"";
  return`<fieldset><legend>Transformations</legend>${lines.join("")||`<p class="note">Aucune transformation.</p>`}
   ${can?`<button type="button" class="btn ghost" data-act="tf-open" data-id="${esc(p.id)}">Transformer une pièce</button><span class="hint">Coupe, couleur, modèle… : une pièce passe dans une nouvelle référence, avec son coût d'achat. Les autres pièces ne changent pas.</span>`:""}</fieldset>`;
}


/* ---------- lien de paiement du solde (Stripe) ---------- */
const BOUTON_LIGNE="[ Bouton : Régler le solde ]";
/* ce que la cliente reçoit : une prestation (pose, coloration…), une création à retirer, ou une création à expédier */
function venteGenre(v){const p=prod(v.produitId);const objet=(!!v.produitId&&!(p&&isPrestation(p)))||(Array.isArray(v.articles)&&v.articles.length>0);
  return!objet?"prestation":/retrait/i.test((v.adresse||"")+" "+(v.etape||""))?"retrait":"envoi"}
function lienValidite(e){const t=Date.parse(e||"");if(!t)return"";const h=Math.round((t-Date.now())/3600e3);if(h<1)return"";
  return h<=48?`Le lien est valable ${h} heure${h>1?"s":""}.`:`Le lien est valable jusqu'au ${new Date(t).toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}.`}
function slTexte(v,k){const pr=salut(v.client),r=eur(factAPayer(v)),g=venteGenre(v),exp=g==="envoi";
  if(k!=="rappel"&&g==="prestation")return`Bonjour ${pr},\n\nNous vous remercions de votre confiance. Voici le lien pour régler le solde de votre prestation${v.numero?" (facture "+v.numero+")":""}, d'un montant de ${r}.\n\n${BOUTON_LIGNE}\n\nNous restons à votre entière disposition pour toute question.\n\nAvec toute notre attention,\nLa Maison EUGCEO`;
  return k==="rappel"?`Bonjour ${pr},\n\nNous nous permettons de revenir vers vous au sujet de votre commande${v.numero?" "+v.numero:""}. Le solde de ${r} reste à régler.\n\nVous pouvez le faire dès à présent, en toute simplicité :\n\n${BOUTON_LIGNE}\n\nSi votre règlement a croisé ce message, nous vous prions de ne pas en tenir compte.\n\nAvec toute notre attention,\nLa Maison EUGCEO`
   :`Bonjour ${pr},\n\nNous avons le plaisir de vous annoncer que votre création est prête.\n\nAfin que nous puissions ${exp?"organiser son expédition":"finaliser votre commande"}, nous vous remercions de bien vouloir régler le solde de ${r} sous 48 heures.\n\n${BOUTON_LIGNE}\n\nNous restons à votre entière disposition pour toute question.\n\nAvec toute notre attention,\nLa Maison EUGCEO`}
async function slAsk(b){const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;const box=$("#slBox-"+v.id)||$("#soldeBox");if(!box)return;const k=b.dataset.k;
  if(!v.email){box.innerHTML=`<p class="err">Ajoutez l'e-mail de la cliente dans la vente pour lui écrire.</p>`;return}
  box.innerHTML=`<div class="list" style="padding:12px;gap:10px;display:flex;flex-direction:column"><b>${k==="rappel"?"Rappel de paiement":"Demander le solde"} · à ${esc(v.email)}</b>
   <input id="slSujet" value="${esc(k==="rappel"?"EUGCEO · Le solde de votre commande":venteGenre(v)==="prestation"?"EUGCEO · Le solde de votre prestation":"EUGCEO · Votre création est prête")}">
   <textarea id="slTxt" rows="12">${esc(slTexte(v,k))}</textarea><span class="hint">La ligne « ${BOUTON_LIGNE} » devient un bouton « Régler le solde » dans l'e-mail : le lien n'apparaît pas en entier. Rien ne part tant que vous n'appuyez pas sur Envoyer.</span>
   <div style="display:flex;gap:10px"><button type="button" class="btn" data-act="sl-send" data-k="${k}" data-id="${esc(v.id)}">Envoyer</button><button type="button" class="linkbtn" data-act="sl-cancel" data-id="${esc(v.id)}">Annuler</button></div></div>`}
async function slSend(b){const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;b.disabled=true;b.textContent="Envoi…";
  try{const t=await assurerJeton(v);if(!t)throw{code:"jeton"};let txt=$("#slTxt").value;const btn=`[[Régler le solde|${PAY_SITE+t}]]`;txt=txt.includes(BOUTON_LIGNE)?txt.replace(BOUTON_LIGNE,btn):txt+"\n\n"+btn;
    await sendMail({to:v.email,subject:$("#slSujet").value.trim()||"EUGCEO · Le solde de votre commande",text:txt});
    await db.collection("ventes").doc(v.id).update(b.dataset.k==="rappel"?{rappelLe:new Date().toISOString()}:{soldeDemandeLe:new Date().toISOString()});
    const box=$("#slBox-"+v.id)||$("#soldeBox");if(box)box.innerHTML=`<p class="note">E-mail envoyé à ${esc(v.email)}. Dès que la cliente aura payé, la vente passera toute seule en « Payée ».</p>`}
  catch(e){b.disabled=false;b.textContent="Envoyer";toast(e&&e.code==="non_configure"?"L'envoi d'e-mails n'est pas configuré":e&&e.code==="jeton"?"Le lien de paiement n'a pas pu être préparé.":"L'envoi a échoué. Réessayez.")}}
function slAskHtml(v){return`${db&&canWrite&&factAPayer(v)>0?`<div class="slask" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button type="button" class="btn ghost" data-act="sl-ask" data-k="ask" data-id="${esc(v.id)}">Demander le solde (${eur(factAPayer(v))})</button><button type="button" class="linkbtn" data-act="sl-ask" data-k="rappel" data-id="${esc(v.id)}">Rappel de paiement</button>${v.soldeDemandeLe?`<span class="hint">Demandé le ${dfr(String(v.soldeDemandeLe).slice(0,10))}${v.rappelLe?" · rappel le "+dfr(String(v.rappelLe).slice(0,10)):""}</span>`:""}</div><div id="slBox-${esc(v.id)}"></div>`:""}`}
/* message court pour WhatsApp ou SMS (les *astérisques* mettent en gras dans WhatsApp) */
function lienTexte(v,liv,url){const pr=salut(v.client),m="*"+eur(factAPayer(v))+"*",g=venteGenre(v),av=v.avanceType&&v.avanceType!=="Aucune"&&n(v.avanceMontant)>0;
  const intro=liv?`Comme convenu, voici le règlement des frais de livraison : ${m}. Nous expédions votre création dès le paiement reçu.`
    :g==="prestation"?`Merci pour votre confiance. Le ${av?"solde":"montant"} de votre prestation est de ${m}.`
    :`Votre création est prête ! Le solde à régler avant ${g==="retrait"?"le retrait":"l'expédition"} est de ${m}.`;
  return`*EUGCEO · La Maison*\n\nBonjour ${pr},\n${intro}\n\nPour le régler en toute sécurité :\n${url}\n\nÀ très vite,\nLa Maison EUGCEO`}
async function lienSolde(b){
  const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;b.disabled=true;const box=$("#"+(b.dataset.box||"soldeBox"));box.innerHTML=`<p class="note">Création du lien…</p>`;
  try{
    const t=await assurerJeton(v);b.disabled=false;
    if(!t){box.innerHTML=`<p class="err">${factAPayer(v)>0?"Le lien n'a pas pu être préparé. Réessayez.":"Il n'y a plus rien à payer sur cette vente."}</p>`;return}
    /* lien vers la page de paiement EUGCEO (aperçu avec le logo, ne périme pas) ; le paiement Qonto n'est créé qu'au clic sur « Payer » */
    const d={url:PAY_SITE+t,montant:factAPayer(v)};const txt=lienTexte(v,!!b.dataset.liv,d.url);
    window.__slShare={title:"Solde EUGCEO",text:txt,url:d.url};
    box.innerHTML=`<div class="list" style="padding:12px;gap:10px;display:flex;flex-direction:column"><b>Lien prêt (${eur(d.montant)})</b><span class="hint">Lien vers votre page eugceo.fr : la cliente y voit la facture et paie par carte ou par virement. Il reste valable tant que la facture n'est pas réglée.</span>
      ${navigator.share?`<button type="button" class="btn" data-act="sl-share">Partager (WhatsApp, SMS…)</button>`:""}
      ${v.email?`<a class="btn ghost" href="${esc(mailtoUrl(v.email,venteGenre(v)==="prestation"?"EUGCEO · Solde de votre prestation":"EUGCEO · Solde de votre commande",txt.replace(/\*/g,"")))}">Envoyer par e-mail</a>`:""}
      ${v.telephone?`<a class="btn ghost" href="https://wa.me/${esc(waNum(v.telephone))}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">WhatsApp</a>`:""}
      <button type="button" class="linkbtn" data-act="sl-copy">Copier le lien</button><span class="hint" style="overflow-wrap:anywhere">${esc(d.url)}</span>
      <span class="hint">Quand la cliente aura payé, la vente passera toute seule en « Payée ».</span></div>`;
  }catch(_){b.disabled=false;box.innerHTML=`<p class="err">Le lien n'a pas pu être créé. Réessaie.</p>`}
}


/* résumé automatique des lignes d'un devis, pour la liste : « Pixie Curly 18″ ×2, 20″ · Coloration » ou « Straight 22″ + 3 autres » */
function devisResume(d){const L=(d.lignes||[]).filter(l=>(l.libelle||"").trim());if(!L.length)return"";
  const court=l=>{const p=l.produitId&&prod(l.produitId);let t=(l.libelle||"").split(" · ")[0].trim();if(p&&!isPrestation(p)&&p.modele&&p.longueur)t=p.modele+" "+p.longueur+"″";return t+(n(l.qte)>1?" ×"+n(l.qte):"")};
  const parts=[];for(const l of L){const t=court(l);const m=t.match(/^(.*?) (\d+″.*)$/);const prev=parts[parts.length-1];
    if(m&&prev&&prev.mod===m[1])prev.txt+=", "+m[2];else parts.push({mod:m?m[1]:null,txt:t})}
  const r=parts.map(x=>x.txt).join(" · ");if(r.length<=60)return r;
  const t0=parts[0].txt.length>40?parts[0].txt.slice(0,38)+"…":parts[0].txt;const k=L.length-1;return k>0?t0+" + "+k+" autre"+(k>1?"s":""):t0}

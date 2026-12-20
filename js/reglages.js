"use strict";
/* ---------- Réglages (roue dentée) ---------- */
function pReglages(){
  const R=(attrs,t,sub,badge)=>`<button class="row" ${attrs}><span class="t">${t}${badge?` <span class="chip warn">${badge}</span>`:""}</span><span class="v">›</span><span class="s">${sub}</span></button>`;
  const nDem=(S.demandes||[]).filter(d=>d.type!=="liste"&&!NOTIF_T.includes(d.type)&&!(d.type==="rdv"&&d.date)&&(d.statut||"Nouvelle")==="Nouvelle").length;
  return`${pageHead("Réglages","Ce qu'on règle rarement. Le quotidien est dans les autres rubriques.")}<div class="rgcols">
  <section class="rgs"><h2 class="ah2">Aide</h2><div class="list">
    ${R('data-act="page" data-p="aide"',"Comment faire","Vendre, devis, encaisser, expédier, stock, argent…")}
  </div></section>
  <section class="rgs"><h2 class="ah2">Prix</h2><div class="list">
    ${R('data-act="reglages"',"Réglages des prix","Marges, transport, grille, options")}
    ${R('data-act="page" data-p="referentiel"',"Référentiel","Couleurs, modèles et autres listes")}
  </div></section>
  <section class="rgs"><h2 class="ah2">Site eugceo.fr</h2><div class="list">
    ${R('data-act="page" data-p="site"',"Le site","Textes, photos, créations en ligne")}
    ${R('data-act="page" data-p="rdvreglages"',"Rendez-vous en ligne","Jours, heures, prestations, déplacement")}
  </div></section>
  <section class="rgs"><h2 class="ah2">Société</h2><div class="list">
    ${R('data-act="page" data-p="societe"',"Société","SIREN, adresse, mentions des factures")}
    ${R('data-act="page" data-p="controles"',"Vérifications","Ce qui manque ou paraît anormal")}
  </div></section>
  <section class="rgs"><h2 class="ah2">Accès et données</h2><div class="list">
    ${R('data-act="page" data-p="services"',"Services et raccourcis","Qonto, Stripe, Supabase, GitHub, e-mails, domaine…")}
    ${R('data-act="page" data-p="securite"',"Sécurité","Code, Face ID / empreinte, ce qui est protégé")}
    ${R('data-act="sauvegarde-mail"',"Envoyer une sauvegarde maintenant","Automatique le 1er de chaque mois sur contact@eugceo.fr"+(S.reglages&&S.reglagesSauvegarde?"":""))}
    ${R('data-act="logout"',"Se déconnecter",esc(myId||""))}
  </div></section></div>`}

/* ---------- espace protégé (code à 6 chiffres + Face ID / empreinte, se referme après 30 min sans utilisation) ---------- */
const COFFRE={jusqua:0,charge:false,code:null,cles:0,bloque:null,appareils:[],err:"",busy:false,opts:null,optsLe:0,proposer:false,modal:null,infos:null,infosLe:0};
const SENS_PAGES=new Set(["compta","banque","stripe","tresorerie","resultat","bilan","tva","dettes","caisse","reglages","societe","referentiel","prix","site","rdvreglages","controles","justificatifs","services","securite"]);
const SENS_ACTS=new Set(["lot-defaire","export","export-xlsx","del","reglages","sauvegarde-mail","compta-dl"]);
const WA=!!(window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.get);
function ouvert(){return COFFRE.jusqua>Date.now()}
function sensible(){return S.page?SENS_PAGES.has(S.page):S.tab==="frais"}
async function coffre(action,body){
  try{const{data,error}=await sb.functions.invoke("coffre",{body:{action,...(body||{})}});
    if(error){let j=null;try{j=await error.context.json()}catch(_){}return j||{error:"reseau"}}return data||{}}
  catch(e){return{error:"reseau"}}}
async function coffreEtat(){if(!coffreEtat.fait){coffreEtat.fait=true;let o=null;try{o=sessionStorage.getItem("eug_ouvert")}catch(_){}if(!o)await coffre("verrouiller")}const r=await coffre("etat");if(!r.error){COFFRE.code=!!r.code;COFFRE.cles=r.cles||0;COFFRE.bloque=r.bloque?Date.parse(r.bloque):null;COFFRE.jusqua=r.jusqua?Date.parse(r.jusqua):0;COFFRE.appareils=r.appareils||[]}COFFRE.charge=true;render();lkPrep()}
const b2u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const u2b=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((s.length+3)%4)),c=>c.charCodeAt(0));
/* les options sont préparées à l'avance : Safari exige que Face ID parte directement du toucher */
async function lkPrep(){if(!WA||ouvert()||!COFFRE.cles||COFFRE.busy)return;if(COFFRE.opts&&Date.now()-COFFRE.optsLe<240000)return;
  const r=await coffre("cle-options");if(r.options){COFFRE.opts=r.options;COFFRE.optsLe=Date.now()}}
async function lkOuvert(r,par){COFFRE.jusqua=Date.parse(r.jusqua);try{sessionStorage.setItem("eug_ouvert","1")}catch(_){}COFFRE.err="";COFFRE.opts=null;
  if(par==="code"&&WA&&!localStorage.getItem("eug_cle")&&!localStorage.getItem("eug_cle_non"))COFFRE.proposer=true;
  loaders.forEach(f=>f());coffreEtat();
  const m=COFFRE.modal;COFFRE.modal=null;lkModal();render();if(m&&m.isConnected)setTimeout(()=>m.click(),50)}
function lkErr(r){return{mauvais_code:`Code incorrect${r.restants?` · encore ${r.restants} essai${r.restants>1?"s":""}`:""}.`,bloque:"Trop d'essais. Réessayez dans 15 minutes.",code_faible:"Choisissez un code moins simple (pas 000000 ni 123456).",reseau:"Pas de connexion. Réessayez.",refuse:"Face ID / empreinte non reconnu.",defi:"Réessayez.",verrouille:"Déverrouillez d'abord."}[r.error]||"Ça n'a pas marché. Réessayez."}
async function lkCode(code,creer){if(COFFRE.busy)return;COFFRE.busy=true;COFFRE.err="";render();lkModal();
  const r=await coffre(creer?"creer-code":"code",{code});COFFRE.busy=false;
  if(r.ok){lkOuvert(r,"code");if(creer)toast("Code créé. Gardez-le pour vous.",4000);return}
  if(r.error==="bloque"&&r.bloque)COFFRE.bloque=Date.parse(r.bloque);
  COFFRE.err=lkErr(r);render();lkModal();const i=document.querySelector("#lkCode");if(i){i.value="";i.focus()}}
async function lkCle(){if(COFFRE.busy)return;let o=COFFRE.opts;
  if(!o){const r=await coffre("cle-options");if(!r.options){COFFRE.err="Face ID / empreinte pas encore activé ici. Utilisez le code.";render();lkModal();return}o=r.options}
  COFFRE.opts=null;COFFRE.busy=true;COFFRE.err="";
  try{const pk={...o,challenge:u2b(o.challenge),allowCredentials:(o.allowCredentials||[]).map(c=>({...c,id:u2b(c.id)}))};
    const c=await navigator.credentials.get({publicKey:pk});const p=c.response;
    const rep={id:c.id,rawId:b2u(c.rawId),type:c.type,response:{clientDataJSON:b2u(p.clientDataJSON),authenticatorData:b2u(p.authenticatorData),signature:b2u(p.signature),userHandle:p.userHandle?b2u(p.userHandle):undefined},clientExtensionResults:c.getClientExtensionResults?c.getClientExtensionResults():{},authenticatorAttachment:c.authenticatorAttachment||undefined};
    const r=await coffre("cle",{reponse:rep});COFFRE.busy=false;if(r.ok){localStorage.setItem("eug_cle","1");lkOuvert(r,"cle");return}COFFRE.err=lkErr(r)}
  catch(e){COFFRE.busy=false;COFFRE.err=e&&e.name==="NotAllowedError"?"Annulé. Réessayez ou utilisez le code.":"Face ID / empreinte indisponible sur cet appareil. Utilisez le code.";console.error(e)}
  render();lkModal();lkPrep()}
async function lkAjouterCle(){if(!WA){toast("Cet appareil ne propose pas Face ID / empreinte pour les sites.",5000);return}
  const r0=await coffre("cle-options-ajout");if(!r0.options){toast(lkErr(r0),5000);return}const o=r0.options;
  try{const pk={...o,challenge:u2b(o.challenge),user:{...o.user,id:u2b(o.user.id)},excludeCredentials:(o.excludeCredentials||[]).map(c=>({...c,id:u2b(c.id)}))};
    const c=await navigator.credentials.create({publicKey:pk});const p=c.response;
    const rep={id:c.id,rawId:b2u(c.rawId),type:c.type,response:{clientDataJSON:b2u(p.clientDataJSON),attestationObject:b2u(p.attestationObject),transports:p.getTransports?p.getTransports():[]},clientExtensionResults:c.getClientExtensionResults?c.getClientExtensionResults():{},authenticatorAttachment:c.authenticatorAttachment||undefined};
    const nom=/iPhone/.test(navigator.userAgent)?"iPhone":/iPad/.test(navigator.userAgent)?"iPad":/Android/.test(navigator.userAgent)?"Téléphone Android":/Mac/.test(navigator.userAgent)?"Mac":/Windows/.test(navigator.userAgent)?"PC Windows":"Appareil";
    const r=await coffre("cle-ajout",{reponse:rep,nom});
    if(r.ok){localStorage.setItem("eug_cle","1");COFFRE.proposer=false;toast("Face ID / empreinte activé sur cet appareil",4000);coffreEtat();return}
    toast(lkErr(r),5000)}
  catch(e){console.error(e);if(e&&e.name==="InvalidStateError"){localStorage.setItem("eug_cle","1");COFFRE.proposer=false;toast("Déjà activé sur cet appareil",4000);render();return}toast(e&&e.name==="NotAllowedError"?"Annulé.":"Face ID / empreinte n'a pas pu être activé ici.",5000)}}
function lockBox(titre){const bl=COFFRE.bloque&&COFFRE.bloque>Date.now();
  if(!COFFRE.charge)return`<div class="lkbox"><div class="lki">🔒</div><p class="note">Vérification…</p></div>`;
  const neuf=COFFRE.code===false;
  return`<div class="lkbox"><div class="lki">🔒</div><h1 class="pt">${neuf?"Créez votre code":"Espace protégé"}</h1>
  <p class="note">${neuf?"Ce code à 6 chiffres protège l'argent, la banque, les réglages, les exports et les suppressions. Il est différent de votre mot de passe.":titre==="Cette action"?"Cette action est protégée. Confirmez que c'est bien vous.":esc(titre||"Cette partie")+" contient des informations sensibles. Confirmez que c'est bien vous."}</p>
  ${!neuf&&COFFRE.cles&&WA?`<button type="button" class="btn lkfid" data-act="lk-cle"${COFFRE.busy?" disabled":""}>Face ID / empreinte</button><p class="lkou">ou avec le code</p>`:""}
  <form id="lkForm" class="lkf" autocomplete="off" data-neuf="${neuf?1:""}">
    <input id="lkCode" class="lkin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="Code à 6 chiffres" aria-label="Code à 6 chiffres" autocomplete="${neuf?"new-password":"current-password"}"${bl?" disabled":""}>
    ${neuf?`<input id="lkCode2" class="lkin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="Encore une fois" aria-label="Confirmer le code" autocomplete="new-password">`:""}
    <button class="btn" type="submit"${COFFRE.busy||bl?" disabled":""}>${COFFRE.busy?"Vérification…":neuf?"Créer le code":"Déverrouiller"}</button>
  </form>
  ${COFFRE.err?`<p class="lkerr">${esc(COFFRE.err)}</p>`:bl?`<p class="lkerr">Trop d'essais. Réessayez après ${new Date(COFFRE.bloque).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}.</p>`:""}
  <p class="note lkpied">Se referme tout seul après 30 minutes sans utilisation, ou à la fermeture de l'app.${neuf?"":" Code oublié : il peut être remis à zéro depuis Supabase."}</p></div>`}
function pVerrou(){const t={banque:"La banque",reglages:"Les réglages",services:"Les services",securite:"La sécurité",site:"Le site",prix:"Les prix",societe:"La fiche société"}[S.page]||(S.tab==="frais"?"L'argent":"Cette page");
  return`<div class="lkpage">${lockBox(t)}</div>`}
function lkModal(){let m=$("#lkModal");if(!COFFRE.modal){if(m)m.remove();return}
  if(!m){m=document.createElement("div");m.id="lkModal";m.className="lkmodal";document.body.append(m)}
  m.innerHTML=`<div class="lkmc">${lockBox("Cette action")}<button type="button" class="btn ghost small" data-act="lk-annuler">Annuler</button></div>`;
  const i=m.querySelector("#lkCode");if(i&&!COFFRE.busy)setTimeout(()=>i.focus(),30)}
function lkMaj(){const ch=$("#lkChip");if(ch){const o=ouvert();ch.hidden=!o;if(o)ch.textContent="🔓 Ouvert"}
  const bn=$("#lkBan");if(bn){const show=COFFRE.proposer&&ouvert()&&sensible();bn.hidden=!show;if(show&&!bn.innerHTML)bn.innerHTML=`<span>Déverrouiller plus vite la prochaine fois ?</span><button type="button" class="btn small" data-act="lk-ajout">Activer Face ID / empreinte</button><button type="button" class="btn ghost small" data-act="lk-plustard">Plus tard</button>`}}
/* fermeture après 30 minutes sans utilisation */
const LK_INACTIF=30*60e3;let lkActif=Date.now();
function lkVeille(){if(ouvert()&&Date.now()-lkActif>LK_INACTIF){lkFermer();toast("Espace protégé refermé après 30 minutes sans utilisation")}}
["pointerdown","keydown","touchstart","wheel"].forEach(ev=>document.addEventListener(ev,()=>{lkVeille();lkActif=Date.now()},{capture:true,passive:true}));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")lkVeille();else lkActif=Math.min(lkActif,Date.now())});
setInterval(lkVeille,30e3);
function lkFermer(){try{sessionStorage.removeItem("eug_ouvert")}catch(_){}COFFRE.jusqua=0;COFFRE.proposer=false;S.banque=[];S.banqueCfg=null;S.stripe=[];S.stripeCfg=null;COFFRE.infos=null;coffre("verrouiller");render();lkPrep()}
setInterval(()=>{if(COFFRE.jusqua&&!ouvert())lkFermer();else lkMaj()},15000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&COFFRE.jusqua&&!ouvert())lkFermer()});
/* les actions sensibles demandent le déverrouillage avant de partir */
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act;
  if(a==="lk-cle"){lkCle();return}
  if(a==="lk-annuler"){COFFRE.modal=null;COFFRE.err="";lkModal();return}
  if(a==="lk-fermer"){lkFermer();toast("Espace protégé verrouillé");return}
  if(a==="lk-ajout"){lkAjouterCle();return}
  if(a==="lk-plustard"){localStorage.setItem("eug_cle_non","1");COFFRE.proposer=false;lkMaj();return}
  if(a==="cle-retirer"){coffre("cle-supprimer",{id:b.dataset.id}).then(r=>{if(r.ok){toast("Appareil retiré");coffreEtat()}else toast(lkErr(r),4000)});return}
  if(a==="code-changer"){S.codeChg=true;render();return}
  /* facture payée : la modifier demande le code (une copie de l'ancienne version est gardée) */
  if(a==="edit"&&b.dataset.col==="ventes"&&db&&!ouvert()){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v&&v.statut==="Payée"&&v.numero){e.preventDefault();e.stopImmediatePropagation();COFFRE.modal=b;COFFRE.err="";lkModal();lkPrep();return}}
  if(!db||ouvert()||!SENS_ACTS.has(a))return;
  if(a==="del"&&!b.classList.contains("armed"))return;
  e.preventDefault();e.stopImmediatePropagation();COFFRE.modal=b;COFFRE.err="";lkModal();lkPrep()},true);
document.addEventListener("submit",e=>{const f=e.target;
  if(f.id==="lkForm"){e.preventDefault();e.stopImmediatePropagation();const c=(f.querySelector("#lkCode")||{}).value||"";
    if(!/^\d{6}$/.test(c)){COFFRE.err="Le code fait 6 chiffres.";render();lkModal();return}
    if(f.dataset.neuf){const c2=(f.querySelector("#lkCode2")||{}).value||"";if(c!==c2){COFFRE.err="Les deux codes ne sont pas identiques.";render();lkModal();return}}
    lkCode(c,!!f.dataset.neuf);return}
  if(f.id==="codeChgForm"){e.preventDefault();e.stopImmediatePropagation();const c=f.querySelector("#cc1").value,c2=f.querySelector("#cc2").value;
    if(!/^\d{6}$/.test(c)){toast("Le code fait 6 chiffres.",4000);return}if(c!==c2){toast("Les deux codes ne sont pas identiques.",4000);return}
    coffre("changer-code",{code:c}).then(r=>{if(r.ok){S.codeChg=false;COFFRE.jusqua=Date.parse(r.jusqua);toast("Nouveau code enregistré",4000);render()}else toast(lkErr(r),5000)})}},true);
document.addEventListener("input",e=>{const t=e.target;
  if(t.id==="lkCode"&&COFFRE.code&&/^\d{6}$/.test(t.value)){const f=t.form;if(f&&f.requestSubmit)f.requestSubmit()}});

/* ---------- page Sécurité ---------- */
function pSecurite(){const A=COFFRE.appareils||[];
  return`${pageHead("Sécurité","Ce qui protège l'argent, la banque, les réglages, les exports et les suppressions.")}<div class="rgcols">
  <section class="rgs"><h2 class="ah2">Déverrouillage</h2><div class="list">
    <div class="row"><span class="t">Code à 6 chiffres</span><span class="v"><span class="chip ok">actif</span></span><span class="s">Demandé pour ouvrir les parties protégées. Bloqué 15 minutes après 5 erreurs.</span></div>
    ${S.codeChg?`<form id="codeChgForm" class="lkf" style="padding:12px 0"><input id="cc1" class="lkin" type="password" inputmode="numeric" maxlength="6" placeholder="Nouveau code" autocomplete="new-password"><input id="cc2" class="lkin" type="password" inputmode="numeric" maxlength="6" placeholder="Encore une fois" autocomplete="new-password"><button class="btn small" type="submit">Enregistrer</button></form>`:`<button class="row" data-act="code-changer"><span class="t">Changer le code</span><span class="v">›</span><span class="s">Il faut être déverrouillé.</span></button>`}
    <button class="row" data-act="lk-fermer"><span class="t">Verrouiller maintenant</span><span class="v">›</span><span class="s">Sinon, tout se reverrouille quand vous fermez l'app.</span></button>
  </div></section>
  <section class="rgs"><h2 class="ah2">Face ID / empreinte</h2><div class="list">
    ${A.length?A.map(c=>`<div class="row"><span class="t">${esc(c.nom||"Appareil")}</span><span class="v"><button class="btn ghost small" data-act="cle-retirer" data-id="${esc(c.id)}">Retirer</button></span><span class="s">activé le ${esc(new Date(c.le).toLocaleDateString("fr-FR"))}</span></div>`).join(""):`<p class="note" style="padding:10px 0">Aucun appareil pour l'instant.</p>`}
    ${WA?`<button class="row" data-act="lk-ajout"><span class="t">Activer sur cet appareil</span><span class="v">›</span><span class="s">Votre visage ou votre doigt remplace le code. Le code reste valable en secours.</span></button>`:`<p class="note">Cet appareil ne propose pas Face ID / empreinte pour les sites.</p>`}
  </div></section>
  <section class="rgs"><h2 class="ah2">Ce qui est protégé</h2><ul class="lkliste">
    <li><b>Banque Qonto</b> : verrouillée aussi côté serveur. Sans déverrouillage, les opérations ne sont même pas envoyées à l'appareil.</li>
    <li><b>Argent et comptes</b>, trésorerie, résultat, TVA, ce que la société doit, caisse.</li>
    <li><b>Réglages</b> : prix, référentiel, site, rendez-vous en ligne, société, contrôles, justificatifs.</li>
    <li><b>Services et raccourcis</b> (Stripe, Supabase, GitHub…).</li>
    <li><b>Exports</b> (Excel, sauvegarde) et <b>suppressions</b>.</li>
  </ul><p class="note">Le quotidien reste ouvert : ventes, devis, colis, agenda, clientes, stock, visuels.</p></section></div>`}

/* ---------- page Services et raccourcis ---------- */
const PROJ="https://supabase.com/dashboard/project/tlqllrtgyluglkoxhiqx";
async function svcCharger(force){if(!ouvert())return;if(COFFRE.infos&&!force&&Date.now()-COFFRE.infosLe<120000)return;COFFRE.infosLe=Date.now();COFFRE.infos=COFFRE.infos||{charge:true};render();
  try{const{data,error}=await sb.functions.invoke("services-infos",{body:{}});if(error)throw error;COFFRE.infos=data}catch(e){COFFRE.infos={erreur:true}}render()}
function mo(o){return o>=1e9?(o/1e9).toLocaleString("fr-FR",{maximumFractionDigits:2})+" Go":(o/1e6).toLocaleString("fr-FR",{maximumFractionDigits:o<1e7?1:0})+" Mo"}
function jauge(v,max){const p=Math.min(100,Math.round(v/max*100));return`<span class="jg"><i style="width:${p}%;background:${p>80?"var(--bad)":p>60?"var(--warn)":"var(--ok)"}"></i></span>`}
function pServices(){setTimeout(()=>{svcCharger();qoaEtat()},0);const I=COFFRE.infos||{};const ch=I.charge;const dt=x=>x?new Date(x).toLocaleDateString("fr-FR",{day:"numeric",month:"short"}):"";
  const L=(h,t)=>`<a class="svl" href="${h}" target="_blank" rel="noopener noreferrer">${t} ↗</a>`;
  const err=x=>x&&x.erreur?`<p class="note">${x.erreur==="non_configure"?"Pas encore relié.":x.erreur==="cle_limitee"?"La clé ne permet que l'envoi d'e-mails : rien d'autre à lire ici.":"Infos indisponibles pour l'instant."}</p>`:"";
  const st=I.stripe||{},su=I.supabase||{},gh=I.github||{},rs=I.resend||{};const cfg=S.banqueCfg||{};
  const nbA=(S.banque||[]).filter(t=>!bqLien(t)&&!t.ignore).length;
  const cards=[
    ["Qonto","La banque de la société.",`${cfg.solde!=null?`<div class="svk"><span>Solde</span><b class="num">${eur(cfg.solde)}</b></div>`:""}${nbA?`<div class="svk"><span>À associer</span><b>${nbA}</b></div>`:""}${cfg.majLe?`<p class="note">Synchronisé le ${dt(cfg.majLe)}</p>`:""}`,
      `<button class="svl" data-act="page" data-p="banque">Banque dans l'app ›</button>${L("https://app.qonto.com","Ouvrir Qonto")}${db&&canWrite?(S.qoa&&S.qoa.connecte?`<span class="chip ok" style="align-self:center">connexion Qonto active</span><button class="svl" data-act="ql-test">Essai lien de paiement (1 €)</button>`:`<button class="svl" data-act="qo-connect" style="background:var(--fg);color:var(--bg)">Connecter Qonto ›</button>`):""}${S.qlTest?`<p class="note" style="width:100%;margin:6px 0 0">${S.qlTest}</p>`:""}`],
    ["Stripe","Les paiements par carte (factures, acomptes, site).",ch?`<p class="note">Chargement…</p>`:err(st)||(st.mode?`${st.mode==="test"?`<p class="note"><span class="chip warn">mode test</span></p>`:""}<div class="svk"><span>Disponible</span><b class="num">${eur(st.disponible||0)}</b></div><div class="svk"><span>En attente</span><b class="num">${eur(st.enAttente||0)}</b></div>
      ${(st.paiements||[]).length?`<div class="svt">${st.paiements.slice(0,4).map(p=>`<div><span>${dt(p.le)} · ${esc(p.client||p.description||"Paiement")}</span><b class="num">${eur(p.montant)}</b>${p.ok?"":`<span class="chip bad">${esc(p.statut)}</span>`}</div>`).join("")}</div>`:`<p class="note">Aucun paiement pour l'instant.</p>`}
      ${(st.virements||[]).length?`<p class="note">Dernier virement vers Qonto : ${eur(st.virements[0].montant)}, ${esc(st.virements[0].statut)} (${dt(st.virements[0].le)})</p>`:""}`:""),
      `<button class="svl" data-act="page" data-p="stripe">Stripe dans l'app ›</button>${L("https://dashboard.stripe.com/payments","Paiements")}${L("https://dashboard.stripe.com/payouts","Virements")}${L("https://dashboard.stripe.com","Ouvrir Stripe")}`],
    ["Supabase","Là où sont rangées les données et les photos de l'app.",ch?`<p class="note">Chargement…</p>`:err(su)||(su.base!=null?`<div class="svk"><span>Données</span><b>${mo(su.base)}</b></div>${jauge(su.base,5e8)}<p class="note">sur 500 Mo inclus dans l'offre gratuite</p>
      <div class="svk"><span>Fichiers et photos</span><b>${mo(Object.values(su.fichiers||{}).reduce((a,b)=>a+Number(b||0),0))}</b></div>${jauge(Object.values(su.fichiers||{}).reduce((a,b)=>a+Number(b||0),0),1e9)}<p class="note">${su.nbFichiers||0} fichiers, sur 1 Go inclus</p>`:""),
      `${L(PROJ+"/functions","Fonctions")}${L(PROJ+"/functions/secrets","Clés secrètes")}${L(PROJ+"/editor","Tables")}${L(PROJ,"Ouvrir Supabase")}`],
    ["GitHub","Le code de l'app et du site.",ch?`<p class="note">Chargement…</p>`:err(gh)||(gh.depots?`<div class="svt">${gh.depots.map(d=>`<div><span><b>${d.depot==="eugceo-site"?"Site":"App"}</b> · ${d.erreur?"indisponible":esc(d.message)}</span><b>${dt(d.le)}</b></div>`).join("")}</div>`:""),
      `${L("https://github.com/Eugceo/eugceo-gestion","App")}${L("https://github.com/Eugceo/eugceo-site","Site")}${L("https://github.com/Eugceo","Ouvrir GitHub")}`],
    ["Resend","L'envoi des e-mails (factures, confirmations).",ch?`<p class="note">Chargement…</p>`:err(rs)||(rs.domaines?rs.domaines.map(d=>`<div class="svk"><span>${esc(d.nom)}</span><b><span class="chip ${d.statut==="verified"?"ok":"warn"}">${d.statut==="verified"?"vérifié":esc(d.statut)}</span></b></div>`).join(""):""),
      `${L("https://resend.com/emails","E-mails envoyés")}${L("https://resend.com","Ouvrir Resend")}`],
    ["IONOS","Le nom de domaine eugceo.fr et la boîte contact@eugceo.fr.","",`${L("https://mail.ionos.fr","Boîte mail")}${L("https://my.ionos.fr","Espace client")}`],
    ["Site eugceo.fr","Ce que voient les clientes.","",`<button class="svl" data-act="page" data-p="site">Modifier dans l'app ›</button>${L("https://eugceo.fr","Ouvrir le site")}`],
    ["Colissimo","Préparer et payer les étiquettes.","",`${L("https://www.laposte.fr/colissimo-en-ligne","Colissimo en ligne")}${L("https://www.laposte.fr/outils/suivre-vos-envois","Suivre un colis")}`],
    ["Alibaba","Les échanges avec les fournisseurs.","",`${L("https://message.alibaba.com","Messages")}${L("https://biz.alibaba.com/ta/list.htm","Commandes")}`]
  ];
  const perso=((S.raccourcis||{}).liste||[]).map(r=>[esc(r.nom),esc(r.note||""),"",`${L(esc(r.url),"Ouvrir")}${db&&canWrite?`<button class="svl" data-act="rac-del" data-id="${esc(r.id)}">Retirer</button>`:""}`]);
  return`${pageHead("Services et raccourcis","Vous vous connectez sur chaque site comme d'habitude. L'app ne garde aucun mot de passe.")}
  <div class="btool"><button class="btn ghost small" data-act="svc-maj">Actualiser</button>${db&&canWrite?`<button class="btn small" data-act="rac-new">+ Ajouter un raccourci</button>`:""}${I.le?`<span class="note">à jour à ${new Date(I.le).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span>`:""}</div>
  ${S.racNew?`<form id="racForm" class="racf"><div class="field"><label for="rac_nom">Nom</label><input id="rac_nom" placeholder="ex. Canva" required maxlength="40"></div><div class="field"><label for="rac_url">Adresse du site</label><input id="rac_url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://www.canva.com" required></div><div class="field"><label for="rac_note">À quoi ça sert (facultatif)</label><input id="rac_note" placeholder="ex. Les visuels des réseaux" maxlength="80"></div><div class="racb"><button class="btn small" type="submit">Ajouter</button><button class="btn ghost small" type="button" data-act="rac-annuler">Annuler</button></div><p class="note">Ne mettez jamais de mot de passe ici : seulement l'adresse du site.</p></form>`:""}
  <div class="svg">${[...cards,...perso].map(([n,d,body,links])=>`<section class="svc"><h2>${n}</h2><p class="note">${d}</p>${body}<div class="svls">${links}</div></section>`).join("")}</div>`}
async function qoaEtat(force){if(!ouvert()||(S.qoa&&!force&&Date.now()-S.qoaLe<60000))return;S.qoaLe=Date.now();try{const{data}=await sb.functions.invoke("qonto-oauth",{body:{action:"etat"}});if(data&&!data.error){S.qoa=data;render()}}catch(_){}}
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="qo-connect"]');if(!b)return;b.disabled=true;
  try{const{data}=await sb.functions.invoke("qonto-oauth",{body:{action:"debut"}});if(data&&data.url){location.href=data.url;return}toast(data&&data.error==="non_configure"?"Supabase ne trouve pas : "+(data.manque||[]).join(", ")+". Noms trouvés : "+((data.noms||[]).join(", ")||"aucun"):"Ça n'a pas marché. Réessayez.",12000)}catch(_){toast("Pas de réponse. Réessayez.")}b.disabled=false});
(()=>{if(new URLSearchParams(location.search).has("notif")){history.replaceState(null,"",location.pathname);S.page="notifs";S.pageId=null}})();
(()=>{const q=new URLSearchParams(location.search).get("qonto");if(!q)return;history.replaceState(null,"",location.pathname);
  setTimeout(()=>toast({ok:"✓ Qonto est connecté à l'app",refuse:"Connexion Qonto annulée",expire:"La demande a expiré : recommencez « Connecter Qonto »",echec:"Qonto a refusé la connexion : vérifiez l'identifiant et le secret dans Supabase"}[q]||"Qonto : "+q,7000),1500);
  if(q==="ok"){S.page="services";S.qoa=null}})();
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="ql-test"]');if(!b)return;b.disabled=true;b.textContent="Essai en cours…";
  try{const{data,error}=await sb.functions.invoke("qonto-lien",{body:{}});let d=data;if(error){try{d=await error.context.json()}catch(_){d={error:"reseau"}}}
    if(d&&d.ok){S.qlTest=`✓ Ça marche : Qonto a créé le lien <a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.url)}</a>. Ne le payez pas ; vous pouvez l'annuler dans Qonto (Liens de paiement).`}
    else if(d&&d.error==="refuse")S.qlTest=`✗ Qonto refuse : la clé actuelle ne permet pas de créer des liens (code ${esc(String(d.status||""))}${d.detail?" · "+esc(d.detail):""}). Il faudra la connexion OAuth (option 2) ou la solution simple (option 3).`;
    else S.qlTest=`✗ Échec${d&&d.status?" (code "+esc(String(d.status))+")":""}${d&&d.detail?" : "+esc(d.detail):""}. Envoyez-moi ce message.`}
  catch(err){S.qlTest="✗ Pas de réponse. Réessayez."}render()});
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="svc-maj"],[data-act="rac-new"],[data-act="rac-annuler"],[data-act="rac-del"]');if(!b)return;const a=b.dataset.act;
  if(a==="svc-maj")svcCharger(true);
  if(a==="rac-new"){S.racNew=true;render();setTimeout(()=>{const i=$("#rac_nom");if(i)i.focus()},50)}
  if(a==="rac-annuler"){S.racNew=false;const f=$("#racForm");if(f)f.removeAttribute("data-dirty");render()}
  if(a==="rac-del"){if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Confirmer";return}
    const L=((S.raccourcis||{}).liste||[]).filter(r=>r.id!==b.dataset.id);db.doc("reglages/raccourcis").set({liste:L}).then(()=>toast("Raccourci retiré")).catch(()=>toast("Pas enregistré. Réessayez."))}});
document.addEventListener("submit",e=>{if(e.target.id!=="racForm")return;e.preventDefault();e.stopImmediatePropagation();
  const nom=$("#rac_nom").value.trim();let url=$("#rac_url").value.trim();const note=$("#rac_note").value.trim();
  if(url&&!/^https?:\/\//i.test(url))url="https://"+url;
  let ok=false;try{const u=new URL(url);ok=/^https?:$/.test(u.protocol)&&u.hostname.includes(".")&&!u.username&&!u.password}catch(_){}
  if(!nom||!ok){toast("Mettez un nom et une adresse de site valable.",4000);return}
  const L=[...((S.raccourcis||{}).liste||[]),{id:crypto.randomUUID(),nom,url,note}];
  db.doc("reglages/raccourcis").set({liste:L}).then(()=>{S.racNew=false;const f=$("#racForm");if(f)f.removeAttribute("data-dirty");toast("Raccourci ajouté");render()}).catch(()=>toast("Pas enregistré. Réessayez."))},true);

/* ---------- biens amortis (matériel de plus de 500 €) ---------- */
const IMMO_CAT="Matériel et équipements (amortis)";
function jours(a,b){return Math.max(0,Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5))}
/* amortissement cumulé d'un bien à une date (linéaire, à partir de la date d'achat) */
function amortCumul(d,au){const m=n(d.montant),y=n(d.duree)||3;if(!d.date||au<d.date)return 0;return r2(Math.min(m,m*(jours(d.date,au)+1)/(y*365)))}
/* charge de l'exercice = amorti à la fin de l'exercice − amorti à la veille de son début */
function dotation(d,deb,fin){const veille=new Date(new Date(deb+"T12:00:00")-864e5).toISOString().slice(0,10);return r2(amortCumul(d,fin)-amortCumul(d,veille))}
const immos=()=>S.depenses.filter(d=>d.immo);
/* ---------- bilan (estimation de gestion) et ce qu'il faudra payer ---------- */
function calcResultat(){
  const s=soc();let ca=0,caM=0,caP=0,cmv=0,arrhes=0;const charges={};
  for(const v of S.ventes){if(!inExercice(v.date))continue;
    if(dansCA(v)){const t=venteTotal(v);ca+=t;const p=prod(v.produitId);if(p&&isPrestation(p))caP+=t;else{caM+=t;if(p)cmv+=Math.max(1,n(v.quantite)||1)*coutMoyen(p)}}
    else if(v.statut==="Annulée"&&v.avanceType==="Arrhes")arrhes+=n(v.avanceMontant)}
  for(const d of S.depenses)if(!d.immo&&inExercice(d.date)){const c=d.categorie||"Autres charges";charges[c]=(charges[c]||0)+n(d.montant)}
  for(const a of S.abonnements)for(const k of (a.mois||[]))if(inExercice(k+"-15")){const c=a.categorie||"Autres charges";charges[c]=(charges[c]||0)+aboMontant(a,k)}
  {const dot=r2(immos().reduce((t,d)=>t+dotation(d,s.debutExercice,s.finExercice),0));if(dot)charges["Amortissement du matériel"]=dot}
  const totCh=Object.values(charges).reduce((x,y)=>x+y,0);
  const res=r2(ca+arrhes-cmv-totCh);
  const is=res>0?r2(Math.min(res,n(s.isPlafond))*n(s.isTauxReduit)+Math.max(0,res-n(s.isPlafond))*n(s.isTauxNormal)):0;
  return{ca,caM,caP,cmv,arrhes,charges,totCh,res,is}}
function aboAVenir(a,mois){const step=L.frequences[a.frequence]||1;if(!a.debut)return[];const fin=a.fin?ym(a.fin):null;const de=ym(today()),jusqua=addMonths(de,mois-1);
  const out=[];let k=ym(a.debut);while(k<=jusqua&&out.length<400){if(k>=de&&(!fin||k<=fin)&&!(a.mois||[]).includes(k))out.push(k);k=addMonths(k,step)}return out}
function pBilan(){
  const s=soc(),R=calcResultat();
  const cfg=S.banqueCfg||{};const banque=cfg.solde!=null?n(cfg.solde):tresorerie();const banqueSrc=cfg.solde!=null?"solde Qonto"+(cfg.majLe?" du "+new Date(cfg.majLe).toLocaleDateString("fr-FR"):""):"calculé dans l'app";
  const cais=caisse();
  let stock=0;for(const p of S.produits){if(isPrestation(p)||p.statut==="Archivé")continue;const q=stockQty(p);if(q>0)stock+=q*coutMoyen(p)}stock=r2(stock);
  const clientes=r2(S.ventes.reduce((t,v)=>t+venteReste(v),0));
  const IM=immos();const materiel=r2(IM.reduce((t,d)=>t+Math.max(0,n(d.montant)-amortCumul(d,today())),0));
  const capVerse=r2(S.financement.filter(f=>f.nature==="Capital social versé").reduce((t,f)=>t+n(f.montant),0));
  const capNonVerse=r2(Math.max(0,n(s.capital)-capVerse-n(s.apportNature)));
  const D=dettes();const lignes=D.flatMap(([k,v])=>v.lignes.map(l=>({...l,qui:k})));
  const assoc=r2(lignes.filter(l=>l.col==="financement").reduce((t,l)=>t+l.m,0));
  const fourn=lignes.filter(l=>l.col!=="financement");const fournT=r2(fourn.reduce((t,l)=>t+l.m,0));
  const actif=r2(banque+cais+stock+clientes+capNonVerse+materiel);
  const passifHorsRes=r2(n(s.capital)+assoc+fournT);
  const resBilan=r2(actif-passifHorsRes);
  /* ce qu'il faudra payer */
  const A=S.abonnements.map(a=>{const k=aboAVenir(a,12);return{a,nb:k.length,t:r2(k.reduce((t,m)=>t+aboMontant(a,m),0)),prochain:k[0]}}).filter(x=>x.nb);
  const aboT=r2(A.reduce((t,x)=>t+x.t,0));
  const E=((S.echeances||{}).liste||[]).slice().sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999"));
  const echT=r2(E.reduce((t,e)=>t+n(e.montant),0));
  const finEx=s.finExercice||"2027-12-31";const anIS=String(Number(finEx.slice(0,4))+1);
  const aPayer=r2(fournT+assoc+aboT+R.is+echT);
  const dispo=r2(banque+cais+clientes);
  const L2=(t,v,sub,cls)=>`<tr class="${cls||""}"><td>${t}${sub?`<small>${sub}</small>`:""}</td><td class="r num">${v===null?"—":eur(v)}</td></tr>`;
  const ro=!(db&&canWrite);
  return`${pageHead("Bilan et ce qu'il faudra payer","Photo de la société aujourd'hui, et estimation de tout ce qu'elle aura à payer. Estimation de gestion, pas les comptes officiels.")}
  <div class="bks bil3"><div class="bk"><span>Argent disponible</span><b class="num">${eur(banque+cais)}</b><small>banque + caisse</small></div><div class="bk"><span>Tout ce qu'il faudra payer</span><b class="num">${eur(aPayer)}</b><small>montants connus</small></div><div class="bk"><span>Reste après tout payé</span><b class="num ${dispo-aPayer<0?"neg":"pos"}">${eur(dispo-aPayer)}</b><small>disponible + ce que les clientes doivent</small></div></div>
  <div class="bilg">
  <section><h2 class="ah2">Ce que la société possède</h2><div class="tbl-wrap"><table class="tbl"><tbody>
    ${L2("Banque Qonto",banque,banqueSrc)}${L2("Caisse (espèces)",cais)}${L2("Stock",stock,"au prix d'achat moyen")}${IM.length?L2("Matériel",materiel,IM.map(d=>esc(d.description||d.fournisseur||"bien")+" : "+eur(n(d.montant))+" sur "+(n(d.duree)||3)+" ans").join(" · ")):""}${L2("Ce que les clientes doivent encore",clientes,"ventes pas encore réglées")}${capNonVerse?L2("Capital pas encore versé",capNonVerse,"à verser par l'associé"):""}
  </tbody><tfoot>${L2("Total",actif,"","tot")}</tfoot></table></div></section>
  <section><h2 class="ah2">Ce qui finance la société</h2><div class="tbl-wrap"><table class="tbl"><tbody>
    ${L2("Capital social",n(s.capital))}${L2("Avances des associés",assoc,"à leur rembourser un jour")}${L2("Fournisseurs pas encore payés",fournT)}${L2("Résultat accumulé",resBilan,"ce qui reste une fois le reste déduit")}
  </tbody><tfoot>${L2("Total",r2(passifHorsRes+resBilan),"","tot")}</tfoot></table></div>
  <p class="note">Résultat de l'année calculé à part : ${eur(R.res)} avant impôt. ${Math.abs(resBilan-R.res)>1?"L'écart avec la ligne ci-dessus vient surtout du stock apporté au capital, des arrondis et des opérations sans date de paiement.":""}</p></section>
  </div>
  <h2 class="ah2">Ce qu'il faudra payer</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Quoi</th><th>Quand</th><th class="r">Montant</th></tr></thead><tbody>
    ${fourn.map(l=>`<tr><td>${esc(l.t)}<small>${esc(l.qui)}${l.s?" · "+esc(l.s):""}</small></td><td>${l.ech?dfr(l.ech):"dès que possible"}</td><td class="r num">${eur(l.m)}</td></tr>`).join("")}
    ${assoc>0?`<tr><td>Rembourser les avances des associés<small>${D.filter(([k,v])=>v.lignes.some(l=>l.col==="financement")).map(([k,v])=>esc(k)+" : "+eur(r2(v.lignes.filter(l=>l.col==="financement").reduce((t,l)=>t+l.m,0)))).join(" · ")}</small></td><td>quand la trésorerie le permet</td><td class="r num">${eur(assoc)}</td></tr>`:""}
    ${A.map(x=>`<tr><td>${esc(x.a.fournisseur||"Abonnement")}${x.a.description?" · "+esc(x.a.description):""}<small>${x.nb} prélèvement${x.nb>1?"s":""} sur 12 mois</small></td><td>prochain : ${esc(monthName(x.prochain))}</td><td class="r num">${eur(x.t)}</td></tr>`).join("")}
    <tr><td>Impôt sur les sociétés (estimé)<small>sur le bénéfice de l'exercice qui se termine le ${dfr(finEx)}, d'après les chiffres actuels</small></td><td>au plus tard le 15/05/${anIS}</td><td class="r num">${eur(R.is)}</td></tr>
    ${E.map(e=>`<tr><td>${esc(e.quoi)}${e.note?`<small>${esc(e.note)}</small>`:""}${ro?"":` <button class="linkbtn" data-act="ech-del" data-id="${esc(e.id)}">Retirer</button>`}</td><td>${e.date?dfr(e.date):"—"}</td><td class="r num">${e.montant!==""&&e.montant!=null?eur(n(e.montant)):"à vérifier"}</td></tr>`).join("")}
  </tbody><tfoot><tr class="tot"><td colspan="2">Total des montants connus</td><td class="r num">${eur(aPayer)}</td></tr></tfoot></table></div>
  ${ro?"":S.echNew?`<form id="echForm" class="racf"><div class="field"><label for="ech_quoi">Quoi</label><input id="ech_quoi" required maxlength="80" placeholder="ex. CFE 2027"></div><div class="field"><label for="ech_m">Montant (laisser vide si inconnu)</label><input id="ech_m" inputmode="decimal" placeholder="ex. 250"></div><div class="field"><label for="ech_d">Date limite</label><input id="ech_d" type="date"></div><div class="field"><label for="ech_n">Note</label><input id="ech_n" maxlength="120"></div><div class="racb"><button class="btn small" type="submit">Ajouter</button><button class="btn ghost small" type="button" data-act="ech-annuler">Annuler</button></div></form>`:`<button class="linkbtn addline" data-act="ech-new">+ Ajouter une échéance (impôt, taxe, greffe…)</button>`}
  <h2 class="ah2">À savoir</h2>
  <ul class="lkliste">
    <li><b>Impôt sur les sociétés</b> : rien à payer avant la fin du premier exercice (${dfr(finEx)}). Le montant est calculé à ${String(n(s.isTauxReduit)*100).replace(".",",")} % jusqu'à ${eur(n(s.isPlafond))} de bénéfice. Il bouge avec chaque vente et chaque dépense.</li>
    <li><b>CFE</b> (taxe locale des entreprises) : rien pour 2026, l'année de création. Pour 2027, la base est réduite de moitié ; l'avis arrive en novembre dans l'espace professionnel impots.gouv, à payer avant le 15 décembre. Le montant dépend de la commune du siège : ajoutez-le ici quand vous le connaissez.</li>
    <li><b>Dépôt des comptes au greffe</b> : en 2028, après la clôture du premier exercice. Frais du greffe à vérifier au moment du dépôt.</li>
    <li><b>Cotisations sociales</b> : aucune tant que le président ne se verse pas de salaire.</li>
    <li><b>TVA</b> : rien à payer tant que la société reste sous les seuils de la franchise.</li>
  </ul>`;
}
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="ech-new"],[data-act="ech-annuler"],[data-act="ech-del"]');if(!b)return;const a=b.dataset.act;
  if(a==="ech-new"){S.echNew=true;render();setTimeout(()=>{const i=$("#ech_quoi");if(i)i.focus()},50)}
  if(a==="ech-annuler"){S.echNew=false;const f=$("#echForm");if(f)f.removeAttribute("data-dirty");render()}
  if(a==="ech-del"){if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Confirmer";return}
    const L3=((S.echeances||{}).liste||[]).filter(x=>x.id!==b.dataset.id);db.doc("reglages/echeances").set({liste:L3}).then(()=>toast("Échéance retirée")).catch(()=>toast("Pas enregistré. Réessayez."))}});
document.addEventListener("submit",e=>{if(e.target.id!=="echForm")return;e.preventDefault();e.stopImmediatePropagation();
  const quoi=$("#ech_quoi").value.trim();const mRaw=$("#ech_m").value.trim().replace(",",".").replace(/[€\s]/g,"");const date=$("#ech_d").value;const note=$("#ech_n").value.trim();
  if(!quoi){toast("Indiquez ce qu'il faut payer.",4000);return}if(mRaw&&isNaN(Number(mRaw))){toast("Le montant n'est pas un nombre.",4000);return}
  const L3=[...((S.echeances||{}).liste||[]),{id:crypto.randomUUID(),quoi,montant:mRaw===""?"":r2(Number(mRaw)),date,note}];
  db.doc("reglages/echeances").set({liste:L3}).then(()=>{S.echNew=false;const f=$("#echForm");if(f)f.removeAttribute("data-dirty");toast("Échéance ajoutée");render()}).catch(()=>toast("Pas enregistré. Réessayez."))},true);

/* ---------- Stripe : virements vers Qonto, paiements et frais exacts ---------- */
function stripeDe(t){return(S.stripe||[]).find(p=>(S.banque||[]).some(x=>x.id===t.id&&x.lien&&x.lien.stripe===p.id))}
function stripeQonto(po){return(S.banque||[]).find(x=>x.lien&&x.lien.stripe===po.id)}
function stripeCand(t,po,pris){const items=[],used=new Set();let manque=0;
  for(const l of (po.lignes||[])){if(!(l.type==="charge"||l.type==="payment")||n(l.brut)<=0)continue;
    let v=l.venteId?S.ventes.find(x=>x.id===l.venteId):null;let idx=-1;
    const libre=(vv,i,x)=>!pris.has("ventes/"+vv.id+"/"+i)&&!used.has(vv.id+"/"+i)&&x.m>0&&!estEsp(x.moyen);
    if(v){const E=encaissements(v);idx=E.findIndex((x,i)=>libre(v,i,x)&&Math.abs(x.m-n(l.brut))<0.01);if(idx<0)idx=E.findIndex((x,i)=>libre(v,i,x))}
    if(idx<0){v=null;const d0=new Date(l.le+"T12:00:00");for(const vv of S.ventes){if(/^\s*\[test\]/i.test(vv.client||""))continue;const E=encaissements(vv);const i=E.findIndex((x,i)=>libre(vv,i,x)&&Math.abs(x.m-n(l.brut))<0.01&&Math.abs((new Date(x.d+"T12:00:00")-d0)/864e5)<=10);if(i>=0){v=vv;idx=i;break}}}
    if(v&&idx>=0){used.add(v.id+"/"+idx);items.push({col:"ventes",id:v.id,part:String(idx),label:(v.numero||"Vente")+" · "+(v.client||""),m:n(l.brut),ecart:0})}else manque++}
  if(!items.length)return null;
  return{col:"stripe",stripe:po.id,items,frais:n(po.frais),m:Math.abs(n(t.montant)),ecart:manque?2:0,
    label:"Virement Stripe : "+items.map(i=>i.label).join(" + ")+(manque?` + ${manque} paiement${manque>1?"s":""} non retrouvé${manque>1?"s":""}`:"")+(n(po.frais)?" − frais "+eurC(n(po.frais)):"")}}
async function bqLierStripe(t,c,auto){const po=(S.stripe||[]).find(p=>p.id===c.stripe);const items=[...c.items];
  if(c.frais>0){const r=await db.collection("depenses").add({ref:nextRef("depenses","D-",5),date:t.date,datePaiement:t.date,fournisseur:"Stripe",categorie:"Frais bancaires et commissions",description:"Frais Stripe · virement du "+dfr(t.date)+(po?" ("+(po.lignes||[]).filter(l=>l.type==="charge"||l.type==="payment").length+" paiement(s))":""),montant:c.frais,moyen:"Autre",sansJustif:true,creeLe:new Date().toISOString(),excel:"nouveau",...(myId?{par:myId}:{})});
    const id=r.id||(r.path||"").split("/").pop();items.push({col:"depenses",id,label:"Frais Stripe "+eurC(c.frais),m:c.frais,ecart:0})}
  const li={col:"multi",items,label:c.label,stripe:c.stripe,le:new Date().toISOString(),...(auto?{auto:true}:{})};
  await db.collection("banque").doc(t.id).set({...t,id:undefined,lien:li});t.lien=li;return li}
async function stripeSync(b){if(b){b.disabled=true;b.textContent="Synchronisation…"}
  try{const{data,error}=await sb.functions.invoke("stripe-sync",{body:{}});if(error)throw error;
    if(data&&data.error==="non_configure")toast("La clé Stripe n'est pas dans Supabase.",7000);
    else if(data&&data.error==="cle_refusee")toast("Stripe refuse la clé : elle ne permet peut-être pas de lire les virements.",7000);
    else if(data&&data.ok)toast(`Stripe synchronisé · ${data.virements} virement${data.virements>1?"s":""} · disponible ${eur(data.disponible)}`,6000);
    else toast("Stripe ne répond pas. Réessayez plus tard.",6000)}catch(e){console.error(e);toast("Stripe ne répond pas. Réessayez plus tard.",6000)}
  finally{if(b){b.disabled=false;b.textContent="Synchroniser"}}}
function stDetail(p){const dc=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"2-digit"}):"";const nbP=p=>(p.lignes||[]).filter(l=>l.type==="charge"||l.type==="payment").length;if(!p)return`<div class="empty">Aucun virement pour l'instant.</div>`;const q=stripeQonto(p);
    const L2=(p.lignes||[]).map(l=>{const v=l.venteId?S.ventes.find(x=>x.id===l.venteId):null;return`<div class="ln2"><span><b>${esc(l.client||l.description||{refund:"Remboursement",adjustment:"Ajustement",stripe_fee:"Frais Stripe"}[l.type]||l.type)}</b><small class="note"> · ${dfr(l.le)}${v?` · <button class="linkbtn" data-act="vfiche" data-id="${esc(v.id)}">${esc(v.numero||"vente")}</button>`:l.devis?" · acompte devis "+esc(l.devis):(l.type==="charge"||l.type==="payment")?" · vente non retrouvée":""}</small></span><span class="num" style="text-align:right">${eurC(n(l.brut))}<small class="note" style="display:block">frais ${eurC(n(l.frais))}</small></span></div>`}).join("");
    return`<div class="bdh" style="padding:0"><b>Virement du ${esc(dc(p.arrivee))}</b></div><div class="note">${esc(p.statut||"")} · <b class="num" style="color:var(--ok)">${eur(n(p.montant))}</b> versés sur Qonto</div>
    <dl class="kv" style="margin-top:10px"><dt>Payé par les clientes</dt><dd class="num">${eur(n(p.brut))}</dd><dt>Frais Stripe</dt><dd class="num">− ${eur(n(p.frais))}</dd><dt>Reçu sur Qonto</dt><dd class="num"><b>${eur(n(p.montant))}</b></dd><dt>Qonto</dt><dd>${q?"✓ associé à l'opération du "+esc(dc(q.date)):p.statutStripe==="paid"?"pas encore associé":"pas encore arrivé"}</dd></dl>
    <h3 class="sec">${nbP(p)} paiement${nbP(p)>1?"s":""} dans ce virement</h3>${p.approx?`<p class="note">Virement déclenché à la main : Stripe n'en donne pas le détail, et l'app n'a pas retrouvé exactement quels paiements il contient.</p>`:p.manuel?`<p class="note">Virement déclenché à la main : détail reconstitué par l'app à partir de vos paiements Stripe.</p>`:""}${L2||`<p class="note">Aucun détail.</p>`}
    ${!q&&p.statutStripe==="paid"?`<div class="factions" style="margin-top:12px"><button class="btn small" data-act="st-qonto" data-id="${esc(p.id)}">Associer dans Banque Qonto</button></div>`:""}`}
function pStripe(){const P=[...(S.stripe||[])].sort((a,b)=>(b.arrivee||"").localeCompare(a.arrivee||""));const cfg=S.stripeCfg||null;const k=S.month;const w=db&&canWrite;
  const dc=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"2-digit"}):"";
  const maj=cfg&&cfg.majLe?new Date(cfg.majLe).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
  const M=P.filter(p=>ym(p.arrivee)===k);const fraisM=r2(M.reduce((s0,p)=>s0+n(p.frais),0)),verseM=r2(M.reduce((s0,p)=>s0+n(p.montant),0));
  const nA=P.filter(p=>p.statutStripe==="paid"&&!stripeQonto(p)).length;
  const sel=P.find(p=>p.id===S.stSel)||P[0];
  const etatQ=p=>{const q=stripeQonto(p);return q?`<span class="match">✓ reçu sur Qonto</span>`:p.statutStripe==="paid"?`<span class="chip warn">à associer</span>`:`<span class="note">${esc(p.statut||"")}</span>`};
  const nbP=p=>(p.lignes||[]).filter(l=>l.type==="charge"||l.type==="payment").length;
  const KP=(l,v,s2,c)=>`<div class="bk"><span>${l}</span><b class="num"${c?` style="color:${c}"`:""}>${v}</b><small>${s2}</small></div>`;
  const detail=stDetail;
  const rows=P.map(p=>`<tr class="${sel&&p.id===sel.id?"sel":""}" data-act="st-sel" data-id="${esc(p.id)}" tabindex="0"><td>${dc(p.arrivee)}</td><td class="r num" style="color:var(--ok)">+ ${eurC(n(p.montant))}</td><td class="r">${nbP(p)}</td><td class="r num">${eurC(n(p.frais))}</td><td>${esc(p.statut||"")}</td><td>${etatQ(p)}</td></tr>`).join("");
  return`${pageHead("Stripe","")}
  <div class="btool"><span class="chip ok">${S.syncing?"mise à jour…":maj?"synchronisé le "+esc(maj):"pas encore synchronisé"}</span>${cfg&&cfg.mode==="test"?`<span class="chip warn">mode test</span>`:""}${w?`<button class="btn small" data-act="st-sync">Synchroniser</button>`:""}<a class="btn ghost small" href="https://dashboard.stripe.com/payouts" target="_blank" rel="noopener noreferrer">Ouvrir Stripe ↗</a></div>
  <div class="bks">${KP("Disponible chez Stripe",cfg?eurC(n(cfg.disponible)):"—","prochain virement")}${KP("En attente",cfg?eurC(n(cfg.enAttente)):"—","paiements pas encore disponibles")}${KP("Versé · "+monthName(k),eurC(verseM),M.length+" virement"+(M.length>1?"s":""))}${KP("Frais · "+monthName(k),eurC(fraisM),"retenus par Stripe")}${KP("À associer",String(nA),"virements arrivés",nA?"var(--warn)":"")}</div>
  ${!P.length&&!cfg?`<div class="card" style="padding:20px;display:flex;flex-direction:column;gap:10px"><b style="font-family:var(--display);font-size:22px">Première synchronisation</b><p class="note" style="margin:0">L'app lit vos virements Stripe et le détail de chaque paiement (montant payé, frais, montant versé). Elle ne peut rien modifier chez Stripe.</p>${w?`<button class="btn" style="width:auto;align-self:flex-start" data-act="st-sync">Synchroniser</button>`:""}</div>`:
  BUREAU()?`<div class="bwk"><div class="btbl">${rows?`<table class="bt2"><thead><tr><th>Arrivée</th><th class="r">Versé</th><th class="r">Paiements</th><th class="r">Frais</th><th>Statut</th><th>Qonto</th></tr></thead><tbody>${rows}</tbody></table>`:`<div class="empty">Aucun virement.</div>`}</div><aside class="bdt" style="padding:16px">${detail(sel)}</aside></div>`
  :`<div class="alist">${P.map(p=>`<button class="arow" data-act="st-sel" data-id="${esc(p.id)}"><span class="at"><b>Virement du ${esc(dc(p.arrivee))}</b><small>${nbP(p)} paiement${nbP(p)>1?"s":""} · frais ${eurC(n(p.frais))} · ${stripeQonto(p)?"✓ reçu sur Qonto":esc(p.statut||"")}</small></span><span class="av"><b class="num" style="color:var(--ok)">+ ${eurC(n(p.montant))}</b></span></button>`).join("")||`<div class="aempty">Aucun virement.</div>`}</div>`}
  <p class="note">Stripe verse l'argent sur Qonto quelques jours après le paiement, frais déduits. Dans Banque Qonto, chaque virement Stripe est associé aux ventes qu'il contient, et les frais sont enregistrés tout seuls en dépense « Frais Stripe ».</p>`}
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="st-sync"],[data-act="st-sel"],[data-act="st-qonto"]');if(!b)return;const a=b.dataset.act;
  if(a==="st-sync")stripeSync(b);
  if(a==="st-sel"){S.stSel=b.dataset.id;if(BUREAU())render();else{const p=(S.stripe||[]).find(x=>x.id===b.dataset.id);if(p){const sh=$("#sheet");current=null;sh.innerHTML=`<div class="sheet-head"><div class="wrap"><h2>Virement Stripe</h2><button class="xbtn" data-act="close" aria-label="Fermer">✕</button></div></div><div class="wrap fiche">${stDetail(p)}</div>`;sh.hidden=false;document.body.style.overflow="hidden"}}}
  if(a==="st-qonto"){const p=(S.stripe||[]).find(x=>x.id===b.dataset.id);const t=p&&(S.banque||[]).find(x=>!bqLien(x)&&!x.ignore&&Math.abs(n(x.montant)-n(p.montant))<0.01);if(t){closeSheet(true);S.bqSel=t.id;S.bqFilter="tout";S.page="banque";window.scrollTo(0,0);render()}else toast("Aucune opération Qonto de ce montant pour l'instant. Synchronisez Qonto.",5000)}});


/* ---------- Aide : comment faire, tâche par tâche ---------- */
const AIDE=[
 ["Vendre","Une vente à la caisse",[
  "Touchez « + Ajouter » puis « Vente » (sur téléphone : le « + » du menu du bas).",
  "Choisissez une catégorie (Création, Bundles, Demi-têtes…), puis le modèle, ou cherchez l'article.",
  "Touchez un article pour le mettre au panier. Les prix sont ceux de la fiche produit.",
  "Les promos en cours (lots, réductions) s'appliquent toutes seules : la ligne verte apparaît sous le dernier article concerné.",
  "« + Remise » sur une ligne pour une remise sur cet article, ou en bas pour une remise sur tout le panier.",
  "« Suivant » : la cliente (une cliente connue se remplit toute seule), le port, l'acompte demandé.",
  "Enregistrez, puis encaissez (voir « Encaisser »). Rien n'est envoyé à la cliente sans votre clic."]],
 ["Vendre","Faire un essai sans fausser les chiffres",[
  "Commencez le nom de la cliente par [test], par exemple « [test] Marie ».",
  "La vente prend un numéro TEST-…, apparaît dans la liste, mais ne compte ni dans le chiffre d'affaires ni dans « à encaisser ».",
  "Le stock baisse comme pour une vraie vente. Supprimer la vente test le remet."]],
 ["Devis","Faire et envoyer un devis",[
  "Devis › « Nouveau devis », ou depuis la caisse : « Générer un devis ».",
  "Une ligne par article ou prestation. La case « Remise € » d'une ligne vaut pour cette ligne seulement ; « Remise sur tout le devis » en bas.",
  "Les promos de lots s'ajoutent toutes seules.",
  "« Précision » : seulement ce que les lignes ne disent pas (ex. création pour un mariage). Vide, rien ne s'affiche.",
  "Envoyez le lien par WhatsApp, SMS ou e-mail. La cliente accepte, réfléchit 48 h ou refuse depuis son lien, et peut payer l'acompte en ligne."]],
 ["Devis","Transformer un devis accepté en vente",[
  "Ouvrez le devis accepté, vérifiez, puis touchez « Créer la vente ».",
  "Les remises gardent leur place sur la facture. L'acompte déjà payé est repris."]],
 ["Encaisser","Encaisser une vente",[
  "Ouvrez la vente, puis « Encaisser ou modifier ».",
  "Lien de paiement par WhatsApp, SMS ou e-mail : la cliente paie par carte ou Apple Pay (Qonto). Le paiement est reconnu tout seul.",
  "Tap to Pay : sur le téléphone, la carte est posée sur votre téléphone.",
  "« Ouvrir Qonto » passe par un raccourci iPhone à créer une fois : app Raccourcis → + → Ajouter une action → « Ouvrir l'app » → choisir Qonto → nommer le raccourci exactement Qonto.",
  "Espèces ou virement reçu à part : « Encaisser », choisissez le moyen, enregistrez.",
  "« Demander le solde » ou « Rappel de paiement » : un message prêt, qui ne part que si vous le touchez."]],
 ["Encaisser","Ne pas payer une vente test par carte",[
  "Le lien de paiement est réel : vous seriez vraiment débité, et les frais ne sont pas rendus. Pour tester, encaissez à la main en espèces."]],
 ["Expédier","Préparer et envoyer un colis",[
  "Expéditions : les colis à envoyer sont toujours en haut.",
  "Photos conseillées à chaque étape : avant emballage, après emballage, preuve de dépôt (redressée et mise en PDF toute seule).",
  "Saisissez le numéro de suivi. En passant à « Expédiée », la cliente reçoit l'e-mail de suivi.",
  "Le statut La Poste (Colissimo, Lettre suivie, Chronopost) se lit tout seul toutes les 3 heures ; « Actualiser » le relit tout de suite. Un colis livré passe en « Livrée ».",
  "Autre transporteur : « Marquer livré » à la main."]],
 ["Expédier","Envoyer en outre-mer (douane)",[
  "Sur laposte.fr, cochez « Vente de marchandises ».",
  "Description précise (ex. « Mèches en cheveux humains »), code douanier, pays d'origine Chine, valeur payée par la cliente, date et signature.",
  "Le numéro EORI et le SIRET sont en haut de la page Expéditions, avec « Copier ».",
  "Joignez la facture. Prévenez la cliente : une taxe locale (octroi de mer) peut lui être demandée à la réception."]],
 ["Corriger","Annuler, supprimer, faire un avoir",[
  "Vente non payée : « Supprimer » en bas de la fiche, ou statut « Annulée » pour en garder la trace. Le stock revient.",
  "Vente payée : elle ne se supprime pas. Statut « Annulée » ou « Remboursée ».",
  "Facture payée dont vous changez le contenu : l'app crée un avoir qui annule l'ancienne et une nouvelle facture avec un nouveau numéro. L'ancienne reste consultable.",
  "Devis : « Supprimer le devis » tant qu'il n'est pas lié à une vente (toujours possible pour un devis test)."]],
 ["Stock","Enregistrer un achat de marchandise",[
  "« + Ajouter » › « Achat » : article, quantité, prix unitaire (en dollars avec le taux, ou en euros) et les frais de la commande (transport, douane).",
  "À l'enregistrement, une carte montre le coût réel d'une pièce, le prix de vente, le bénéfice par vente et le plancher.",
  "Article sans prix : l'app propose « achat × 2 ». Vous l'acceptez ou tapez le vôtre.",
  "Le stock monte à la date de réception."]],
 ["Stock","Lots et promotions",[
  "Stock › Lots : composez un lot avec les articles de votre choix. Le prix de base se calcule ; entrez la remise en %, en € ou le prix final. Dates facultatives.",
  "Le lot ne retire rien du stock : il s'applique tout seul quand les articles sont ensemble dans un panier, à la caisse comme sur le site.",
  "Stock › Promotions : réduction sur un ou plusieurs articles (%, € ou nouveau prix). « Retirer » pour l'arrêter."]],
 ["Prix","Comprendre le prix plancher",[
  "Plancher = coût réel (achat, transport, emballage, temps de travail) + marge minimale + frais de vente.",
  "Sous le plancher, vous gagnez moins que ce que vous vous êtes fixé. Une notification le signale pour les articles en stock.",
  "Les réglages (marge minimale, frais de vente, multiplicateur) sont dans Réglages › Réglages des prix."]],
 ["Argent","Justificatifs et banque",[
  "Chaque dépense ou achat sans facture apparaît dans les notifications : « Ajouter » pour joindre la facture.",
  "« Pas besoin » seulement pour une opération sans justificatif réel (virement interne…), jamais pour de la marchandise.",
  "Banque Qonto : le rapprochement se fait tout seul quand c'est sûr ; les cas douteux restent dans « À associer »."]],
 ["Argent","Chaque mois, chaque année",[
  "Argent › Le mois : entré, sorti, reste.",
  "Argent › L'année : résultat, franchise de TVA (où vous en êtes des plafonds), export pour le comptable.",
  "Une sauvegarde complète part toute seule le 1er du mois sur contact@eugceo.fr."]],
 ["Ventes","Une cliente se rétracte",[
  "Elle passe par « Renoncer au contrat ici », en bas du site. L'accusé de réception part tout seul et vous recevez une notification.",
  "Réglages › Le site › Demandes reçues : vérifiez le délai de 14 jours après la réception, et que la création n'est pas personnalisée.",
  "« Répondre » pour donner l'adresse de retour. Remboursez sous 14 jours ; vous pouvez attendre le retour du colis, ou la preuve de son envoi. Rien n'est remboursé tout seul."]],
 ["Notifications","Le contrôle de nuit",[
  "Chaque nuit, l'app vérifie les factures, le stock, les paiements, Qonto, Stripe, le site et le parcours d'achat.",
  "Vous recevez une notification seulement s'il y a un problème. Rien n'est corrigé tout seul.",
  "Réglages › Vérifications : le dernier résultat, et un bouton pour lancer le contrôle tout de suite."]],
 ["Notifications","Ce que veulent dire les notifications",[
  "Devis et demandes : une cliente attend une réponse ou un devis est à envoyer.",
  "Justificatif manquant : une facture à joindre.",
  "Colis : livré, en attente de retrait, en retour ou en problème. « Vu » la fait disparaître.",
  "Prix sous le plancher : un article en stock est vendu trop bas.",
  "Sur le téléphone : Réglages › activer les notifications, une fois par appareil."]]
];
function pAide(){const q=(S.aideQ||"").trim().toLowerCase();
  const L=AIDE.filter(([g,t,st])=>!q||(g+" "+t+" "+st.join(" ")).toLowerCase().includes(q));
  const grp=[...new Set(L.map(x=>x[0]))];
  return`${pageHead("Aide","Comment faire, tâche par tâche.")}
  <input class="search" id="aideQ" type="search" placeholder="Chercher : remise, colis, avoir, lot…" value="${esc(S.aideQ||"")}" aria-label="Chercher dans l'aide" style="margin-bottom:14px">
  ${grp.map(g=>`<section style="margin-bottom:16px"><h2 class="ah2">${esc(g)}</h2>${L.filter(x=>x[0]===g).map(([,t,st])=>`<details class="aide"${q?" open":""}><summary>${esc(t)}</summary><ol>${st.map(s=>`<li>${esc(s)}</li>`).join("")}</ol></details>`).join("")}</section>`).join("")||`<div class="empty">Rien trouvé pour « ${esc(q)} ».</div>`}`}
document.addEventListener("input",e=>{if(e.target.id!=="aideQ")return;S.aideQ=e.target.value;const pos=e.target.selectionStart;render();const i=$("#aideQ");if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(_){}}});

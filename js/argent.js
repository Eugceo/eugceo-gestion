"use strict";
/* ---------- Banque Qonto (lecture seule) ---------- */
function bqLien(t){return t.lien&&t.lien.col?t.lien:null}
function bqCandidats(t){const m=n(t.montant),d=t.date||"";const dd=x=>x?Math.abs((new Date(x+"T12:00:00")-new Date(d+"T12:00:00"))/864e5):999;const out=[];
  const pris=new Set();S.banque.filter(x=>x.id!==t.id&&bqLien(x)).forEach(x=>{const li=x.lien;(li.col==="multi"?li.items||[]:[li]).forEach(i=>pris.add(i.col+"/"+i.id+"/"+(i.part||"")))});
  if(m>0){for(const v of S.ventes){if(/^\s*\[test\]/i.test(v.client||""))continue;const E=encaissements(v).filter(x=>x.m>0);E.forEach((x,i)=>{const k="ventes/"+v.id+"/"+i;if(pris.has(k)||estEsp(x.moyen))return;const ec=Math.abs(x.m-m);const stripe=/stripe/i.test(t.libelle)&&x.m>m&&x.m-m<=x.m*0.035+0.3;if((ec<0.01||stripe)&&dd(x.d)<=12)out.push({col:"ventes",id:v.id,part:String(i),label:(v.numero||"Vente")+" · "+(v.client||"")+(x.av?" · acompte":" · règlement"),m:x.m,ecart:dd(x.d)+(stripe?5:0)})})}
    for(const f of S.financement){if(pris.has("financement/"+f.id+"/"))continue;if(Math.abs(n(f.montant)-m)<0.01&&dd(f.date)<=12)out.push({col:"financement",id:f.id,label:(f.nature==="Dépôt d'espèces à la banque"?"Dépôt d'espèces":f.nature==="Capital social versé"?"Capital":f.nature==="Emprunt reçu"?"Avance":"Apport")+" · "+(f.description||f.personne||""),m:n(f.montant),ecart:dd(f.date)})}}
  else{const a=-m;for(const x of S.depenses){if(pris.has("depenses/"+x.id+"/"))continue;if(Math.abs(n(x.montant)-a)<0.01&&dd(x.datePaiement||x.date)<=12)out.push({col:"depenses",id:x.id,label:(x.ref||"Dépense")+" · "+(x.fournisseur||"")+" · "+(x.categorie||""),m:n(x.montant),ecart:dd(x.datePaiement||x.date)})}
    for(const f of S.financement){if(pris.has("financement/"+f.id+"/"))continue;const sg=f.nature==="Retrait d'espèces pour la caisse"?-1:(L.natures[f.nature]||1);if(sg<0&&Math.abs(n(f.montant)-a)<0.01&&dd(f.date)<=12)out.push({col:"financement",id:f.id,label:(f.nature==="Retrait d'espèces pour la caisse"?"Retrait pour la caisse":f.nature||"Sortie")+(f.description?" · "+f.description:""),m:n(f.montant),ecart:dd(f.date)})}
    const km=ym(d);const nomOk=f=>{const A=String(f||"").toLowerCase().replace(/[^a-z0-9]/g,""),B=String(t.libelle||"").toLowerCase().replace(/[^a-z0-9]/g,"");return A.length>2&&(B.includes(A)||A.includes(B))};
    for(const ab of S.abonnements){for(const k2 of new Set([...(ab.mois||[]),km])){if(k2!==km)continue;const key="abonnements/"+ab.id+"/"+k2;if(pris.has(key))continue;const am=aboMontant(ab,k2);const nm=nomOk(ab.fournisseur);if((Math.abs(am-a)<0.01&&(nm||(ab.mois||[]).includes(k2)))||(nm&&Math.abs(am-a)<=Math.max(2,am*0.2)))out.push({col:"abonnements",id:ab.id,part:k2,label:"Abonnement · "+(ab.fournisseur||"")+" · "+monthName(k2),m:am,ecart:(nm?0:3)+(Math.abs(am-a)<0.01?0:6)})}}
    out.forEach(c=>{if(c.col==="depenses"){const x=S.depenses.find(y=>y.id===c.id);if(x&&nomOk(x.fournisseur))c.ecart-=2}});
    for(const x of S.achats){if(pris.has("achats/"+x.id+"/"))continue;const tot=achatTotal(x);if(tot&&Math.abs(tot-a)<0.01&&dd(x.datePaiement||x.date)<=12)out.push({col:"achats",id:x.id,label:(x.ref||"Achat")+" · "+(x.fournisseur||""),m:tot,ecart:dd(x.datePaiement||x.date)})}}
  if(m>0&&/stripe/i.test((t.libelle||"")+" "+(t.reference||""))){for(const po of (S.stripe||[])){if(Math.abs(n(po.montant)-m)>=0.01||dd(po.arrivee)>6||stripeQonto(po))continue;const c=stripeCand(t,po,pris);if(c)out.push(c)}}
  if(!out.some(c=>c.ecart<=3&&Math.abs(c.m-Math.abs(m))<0.01)){const P=bqPool(t,pris,dd).slice(0,16);const cible=Math.round(Math.abs(m)*100);const k0=P.length;let best=null;
    const rec=(i,sum,pick)=>{if(best&&best.length<=pick.length)return;if(sum===cible&&pick.length>=2){best=pick.slice();return}if(pick.length>=4||sum>=cible+1)return;for(let j=i;j<k0;j++){pick.push(P[j]);rec(j+1,sum+P[j].c,pick);pick.pop()}};rec(0,0,[]);
    if(best)out.push({col:"multi",items:best.map(({c,...x})=>x),label:best.map(x=>x.label).join(" + "),m:Math.abs(m),ecart:Math.max(...best.map(x=>x.ecart))})}
  return out.sort((a,b)=>a.ecart-b.ecart)}
function bqPool(t,pris,dd){const m=n(t.montant),P=[];const ok=(k,dt)=>!pris.has(k)&&dd(dt)<=7;
  if(m>0){for(const v of S.ventes){if(/^\s*\[test\]/i.test(v.client||""))continue;encaissements(v).forEach((x,i)=>{if(x.m>0&&!estEsp(x.moyen)&&ok("ventes/"+v.id+"/"+i,x.d))P.push({col:"ventes",id:v.id,part:String(i),label:(v.client||"Vente")+" "+eurC(x.m)+(x.av?" (acompte)":""),c:Math.round(x.m*100),ecart:dd(x.d)})})}
    for(const f of S.financement){const sg=f.nature==="Retrait d'espèces pour la caisse"?-1:(L.natures[f.nature]||1);if(sg>0&&f.compte!=="Caisse"&&ok("financement/"+f.id+"/",f.date))P.push({col:"financement",id:f.id,label:(f.nature==="Dépôt d'espèces à la banque"?"Dépôt d'espèces":f.nature==="Capital social versé"?"Capital":"Apport")+" "+eurC(n(f.montant)),c:Math.round(n(f.montant)*100),ecart:dd(f.date)})}}
  else{for(const x of S.depenses)if(!estEsp(x.moyen)&&ok("depenses/"+x.id+"/",x.datePaiement||x.date))P.push({col:"depenses",id:x.id,label:(x.ref||"")+" "+(x.fournisseur||"")+" "+eurC(n(x.montant)),c:Math.round(n(x.montant)*100),ecart:dd(x.datePaiement||x.date)});
    for(const x of S.achats)if(!estEsp(x.moyen)&&ok("achats/"+x.id+"/",x.datePaiement||x.date))P.push({col:"achats",id:x.id,label:(x.ref||"Achat")+" "+eurC(achatTotal(x)),c:Math.round(achatTotal(x)*100),ecart:dd(x.datePaiement||x.date)});
    for(const f of S.financement){const sg=f.nature==="Retrait d'espèces pour la caisse"?-1:(L.natures[f.nature]||1);if(sg<0&&ok("financement/"+f.id+"/",f.date))P.push({col:"financement",id:f.id,label:(f.description||f.nature)+" "+eurC(n(f.montant)),c:Math.round(n(f.montant)*100),ecart:dd(f.date)})}}
  return P.filter(x=>x.c>0).sort((a,b)=>a.ecart-b.ecart)}
function pBanque(){
  const B=S.banque||[],cfg=S.banqueCfg||null;const f=S.bqFilter||"tout";const q=(S.bqq||"").toLowerCase();const k=S.month;
  if(!cfg&&!B.length)return`${pageHead("Banque Qonto","Les opérations de votre compte Qonto, rapprochées avec vos ventes et vos dépenses.")}
   <div class="card" style="padding:20px;display:flex;flex-direction:column;gap:12px"><b style="font-family:var(--display);font-size:24px">Brancher Qonto (une seule fois)</b>
   <ol class="note" style="margin:0;padding-left:20px;line-height:1.8"><li>Dans Qonto (sur ordinateur) : <b>Paramètres → Intégrations et partenariats → Clé API</b>. Copiez le <b>login</b>, puis cliquez sur <b>Générer</b> pour obtenir la <b>clé secrète</b>.</li><li>Dans Supabase : <b>Edge Functions → Secrets</b> (ou Project Settings → Edge Functions), ajoutez deux secrets : <code>QONTO_LOGIN</code> = votre login, <code>QONTO_SECRET_KEY</code> = la clé secrète.</li><li>Revenez ici et touchez <b>Synchroniser</b>.</li></ol>
   <p class="note" style="margin:0">L'app ne fait que lire les opérations : elle ne peut faire aucun virement. Ne m'envoyez jamais la clé secrète : collez-la seulement dans Supabase.</p>
   ${db&&canWrite?`<button class="btn" style="width:auto;align-self:flex-start" data-act="bq-sync">Synchroniser</button>`:""}</div>`;
  const km=S.bqMois||today().slice(0,7);
  let L=[...B].sort((a,b)=>(b.le||b.date||"").localeCompare(a.le||a.date||""));
  if(!q&&!["associer","justif"].includes(f))L=L.filter(t=>ym(t.date)===km);
  if(f==="associer")L=L.filter(t=>!bqLien(t)&&!t.ignore);if(f==="justif")L=L.filter(t=>n(t.montant)<0&&!t.justif&&!bqJustifApp(t)&&!t.sansJustif);if(f==="entrees")L=L.filter(t=>n(t.montant)>0);if(f==="sorties")L=L.filter(t=>n(t.montant)<0);
  if(q)L=L.filter(t=>(t.libelle+" "+t.reference+" "+t.note+" "+(t.lien?t.lien.label:"")).toLowerCase().includes(q));
  const M=B.filter(t=>ym(t.date)===km);const ent=r2(M.filter(t=>n(t.montant)>0).reduce((s0,t)=>s0+n(t.montant),0)),sor=r2(-M.filter(t=>n(t.montant)<0).reduce((s0,t)=>s0+n(t.montant),0));
  const nA=B.filter(t=>!bqLien(t)&&!t.ignore).length,nJ=B.filter(t=>n(t.montant)<0&&!t.justif&&!bqJustifApp(t)&&!t.sansJustif).length;
  const dc=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"2-digit"}):"";
  const maj=cfg&&cfg.majLe?new Date(cfg.majLe).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
  const sel=L.find(t=>t.id===S.bqSel)||L[0];
  const KP=(l,v,s2,c)=>`<div class="bk"><span>${l}</span><b class="num"${c?` style="color:${c}"`:""}>${v}</b><small>${s2}</small></div>`;
  const rows=L.map(t=>{const li=bqLien(t);const m=n(t.montant);return`<tr class="${sel&&t.id===sel.id?"sel":""}" data-act="bq-sel" data-id="${esc(t.id)}" tabindex="0"><td>${dc(t.date)}</td><td class="ell">${esc(t.libelle)}${t.enAttente?` <span class="chip warn">en attente</span>`:""}${t.reference?`<small>${esc(t.reference)}</small>`:""}</td><td class="r num" style="color:${m>0?"var(--ok)":"inherit"}">${m>0?"+":"−"} ${eurC(Math.abs(m))}</td><td class="ell">${li?`<span class="match">✓ ${esc(li.label)}</span>`:t.ignore?`<span class="note">${esc(t.ignore)}</span>`:`<span class="chip warn">à associer</span>`}</td><td>${m>0?"—":t.justif||bqJustifApp(t)?`<span class="chip ok">joint</span>`:t.sansJustif?`<span class="chip">pas besoin</span>`:db&&canWrite?`<button type="button" class="alnk" data-act="bq-pasbesoin" data-id="${esc(t.id)}" data-v="1">Pas besoin</button> `:""}${m>0||t.justif||bqJustifApp(t)||t.sansJustif?"":`<span class="chip bad">manquant</span>`}</td></tr>`}).join("");
  const detail=sel?bqDetail(sel):`<div class="empty">Aucune opération.</div>`;
  return`${pageHead("Banque Qonto","")}<div style="margin:-6px 0 10px"><button type="button" class="linkbtn" style="padding-left:0" data-act="page" data-p="stripe">Paiements par carte via Stripe ›</button></div>
  <div class="vh"><div class="ag-bar" style="margin:0"><button type="button" class="iconbtn" data-act="bqmois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(km))}</strong><button type="button" class="iconbtn" data-act="bqmois" data-d="1" aria-label="Mois suivant">›</button></div><span class="bqsync"><i></i>${S.syncing?"mise à jour…":cfg&&cfg.majLe?"synchronisé "+depuis(cfg.majLe):"pas encore synchronisé"}${db&&canWrite?` · <button type="button" class="alnk" data-act="bq-sync">synchroniser</button> · <button type="button" class="alnk" data-act="bq-auto">rapprocher</button>`:""}</span></div>
  <div class="btool">${db&&canWrite?`${(S.banque||[]).some(t=>bqAEnvoyer(t).length)?`<button class="btn ghost small" data-act="bq-push">Envoyer les justificatifs à Qonto · ${(S.banque||[]).filter(t=>bqAEnvoyer(t).length).length}</button>`:""}`:""}<input class="search" id="bqq" type="search" placeholder="Rechercher : libellé, montant, cliente, fournisseur… (tous les mois)" value="${esc(S.bqq||"")}" aria-label="Chercher"></div>
  ${filterBar("bqFilter",f,[["tout","Tout"],["associer","À associer"+(nA?" · "+nA:"")],["justif","Sans justificatif"+(nJ?" · "+nJ:"")],["entrees","Entrées"],["sorties","Sorties"]])}
  <div class="bks">${KP("Solde réel Qonto",cfg?eurC(n(cfg.solde)):"—",cfg&&cfg.comptes?cfg.comptes.length+" compte"+(cfg.comptes.length>1?"s":""):"")}${KP("Entrées · "+monthName(km),eurC(ent),M.filter(t=>n(t.montant)>0).length+" opérations")}${KP("Sorties · "+monthName(km),eurC(sor),M.filter(t=>n(t.montant)<0).length+" opérations")}${KP("À associer",String(nA),"opérations",nA?"var(--warn)":"")}${KP("Sans justificatif",String(nJ),"dépenses",nJ?"var(--bad)":"")}</div>
  ${BUREAU()?`<div class="bwk"><div class="btbl">${rows?`<table class="bt2"><thead><tr><th>Date</th><th>Libellé Qonto</th><th class="r">Montant</th><th>Associé à</th><th>Justificatif</th></tr></thead><tbody>${rows}</tbody></table>`:`<div class="empty">Rien ici.</div>`}</div><aside class="bdt" style="padding:16px">${detail}</aside></div>`
  :`<div class="alist">${L.map(t=>{const m=n(t.montant);const li=bqLien(t);return`<button class="arow" data-act="bq-sel" data-id="${esc(t.id)}"><span class="at"><b>${esc(t.libelle)}${t.enAttente?` <span class="chip warn">en attente</span>`:""}</b><small>${dc(t.date)} · ${li?"✓ "+esc(li.label):t.ignore?esc(t.ignore):"à associer"}</small></span><span class="av"><b class="num" style="color:${m>0?"var(--ok)":"inherit"}">${m>0?"+":"−"} ${eurC(Math.abs(m))}</b></span></button>`}).join("")||`<div class="aempty">Rien ici.</div>`}</div>`}`}
function bqRetrait(t){return n(t.montant)<0&&t.type==="card"&&Math.abs(n(t.montant))%5===0&&/cr[ée]dit agricole|caisse d.?[ée]pargne|bnp|soci[ée]t[ée] g[ée]n[ée]rale|\blcl\b|cic|cr[ée]dit mutuel|banque postale|la poste|hsbc|banque|\batm\b|\bdab\b|distributeur/i.test(t.libelle+" "+t.reference)}

/* justificatifs de l'app → opération Qonto associée */
function bqFichiers(t){const li=bqLien(t);if(!li)return[];const out=[];(li.col==="multi"?li.items||[]:[li]).forEach(i=>{const x=(S[i.col]||[]).find(y=>y.id===i.id);if(!x)return;[x.justificatif,...(Array.isArray(x.pieces)?x.pieces:[])].forEach(pa=>{if(typeof pa==="string"&&/\.(pdf|png|jpe?g)$/i.test(pa)&&!out.includes(pa))out.push(pa)})});return out}
function bqAEnvoyer(t){if(t.justif&&!(t.justifEnvoyes||[]).length)return[];return bqFichiers(t).filter(pa=>!(t.justifEnvoyes||[]).includes(pa))}
async function bqPousser(t,silent){const P=bqAEnvoyer(t);if(!P.length||!S.banqueCfg)return 0;
  try{const{data,error}=await sb.functions.invoke("qonto-justif",{body:{txId:t.id,paths:P}});if(error)throw error;
    if(data&&data.ok){t.justif=true;t.justifEnvoyes=[...(t.justifEnvoyes||[]),...P];if(!silent)toast("Justificatif envoyé à Qonto");return data.envoyes||P.length}
    if(!silent)toast(data&&data.error==="cle_refusee"?"Qonto refuse l'envoi : la clé n'a peut-être pas le droit d'ajouter des pièces jointes.":"Le justificatif n'a pas pu être envoyé à Qonto.",6000)}
  catch(e){console.error(e);if(!silent)toast("Le justificatif n'a pas pu être envoyé à Qonto.",6000)}return 0}
function bqPousserPour(col,id){if(!S.banqueCfg&&!ouvert()){sb.functions.invoke("qonto-justif",{body:{col,id}}).then(({data})=>{if(data&&data.envoyes)toast("Justificatif envoyé à Qonto")}).catch(()=>{});return}(S.banque||[]).forEach(t=>{const li=bqLien(t);if(li&&(li.col==="multi"?(li.items||[]).some(i=>i.col===col&&i.id===id):li.col===col&&li.id===id))bqPousser(t,false)})}
function bqJustifApp(t){const li=bqLien(t);if(!li)return false;return(li.col==="multi"?li.items||[]:[li]).some(i=>{if(!["depenses","achats"].includes(i.col))return false;const x=(S[i.col]||[]).find(y=>y.id===i.id);return!!(x&&(x.justificatif||x.piece||x.justificatifId||(x.pieces&&x.pieces.length)))})}
function bqDetail(t){const m=n(t.montant),li=bqLien(t);const C=li?[]:bqCandidats(t);const w=db&&canWrite;
  const dl=new Date((t.le||t.date+"T12:00:00")).toLocaleString("fr-FR",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
  return`<div class="bdh" style="padding:0"><b>${esc(t.libelle)}</b></div>${t.enAttente?`<p class="note" style="margin:4px 0"><span class="chip warn">en attente</span> Paiement pas encore définitif chez Qonto (souvent 1 à 3 jours pour une carte). Vous pouvez déjà l'associer.</p>`:""}<div class="note">${esc(dl)} · <b class="num" style="color:${m>0?"var(--ok)":"inherit"}">${m>0?"+":"−"} ${eur(Math.abs(m))}</b></div>
  <dl class="kv" style="margin-top:10px">${t.reference?`<dt>Référence</dt><dd>${esc(t.reference)}</dd>`:""}${t.note?`<dt>Note Qonto</dt><dd>${esc(t.note)}</dd>`:""}<dt>Type</dt><dd>${esc({card:"Carte",transfer:"Virement",income:"Virement reçu",direct_debit:"Prélèvement"}[t.type]||t.type||"—")}</dd><dt>Compte</dt><dd>${esc(t.compte||"")}</dd><dt>Justificatif</dt><dd>${(t.justifEnvoyes||[]).length?"envoyé à Qonto depuis l'app":t.justif?"joint dans Qonto":bqJustifApp(t)?"dans l'app, pas encore dans Qonto":m<0?`<span class="chip bad">manquant</span>`:"—"}</dd></dl>
  ${li?`<h3 class="sec">Associé à</h3><div class="ln2"><span class="match">✓ ${esc(li.label)}</span></div>${w?`<div class="factions"><button class="btn ghost small" data-act="bq-open" data-id="${esc(t.id)}">Ouvrir</button><button class="btn ghost small" data-act="bq-un" data-id="${esc(t.id)}">Dissocier</button></div>`:""}`
  :t.ignore?`<p class="note">Marqué : ${esc(t.ignore)}</p>${w?`<button class="btn ghost small" style="width:auto" data-act="bq-un" data-id="${esc(t.id)}">Annuler</button>`:""}`
  :`<h3 class="sec">${C.length?"Suggestions":"Aucune correspondance trouvée"}</h3>${C.slice(0,5).map((c,i)=>`<div class="ln2"><span>${c.col==="multi"?"<b>Plusieurs opérations :</b> ":""}${esc(c.label)}<small class="note"> · ${eurC(c.m)}</small></span>${w?`<button class="btn small" style="width:auto" data-act="bq-link" data-id="${esc(t.id)}" data-i="${i}">Associer</button>`:""}</div>`).join("")}
   ${bqRetrait(t)&&!C.length?`<p class="note" style="margin:6px 0 0">Ça ressemble à un <b>retrait d'espèces</b> au distributeur : l'argent passe de Qonto à la caisse, ce n'est pas une dépense.</p>`:""}
   ${w?`<div class="factions" style="margin-top:12px">${m<0&&bqRetrait(t)?`<button class="btn small" data-act="bq-ret" data-id="${esc(t.id)}">C'est un retrait d'espèces</button>`:""}${m<0?`<button class="btn ghost small" data-act="bq-dep" data-id="${esc(t.id)}">Créer la dépense</button>`:""}<button class="btn ghost small" data-act="bq-ign" data-id="${esc(t.id)}" data-r="${m>0?"Virement interne / autre":"Pas une dépense de l'activité"}">Pas à associer</button></div>`:""}`}`}
/* rapprochement sûr : une seule vente ou dépense correspond, même montant ; les cas douteux restent « à associer » */
let BQ_AUTO=false;
async function bqAuto(silent){if(BQ_AUTO||!(db&&canWrite))return;BQ_AUTO=true;let k0=0;try{const L=(S.banque||[]).filter(t=>!bqLien(t)&&!t.ignore);
  for(const t of L){const C=bqCandidats(t);if(C.length===1||(C.length>1&&C[0].ecart===0&&C[1].ecart>0&&Math.abs(C[0].m-Math.abs(n(t.montant)))<0.01)){const c=C[0];
    if(c.col==="stripe"){try{await bqLierStripe(t,c,true);k0++}catch(_){}continue}
    const li=c.col==="multi"?{col:"multi",items:c.items,label:c.label,le:new Date().toISOString(),auto:true}:{col:c.col,id:c.id,part:c.part||"",label:c.label,le:new Date().toISOString(),auto:true};
    try{await db.collection("banque").doc(t.id).set({...t,id:undefined,lien:li});t.lien=li;k0++;
      /* charge fixe vue chez Qonto : le mois est pointé tout seul */
      if(c.col==="abonnements"&&c.part){const ab=S.abonnements.find(x=>x.id===c.id);if(ab&&!(ab.mois||[]).includes(c.part)){const mois=[...(ab.mois||[]),c.part].sort();await db.collection("abonnements").doc(ab.id).update({mois,modifieLe:new Date().toISOString()});ab.mois=mois}}}catch(_){}}}
  for(const t of (S.banque||[]))if(bqAEnvoyer(t).length)await bqPousser(t,true)}finally{BQ_AUTO=false}
  if(k0)render();if(!silent)toast(k0?k0+" opération"+(k0>1?"s":"")+" rapprochée"+(k0>1?"s":"")+" automatiquement":"Aucune correspondance sûre : associez à la main.",5000);else if(k0)toast(k0+" opération"+(k0>1?"s":"")+" Qonto rapprochée"+(k0>1?"s":"")+" toute"+(k0>1?"s":"")+" seule"+(k0>1?"s":""),4000)}
async function bqMaj(t,data,msg){try{await db.collection("banque").doc(t.id).set({...t,...data,id:undefined});Object.assign(t,data);render();if(msg)toast(msg)}catch(e){console.error(e);toast("Enregistrement refusé. Réessayez.")}}
async function bqSync(b){if(b){b.disabled=true;b.textContent="Synchronisation…"}
  try{const{data,error}=await sb.functions.invoke("qonto-sync",{body:{}});if(error)throw error;
    if(data&&data.error==="non_configure")toast("Qonto n'est pas encore branché : ajoutez QONTO_LOGIN et QONTO_SECRET_KEY dans Supabase.",7000);
    else if(data&&data.error==="cle_refusee")toast("Qonto refuse la clé : vérifiez le login et la clé secrète.",7000);
    else if(data&&data.ok){setTimeout(()=>bqAuto(true),3000);toast(`Qonto synchronisé · ${data.nouvelles} nouvelle${data.nouvelles>1?"s":""} opération${data.nouvelles>1?"s":""} · solde ${eur(data.solde)}`,6000)}
    else toast("Qonto ne répond pas. Réessayez plus tard.",6000)}catch(e){console.error(e);toast("Qonto ne répond pas. Réessayez plus tard.",6000)}
  finally{if(b){b.disabled=false;b.textContent="Synchroniser"}}}

function ficheHtml(id){const v=S.ventes.find(x=>x.id===id);if(!v)return;const p=prod(v.produitId);const s2=venteStatut(v);const E=encaissements(v);const q=Math.max(1,n(v.quantite)||1);
  const dl=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}):"";
  return`<div class="wrap fiche">
   <div class="fh"><span class="chip ${s2[1]}">${s2[0]}</span><span class="note">${dl(v.date)}</span></div>${v.statut==="En attente de paiement"&&v.paiementEnCours?`<div class="banner warn">Paiement de ${eurC(n(v.paiementEnCours.montant))} en cours chez Qonto depuis le ${new Date(v.paiementEnCours.le).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}. Vous pouvez lancer la préparation ; attendez « Payée » pour expédier.</div>`:""}
   <dl class="kv"><dt>Cliente</dt><dd>${esc(v.client||"")}</dd>${v.telephone?`<dt>Téléphone</dt><dd>${esc(v.telephone)}</dd>`:""}${p&&!isPrestation(p)?`<dt>Livraison</dt><dd>${esc(etapeVente(v))}</dd>`:""}${v.numeroSuivi?`<dt>Suivi</dt><dd>${esc(v.transporteur||"")} ${esc(v.numeroSuivi)}</dd>`:""}</dl>
   <table class="vt fl"><thead><tr><th>Article</th><th class="r">Qté</th><th class="r">Prix</th></tr></thead><tbody>
    <tr><td><b>${esc(v.designation||(p?designation(p):""))}</b>${Array.isArray(v.lotItems)&&v.lotItems.length?`<small>Composé de : ${v.lotItems.map(x=>{const pp=prod(x.produitId);return(x.qte>1?x.qte+" × ":"")+esc(pp?pp.code:"")}).join(", ")}</small>`:""}</td><td class="r">${q}</td><td class="r num">${eurC(venteBrut(v))}</td></tr>
    ${n(v.remise)?`<tr><td>Remise</td><td></td><td class="r num">− ${eurC(n(v.remise))}</td></tr>`:""}${n(v.port)?`<tr><td>${p&&isPrestation(p)?"Déplacement":"Livraison"}</td><td></td><td class="r num">${eurC(n(v.port))}</td></tr>`:""}</tbody></table>
   <div class="ftot big"><span>Total</span><span class="num">${eurC(venteTotal(v))}</span></div>
   <h3 class="sec">Règlements</h3>
   <div class="list">${E.filter(x=>x.m>0).map(x=>`<div class="row" style="cursor:default"><span class="t">${eurC(x.m)}${x.moyen?" · "+esc(x.moyen):""}</span><span class="v"><span class="chip ok">reçu</span></span><span class="s">${dl(x.d)}${x.av?" · acompte":""}</span></div>`).join("")||`<div class="empty">Aucun règlement pour l'instant.</div>`}</div>
   <div class="ftot big"><span>Reste à payer</span><span class="num" style="color:${venteReste(v)?"var(--bad)":"var(--ok)"}">${eurC(venteReste(v))}</span></div>
   ${db&&canWrite&&venteReste(v)>0&&v.statut==="En attente de paiement"?`<div class="mpay"><span class="dk-l">Encaisser les ${eurC(venteReste(v))}</span><button type="button" class="btn" data-act="vpay" data-m="tap" data-id="${esc(v.id)}">Tap to Pay sur ce téléphone</button><div class="g3"><button type="button" class="btn ghost" data-act="vpay" data-m="wa" data-id="${esc(v.id)}">WhatsApp</button><button type="button" class="btn ghost" data-act="vpay" data-m="sms" data-id="${esc(v.id)}">SMS</button><button type="button" class="btn ghost" data-act="vpay" data-m="mail" data-id="${esc(v.id)}">E-mail</button></div><small class="note">Le lien de paiement part seulement quand vous touchez un bouton.</small></div>`:""}
   ${v.commentaire?`<p class="note">${esc(v.commentaire)}</p>`:""}
   <div class="factions">${db&&canWrite?`<button class="btn" data-act="edit" data-col="ventes" data-id="${esc(v.id)}">${venteReste(v)?"Encaisser ou modifier":"Modifier"}</button>`:""}<button class="btn ghost" data-act="vfact" data-id="${esc(v.id)}">Voir la facture</button>${p&&!isPrestation(p)?`<button class="btn ghost" data-act="vexp" data-id="${esc(v.id)}">Expédition · ${expEtapes(v)}/4</button>`:""}</div>
   ${slAskHtml(v)}
  </div>`}
function vFiche(id){const v=S.ventes.find(x=>x.id===id);if(!v)return;const s2=venteStatut(v);
  const sh=$("#sheet");current=null;
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><h2>Vente${v.numero?" "+esc(v.numero):""}</h2><button class="xbtn" data-act="close" aria-label="Fermer">✕</button></div></div>
  ${ficheHtml(id)}`;
  sh.hidden=false;sh.scrollTop=0;document.body.style.overflow="hidden"}
function exChip(d){return""}
function vMatieres(){
  const list=[...S.matieres].sort((a,b)=>(a.nom||"").localeCompare(b.nom||""));
  const rows=list.map(m=>`<button class="row" data-act="edit" data-col="matieres" data-id="${esc(m.id)}"><span class="t">${esc(m.nom)}</span><span class="v num">${prixU(n(m.prix))} / ${esc(m.unite||"unité")}</span><span class="s">${n(m.contenance)>1?eur(n(m.prixCond))+" les "+n(m.contenance)+" "+esc(m.unite||""):""}${m.fournisseur?" · "+esc(m.fournisseur):""}</span></button>`).join("");
  return`${banner()}${stockBar("matieres")}
  ${loadingOr("matieres",`<div class="list">${rows||`<div class="empty">Aucune matière. Touche « + » puis « Matière » pour ajouter un tube de coloration, un oxydant, de la colle…</div>`}</div>`)}
  <p class="note">Les matières choisies dans une vente s'ajoutent au prix de revient de la perruque.</p>`;
}
function enCommande(p){return S.achats.filter(a=>a.produitId===p.id&&!a.dateReception).reduce((t,a)=>t+n(a.quantite),0)}
function vAttente(){
  const list=S.achats.filter(a=>!a.dateReception).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  const rows=list.map(a=>{const p=prod(a.produitId);const j=Math.floor((Date.now()-new Date(a.date).getTime())/864e5);
    return`<div class="docrow row" style="cursor:default"><button class="docinfo linkrow" data-act="edit" data-col="achats" data-id="${esc(a.id)}"><b class="code">${esc(p?p.code:"?")}</b><span>${n(a.quantite)} pièce${n(a.quantite)>1?"s":""} · ${esc(a.fournisseur||"")} · commandé le ${dfr(a.date)}${j>=0?" (il y a "+j+" j)":""}${a.ref?" · "+esc(a.ref):""}</span></button>${db&&canWrite?`<button type="button" class="btn ghost small" data-act="recu" data-id="${esc(a.id)}">Reçu aujourd'hui</button>`:""}</div>`}).join("");
  return`${banner()}${stockBar("attente")}
  ${loadingOr("achats",`<div class="list">${rows||`<div class="empty">Rien en attente de réception.</div>`}</div>`)}
  <p class="note">Une commande entre dans le stock le jour où tu indiques sa réception. Pour une autre date que aujourd'hui, touche la ligne et remplis « Reçu le ».</p>`;
}
async function marquerRecu(b){
  b.disabled=true;try{await db.collection("achats").doc(b.dataset.id).update({dateReception:today(),modifieLe:new Date().toISOString()});toast("Reçu : ajouté au stock")}catch(e){b.disabled=false;toast(dbErr(e))}
}
function stockBar(f){const nb=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)).filter(p=>{const q=stockQty(p);return q!==null&&(q<=0||q<=n(p.seuil))}).length;const nR=S.achats.filter(a=>!a.dateReception).reduce((t,a)=>t+n(a.quantite),0);return filterBar("stockFilter",["promos","tarifs","prix"].includes(f)?"promos":f,[["tout","Stock"],["alerte","À réassortir"+(nb?" · "+nb:"")],["attente","En route"+(nR?" · "+nR:"")],["lots","Lots"],["promos","Promotions"]])}
function stockMore(){const f=S.stockFilter;if(["lots","promos","tarifs","prix"].includes(f))return"";
  return stockMore2()}
function stockSub(){const f=S.stockFilter;const pa=prixAlertes().length;return`<div class="morel"><button type="button" class="sitebtn${f==="tarifs"?" on":""}" data-act="filter" data-name="stockFilter" data-val="tarifs">Grille des prix</button><button type="button" class="sitebtn" data-act="page" data-p="prix">Contrôle des prix${pa?` <span class="chip warn">${pa}</span>`:""}</button></div>`}
function stockMore2(){const f=S.stockFilter;
  return`<details class="plusout"><summary>Plus d'outils</summary><div class="morel">${[["archives","Archivés"],["matieres","Matières"]].map(([k,l])=>`<button type="button" class="sitebtn${f===k?" on":""}" data-act="filter" data-name="stockFilter" data-val="${k}">${l}</button>`).join("")}<button type="button" class="sitebtn" data-act="page" data-p="inventaire">Inventaire</button></div></details>`}
const STOCK_FILTERS=[["tarifs","Tarifs"],["dispo","Disponibles"],["attente","En attente"],["tout","Tout"],["alerte","Ruptures"],["archives","Archivés"],["matieres","Matières"]];
/* ---------- Tarifs : prix fixes de chaque référence, sans passer par une vente ---------- */
function tarifGroupe(p){if(isPrestation(p))return"";if(isBundle(p))return"Bundles "+(p.modele||"");return prepBase(p)===0.5?"Demi-têtes et ponytails":"Perruques"}
const ORD_T={"Simple (SD)":0,"Doublé (DD)":1,"Super doublé (SDD)":2};
function bundleTable(ps){
  const types=[...new Set(ps.map(p=>p.typeBundle||""))].sort((a,b)=>(ORD_T[a]??9)-(ORD_T[b]??9));
  const lgs=[...new Set(ps.map(p=>n(p.longueur)))].sort((a,b)=>a-b);
  const lab=t=>t?t.replace(/\s*\((.*)\)/," $1"):"Type non précisé";
  const cell=(lg,t)=>{const c=ps.filter(p=>n(p.longueur)===lg&&(p.typeBundle||"")===t);if(!c.length)return`<span class="dash">—</span>`;
    return c.map(p=>{const px=prixBaseDe(p),sq=stockQty(p);return`<button type="button" class="cellbtn" data-act="edit" data-col="produits" data-id="${esc(p.id)}"><b class="num">${px>0?eur(px):"—"}</b><span>${sq>0?sq+" en stock":"pas en stock"}${c.length>1?" · "+esc(p.code):""}</span></button>`}).join("")};
  return`<table class="bt"><thead><tr><th>Longueur</th>${types.map(t=>`<th>${esc(lab(t))}</th>`).join("")}</tr></thead><tbody>${lgs.map(lg=>`<tr><th>${lg?lg+"″":"?"}</th>${types.map(t=>`<td>${cell(lg,t)}</td>`).join("")}</tr>`).join("")}</tbody></table>`}
function vTarifs(){
  const q=S.q.trim().toLowerCase();
  let L2=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p));
  if(q)L2=L2.filter(p=>(p.code+" "+designation(p)).toLowerCase().includes(q));
  const G={};for(const p of L2){const g=tarifGroupe(p);(G[g]=G[g]||[]).push(p)}
  const order=Object.keys(G).sort((a,b)=>(a.startsWith("Perr")?0:a.startsWith("Demi")?1:2)-(b.startsWith("Perr")?0:b.startsWith("Demi")?1:2)||a.localeCompare(b));
  const blocs=order.map(g=>{if(g.startsWith("Bundles"))return`<h3 class="sec">${esc(g)}</h3>${bundleTable(G[g])}`;const rows=G[g].sort((a,b)=>(a.modele||"").localeCompare(b.modele||"")||n(a.longueur)-n(b.longueur)).map(p=>{
      const px=prixBaseDe(p);const sq=stockQty(p);const pl=plancherSite(p);
      return`<div class="row" role="button" tabindex="0" data-act="edit" data-col="produits" data-id="${esc(p.id)}"><span class="t">${esc(designation(p))}</span><span class="v num">${px>0?eur(px):"—"}</span><span class="s"><span class="code">${esc(p.code)}</span> · ${sq>0?sq+" en stock":"pas en stock"}${pl?` · plancher ${eur(pl)}`:""}</span></div>`}).join("");
    return`<h3 class="sec">${esc(g)}</h3><div class="list">${rows}</div>`}).join("");
  const opts=SUPS.map(([k,l])=>{const a=n(S.reglages["sup_"+k+"_p"]),b=n(S.reglages["sup_"+k+"_b"]);return a||b?`<tr><td>${esc(l)}</td><td class="num">${a?eur(a):"—"}</td><td class="num">${b?eur(b):"—"}</td></tr>`:""}).join("");
  return`${stockBar("tarifs")}${stockSub()}
  <input class="search" id="q" type="search" placeholder="Chercher : SDD 24, Bob, Cambodian…" value="${esc(S.q)}">
  <p class="note">Prix de vente de chaque référence, options non comprises. Touchez un prix pour le modifier.</p>
  ${loadingOr("produits",blocs||`<div class="empty">Aucune référence.</div>`)}
  <h3 class="sec">Options</h3>
  <table class="tbl"><tr><th>Option</th><th class="num">Perruque</th><th class="num">Par bundle</th></tr>${opts}</table>
  <p class="note">+ collection Premium / Signature / Unique, matières utilisées et livraison (${eur(S.reglages.livraisonFR)} en France, ${eur(S.reglages.livraisonDOM)} DOM). ${lotTexte()?"Remise : "+lotTexte()+".":""}</p>`;
}
/* les grandes familles du stock */
const STK_CATS=["Création","Bundles","Demi-têtes","Ponytails","Closures et frontals"];
function catStock(p){const c=p.construction||"";if(/^Bundle/.test(c))return"Bundles";if(/^Demi-t/.test(c))return"Demi-têtes";if(/^Ponytail/.test(c))return"Ponytails";if(c==="Closure"||c==="Frontal")return"Closures et frontals";return"Création"}
function vStock(){
  if(S.stockFilter==="matieres")return vMatieres();
  if(S.stockFilter==="attente")return vAttente();
  if(S.stockFilter==="tarifs")return vTarifs();
  if(S.stockFilter==="lots")return vLotsTab();
  if(S.stockFilter==="promos"||S.stockFilter==="prix")return vLots();
  let f=S.stockFilter;if(!["tout","alerte","archives"].includes(f))f="tout";let list=S.produits.filter(p=>f==="archives"?p.statut==="Archivé":p.statut!=="Archivé");
  list=list.filter(p=>!isPrestation(p)&&!(p.lotDef&&f!=="archives"&&(stockQty(p)||0)<=0));const withQ=list.map(p=>({p,q:stockQty(p)}));
  let L2=withQ;
  if(f==="dispo")L2=withQ.filter(x=>x.q===null||x.q>0);
  if(f==="alerte")L2=withQ.filter(x=>x.q!==null&&(x.q<=0||x.q<=n(x.p.seuil)));
  const q=S.q.trim().toLowerCase();if(q){const mots=sansAcc(q).split(/\s+/).filter(Boolean);L2=L2.filter(x=>{const t=sansAcc([x.p.code,designation(x.p),x.p.modele,x.p.longueur&&x.p.longueur+"″",x.p.couleur,x.p.typeBundle,x.p.construction,x.p.cheveux].filter(Boolean).join(" "));return mots.every(m=>t.includes(m))})}
  /* Stock par étapes : grande famille → modèle → articles (la recherche saute les étapes) */
  const etapes=f==="tout"&&!q;let fil="";
  if(etapes){const cats=STK_CATS.map(c=>{const xs=L2.filter(x=>catStock(x.p)===c);return{c,xs,pc:xs.reduce((t,x)=>t+Math.max(0,x.q||0),0)}});
    if(!S.stkCat||!STK_CATS.includes(S.stkCat)){
      return`${banner()}${stockBar(f)}
      <input class="search" id="q" type="search" placeholder="Chercher : 22 fluffy, SDD 24, noir…" value="${esc(S.q)}">
      ${loadingOr("produits",`<div class="stkc">${cats.map(o=>`<button type="button" class="stkb${o.xs.length?"":" vide"}" data-act="stk-cat" data-c="${esc(o.c)}"><b>${esc(o.c)}</b><span>${o.xs.length?o.xs.length+" référence"+(o.xs.length>1?"s":"")+" · "+o.pc+" en stock":"aucune référence"}</span></button>`).join("")}</div>`)}
      <p class="note">Le stock compte : stock de départ + achats reçus − ventes + corrections. Un achat sans date de réception n'est pas encore en stock.</p>`}
    L2=L2.filter(x=>catStock(x.p)===S.stkCat);
    const mods={};L2.forEach(x=>{const k=x.p.modele||"Sans modèle";(mods[k]=mods[k]||[]).push(x)});
    if(!S.stkMod||!mods[S.stkMod]){
      return`${banner()}${stockBar(f)}
      <div class="stkfil"><button type="button" class="linkbtn" data-act="stk-cat" data-c="">‹ Stock</button><b>${esc(S.stkCat)}</b></div>
      <div class="stkc">${Object.keys(mods).sort((a,b)=>a.localeCompare(b)).map(m=>{const xs=mods[m];const pc=xs.reduce((t,x)=>t+Math.max(0,x.q||0),0);const rup=xs.filter(x=>x.q!==null&&x.q<=0).length;return`<button type="button" class="stkb" data-act="stk-mod" data-m="${esc(m)}"><b>${esc(m)}</b><span>${xs.length} référence${xs.length>1?"s":""} · ${pc} en stock${rup?` · <em>${rup} en rupture</em>`:""}</span></button>`}).join("")||`<div class="empty">Aucune référence dans ${esc(S.stkCat)}. Touchez « + Nouvel article » pour en créer une.</div>`}</div>`}
    L2=L2.filter(x=>(x.p.modele||"Sans modèle")===S.stkMod);
    fil=`<div class="stkfil"><button type="button" class="linkbtn" data-act="stk-cat" data-c="">‹ Stock</button><button type="button" class="linkbtn" data-act="stk-cat" data-c="${esc(S.stkCat)}">${esc(S.stkCat)}</button><b>${esc(S.stkMod)}</b></div>`}
  const G={};for(const x of L2){const k=x.p.modele||"Sans modèle";(G[k]=G[k]||[]).push(x)}
  const grp=Object.keys(G).sort((a,b)=>a.localeCompare(b)).map(m=>{const it=G[m].sort((a,b)=>((a.q??1)>0?0:1)-((b.q??1)>0?0:1)||(isBundle(a.p)?1:0)-(isBundle(b.p)?1:0)||n(a.p.longueur)-n(b.p.longueur)||(a.p.code||"").localeCompare(b.p.code||""));
    const tot=it.reduce((t,x)=>t+Math.max(0,x.q||0),0);
    return`<section class="skg"><h3 class="skh"><span>${esc(m)}</span><small>${tot} en stock</small></h3><div class="skl">${it.map(skTuile).join("")}</div></section>`}).join("");
  return`${banner()}${stockBar(f)}
  ${fil||`<input class="search" id="q" type="search" placeholder="Chercher : 22 fluffy, SDD 24, noir…" value="${esc(S.q)}">`}
  ${loadingOr("produits",grp||`<div class="empty">Rien ici. Touchez « + Nouvel article » pour créer une référence.</div>`)}
  <p class="note">Le stock compte : stock de départ + achats reçus − ventes + corrections. Un achat sans date de réception n'est pas encore en stock.</p>`;
}
function skTuile({p,q}){const t=skTuile0({p,q});return p.lotDef&&(q||0)>0&&db&&canWrite?`<div class="sktw">${t}<button type="button" class="linkbtn sklot" data-act="lot-defaire" data-id="${esc(p.id)}">Défaire ce lot ancien (code)</button></div>`:t}
function skTuile0({p,q}){
  const ec=q===null?0:enCommande(p);const ph=p.site&&Array.isArray(p.site.photos)?p.site.photos.find(x=>!/^videos\//.test(x)):"";
  const etat=q===null?"":q<=0?"bad":q<=n(p.seuil)?"warn":"ok";
  const det=[isBundle(p)?(p.typeBundle||"").replace(/\s*\(.*\)/,""):"",p.laceTaille,p.couleur,n(p.densite)>0?Math.round(n(p.densite)<10?n(p.densite)*100:n(p.densite))+" %":""].filter(Boolean).join(" · ");
  return`<button type="button" class="skt" data-act="edit" data-col="produits" data-id="${esc(p.id)}">
    <span class="skp">${ph?`<img src="${esc(pubUrl(ph))}" alt="" loading="lazy">`:`<b>${p.longueur?esc(p.longueur)+"″":"—"}</b>`}</span>
    <span class="ski"><b>${p.longueur?esc(p.longueur)+"″ ":""}${isBundle(p)?"Bundle":esc(p.construction||"")}</b><small>${esc(det)}</small><small class="code">${esc(p.code)}${p.site&&p.site.enLigne?" · sur le site":""}${ec?` · ${ec} en route`:""}</small><span class="skx">${prixAff(p)}</span></span>
    <span class="skq ${etat}"><b>${q===null?"—":q}</b><small>${q===null?"":q<=0?"rupture":q<=n(p.seuil)?"bas":"en stock"}</small></span></button>`}
/* ---------- Lots et promotions ---------- */
/* ---------- Créer une promotion : choisir les articles, puis le type (prix de lot, remise %, remise €, nouveau prix) ---------- */
const PR={items:[],type:"lot",val:"",nom:"",debut:"",fin:"",edit:null,q:""};
const PR_TYPES=[["pct","Réduction en %"],["eur","Réduction en €"],["prix","Nouveau prix"]];
function prArticles(){return S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)&&prixBaseDe(p)>0&&!p.lotDef)}
function prRes(){const q=(PR.q||"").trim();if(!q)return"";const ws=nomSimple(q).split(/\s+/).filter(Boolean);
  const r=prArticles().filter(p=>{const t=nomSimple([designation(p),p.code,p.modele,p.longueur,p.couleur,p.construction].join(" "));return ws.every(w=>t.includes(w))}).sort((a,b)=>designation(a).localeCompare(designation(b))).slice(0,8);
  return r.length?r.map(p=>`<button type="button" class="row" data-act="pr-add" data-id="${esc(p.id)}"><span class="t">${esc(designation(p))}</span><span class="v num">${eurC(prixBaseDe(p))}</span><span class="s"><span class="code">${esc(p.code)}</span> · ${Math.max(0,stockQty(p)||0)} en stock · toucher pour ajouter</span></button>`).join(""):`<div class="empty">Aucun article trouvé.</div>`}
function prSel(){return PR.items.map((id,k)=>{const p=prod(id);return p?`<span class="chip">${esc(designation(p))} · ${eurC(prixBaseDe(p))} <button type="button" class="linkbtn" data-act="pr-rm" data-k="${k}" aria-label="Retirer">×</button></span>`:""}).join(" ")}
/* prix final du lot selon la façon choisie : % de remise, € de remise ou prix final */
function prLotPrix(tot){const v=n(PR.val);if(!(v>0))return 0;const m=PR.lotMode||"prix";return r2(m==="pct"?tot*(1-v/100):m==="eur"?tot-v:v)}
function prLot(){const ps=PR.items.map(prod).filter(Boolean);if(ps.length<2)return{err:"Ajoutez au moins 2 articles pour faire un lot."};
  const cnt={};ps.forEach(p=>cnt[p.id]=(cnt[p.id]||0)+1);const items=Object.entries(cnt).map(([produitId,qte])=>({produitId,qte,nom:designation(prod(produitId))}));
  const mods=[...new Set(ps.map(p=>p.modele||""))];const tot=r2(ps.reduce((t,p)=>t+prixBaseDe(p),0));
  const tousB=ps.every(isBundle)&&mods.length===1;const lab=tousB?ps.map(p=>n(p.longueur)).sort((a,b)=>a-b).map(x=>x+"″").join(" + "):items.map(it=>(it.qte>1?it.qte+" × ":"")+lotCourt(prod(it.produitId),false)).join(" + ");
  return{m:mods.length===1?mods[0]:"",items,tot,ps,lab}}
function prCalc(p){const b=prixBaseDe(p),v=n(PR.val);let pc=0;if(PR.type==="pct")pc=v;else if(PR.type==="eur")pc=b>0?Math.round(v/b*10000)/100:0;else if(PR.type==="prix")pc=b>0?Math.round((1-v/b)*10000)/100:0;return{b,pc,apres:pc>0?Math.round(b*(1-pc/100)):b}}
function prMaj(){const o=$("#prOut");if(!o)return;const ps=PR.items.map(prod).filter(Boolean);
  if(!ps.length){o.innerHTML="Cherchez puis touchez un ou plusieurs articles.";return}
  if(PR.type==="lot"){const L=prLot();if(L.err){o.innerHTML=`<span class="err">${esc(L.err)}</span>`;return}
    const b=$("#prBase");if(b)b.textContent=eurLot(L.tot);const v=prLotPrix(L.tot);
    o.innerHTML=`Lot ${esc(L.lab)} : prix de base <b>${eurLot(L.tot)}</b>`+(n(PR.val)>0?(v>0&&v<L.tot?` · prix du lot <b>${eurLot(v)}</b> (−${eurLot(r2(L.tot-v))}, soit −${Math.round((L.tot-v)/L.tot*100)} %)`:` · <span class="err">le prix du lot doit être plus bas que ${eurLot(L.tot)}</span>`):". Choisissez la remise.");return}
  if(!(n(PR.val)>0)){o.innerHTML=PR.type==="pct"?"Entrez la remise en %.":PR.type==="eur"?"Entrez combien d'euros retirer sur chaque article.":"Entrez le nouveau prix.";return}
  o.innerHTML=ps.filter((p,i)=>PR.items.indexOf(p.id)===i).map(p=>{const c=prCalc(p);const pl=n(plancherSite(p));
    return`${esc(designation(p))} : <s>${eurC(c.b)}</s> → <b>${eurC(c.apres)}</b>${c.pc>0?" (−"+String(c.pc).replace(".",",")+" %)":""}${!(c.pc>0&&c.pc<100)?` <span class="chip bad">à revoir</span>`:pl&&c.apres<pl?` <span class="chip bad">sous le prix plancher (${eurC(pl)})</span>`:""}`}).join("<br>")}
/* ---------- Promotions : seulement les réductions de prix (les lots ont leur onglet) ---------- */
function vLots(){
  const ro=!(db&&canWrite);const R=S.reglages||{};if(PR.type==="lot"){prVider();PR.type="pct"}
  const R2=x=>x?dfr(x).slice(0,5):"";
  const promos=S.produits.filter(p=>p.statut!=="Archivé"&&n(p.remisePct)>0).sort((a,b)=>designation(a).localeCompare(designation(b)));
  const lab={pct:"Remise (%)",eur:"Euros en moins sur chaque article",prix:"Nouveau prix (€)"}[PR.type];
  const creer=ro?"":`<div class="calc">
    <label class="field"><span class="l">1. Les articles</span><input id="prQ" type="search" autocomplete="off" placeholder="Chercher : 22 fluffy, pixie 18, SDD…" value="${esc(PR.q)}"></label>
    <div class="list" id="prRes">${prRes()}</div>
    <div id="prSel" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${prSel()}</div>
    <span class="l" style="display:block;margin:10px 0 6px">2. Le type</span>
    <div class="morel">${PR_TYPES.map(([k,l])=>`<button type="button" class="sitebtn${PR.type===k?" on":""}" data-act="pr-type" data-t="${k}">${l}</button>`).join("")}</div>
    <label class="field"><span class="l">3. ${lab}</span><input id="prVal" inputmode="decimal" value="${esc(PR.val)}"></label>
    <p class="calcout" id="prOut"></p>
    <span style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><button type="button" class="btn small" data-act="pr-save">${PR.edit!=null?"Enregistrer les changements":"Créer la promotion"}</button>${PR.edit!=null||PR.items.length?`<button type="button" class="linkbtn" data-act="pr-annuler">${PR.edit!=null?"Annuler la modification":"Tout effacer"}</button>`:""}</span>
  </div>`;
  const lignesP=promos.map(p=>`<div class="row" style="cursor:default"><span class="t">${esc(designation(p))}</span><span class="v num">${prixAff(p)}</span><span class="s"><span class="code">${esc(p.code)}</span>
    ${ro?"":`<span style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px"><button type="button" class="linkbtn" data-act="pr-edit-p" data-id="${esc(p.id)}">Modifier</button><button type="button" class="linkbtn" style="color:var(--bad)" data-act="promo-off" data-id="${esc(p.id)}">Retirer la réduction</button></span>`}</span></div>`).join("");
  const auto=n(R.lotBundlePct)>0||n(R.lotBundleRemise)>0?`<div class="row" style="cursor:default"><span class="t">Remise automatique sur les bundles</span><span class="v num"></span><span class="s">${esc(lotTexte()||"prévue"+(R.lotPctDebut?" du "+R2(R.lotPctDebut):"")+(R.lotPctFin?" au "+R2(R.lotPctFin):""))}${ro?"":` · <button type="button" class="linkbtn" data-act="reglages">Modifier dans les réglages</button>`}</span></div>`:"";
  setTimeout(prMaj,0);
  return`${banner()}${stockBar("promos")}${stockSub()}
  <h2 class="ah2">${PR.edit!=null?"Modifier la réduction":"Créer une promotion"}</h2>
  ${creer}
  <h2 class="ah2" style="margin-top:26px">Promos et réductions en cours</h2>
  <div class="list">${lignesP+auto||`<div class="empty">Aucune réduction pour l'instant.</div>`}</div>`;
}
/* ---------- Lots : les modèles de lots, groupés par modèle de cheveux, avec le stock partagé écrit une fois ---------- */
function lotEtatStock(x){const cnt={};x.ps.forEach(p=>{if(p)cnt[p.id]=(cnt[p.id]||0)+1});const nom=id=>lotCourt(prod(id),x.tousB);
  if(!x.ok)return{ok:false,txt:"il manque "+(x.miss||[]).join(" et ")+" (archivé ou supprimé)"};
  const E=Object.entries(cnt).map(([id,k])=>({id,k,q:Math.max(0,stockQty(prod(id))||0)}));
  if(x.poss>0){const lim=E.filter(e=>Math.floor(e.q/e.k)===x.poss);return{ok:true,txt:x.poss+" possible"+(x.poss>1?"s":"")+" — limité par le "+lim.map(e=>nom(e.id)).join(" et le ")}}
  const manq=E.filter(e=>e.q<e.k);return{ok:false,txt:"il manque "+manq.map(e=>(e.k-e.q)+" × "+nom(e.id)).join(" et ")}}
function vLotsTab(){
  const ro=!(db&&canWrite);if(PR.type!=="lot"){prVider();PR.type="lot"}
  const R2=x=>x?dfr(x).slice(0,5):"";const LT=lotsInfos();
  const creer=ro?"":`<div class="calc">
    <label class="field"><span class="l">1. Les articles du lot (touchez deux fois pour en mettre deux)</span><input id="prQ" type="search" autocomplete="off" placeholder="Chercher : pixie 18, fluffy 22, straight…" value="${esc(PR.q)}"></label>
    <div class="list" id="prRes">${prRes()}</div>
    <div id="prSel" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${prSel()}</div>
    <div class="two"><div class="field"><span class="l">Prix de base (calculé)</span><b class="num" id="prBase" style="font:600 26px var(--display);padding:6px 0">${(()=>{const L=prLot();return L.err?"—":eurLot(L.tot)})()}</b></div><label class="field"><span class="l">Nom (facultatif)</span><input id="prNom" value="${esc(PR.nom)}" placeholder="ex. Black Friday"></label></div>
    <span class="l" style="display:block;margin:6px 0">2. La remise du lot</span>
    <div class="morel">${[["pct","Remise en %"],["eur","Remise en €"],["prix","Prix final"]].map(([k,l])=>`<button type="button" class="sitebtn${(PR.lotMode||"prix")===k?" on":""}" data-act="pr-lotmode" data-t="${k}">${l}</button>`).join("")}</div>
    <label class="field"><span class="l">${{pct:"Remise (%)",eur:"Remise (€)",prix:"Prix du lot (€)"}[PR.lotMode||"prix"]}</span><input id="prVal" inputmode="decimal" value="${esc(PR.val)}"></label>
    <div class="two"><label class="field"><span class="l">Prix de lot du (facultatif)</span><input id="prDebut" type="date" value="${esc(PR.debut)}"></label><label class="field"><span class="l">Au, inclus (facultatif)</span><input id="prFin" type="date" value="${esc(PR.fin)}"></label></div>
    <p class="calcout" id="prOut"></p>
    <span style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><button type="button" class="btn small" data-act="pr-save">${PR.edit!=null?"Enregistrer les changements":"Créer le lot"}</button>${PR.edit!=null||PR.items.length?`<button type="button" class="linkbtn" data-act="pr-annuler">${PR.edit!=null?"Annuler la modification":"Tout effacer"}</button>`:""}</span>
  </div>`;
  const G={};LT.forEach(x=>(G[x.m]=G[x.m]||[]).push(x));
  const groupes=Object.keys(G).sort((a,b)=>a.localeCompare(b)).map(m=>{
    const pids=[...new Set(G[m].flatMap(x=>x.ps.filter(Boolean).map(p=>p.id)))].map(prod).sort((a,b)=>(a.modele||"").localeCompare(b.modele||"")||n(a.longueur)-n(b.longueur));
    const unM=G[m].every(x=>x.tousB);
    const st=pids.map(p=>Math.max(0,stockQty(p)||0)+" × "+lotCourt(p,unM)).join(" · ");
    const rows=G[m].map(x=>{const e=lotEtatStock(x);const dt=x.debut||x.fin?(x.et==="futur"?"prix de lot à partir du "+R2(x.debut):x.et==="fini"?"prix de lot terminé le "+R2(x.fin)+" : prix normal":"prix de lot"+(x.debut?" du "+R2(x.debut):"")+(x.fin?" au "+R2(x.fin):"")):"";
      return`<div class="lotr ${e.ok?"ok":"ko"}"><div class="lotr1"><b>${esc(x.tousB?"Lot "+x.lab:x.lab)}${x.nom?" · "+esc(x.nom):""}</b><span class="num">${eurLot(x.px)}${x.px<x.tot?` <small>(au lieu de ${eurLot(x.tot)})</small>`:""}</span></div>
       <div class="lotr2"><span class="lotst">${esc(e.txt)}</span>${dt?`<small>${esc(dt)}</small>`:""}</div>
       ${ro?"":`<div class="lotr3"><button type="button" class="linkbtn" data-act="pr-edit-lot" data-i="${x.i}">Modifier</button><button type="button" class="linkbtn" style="color:var(--bad)" data-act="lot-offre-del" data-i="${x.i}">Supprimer le lot</button></div>`}</div>`}).join("");
    return`<section class="lotg"><h3 class="lotgh"><span>${esc(m==="Lots mixtes"?"Lots mélangés":m)}</span><small>en stock : ${esc(st)}</small></h3>${rows}</section>`}).join("");
  setTimeout(prMaj,0);
  return`${banner()}${stockBar("lots")}
  ${groupes||`<div class="empty">Aucun modèle de lot pour l'instant.</div>`}
  <p class="note">Un lot ne sort rien du stock à l'avance : le compteur dit combien sont possibles avec le stock du moment. Quand un lot est vendu, chacun de ses articles sort du stock.</p>
  <h2 class="ah2" style="margin-top:26px">${PR.edit!=null?"Modifier le lot":"Créer un modèle de lot"}</h2>
  ${creer}`;
}
document.addEventListener("input",e=>{const id=e.target.id;if(id==="prQ"){PR.q=e.target.value;const r=$("#prRes");if(r)r.innerHTML=prRes()}
  else if(id==="prVal"){PR.val=e.target.value;prMaj()}else if(id==="prNom")PR.nom=e.target.value;else if(id==="prDebut")PR.debut=e.target.value;else if(id==="prFin")PR.fin=e.target.value});
function prVider(){Object.assign(PR,{items:[],val:"",nom:"",debut:"",fin:"",edit:null,q:""})}
function lnLu(){const m=($("#lnM")||{}).value||"";const lg=[...document.querySelectorAll(".lnL")].map(x=>n(x.value)).filter(x=>x>0).sort((a,b)=>a-b);return{m,lg}}
function lnMaj(){const o=$("#lnOut");if(!o)return;const L=lnLu();if(!L.m||!L.lg.length){o.textContent="Choisissez le modèle et la longueur de chaque bundle.";return}
  const x=lotInfo(L,-1);o.innerHTML=`Lot ${esc(L.m)} ${esc(x.lab)} : <b>${eurLot(x.px)}</b>${x.px<x.tot?` <s>${eurLot(x.tot)}</s>`:""} · ${x.ok?(x.poss?x.poss+" possible"+(x.poss>1?"s":"")+" avec le stock":"un bundle manque en stock (vendable sur commande)"):"<span class=\"err\">une longueur n'existe pas pour ce modèle</span>"}`}
async function lotsSet(o,msg){if(o.lotsCompo){o={...o,lotsCompo:o.lotsCompo.map(L=>"rem" in L?L:{...L,...lotPar(L)}),lotsActif:false}}await db.doc("reglages/prix").set({...S.reglages,...o,modifieLe:new Date().toISOString()});S.reglages={...S.reglages,...o};toast(msg);render()}
async function lotAction(a,b){
  try{
    if(a==="pr-add"){const id=b.dataset.id;const p=prod(id);if(!p)return;if(PR.type!=="lot"&&PR.items.includes(id)){toast("Déjà choisi");return}
      PR.items.push(id);PR.q="";render();setTimeout(()=>{const q=$("#prQ");if(q)q.focus()},0);return}
    if(a==="pr-rm"){PR.items.splice(+b.dataset.k,1);render();return}
    if(a==="pr-lotmode"){PR.lotMode=b.dataset.t;PR.val="";render();setTimeout(()=>{const i=$("#prVal");if(i)i.focus()},0);return}
    if(a==="pr-type"){PR.type=b.dataset.t;if(PR.type!=="lot")PR.items=[...new Set(PR.items)];render();return}
    if(a==="pr-annuler"){prVider();render();return}
    if(a==="pr-edit-lot"){const x=lotsInfos()[+b.dataset.i];if(!x)return;if(!x.ok){toast("Un bundle de ce lot n'existe plus : retirez le lot et recréez-le");return}
      Object.assign(PR,{items:x.ps.map(p=>p.id),type:"lot",lotMode:"prix",val:x.rem>0?String(r2(x.tot-x.rem)).replace(".",","):"",nom:x.nom,debut:x.debut,fin:x.fin,edit:+b.dataset.i,q:""});render();setTimeout(()=>{const c=document.querySelector(".calc");if(c)c.scrollIntoView({behavior:"smooth",block:"start"})},50);return}
    if(a==="pr-edit-p"){const p=prod(b.dataset.id);if(!p)return;Object.assign(PR,{items:[p.id],type:"pct",val:String(n(p.remisePct)).replace(".",","),nom:"",debut:"",fin:"",edit:"p",q:""});window.scrollTo(0,0);render();return}
    if(a==="pr-save"){if(!PR.items.length){toast("Choisissez au moins un article");return}
      if(PR.type==="lot"){const L=prLot();if(L.err){toast(L.err);return}const v=prLotPrix(L.tot);if(n(PR.val)>0&&!(v>0)){toast("Remise trop grande");return}if(v>=L.tot){toast("Le prix du lot doit être plus bas que "+eurLot(L.tot));return}
        if(PR.debut&&PR.fin&&PR.fin<PR.debut){toast("La date de fin est avant la date de début");return}
        const nv={m:L.m,items:L.items,rem:v>0?r2(L.tot-v):0,nom:PR.nom.trim(),debut:PR.debut,fin:PR.fin};const arr=lotsDef();
        const sig=its=>its.map(x=>x.produitId+"×"+(n(x.qte)||1)).sort().join("|");const sigN=sig(nv.items);
        const dup=arr.findIndex((y,i)=>i!==PR.edit&&sig(Array.isArray(y.items)?y.items:lotInfo(y,i).ps.filter(Boolean).reduce((a,p)=>{const f=a.find(z=>z.produitId===p.id);f?f.qte++:a.push({produitId:p.id,qte:1});return a},[]))===sigN);
        if(dup>=0&&PR.edit==null){toast("Ce lot existe déjà : touchez « Modifier » dans la liste");return}
        if(PR.edit!=null&&typeof PR.edit==="number")arr[PR.edit]=nv;else arr.push(nv);b.disabled=true;
        const fait=PR.edit!=null?"Lot modifié":"Lot créé";prVider();await lotsSet({lotsCompo:arr},fait);return}
      if(!(n(PR.val)>0)){toast("Entrez la valeur de la réduction");return}
      const ps=[...new Set(PR.items)].map(prod).filter(Boolean);const calc=ps.map(p=>[p,prCalc(p)]);
      if(calc.some(([,c])=>!(c.pc>0&&c.pc<100))){toast("La réduction n'est pas possible sur un des articles");return}
      b.disabled=true;const now=new Date().toISOString();for(const [p,c] of calc)await db.collection("produits").doc(p.id).update({remisePct:c.pc,modifieLe:now});
      prVider();toast(ps.length>1?"Réduction appliquée à "+ps.length+" articles":"Réduction appliquée");render();return}
    if(a==="lot-offre-del"){if(!b.dataset.ok){b.dataset.ok="1";b.textContent="Toucher encore pour supprimer le lot";setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent="Supprimer le lot"}},4000);return}
      const L=lotsDef();L.splice(+b.dataset.i,1);if(typeof PR.edit==="number")prVider();b.disabled=true;await lotsSet({lotsCompo:L},"Modèle de lot supprimé (les bundles restent en stock, les lots déjà formés aussi)");return}
    if(a==="promo-off"){if(!b.dataset.ok){b.dataset.ok="1";b.textContent="Toucher encore pour retirer";setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent="Retirer la réduction"}},4000);return}
      b.disabled=true;await db.collection("produits").doc(b.dataset.id).update({remisePct:"",modifieLe:new Date().toISOString()});toast("Réduction retirée");return}
  }catch(e){b.disabled=false;toast(dbErr(e))}}
/* ---------- Argent : le mois, entrées, sorties, comptes ---------- */
function finSigne(x){return L.natures[x.nature]||1}
function soldeFin(k){return r2(n(soc().banqueDebut)+mouvementsArgent().filter(x=>x.d&&x.c!=="caisse"&&ym(x.d)<=k).reduce((t,x)=>t+x.m,0))}
function entreesMois(k){
  const out=[];
  for(const v of S.ventes){const p=prod(v.produitId);const es=encaissements(v).filter(e=>e.d&&ym(e.d)===k);
    es.forEach((e,i)=>out.push({d:e.d,m:e.m,k:"ventes",html:`<button class="row" data-act="edit" data-col="ventes" data-id="${esc(v.id)}"><span class="t">${esc(v.client||"Cliente")}</span><span class="v num" style="color:var(--ok)">+ ${eur(e.m)}</span><span class="s">${dfr(e.d)} · ${esc(p?p.code:(v.designation||""))}${encaissements(v).length>1?(i===0&&v.avanceType&&v.avanceType!=="Aucune"?" · "+esc(v.avanceType.toLowerCase()):" · solde"):""}</span></button>`}))}
  for(const x of S.financement){if(estTransfert(x)||finSigne(x)<0||ym(x.date)!==k)continue;
    out.push({d:x.date,m:n(x.montant),k:"apports",html:`<button class="row" data-act="edit" data-col="financement" data-id="${esc(x.id)}"><span class="t">${esc(x.description||x.nature)}</span><span class="v num" style="color:var(--ok)">+ ${eur(n(x.montant))}</span><span class="s">${dfr(x.date)} · ${esc(x.nature)}${x.personne?" · "+esc(x.personne):""}</span></button>`})}
  return out.sort((a,b)=>(b.d||"").localeCompare(a.d||""))}
function factChip(path,opt){return path?`<span class="chip ok">facture ✓</span>`:opt?`<span class="chip">justificatif facultatif</span>`:`<span class="chip bad">facture manquante</span>`}
/* un justificatif manque seulement s'il n'est pas marqué facultatif */
function manqueJustif(x){return !x.justificatif&&!x.sansJustif}
function sortiesMois(k){
  const ach=S.achats.filter(a=>ym(a.date)===k);
  const cm={};for(const a of ach){const key=fournKey(a.fournisseur)+"|"+(a.numFacture||a.date);(cm[key]=cm[key]||[]).push(a)}
  const achats=Object.values(cm).map(ls=>{const a=ls[0];const tot=r2(ls.reduce((t,x)=>t+achatTotal(x),0));const path=(ls.find(x=>x.justificatif)||{}).justificatif;
    const recu=ls.every(x=>x.dateReception),paye=ls.every(x=>x.datePaiement);const nb=ls.reduce((t,x)=>t+n(x.quantite),0);
    return{d:a.date,m:tot,html:`<button class="row" data-act="page" data-p="fournisseur" data-id="${esc(fournKey(a.fournisseur))}"><span class="t">${esc(a.fournisseur||"Achat")}</span><span class="v num">− ${eur(tot)}</span><span class="s">${dfr(a.date)} · ${nb} pièce${nb>1?"s":""}${a.numFacture?" · n° "+esc(a.numFacture):""} ${factChip(path,ls.every(x=>x.sansJustif))}${recu?"":`<span class="chip warn">en route</span>`}${paye?"":`<span class="chip warn">à payer</span>`}</span></button>`}});
  const abos=S.abonnements.filter(a=>aboOccurrences(a).includes(k)).map(a=>{const m=aboMontant(a,k),ok=(a.mois||[]).includes(k);
    return{d:k,m,html:`<div class="row" style="cursor:default"><span class="t">${esc(a.fournisseur)}</span><span class="v num">− ${eur(m)}</span><span class="s">${esc(a.description||"")} · ${ok?`<span class="chip ok">prélevé ✓</span>`:`<span class="chip warn">pas encore pointé</span>`} ${db&&canWrite?`<button type="button" class="sitebtn" data-act="pointer" data-id="${esc(a.id)}" data-k="${k}" aria-pressed="${ok}">${ok?"Dépointer":"Pointer : c'est passé"}</button>`:""}</span></div>`}});
  const deps=S.depenses.filter(d=>ym(d.date)===k).map(d=>({d:d.date,m:n(d.montant),html:`<button class="row" data-act="edit" data-col="depenses" data-id="${esc(d.id)}"><span class="t">${esc(d.fournisseur||"Dépense")}</span><span class="v num">− ${eur(n(d.montant))}</span><span class="s">${dfr(d.date)} · ${esc(d.description||d.categorie||"")} ${factChip(d.justificatif,d.sansJustif)}${d.datePaiement?"":`<span class="chip warn">à payer</span>`}</span></button>`}));
  const remb=S.financement.filter(x=>!estTransfert(x)&&finSigne(x)<0&&ym(x.date)===k).map(x=>({d:x.date,m:n(x.montant),html:`<button class="row" data-act="edit" data-col="financement" data-id="${esc(x.id)}"><span class="t">${esc(x.description||x.nature)}</span><span class="v num">− ${eur(n(x.montant))}</span><span class="s">${dfr(x.date)} · ${esc(x.nature)}</span></button>`}));
  const so=L2=>L2.sort((a,b)=>(b.d||"").localeCompare(a.d||""));
  const tot=L2=>r2(L2.reduce((t,x)=>t+x.m,0));
  return{achats:so(achats),abos,deps:so(deps),remb:so(remb),tAchats:tot(achats),tAbos:tot(abos),tDeps:tot(deps),tRemb:tot(remb),total:tot(achats)+tot(abos)+tot(deps)+tot(remb)}}
function aPayer(){
  const M={};const add=(nom,m)=>{const k=fournKey(nom)||"?";(M[k]=M[k]||{k,nom:nom||"Fournisseur",m:0}).m+=m};
  for(const a of S.achats)if(!a.datePaiement)add(a.fournisseur,achatTotal(a));
  for(const d of S.depenses)if(!d.datePaiement)add(d.fournisseur,n(d.montant));
  return Object.values(M).map(x=>({...x,m:r2(x.m)})).filter(x=>x.m>0).sort((a,b)=>b.m-a.m)}
function vFrais(){
  let f=S.fraisFilter;const map={tout:"mois",achats:"mois",depenses:"mois",financement:"mois",entrees:"mois",sorties:"mois"};if(map[f])f=map[f];
  const bar=filterBar("fraisFilter",f==="abonnements"?"comptes":f,[["mois","Le mois"],["annee","L'année"],["comptes","Comptes"]]);
  const k=S.month;let body="";
  if(f==="abonnements"){
    const cur=ym(today());
    const rows=S.abonnements.map(a=>{const occ=aboOccurrences(a).slice(-6);
      return`<div class="row" style="cursor:default"><span class="t">${esc(a.fournisseur)} · ${esc(a.description||"")}</span><span class="v num">${eur(n(a.montant))}</span><span class="s">${esc(a.frequence||"Mensuel")}, le ${esc(a.jour||"?")} · <button class="linkbtn" data-act="edit" data-col="abonnements" data-id="${esc(a.id)}">Modifier</button></span>
      <span class="s" style="flex-direction:column;align-items:flex-start"><span>Mois payés (touche pour pointer) :</span><span class="months">${occ.map(m=>`<button data-act="pointer" data-id="${esc(a.id)}" data-k="${m}" aria-pressed="${(a.mois||[]).includes(m)}" ${canWrite&&db?"":"disabled"}>${esc(monthName(m))}${m===cur?" •":""}${a.montantsMois&&a.montantsMois[m]!==undefined?" · "+eur(aboMontant(a,m)):""}</button>`).join("")||"<span>début à venir</span>"}</span></span></div>`}).join("");
    body=`<h3 class="sec">Charges fixes</h3><div class="list">${rows||`<div class="empty">Aucun abonnement. Touche « + » puis « Abonnement ».</div>`}</div><p class="note">Pointe un mois quand le prélèvement est passé sur le relevé : il compte alors dans la banque et les frais du mois.</p>`;
  } else if(f==="comptes"){
    const R=(attrs,t,sub,badge)=>`<button class="row" ${attrs}><span class="t">${t}${badge?` <span class="chip warn">${badge}</span>`:""}</span><span class="v">›</span><span class="s">${sub}</span></button>`;
    const ju=S.achats.filter(manqueJustif).length+S.depenses.filter(manqueJustif).length+S.financement.filter(manqueJustif).length;
    body=`<div class="list">
      ${R('data-act="filter" data-name="fraisFilter" data-val="abonnements"',"Charges fixes","Abonnements et prélèvements réguliers ; pointés tout seuls quand Qonto les voit passer")}
      ${R('data-act="page" data-p="dettes"',"Ce que la société doit","Avances des associés, à rembourser")}
      ${R('data-act="page" data-p="caisse"',"Caisse (espèces) : "+eur(caisse()),"Ventes et dépenses en liquide, dépôts à la banque")}
    </div><p style="margin-top:18px"><button class="alnk" style="color:var(--muted);font-size:13px" data-act="page" data-p="justificatifs">Justificatifs${ju?" · "+ju+" manquant"+(ju>1?"s":""):""} ›</button></p>`;
  } else if(f==="annee"){
    const R=(attrs,t,sub)=>`<button class="row" ${attrs}><span class="t">${t}</span><span class="v">›</span><span class="s">${sub}</span></button>`;
    body=`<div class="list">
      ${R('data-act="page" data-p="resultat"',"Résultat de l'année","Chiffre d'affaires, charges, bénéfice")}
      ${R('data-act="page" data-p="tva"',"Franchise de TVA","Où vous en êtes par rapport aux plafonds")}
      ${R('data-act="page" data-p="bilan"',"Bilan et ce qu'il faudra payer","Ce que la société possède, ce qu'elle doit, impôts et échéances")}
      ${R('data-act="page" data-p="compta"',"Export pour le comptable","Un mois : tableau Excel et justificatifs")}
    </div>`;
  } else if(f==="entrees"){
    const E=entreesMois(k);const tv=r2(E.filter(x=>x.k==="ventes").reduce((t,x)=>t+x.m,0)),ta=r2(E.filter(x=>x.k==="apports").reduce((t,x)=>t+x.m,0));
    body=`${monthBar()}<div class="band"><span><b class="num" style="color:var(--ok)">${eur(tv+ta)}</b>entré ce mois</span><span><b class="num">${eur(tv)}</b>ventes encaissées</span><span><b class="num">${eur(ta)}</b>apports</span></div>
    <div class="list">${E.map(x=>x.html).join("")||`<div class="empty">Rien n'est entré ce mois-ci.</div>`}</div>
    <p class="note">L'argent réellement reçu ce mois-ci : paiements des clientes (acomptes et soldes, à leur date d'encaissement) et apports des associés.</p>`;
  } else if(f==="sorties"){
    const X=sortiesMois(k);const G=(t,tt,rows,vide)=>`<h3 class="sec" style="display:flex;justify-content:space-between"><span>${t}</span><span>${eur(tt)}</span></h3><div class="list">${rows.map(x=>x.html).join("")||`<div class="empty">${vide}</div>`}</div>`;
    body=`${monthBar()}<div class="band"><span><b class="num">${eur(X.total)}</b>sorti ce mois</span><span><b class="num">${X.achats.length+X.deps.length}</b>facture${X.achats.length+X.deps.length>1?"s":""}</span><span><b class="num${(X.achats.concat(X.deps)).some(x=>x.html.includes("facture manquante"))?" warnv":""}">${X.achats.concat(X.deps).filter(x=>x.html.includes("facture manquante")).length}</b>facture(s) manquante(s)</span></div>
    ${G("Achats de marchandise",X.tAchats,X.achats,"Aucun achat ce mois-ci.")}
    ${G("Abonnements",X.tAbos,X.abos,"Aucun abonnement ce mois-ci.")}
    ${G("Dépenses",X.tDeps,X.deps,"Aucune dépense ce mois-ci.")}
    ${X.remb.length?G("Remboursements",X.tRemb,X.remb,""):""}
    <p class="note">Rangé par date de facture. Un achat ouvre la fiche du fournisseur, avec la commande et sa facture.</p>`;
  } else {
    const E=entreesMois(k);const tv=r2(E.filter(x=>x.k==="ventes").reduce((t,x)=>t+x.m,0)),ta=r2(E.filter(x=>x.k==="apports").reduce((t,x)=>t+x.m,0));
    const X=sortiesMois(k),m=moisStats(k),cur=k===ym(today()),ap=aPayer();
    const mv=[...E,...X.achats,...X.abos,...X.deps,...X.remb].sort((a,b)=>(b.d||"").localeCompare(a.d||""));
    const six=[5,4,3,2,1,0].map(i=>{const km=addMonths(k,-i);const e=r2(entreesMois(km).reduce((t,x)=>t+x.m,0)),o=r2(sortiesMois(km).total);return{km,e,o}});const mx=Math.max(1,...six.flatMap(x=>[x.e,x.o]));
    const ent=r2(tv+ta),res=r2(ent-X.total);
    body=`${monthBar()}
    <div class="aks a3"><div class="ak" style="cursor:default"><span>Entré ce mois</span><b class="num">${eurC(ent)}</b><small>ventes ${eurC(tv)}${ta?" · apports "+eurC(ta):""}</small></div><div class="ak" style="cursor:default"><span>Sorti ce mois</span><b class="num">${eurC(X.total)}</b><small>achats, dépenses, charges fixes</small></div><div class="ak" style="cursor:default"><span>Reste</span><b class="num" style="color:${res<0?"var(--bad)":"inherit"}">${eurC(res)}</b><small>résultat du mois : ${eurC(m.res)}</small></div></div>
    <div class="dks" style="margin-top:4px">${[["Charges fixes",X.tAbos,X.abos],["Achats de marchandise",X.tAchats,X.achats],["Autres dépenses",r2(X.tDeps+(X.tRemb||0)),[...X.deps,...X.remb]]].map(([t,tt,L3])=>`<div class="dk"><span class="dk-l">${t}</span><b class="dk-v" style="font-size:30px">${eurC(tt)}</b><small>${L3.length} ligne${L3.length>1?"s":""}</small></div>`).join("")}</div>
    <div class="acols">
     <section class="asec"><h2 class="ah2">Mouvements du mois</h2><div class="list">${mv.map(x=>x.html).join("")||`<div class="empty">Aucun mouvement ce mois-ci.</div>`}</div>
      ${ap.length?`<h2 class="ah2" style="margin-top:30px">À payer</h2><div class="list">${ap.map(x=>`<button class="row" data-act="page" data-p="fournisseur" data-id="${esc(x.k)}"><span class="t">${esc(x.nom)}</span><span class="v num">${eurC(x.m)}</span></button>`).join("")}</div>`:""}</section>
     <div>
      <section class="asec"><h2 class="ah2">En banque</h2><div class="money-big num">${eurC(cur?tresorerie():soldeFin(k))}</div><p class="note">${cur?"Estimé aujourd'hui":"Fin "+esc(monthName(k))} · doit correspondre au relevé Qonto.${caisse()?` + ${eurC(caisse())} en espèces (<button class="alnk" data-act="page" data-p="caisse">caisse</button>).`:""}</p></section>
      <section class="asec"><h2 class="ah2">6 derniers mois</h2><div class="mleg"><span><i></i>Encaissé</span><span><i class="o"></i>Sorties</span></div>
       <div class="mbars">${six.map(x=>`<div class="mr"><span class="note" style="text-transform:capitalize">${esc(new Date(x.km+"-15T12:00:00").toLocaleDateString("fr-FR",{month:"short"}))}</span><span class="tr"><i style="width:${x.e/mx*100}%"></i><i class="o" style="width:${x.o/mx*100}%"></i></span><span class="r num">${x.e-x.o>=0?"+":"−"} ${eurC(Math.abs(r2(x.e-x.o)))}</span></div>`).join("")}</div></section>
     </div>
    </div>`;
  }
  return`${banner()}${bar}${loadingOr("depenses",body)}`;
}

/* ---------- caisse : les espèces ---------- */
function pCaisse(){
  const L2=mouvementsArgent().filter(x=>x.c==="caisse"&&x.d).sort((a,b)=>(b.d||"").localeCompare(a.d||""));
  const ro=!(db&&canWrite);
  const lib=x=>x.col==="ventes"?(x.o.client||"Vente"):x.col?(x.o.fournisseur||"Dépense"):(x.o.description||x.o.nature);
  const sous=x=>x.col==="ventes"?"Vente payée en espèces":x.col==="depenses"?"Dépense payée en espèces"+(x.o.description?" · "+x.o.description:""):x.col==="achats"?"Achat payé en espèces":x.o.nature;
  return`${pageHead("Caisse (espèces)","L'argent liquide : ventes payées en espèces, dépenses payées en liquide, dépôts à la banque. Il ne passe pas par Qonto.")}
  <section class="hero"><p class="eyebrow">En caisse aujourd'hui</p><div class="money-big num">${eur(caisse())}</div><small>Compte l'argent liquide de temps en temps : il doit correspondre à ce chiffre.</small></section>
  ${ro?"":`<div class="acts small"><button class="act main" data-act="new" data-col="financement" data-pre="depot"><b>Dépôt à la banque</b><span>Les espèces passent sur Qonto</span></button><button class="act" data-act="new" data-col="financement" data-pre="retrait"><b>Retrait pour la caisse</b><span>Retrait au distributeur pour la caisse</span></button></div>`}
  <div class="list">${L2.map(x=>`<button class="row" data-act="edit" data-col="${x.col||"financement"}" data-id="${esc(x.o.id)}"><span class="t">${esc(lib(x))}</span><span class="v num" style="color:${x.m>0?"var(--ok)":"inherit"}">${x.m>0?"+":"−"} ${eur(Math.abs(x.m))}</span><span class="s">${dfr(x.d)} · ${esc(sous(x))}</span></button>`).join("")||`<div class="empty">Aucun mouvement en espèces. Une vente ou une dépense avec le moyen « Espèces » apparaît ici toute seule.</div>`}</div>
  <p class="note">Une vente payée en espèces reste une vente normale, avec sa facture. Ne dépose pas les espèces de la société sur un compte personnel.</p>`}

/* ---------- Carnet : clientes et fournisseurs ---------- */
function vCarnet(){
  const t=S.carnetTab==="fournisseurs"?"fournisseurs":"clientes";
  const nC=clientesListe().length,nF=fournisseursListe().length;
  const pole=(k,ti,sub)=>`<button type="button" class="pole${t===k?" on":""}" data-act="filter" data-name="carnetTab" data-val="${k}" aria-pressed="${t===k}"><b>${ti}</b><span>${sub}</span></button>`;
  return`${banner()}<div class="poles">${pole("clientes","Clients",nC+" cliente"+(nC>1?"s":"")+" · dossiers, ventes, devis, factures, colis")}${pole("fournisseurs","Fournisseurs",nF+" fournisseur"+(nF>1?"s":"")+" · contacts, commandes, factures, documents")}</div>${t==="clientes"?carnetClientes()+`<p style="margin-top:22px"><button class="alnk" style="color:var(--muted);font-size:13px" data-act="page" data-p="factures">Voir toutes les factures ›</button></p>`:carnetFournisseurs()}`}
function carnetClientes(){
  const q=nomSimple(S.cq||"");let L2=clientesListe().sort((a,b)=>sansAcc(nomFamille(a.nom)).localeCompare(sansAcc(nomFamille(b.nom)),"fr"));if(q)L2=L2.filter(c=>nomSimple(c.nom+" "+c.email+" "+c.tel+" "+c.ville).includes(q));
  const dispo=new Set(L2.map(c=>lettreDe(nomFamille(c.nom))));const lt=S.cLettre||"";if(lt&&!q)L2=L2.filter(c=>lettreDe(nomFamille(c.nom))===lt);
  return`<input class="search" id="cq" type="search" placeholder="Chercher une cliente : nom, téléphone, e-mail, ville" value="${esc(S.cq||"")}" autocomplete="off">${barreLettres("cLettre",q?"":lt,dispo)}
  ${sp(`${loadingOr("ventes",`<div class="cgrid">${L2.map(c=>{const amb=ambDe(c.nom,c.email,c.tel);const du=r2(c.ventes.reduce((t,v)=>t+venteReste(v),0));const ini=c.nom.split(/\s+/).map(x=>x[0]||"").join("").slice(0,2).toUpperCase();return`<button class="ccard" data-act="page" data-p="client" data-id="${esc(c.key)}"><span class="cc1"><span class="cav">${esc(ini)}</span><span><b>${esc(c.nom)}</b><small>${esc(c.ville||"")}${c.ville?" · ":""}dernier achat le ${dfr(c.der)}</small></span></span><span class="cc2"><span class="note">${c.nb} achat${c.nb>1?"s":""} · ${eurC(c.total)}</span>${amb?`<span class="chip amb">Ambassadrice</span>`:""}${du?`<span class="chip bad">Doit ${eurC(du)}</span>`:""}</span></button>`}).join("")||`<div class="empty">${q?"Aucune cliente trouvée.":"Pas encore de cliente : elles apparaissent dès la première vente."}</div>`}</div>`)}`,"client",L2[0]&&L2[0].key)}`}
/* même fournisseur même s'il est écrit un peu différemment (majuscules, accents, « Co., Ltd. »…) */
function fournKey(s){return nomSimple(s).replace(/[.,()&'’\-]/g," ").replace(/\b(co|ltd|limited|company|sarl|sasu|sas|inc|llc|gmbh|eurl|sa)\b/g," ").replace(/\s+/g," ").trim()}
function commandes(achats){
  const M={};for(const a of achats){const k=a.numFacture||a.date||a.id;(M[k]=M[k]||[]).push(a)}
  return Object.values(M).map(ls=>{ls.sort((a,b)=>(a.date||"").localeCompare(b.date||""));
    return{date:ls[0].date,num:ls[0].numFacture||"",lignes:ls,total:r2(ls.reduce((t,x)=>t+achatTotal(x),0)),recu:ls.every(x=>x.dateReception),paye:ls.every(x=>x.datePaiement),path:(ls.find(x=>x.justificatif)||{}).justificatif||"",docId:(ls.find(x=>x.justificatif)||ls[0]).id}}).sort((a,b)=>(b.date||"").localeCompare(a.date||""))}
function fournisseursListe(){
  const M=new Map();const rank={achat:0,abo:1,dep:2};
  const get=(nom,type)=>{nom=String(nom||"").trim();const k=fournKey(nom);if(!k)return null;let f=M.get(k);
    if(!f){f={key:k,nom,type,achats:[],depenses:[],abos:[],pays:""};M.set(k,f)}
    if(nom.length>f.nom.length)f.nom=nom;if(rank[type]<rank[f.type])f.type=type;return f};
  for(const a of S.achats){const f=get(a.fournisseur,"achat");if(f){f.achats.push(a);if(a.pays)f.pays=a.pays}}
  for(const a of S.abonnements){const f=get(a.fournisseur,"abo");if(f)f.abos.push(a)}
  for(const d of S.depenses){const f=get(d.fournisseur,"dep");if(f)f.depenses.push(d)}
  return[...M.values()].map(f=>{const cmds=commandes(f.achats);
    const paye=r2(f.achats.filter(a=>a.datePaiement).reduce((t,a)=>t+achatTotal(a),0)+f.depenses.filter(d=>d.datePaiement).reduce((t,d)=>t+n(d.montant),0)+f.abos.reduce((t,a)=>t+aboPaid(a),0));
    const apayer=r2(f.achats.filter(a=>!a.datePaiement).reduce((t,a)=>t+achatTotal(a),0)+f.depenses.filter(d=>!d.datePaiement).reduce((t,d)=>t+n(d.montant),0));
    const enRoute=cmds.filter(c=>!c.recu).length;
    const der=[...f.achats.map(a=>a.date),...f.depenses.map(d=>d.date),...f.abos.flatMap(a=>(a.mois||[]).map(m=>m+"-01"))].filter(Boolean).sort().pop()||"";
    const abo=f.abos.find(a=>!a.fin||a.fin>=today());
    const parts=[];if(f.pays)parts.push(f.pays);if(cmds.length)parts.push(cmds.length+" commande"+(cmds.length>1?"s":""));if(f.depenses.length)parts.push(f.depenses.length+" dépense"+(f.depenses.length>1?"s":""));if(abo)parts.push((abo.description||"abonnement")+" · "+eur(n(abo.montant))+" / mois");if(enRoute)parts.push(enRoute+" colis en route");
    return{...f,cmds,paye,apayer,enRoute,der,resume:parts.join(" · ")}}).sort((a,b)=>(b.der||"").localeCompare(a.der||""))}
function carnetFournisseurs(){
  const q=nomSimple(S.fq||"");let L2=fournisseursListe().sort((a,b)=>sansAcc(a.nom).localeCompare(sansAcc(b.nom),"fr"));if(q)L2=L2.filter(f=>nomSimple(f.nom+" "+f.pays+" "+f.resume).includes(q));
  const dispo=new Set(L2.map(f=>lettreDe(f.nom)));const lt=S.fLettre||"";if(lt&&!q)L2=L2.filter(f=>lettreDe(f.nom)===lt);
  const row=f=>`<button class="row" data-act="page" data-p="fournisseur" data-id="${esc(f.key)}"><span class="t">${esc(f.nom)}</span><span class="v num">${eur(f.paye+f.apayer)}</span><span class="s">${esc(f.resume)}${f.apayer?` <span class="chip warn">à payer ${eur(f.apayer)}</span>`:""}</span></button>`;
  const G=(t,type)=>{const r=L2.filter(f=>f.type===type);return r.length?`<h3 class="sec">${t}</h3><div class="list">${r.map(row).join("")}</div>`:""};
  return`<input class="search" id="fq" type="search" placeholder="Chercher un fournisseur : nom, pays" value="${esc(S.fq||"")}" autocomplete="off">${barreLettres("fLettre",q?"":lt,dispo)}
  ${loadingOr("achats",(G("Marchandise","achat")+G("Abonnements","abo")+G("Dépenses et services","dep"))||`<div class="empty">${q?"Aucun fournisseur trouvé.":"Les fournisseurs apparaissent dès le premier achat, la première dépense ou le premier abonnement."}</div>`)}
  <p class="note">Créés tout seuls à partir des achats, dépenses et abonnements. Un même fournisseur écrit un peu différemment (majuscules, accents, « Co., Ltd. ») est regroupé. Un clic : toutes ses commandes et toutes ses factures.</p>`}
function pFournisseur(key){
  const f=fournisseursListe().find(x=>x.key===key);
  const back=`<div class="pagehead noprint"><button class="linkbtn back" data-act="goto" data-tab="carnet" data-filter="fournisseurs">‹ Retour</button></div>`;
  if(!f)return`${back}<div class="empty">Fournisseur introuvable.</div>`;
  const ro=!(db&&canWrite);
  const items=[];
  for(const c of f.cmds){const nb=c.lignes.reduce((t,x)=>t+n(x.quantite),0);const ids=c.lignes.map(x=>x.id).join(",");
    const lignes=c.lignes.map(a=>{const p=prod(a.produitId);const pu=n(a.prixUnit);return`<button type="button" data-act="edit" data-col="achats" data-id="${esc(a.id)}">${n(a.quantite)} × ${esc(p?designation(p):"article ?")} · ${pu?(a.devise&&a.devise!=="EUR"?pu+" "+esc(a.devise):eur(pu))+" pièce":""}</button>`}).join("");
    const dates=[];if(c.paye){const dp=c.lignes.map(x=>x.datePaiement).sort().pop();dates.push("payée le "+dfr(dp))}if(c.recu){const dr=c.lignes.map(x=>x.dateReception).sort().pop();dates.push("reçue le "+dfr(dr))}
    items.push({d:c.date,html:`<div class="card"><span class="top"><b>${c.num?"Commande n° "+esc(c.num):"Commande du "+dfr(c.date)}</b><b class="num">${eur(c.total)}</b></span>
      <span class="lines">${lignes}<span>${dfr(c.date)} · ${nb} pièce${nb>1?"s":""}${dates.length?" · "+dates.join(" · "):""}</span></span>
      <span class="chips">${c.recu?`<span class="chip ok">reçue · en stock</span>`:`<span class="chip warn">en route · pas encore reçue</span>`}${c.paye?"":`<span class="chip warn">à payer</span>`} ${docCtl("achats",c.docId,c.path,"set")}
      ${ro?"":`${c.recu?"":`<button type="button" class="sitebtn" data-act="recu-cmd" data-col="achats" data-ids="${esc(ids)}">Marquer reçue</button>`}${c.paye?"":`<button type="button" class="sitebtn" data-act="payer-cmd" data-col="achats" data-ids="${esc(c.lignes.filter(x=>!x.datePaiement).map(x=>x.id).join(","))}">Marquer payée</button>`}`}</span></div>`})}
  for(const d of f.depenses)items.push({d:d.date,html:`<div class="card"><span class="top"><b>${esc(d.description||d.categorie||"Dépense")}</b><b class="num">${eur(n(d.montant))}</b></span>
    <span class="lines"><button type="button" data-act="edit" data-col="depenses" data-id="${esc(d.id)}">${dfr(d.date)}${d.numFacture?" · n° "+esc(d.numFacture):""}${d.categorie?" · "+esc(d.categorie):""} · ouvrir</button></span>
    <span class="chips">${d.datePaiement?`<span class="chip ok">payée</span>`:`<span class="chip warn">à payer</span>`} ${docCtl("depenses",d.id,d.justificatif,"set")}${ro||d.datePaiement?"":` <button type="button" class="sitebtn" data-act="payer-cmd" data-col="depenses" data-ids="${esc(d.id)}">Marquer payée</button>`}</span></div>`});
  items.sort((a,b)=>(b.d||"").localeCompare(a.d||""));
  const byM={};for(const x of items){const m=ym(x.d)||"";(byM[m]=byM[m]||[]).push(x.html)}
  const mois=Object.keys(byM).sort().reverse().map(m=>`<h3 class="sec">${m?esc(monthName(m)):"Sans date"}</h3><div class="cards">${byM[m].join("")}</div>`).join("");
  const abos=f.abos.length?`<h3 class="sec">Abonnements</h3><div class="list">${f.abos.map(a=>`<button class="row" data-act="edit" data-col="abonnements" data-id="${esc(a.id)}"><span class="t">${esc(a.description||"Abonnement")}</span><span class="v num">${eur(n(a.montant))} / ${esc((a.frequence||"Mensuel").toLowerCase()==="mensuel"?"mois":a.frequence)}</span><span class="s">depuis le ${dfr(a.debut)}${a.fin?" · jusqu'au "+dfr(a.fin):""} · ${(a.mois||[]).length} prélèvement${(a.mois||[]).length>1?"s":""} pointé${(a.mois||[]).length>1?"s":""} · ${eur(aboPaid(a))} payés</span></button>`).join("")}</div>`:"";
  /* ce que tu lui achètes : dernier prix de chaque article, comparé à la fourchette */
  const P={};for(const a of [...f.achats].sort((x,y)=>(x.date||"").localeCompare(y.date||""))){if(!a.produitId)continue;const o=P[a.produitId]=P[a.produitId]||{q:0,a:null};o.q+=n(a.quantite);o.a=a}
  const quoi=Object.entries(P).map(([id,o])=>{const p=prod(id);if(!p)return"";const a=o.a;const pu=n(a.prixUnit);const v=prixAchatEur(a);const c=catAchat(p);const F=c&&n(p.longueur)?fourchetteDe(c,p.longueur):null;
    const rep=F&&!F.vide&&v>0?(v>F.max?`<span class="chip warn">⬆ au-dessus de la fourchette</span>`:v<F.min?`<span class="chip ok">⬇ bon prix</span>`:`<span class="chip">✓ dans la fourchette</span>`):"";
    return`<button class="row" data-act="edit" data-col="produits" data-id="${esc(id)}"><span class="t">${esc(designation(p))}</span><span class="v num">${a.devise&&a.devise!=="EUR"?pu+" "+esc(a.devise):eur(pu)}</span><span class="s">${o.q} pièce${o.q>1?"s":""} achetée${o.q>1?"s":""} · dernier prix ${eur(v)} ${rep}</span></button>`}).join("");
  return`${back}
  <div><h2 class="ptitle">${esc(f.nom)}</h2><p class="note">${esc(f.resume)}</p></div>
  ${fourFiche(f,ro)}
  ${ro?"":`<div class="acts small">${f.type!=="dep"?`<button class="act main" data-act="four-achat" data-id="${esc(f.key)}"><b>+ Achat chez lui</b><span>Fournisseur déjà rempli</span></button>`:""}<button class="act${f.type==="dep"?" main":""}" data-act="four-dep" data-id="${esc(f.key)}"><b>+ Dépense chez lui</b><span>Frais, service, matériel</span></button></div>`}
  <div class="grid2 g4">
    <div class="tile"><span>Commandes</span><b class="num">${f.cmds.length+f.depenses.length}</b><span>${f.cmds.length} achat${f.cmds.length>1?"s":""}, ${f.depenses.length} dépense${f.depenses.length>1?"s":""}</span></div>
    <div class="tile"><span>Payé</span><b class="num">${eur(f.paye)}</b><span>depuis le début</span></div>
    <div class="tile"><span>À payer</span><b class="num" style="color:${f.apayer?"var(--warn)":"inherit"}">${eur(f.apayer)}</b><span>${f.apayer?"pas encore réglé":"rien à régler"}</span></div>
    <div class="tile"><span>En route</span><b class="num">${f.enRoute}</b><span>colis pas encore reçu${f.enRoute>1?"s":""}</span></div>
  </div>
  ${mois}${abos}
  ${quoi?`<h3 class="sec">Ce que tu lui achètes</h3><div class="list">${quoi}</div>`:""}`}
async function lotUpdate(b,champ){const ids=(b.dataset.ids||"").split(",").filter(Boolean);if(!ids.length)return;b.disabled=true;
  try{for(const id of ids)await db.collection(b.dataset.col).doc(id).update({[champ]:today(),modifieLe:new Date().toISOString()});toast(champ==="dateReception"?"Reçue : ajoutée au stock":"Marquée payée")}catch(e){b.disabled=false;toast(dbErr(e))}}


/* ---------- lots formés : les bundles sortent du stock, le lot y entre ; « défaire » fait l'inverse ---------- */
function lotCle(L){return L.m+"|"+[...L.lg].map(n).sort((a,b)=>a-b).join("-")}
function lotsFormes(){return S.produits.filter(p=>p.lotDef&&p.statut!=="Archivé")}
async function lotFormer(i,b){const L=lotsDef()[i];if(!L)return;const x=lotInfo(L,i);if(!x.ok||x.poss<1){toast("Il manque un bundle en stock pour former ce lot");return}
  b.disabled=true;const now=new Date().toISOString(),date=today(),cle=lotCle(L);
  try{let lp=S.produits.find(p=>p.lotDef===cle);const cout=r2(x.ps.reduce((t,p)=>t+coutMoyen(p),0));
    if(!lp){const body={type:"Marchandise",construction:"Lot "+x.lab,modele:L.m,lotDef:cle,lotItems:x.ps.map(p=>({produitId:p.id,qte:1})),prixBase:x.px,prixAchat:cout,seuil:0,stockDepart:0,statut:"Actif",couleur:(x.ps[0]||{}).couleur||"",cheveux:(x.ps[0]||{}).cheveux||"",code:uniqueCode("LOT-"+String(L.m).replace(/[^A-Za-z]/g,"").slice(0,4).toUpperCase()+"-"+x.lg.join("-")),creeLe:now,modifieLe:now,excel:"nouveau"};
      const ref=db.collection("produits").doc();await ref.set(body);lp={id:ref.id,...body};S.produits.push(lp)}
    const lien=crypto.randomUUID();
    for(const p of x.ps)await db.collection("mouvements").doc().set({date,produitId:p.id,motif:"Transformation (sortie)",quantite:1,commentaire:"Formation du lot "+lp.code,lienTransfo:lien,versProduitId:lp.id,creeLe:now,modifieLe:now,par:myId||"",sansJustif:true,excel:"nouveau"});
    await db.collection("mouvements").doc().set({date,produitId:lp.id,motif:"Transformation (entrée)",quantite:1,commentaire:"Lot formé : "+x.ps.map(p=>p.code).join(" + "),lienTransfo:lien,coutUnitaire:cout,creeLe:now,modifieLe:now,par:myId||"",sansJustif:true,excel:"nouveau"});
    toast("Lot formé : "+lp.code)}catch(e){toast(dbErr(e))}finally{b.disabled=false}}
async function lotDefaire(id,b){const lp=prod(id);if(!lp||!Array.isArray(lp.lotItems))return;if((stockQty(lp)||0)<1){toast("Aucun lot de ce type en stock");return}
  if(b)b.disabled=true;const now=new Date().toISOString(),date=today(),lien=crypto.randomUUID();
  try{await db.collection("mouvements").doc().set({date,produitId:lp.id,motif:"Transformation (sortie)",quantite:1,commentaire:"Lot défait",lienTransfo:lien,creeLe:now,modifieLe:now,par:myId||"",sansJustif:true,excel:"nouveau"});
    for(const it of lp.lotItems)await db.collection("mouvements").doc().set({date,produitId:it.produitId,motif:"Transformation (entrée)",quantite:n(it.qte)||1,commentaire:"Lot "+lp.code+" défait",lienTransfo:lien,deProduitId:lp.id,creeLe:now,modifieLe:now,par:myId||"",sansJustif:true,excel:"nouveau"});
    toast("Lot défait : les bundles sont de nouveau en stock");if(current&&current.col==="ventes"){const sel=$("#produitId");if(sel)sel.dispatchEvent(new Event("change",{bubbles:true}))}}catch(e){toast(dbErr(e))}finally{if(b)b.disabled=false}}
/* dans une vente : bundle en rupture, mais contenu dans un lot formé */
function ruptureLot(pid){const p=prod(pid);if(!p||!isBundle(p)||(stockQty(p)||0)>0)return"";const lp=lotsFormes().find(x=>(stockQty(x)||0)>0&&(x.lotItems||[]).some(it=>it.produitId===pid));
  return`<div class="rupt" role="alert"><span>Plus de ${esc(designation(p))} seul en stock.${lp?" Le "+esc(designation(lp))+" le contient.":""}</span>${lp&&db&&canWrite?`<button type="button" class="btn ghost small" data-act="lot-defaire" data-id="${esc(lp.id)}">Défaire le lot (code)</button>`:""}</div>`}

/* ---------- fiche fournisseur : contacts, boutique, notes, documents (réglages/fournisseurs) ---------- */
function fourInfos(key){return((S.fourFiches||{})[key])||{}}
function fourFiche(f,ro){const x=fourInfos(f.key);const L2=[["Contact",x.contact],["Téléphone / WhatsApp",x.tel],["WeChat",x.wechat],["E-mail",x.email],["Adresse",x.adresse],["Boutique",x.lien?`<a href="${esc(x.lien)}" target="_blank" rel="noopener">${esc(x.lien.replace(/^https?:\/\//,"").slice(0,40))} ›</a>`:""]].filter(r=>r[1]);
  const docs=Array.isArray(x.docs)?x.docs:[];
  return`<section class="dk" style="margin:14px 0 18px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><span class="dk-l">Fiche fournisseur</span>${ro?"":`<button class="alnk" data-act="four-fiche" data-id="${esc(f.key)}">${L2.length||x.notes?"Modifier":"Compléter la fiche"} ›</button>`}</div>
   ${L2.length?`<div class="ffg">${L2.map(([l,v])=>`<div><span class="dk-l">${l}</span><span>${l==="Boutique"?v:esc(v)}</span></div>`).join("")}</div>`:`<p class="note" style="margin:0">Adresse, contact, WhatsApp, WeChat, lien de la boutique : rien n'est encore rempli.</p>`}
   ${x.notes?`<p style="margin:6px 0 0;white-space:pre-line">${esc(x.notes)}</p>`:""}
   <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px"><span class="dk-l">Documents</span>${docs.map((d,i)=>`<span class="docctl"><span class="attlink hint" data-att="${esc(d.path)}">${esc(d.nom||"document")}</span></span>`).join("")}${ro||!assets?"":`<button type="button" class="alnk" data-act="four-doc" data-id="${esc(f.key)}">+ Ajouter un document</button>`}</div></section>`}
function openFourFiche(key){const f=fournisseursListe().find(x=>x.key===key);if(!f)return;const x=fourInfos(key);current={col:"fourFiche",id:key};const sh=$("#sheet");
  const t=(k,l,ph)=>F("ff_"+k,l,`<input id="ff_${k}" value="${esc(x[k]||"")}" placeholder="${esc(ph||"")}" autocomplete="off">`);
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>${esc(f.nom)}</h2><button class="linkbtn" data-act="four-fiche-save">Enregistrer</button></div></div>
  <div class="wrap"><form class="f" id="form" novalidate>${t("contact","Contact","ex. Mme Li · ventes")}<div class="two">${t("tel","Téléphone / WhatsApp","+86 …")}${t("wechat","WeChat")}</div>${t("email","E-mail")}${t("adresse","Adresse")}${t("lien","Lien de la boutique","https://…")}
  ${F("ff_notes","Notes",`<textarea id="ff_notes" rows="4">${esc(x.notes||"")}</textarea>`)}<p class="err" id="formErr" hidden></p><button class="btn" type="button" data-act="four-fiche-save">Enregistrer</button></form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden"}
async function fourFicheSave(){const key=current&&current.id;if(!key)return;const v=k=>(($("#ff_"+k)||{}).value||"").trim();const x={...fourInfos(key),contact:v("contact"),tel:v("tel"),wechat:v("wechat"),email:v("email"),adresse:v("adresse"),lien:v("lien"),notes:v("notes"),modifieLe:new Date().toISOString()};
  if(x.lien&&!/^https?:\/\//.test(x.lien))x.lien="https://"+x.lien;
  try{const all={...(S.fourFiches||{}),[key]:x};await db.doc("reglages/fournisseurs").set(all);S.fourFiches=all;closeSheet();toast("Fiche enregistrée");render()}catch(e){const eb=$("#formErr");eb.textContent=dbErr(e);eb.hidden=false}}
async function fourDoc(key){const i=document.createElement("input");i.type="file";i.accept="image/*,application/pdf";i.onchange=async()=>{const f=i.files&&i.files[0];if(!f)return;toast("Envoi du document…");
  try{let type=f.type;if(!type&&/\.pdf$/i.test(f.name))type="application/pdf";const r=await assets.upload(f,type?{type}:undefined);const x=fourInfos(key);const docs=[...(Array.isArray(x.docs)?x.docs:[]),{path:r.id,nom:f.name.slice(0,60),le:new Date().toISOString()}];
    const all={...(S.fourFiches||{}),[key]:{...x,docs}};await db.doc("reglages/fournisseurs").set(all);S.fourFiches=all;toast("Document ajouté");render()}catch(e){toast("L'envoi a échoué. Réessayez.")}};i.click()}

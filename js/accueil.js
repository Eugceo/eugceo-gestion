"use strict";
/* ---------- accueil : tout est accessible d'ici ---------- */
function aFaire(){
  const L2=[];const add=(n0,t,sub,attrs,lvl)=>{if(n0)L2.push({n:n0,t,sub,attrs,lvl:lvl||""})};
  const exp=S.ventes.filter(aExpedier).length;add(exp,"À expédier",exp+" commande"+(exp>1?"s":"")+" à préparer et envoyer",'data-act="page" data-p="expeditions"',"warn");
  const att=S.ventes.filter(v=>v.statut==="En attente de paiement");const reste=r2(att.reduce((t,v)=>t+venteReste(v),0));add(att.length,"À encaisser",eur(reste)+" sur "+att.length+" vente"+(att.length>1?"s":""),'data-act="goto" data-tab="ventes" data-filter="attente"');
  const rc=rdvAConfirmer().length;add(rc,"Rendez-vous à confirmer",rc+" demande"+(rc>1?"s":"")+" depuis le site",'data-act="page" data-p="rdv" data-f="confirmer"',"warn");
  const dem=(S.demandes||[]).filter(d=>d.type!=="liste"&&!NOTIF_T.includes(d.type)&&!(d.type==="rdv"&&d.date)&&(d.statut||"Nouvelle")==="Nouvelle").length;add(dem,"Demandes du site",dem+" nouvelle"+(dem>1?"s":"")+" à traiter",'data-act="page" data-p="demandes"',"warn");
  const nr=(S.demandes||[]).filter(d=>NOTIF_T.includes(d.type)&&(d.statut||"Nouvelle")==="Nouvelle").length;add(nr,"Notifications",nr+" paiement"+(nr>1?"s":"")+" ou réponse"+(nr>1?"s":"")+" de devis à lire",'data-act="page" data-p="notifs"',"warn");
  const rn=(S.devis||[]).filter(devisRenouv).length;add(rn,"Renouvellements demandés",rn+" devis à renouveler ou refuser",'data-act="page" data-p="devis"',"warn");
  const br=(S.devis||[]).filter(d=>(d.statut||"Brouillon")==="Brouillon").length;add(br,"Devis à envoyer",br+" brouillon"+(br>1?"s":""),'data-act="page" data-p="devis"');
  const bq=ouvert()&&S.banqueCfg?(S.banque||[]).filter(t=>!bqLien(t)&&!t.ignore).length:0;add(bq,"Banque à associer",bq+" opération"+(bq>1?"s":"")+" non reconnue"+(bq>1?"s":""),'data-act="page" data-p="banque"');
  const dv=(S.devis||[]).filter(d=>d.statut==="Accepté"&&!d.venteId).length;add(dv,"Devis acceptés",dv+" à transformer en vente",'data-act="page" data-p="devis"',"ok");
  const ar=commandes(S.achats.filter(a=>!a.dateReception)).length;add(ar,"Colis attendus",ar+" commande"+(ar>1?"s":"")+" pas encore reçue"+(ar>1?"s":""),'data-act="goto" data-tab="stock" data-filter="attente"');
  const al=S.produits.filter(p=>!isPrestation(p)&&p.statut!=="Archivé").filter(p=>{const q=stockQty(p);return q<=0||q<=n(p.seuil)}).length;add(al,"Ruptures de stock",al+" référence"+(al>1?"s":"")+" à 0 ou sous le seuil",'data-act="goto" data-tab="stock" data-filter="alerte"');
  const ab=S.abonnements.filter(a=>!a.fin||a.fin>=today()).filter(a=>aboOccurrences(a).includes(ym(today()))&&!(a.mois||[]).includes(ym(today()))&&Number(today().slice(8))>=n(a.jour)).length;add(ab,"Abonnements à pointer",ab+" prélèvement"+(ab>1?"s":"")+" de ce mois",'data-act="goto" data-tab="frais" data-filter="abonnements"');
  const ju=S.achats.filter(manqueJustif).length+S.depenses.filter(manqueJustif).length+S.financement.filter(manqueJustif).length;add(ju,"Justificatifs manquants",ju+" facture"+(ju>1?"s":"")+" à ajouter",'data-act="page" data-p="justificatifs"');
  const px=prixAlertes().length;add(px,"Prix à vérifier",px+" article"+(px>1?"s":"")+" (plancher, site, calcul)",'data-act="page" data-p="prix"',"warn");
  return L2}
function vAccueil(){
  if(!BUREAU())return vAccueilTel();
  const k=S.month,m=moisStats(k),t0=today();
  const att=S.ventes.filter(v=>v.statut==="En attente de paiement"&&!/^\s*\[test\]/i.test(v.client||""));const reste=r2(att.reduce((s,v)=>s+venteReste(v),0));
  const h=new Date().getHours();const loc=String(myId||"").split("@")[0];const qui=/eug[eè]ne|saiti/i.test(loc)?" Eugène":/danerik|bajazet/i.test(loc)?" Danerik":"";
  const jour=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  const cfg=S.banqueCfg;const X=sortiesMois(k);
  /* prélèvements à venir : charges fixes du mois pas encore pointées */
  const avenir=S.abonnements.filter(a=>aboOccurrences(a).includes(k)&&!(a.mois||[]).includes(k));const tAv=r2(avenir.reduce((s,a)=>s+aboMontant(a,k),0));
  const prochain=avenir.map(a=>({a,j:n(a.jour)})).sort((x,y)=>x.j-y.j)[0];
  const card=(cls,inner,attrs)=>`<${attrs?"button type=\"button\" "+attrs:"div"} class="dk ${cls||""}">${inner}</${attrs?"button":"div"}>`;
  const kp=(l,v,s,col)=>`<span class="dk-l">${l}</span><b class="dk-v"${col?` style="color:${col}"`:""}>${v}</b>${s?`<small>${s}</small>`:""}`;
  const banque=card("ink",kp("Banque · solde Qonto",cfg&&cfg.solde!=null?eurC(n(cfg.solde)):"—",cfg&&cfg.majLe?"synchronisé "+depuis(cfg.majLe):"ouvrez l'espace protégé pour le voir"),'data-act="page" data-p="banque"');
  const ca=card("",kp("Chiffre d'affaires · "+monthName(k),eurC(m.ca),"")+`<span class="dk-f"><span>${m.nb} vente${m.nb>1?"s":""}</span><span>À encaisser <b style="color:${reste?"var(--bad)":"inherit"}">${eurC(reste)}</b> ›</span></span>`,'data-act="page" data-p="encaisser"');
  const dep=card("",`<span class="dk-l">Dépenses · ${monthName(k)}</span><span class="dk-2"><span><b class="dk-v">${eurC(X.tAbos)}</b><small>Charges fixes</small></span><span><b class="dk-v">${eurC(X.tAchats)}</b><small>Achats de marchandise</small></span></span>${tAv>0?`<span class="dk-f"><span>À venir : <b>${eurC(tAv)}</b>${prochain&&prochain.j?` · ${esc(prochain.a.fournisseur||"")} le ${prochain.j}`:""}</span></span>`:""}`,'data-act="goto" data-tab="frais" data-filter="sorties"');
  /* petit calendrier du mois */
  const [Y,M]=k.split("-").map(Number);const first=new Date(Y,M-1,1),nbj=new Date(Y,M,0).getDate();const dec=(first.getDay()+6)%7;
  const R=rdvListe().filter(d=>["Confirmé","À confirmer"].includes(rdvSt(d))&&!rdvHorsCal(d));
  const par={};R.forEach(d=>{(par[d.date]=par[d.date]||[]).push(d)});
  const col=d=>d.avec==="fournisseur"?"var(--fg)":d.avec==="autre"?"#6b625b":"var(--marron)";
  let cells="";for(let i=0;i<dec;i++)cells+=`<span></span>`;
  for(let d=1;d<=nbj;d++){const iso=k+"-"+String(d).padStart(2,"0");const L2=par[iso]||[];
    cells+=`<button type="button" class="mc-d${iso===t0?" auj":""}" data-act="agenda-jour" data-d="${iso}" aria-label="${d} ${monthName(k)}${L2.length?", "+L2.length+" rendez-vous":""}">${d}<i>${L2.slice(0,3).map(x=>`<em style="background:${col(x)}"></em>`).join("")}</i></button>`}
  const cal=`<div class="mc">${["L","M","M","J","V","S","D"].map(x=>`<span class="mc-h">${x}</span>`).join("")}${cells}</div>`;
  const prochains=R.filter(d=>!rdvPasse(d)).sort((a,b)=>(a.date+a.heure).localeCompare(b.date+b.heure)).slice(0,4);
  const jr=s=>new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"numeric"});
  const rdvL=prochains.map(d=>`<button type="button" class="arow" data-act="agenda-jour" data-d="${esc(d.date)}"><span class="dk-bar" style="background:${col(d)}"></span><span class="atime">${d.date===t0?"Aujourd'hui":esc(jr(d.date))}<br><b>${esc(d.heure||"")}</b></span><span class="at"><b>${esc(d.prestation||"Rendez-vous")}${d.nom?" · "+esc(d.nom):""}</b><small>${rdvSt(d)==="À confirmer"?"à confirmer · ":""}${d.lieu==="domicile"?"chez la cliente":esc(d.lieuTexte||"")}</small></span></button>`).join("")||`<div class="empty" style="padding:14px 0">Aucun rendez-vous à venir.</div>`;
  const {dem,dv,J,dRows,jRows}=notifData();
  const nTot=dem.length+dv.length+J.length;
  return `${banner()}
  <div class="ah"><div><h2 class="ah-t">${h<18?"Bonjour":"Bonsoir"}${qui}</h2><p class="note">${esc(jour.charAt(0).toUpperCase()+jour.slice(1))}</p></div><div class="ak-head" style="margin:0">${monthBar()}</div></div>
  <div class="dks">${banque}${ca}${dep}</div>
  <div class="dcols">
    <section class="dk dk-sec"><h2 class="ah2">Agenda <button class="alnk" data-act="agenda-jour" data-d="">Ouvrir l'agenda ›</button></h2>
      <div class="mc-leg"><span><em style="background:var(--marron)"></em>Cliente</span><span><em style="background:var(--fg)"></em>Fournisseur</span><span><em style="background:#6b625b"></em>Autre</span></div>
      ${cal}<p class="dk-l" style="margin:18px 0 0">Prochains rendez-vous</p><div class="alist">${rdvL}</div></section>
    <section class="dk dk-sec"><h2 class="ah2">Notifications ${nTot?`<span class="chip ink">${nTot}</span>`:""}</h2>
      <p class="dk-l">Devis et demandes ${dRows.length?`<span class="chip">${dem.length+dv.length}</span>`:""}</p><div class="nlist">${dRows.join("")||`<div class="empty" style="padding:12px 0">Rien à traiter.</div>`}</div>
      <p class="dk-l" style="margin-top:22px">Justificatifs manquants ${J.length?`<span class="chip warn">${J.length}</span>`:""}</p><div class="nlist">${jRows.join("")||`<div class="empty" style="padding:12px 0">Tout est justifié.</div>`}</div>
      ${J.length>4?`<button class="alnk" style="margin-top:10px" data-act="page" data-p="justificatifs">Voir les ${J.length} ›</button>`:""}</section>
  </div>`;
}
/* ---------- recherche globale ---------- */
function gsearchHtml(q0){
  const q=nomSimple(q0);const has=x=>nomSimple(x).includes(q);const out=[];
  const pages=[["tarifs","Tarifs (prix)",'data-act="goto" data-tab="stock" data-filter="tarifs"'],["prix controle","Contrôle des prix",'data-act="page" data-p="prix"'],["clientes carnet","Clientes",'data-act="goto" data-tab="carnet" data-filter="clientes"'],["fournisseurs carnet","Fournisseurs",'data-act="goto" data-tab="carnet" data-filter="fournisseurs"'],["factures","Factures",'data-act="page" data-p="factures"'],["devis","Devis",'data-act="page" data-p="devis"'],["reglages réglages marge transport","Réglages des prix",'data-act="reglages"'],["referentiel référentiel listes fourchettes","Référentiel",'data-act="page" data-p="referentiel"'],["ambassadrices code promo cagnotte","Ambassadrices",'data-act="page" data-p="ambassadrices"'],["site internet","Le site",'data-act="page" data-p="site"'],["demandes messages","Demandes reçues",'data-act="page" data-p="demandes"'],["tresorerie trésorerie banque","Trésorerie",'data-act="page" data-p="tresorerie"'],["resultat résultat benefice","Résultat",'data-act="page" data-p="resultat"'],["inventaire","Inventaire",'data-act="page" data-p="inventaire"'],["justificatifs","Justificatifs",'data-act="page" data-p="justificatifs"'],["societe société siren","Société",'data-act="page" data-p="societe"'],["services raccourcis stripe supabase github qonto resend ionos","Services et raccourcis",'data-act="page" data-p="services"'],["securite sécurité code face id empreinte","Sécurité",'data-act="page" data-p="securite"'],["stripe virements frais carte paiements","Stripe",'data-act="page" data-p="stripe"'],["bilan impots impôt payer echeances cfe","Bilan et ce qu'il faudra payer",'data-act="page" data-p="bilan"']];
  const pg=pages.filter(([k,l])=>has(k+" "+l)).slice(0,4);if(pg.length)out.push(["Pages",pg.map(([,l,a])=>`<button class="row" ${a}><span class="t">${esc(l)}</span><span class="v">›</span></button>`)]);
  const cl=clientesListe().filter(c=>has(c.nom+" "+c.email+" "+c.tel+" "+c.ville)).slice(0,6);
  if(cl.length)out.push(["Clientes",cl.map(c=>`<button class="row" data-act="page" data-p="client" data-id="${esc(c.key)}"><span class="t">${esc(c.nom)}</span><span class="v num">${eur(c.total)}</span><span class="s">${c.nb} achat${c.nb>1?"s":""}${c.tel?" · "+esc(c.tel):""}${c.email?" · "+esc(c.email):""}</span></button>`)]);
  const fo=fournisseursListe().filter(f=>has(f.nom+" "+(f.pays||""))).slice(0,5);
  if(fo.length)out.push(["Fournisseurs",fo.map(f=>`<button class="row" data-act="page" data-p="fournisseur" data-id="${esc(f.key)}"><span class="t">${esc(f.nom)}</span><span class="v num">${eur(f.paye+f.apayer)}</span><span class="s">${esc(f.resume)}</span></button>`)]);
  const pr=S.produits.filter(p=>p.statut!=="Archivé"&&has(p.code+" "+designation(p))).slice(0,6);
  if(pr.length)out.push(["Produits",pr.map(p=>{const sq=stockQty(p);return`<button class="row" data-act="edit" data-col="produits" data-id="${esc(p.id)}"><span class="t">${esc(designation(p))}</span><span class="v num">${prixBaseDe(p)>0?eur(prixBaseDe(p)):"—"}</span><span class="s"><span class="code">${esc(p.code)}</span>${sq===null?"":" · "+sq+" en stock"}</span></button>`})]);
  const ve=[...S.ventes].filter(v=>{const p=prod(v.produitId);return has((v.client||"")+" "+(v.numero||v.ref||"")+" "+(p?p.code+" "+designation(p):"")+" "+(v.numeroSuivi||""))}).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,6);
  if(ve.length)out.push(["Ventes",ve.map(v=>{const p=prod(v.produitId);return`<button class="row" data-act="edit" data-col="ventes" data-id="${esc(v.id)}"><span class="t">${esc(v.client||"Cliente")}</span><span class="v num">${eur(venteTotal(v))}</span><span class="s">${dfr(v.date)} · ${esc(p?p.code:(v.designation||""))} · ${esc(v.statut||"")}</span></button>`})]);
  const ac=S.achats.filter(a=>{const p=prod(a.produitId);return has((a.fournisseur||"")+" "+(a.numFacture||"")+" "+(a.ref||"")+" "+(p?p.code:""))}).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,5);
  if(ac.length)out.push(["Achats",ac.map(a=>{const p=prod(a.produitId);return`<button class="row" data-act="edit" data-col="achats" data-id="${esc(a.id)}"><span class="t">${esc(a.fournisseur||"Achat")}</span><span class="v num">${eur(achatTotal(a))}</span><span class="s">${dfr(a.date)} · ${esc(p?p.code:"")}${a.ref?" · "+esc(a.ref):""}</span></button>`})]);
  const de=S.depenses.filter(d=>has((d.fournisseur||"")+" "+(d.description||"")+" "+(d.categorie||"")+" "+(d.numFacture||""))).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,5);
  if(de.length)out.push(["Dépenses",de.map(d=>`<button class="row" data-act="edit" data-col="depenses" data-id="${esc(d.id)}"><span class="t">${esc(d.fournisseur||"Dépense")}</span><span class="v num">${eur(n(d.montant))}</span><span class="s">${dfr(d.date)} · ${esc(d.description||d.categorie||"")}</span></button>`)]);
  if(!out.length)return`<div class="empty">Rien trouvé pour « ${esc(q0)} ».</div>`;
  return`<div class="gres">${out.map(([h,rows])=>`<h3 class="sec">${h}</h3><div class="list">${rows.join("")}</div>`).join("")}</div>`}
/* ---------- clientes (à partir des ventes) ---------- */
function clientesListe(){
  const M=new Map();
  const ventes=[...S.ventes].filter(v=>(v.client||"").trim()&&!/^\s*\[test\]/i.test(v.client)).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  for(const v of ventes){const em=String(v.email||"").trim().toLowerCase(),te=telSimple(v.telephone),no=nomSimple(v.client);
    let c=null;for(const x of M.values()){if((em&&x.emails.has(em))||(te&&x.tels.has(te))||(no&&x.noms.has(no))){c=x;break}}
    if(!c){c={key:"c"+(M.size+1),nom:v.client.trim(),email:"",tel:"",adresse:"",ville:"",emails:new Set(),tels:new Set(),noms:new Set(),ventes:[],total:0,nb:0,der:""};M.set(c.key,c)}
    if(em)c.emails.add(em);if(te)c.tels.add(te);if(no)c.noms.add(no);
    {const nn=v.client.trim();if(!c.nom||(/[A-ZÀ-Ý]/.test(nn)&&!/[A-ZÀ-Ý]/.test(c.nom))||nn.length>c.nom.length)c.nom=nn}if(v.email)c.email=v.email;if(v.telephone)c.tel=v.telephone;if(v.adresse){c.adresse=v.adresse;c.complement=v.complement||""}if(v.ville)c.ville=v.ville;
    c.ventes.push(v);if(dansCA(v)){c.total=r2(c.total+venteTotal(v));c.nb++}c.der=v.date||c.der}
  /* clé stable : e-mail, sinon téléphone, sinon nom */
  return[...M.values()].map(c=>({...c,key:[...c.emails][0]||(([...c.tels][0])?"t"+[...c.tels][0]:"n"+[...c.noms][0])})).sort((a,b)=>(b.der||"").localeCompare(a.der||""))}
function clienteDe(key){return clientesListe().find(c=>c.key===key)||null}
function pClientes(){
  const q=nomSimple(S.cq||"");let L2=clientesListe();if(q)L2=L2.filter(c=>nomSimple(c.nom+" "+c.email+" "+c.tel+" "+c.ville).includes(q));
  return`${pageHead("Clientes","Toutes les personnes qui ont acheté, retrouvées à partir des ventes (même e-mail, même téléphone ou même nom = même cliente).")}
  <input class="search" id="cq" type="search" placeholder="Chercher une cliente : nom, téléphone, e-mail, ville" value="${esc(S.cq||"")}" autocomplete="off">
  <div class="list">${L2.map(c=>{const amb=ambDe(c.nom,c.email,c.tel);return`<button class="row" data-act="page" data-p="client" data-id="${esc(c.key)}"><span class="t">${esc(c.nom)}${amb?` <span class="chip ok">ambassadrice</span>`:""}</span><span class="v num">${eur(c.total)}</span><span class="s">${c.nb} achat${c.nb>1?"s":""} · dernier le ${dfr(c.der)}${c.ville?" · "+esc(c.ville):""}</span></button>`}).join("")||`<div class="empty">${q?"Aucune cliente trouvée.":"Pas encore de cliente : elles apparaissent dès la première vente."}</div>`}</div>`}
function pClient(key){
  const c=clienteDe(key);if(!c)return`${pageHead("Cliente","")}<div class="empty">Cliente introuvable.</div>`;
  const amb=ambDe(c.nom,c.email,c.tel);const st=amb?etatAmb(amb):null;
  const tel=String(c.tel||"").replace(/[^\d+]/g,"");const wa=tel?"https://wa.me/"+(tel.startsWith("+")?tel.slice(1):tel.startsWith("0")?"33"+tel.slice(1):tel):"";
  const vs=[...c.ventes].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  return`<div class="pagehead noprint"><button class="linkbtn back" data-act="goto" data-tab="carnet" data-filter="clientes">‹ Retour</button></div>
  <div><h2 class="ptitle">${esc(c.nom)}</h2><p class="note">${c.nb} achat${c.nb>1?"s":""} · ${eur(c.total)} au total · cliente depuis le ${dfr(c.ventes[0]&&c.ventes[0].date)}</p></div>
  <div class="acts small">
    <button class="act main" data-act="client-vente" data-id="${esc(c.key)}"><b>+ Nouvelle vente</b><span>Ses coordonnées déjà remplies</span></button><button class="act" data-act="client-devis" data-id="${esc(c.key)}"><b>+ Nouveau devis</b><span>Ses coordonnées déjà remplies</span></button>
    ${tel?`<a class="act" href="tel:${esc(tel)}"><b>Appeler</b><span>${esc(c.tel)}</span></a><a class="act" href="${esc(wa)}" target="_blank" rel="noopener"><b>WhatsApp</b><span>Écrire un message</span></a>`:""}
    ${c.email?`<a class="act" href="mailto:${esc(c.email)}"><b>E-mail</b><span>${esc(c.email)}</span></a>`:""}
  </div>
  <section><h2>Coordonnées</h2><div class="list">
    <div class="row" style="cursor:default"><span class="t">Téléphone</span><span class="s">${esc(c.tel||"—")}</span></div>
    <div class="row" style="cursor:default"><span class="t">E-mail</span><span class="s">${esc(c.email||"—")}</span></div>
    <div class="row" style="cursor:default"><span class="t">Adresse</span><span class="s">${esc([c.adresse,c.complement,c.ville].filter(Boolean).join(", ")||"—")}</span></div>
  </div><p class="note">Pour corriger une coordonnée, modifie-la dans sa dernière vente.</p></section>
  ${amb?`<section><h2>Ambassadrice</h2><div class="list"><button class="row" data-act="page" data-p="ambassadrices"><span class="t">Code <span class="code">${esc(amb.id)}</span></span><span class="v num">${eur(st?st.solde:0)}</span><span class="s">cagnotte disponible${st&&st.enAttente?" · "+st.enAttente+" commande(s) en attente":""}</span></button></div></section>`:""}
  ${(()=>{const meme0=x=>{const em=String(x.email||"").toLowerCase(),t=String(x.telephone||"").replace(/\D/g,"").slice(-9);return(c.email&&em&&em===String(c.email).toLowerCase())||(c.tel&&t&&t===String(c.tel).replace(/\D/g,"").slice(-9))||nomSimple(x.client||x.nom||"")===nomSimple(c.nom)};const nd=(S.devis||[]).filter(meme0).length;
    return`<button type="button" class="adbtn" data-act="page" data-p="clientad" data-id="${esc(c.key)}"><span><b>Achats et devis</b><small>${vs.length} achat${vs.length>1?"s":""} · ${nd} devis</small></span><span aria-hidden="true">›</span></button>`})()}
  ${(()=>{const meme=x=>{const em=String(x.email||"").toLowerCase(),t=String(x.telephone||"").replace(/\D/g,"").slice(-9);return(c.email&&em&&em===String(c.email).toLowerCase())||(c.tel&&t&&t===String(c.tel).replace(/\D/g,"").slice(-9))||nomSimple(x.client||x.nom||"")===nomSimple(c.nom)};
    const dv=(S.devis||[]).filter(meme).sort((a,b)=>(b.date||"").localeCompare(a.date||""));const rv=rdvListe().filter(meme).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,8);
    return`
    ${(()=>{const fx=vs.filter(v=>v.numero);return fx.length?`<section><h2>Ses factures et colis</h2><div class="list">${fx.map(v=>`<div class="row" style="cursor:default"><span class="t"><button class="alnk" data-act="page" data-p="facture" data-id="${esc(v.id)}">Facture ${esc(v.numero)} ›</button></span><span class="v num">${eur(venteTotal(v))}</span><span class="s">${dfr(v.date)}${v.numeroSuivi?` · colis <a class="mono" href="${esc(suiviUrl(v.transporteur,v.numeroSuivi)||"#")}" target="_blank" rel="noopener">${esc(v.numeroSuivi)}</a> <span class="chip ${etapeVente(v)==="Livrée"?"ok":""}">${etapeVente(v)==="Livrée"?"livré":esc(v.colisStatut||"en cours")}</span>`:""}${Array.isArray(v.versions)&&v.versions.length?` · <span class="chip">corrigée ${v.versions.length} fois</span>`:""}</span></div>`).join("")}</div></section>`:""})()}
    ${rv.length?`<section><h2>Ses rendez-vous</h2><div class="list">${rv.map(d=>`<button class="row" data-act="page" data-p="rdv" data-f="avenir"><span class="t">${esc(d.prestation||"Rendez-vous")}</span><span class="s">${dfr(d.date)} ${esc(d.heure||"")} · ${esc(rdvSt(d))}</span></button>`).join("")}</div></section>`:""}`})()}`}
/* ---------- contrôle des prix ---------- */
function prixLigne(p){const pb=prixBaseDe(p),calc=prixBaseConseille(p),pl=n(plancherSite(p)),site=p.site&&n(p.site.prix)>0?n(p.site.prix):0;
  const pbs=n(p.prixBase)>0?n(p.prixBase):0;const al=[];
  if(pb&&pl&&pb<pl)al.push(["bad","sous le plancher"]);if(site&&pl&&site<pl)al.push(["bad","site sous le plancher"]);
  if(site&&pbs&&site!==pbs)al.push(["warn","site ≠ prix de base"]);if(calc&&pb&&Math.abs(calc-pb)>5)al.push(["",calc>pb?"calcul plus haut":"calcul plus bas"]);
  return{p,pb,calc,pl,site,al}}
function prixAlertes(){return S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)).map(prixLigne).filter(x=>x.al.some(a=>a[0]))}
function pPrix(){
  const L2=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)).map(prixLigne).sort((a,b)=>b.al.filter(x=>x[0]).length-a.al.filter(x=>x[0]).length||(a.p.code||"").localeCompare(b.p.code||""));
  const ro=!(db&&canWrite);
  return`${pageHead("Contrôle des prix","Pour chaque article : ton prix, le prix calculé par l'app, le plancher (coûts + marge minimale) et le prix du site. Rouge = à corriger, orange = à vérifier, gris = simple écart avec le calcul.")}
  <div class="list">${L2.map(x=>`<div class="row" style="cursor:default"><span class="t">${esc(designation(x.p))}</span><span class="v num">${x.pb?eur(x.pb):"—"}</span>
    <span class="s"><span class="code">${esc(x.p.code)}</span> · calcul ${x.calc?eur(x.calc):"—"} · plancher ${x.pl?eur(x.pl):"—"}${x.site?" · site "+eur(x.site):""} ${x.al.map(a=>`<span class="chip ${a[0]}">${a[1]}</span>`).join(" ")}</span>
    <span class="s">${ro?"":`${x.calc&&x.calc!==x.pb?`<button type="button" class="sitebtn" data-act="prix-apply" data-id="${esc(x.p.id)}" data-v="${x.calc}">Prendre le calcul (${eur(x.calc)})</button>`:""}${x.site&&x.pb&&x.site!==x.pb?`<button type="button" class="sitebtn" data-act="prix-apply" data-id="${esc(x.p.id)}" data-v="${x.pb}">Mettre le site à ${eur(x.pb)}</button>`:""}`}<button type="button" class="sitebtn" data-act="edit" data-col="produits" data-id="${esc(x.p.id)}">Ouvrir la fiche</button></span></div>`).join("")||`<div class="empty">Aucun article.</div>`}</div>
  <p class="note">« Prendre le calcul » met le prix de base et le prix du site au prix calculé. Tes prix ne changent jamais tout seuls.</p>`}
async function prixApply(b){const p=prod(b.dataset.id);if(!p)return;const v=n(b.dataset.v);b.disabled=true;
  const o={prixBase:v,modifieLe:new Date().toISOString()};if(p.site)o.site={...p.site,prix:v};
  try{await db.collection("produits").doc(p.id).update(o);toast("Prix mis à "+eur(v))}catch(e){b.disabled=false;toast(dbErr(e))}}
function filterBar(name,cur,opts){return`<div class="seg" role="group">${opts.map(([k,l])=>`<button data-act="filter" data-name="${name}" data-val="${k}" aria-pressed="${cur===k}">${l}</button>`).join("")}</div>`}
/* vente d'un mois précédent pas encore soldée pendant le mois k (ou soldée pendant k) */
function reporteeDans(v,k){if(!dansCA(v)||!v.date||ym(v.date)>=k||k>ym(today()))return false;
  if(v.statut==="En attente de paiement")return venteReste(v)>0;
  return v.statut==="Payée"&&v.avanceType&&v.avanceType!=="Aucune"&&!!v.dateEncaissement&&ym(v.dateEncaissement)>=k}
function monthBar(){return`<div class="monthbar"><button class="iconbtn" data-act="mprev" aria-label="Mois précédent">‹</button><strong>${esc(monthName(S.month))}</strong><button class="iconbtn" data-act="mnext" aria-label="Mois suivant">›</button></div>`}
function moreLinks(items){return`<div class="morel">${items.map(([attrs,l,badge])=>`<button type="button" class="sitebtn" ${attrs}>${esc(l)}${badge?` <span class="chip warn">${badge}</span>`:""}</button>`).join("")}</div>`}
function vVentes(){
  if(BUREAU())return vVentesBureau();
  /* téléphone : les ventes du mois en cartes, « à encaisser » sur tous les mois, les devis à côté */
  const k=S.vMois||today().slice(0,7);const f=S.ventesFilter==="attente"?"attente":"mois";
  const q=(S.q||"").trim().toLowerCase();const tous=S.ventes;const vrai=v=>!/^\s*\[test\]/i.test(v.client||"");
  let L=q?tous.filter(v=>(v.client+" "+(v.designation||"")+" "+(v.numero||"")+" "+(v.ville||"")+" "+(v.numeroSuivi||"")+" "+(prod(v.produitId)?.code||"")).toLowerCase().includes(q)):f==="attente"?tous.filter(v=>v.statut==="En attente de paiement"):tous.filter(v=>ym(v.date)===k);
  L.sort((a,b)=>((b.date||"")+(b.creeLe||"")).localeCompare((a.date||"")+(a.creeLe||"")));
  const base=tous.filter(v=>dansCA(v)&&vrai(v)&&ym(v.date)===k);const ca=r2(base.reduce((t,v)=>t+venteTotal(v),0));
  const att=tous.filter(v=>v.statut==="En attente de paiement"&&vrai(v));const reste=r2(att.reduce((t,v)=>t+venteReste(v),0));
  const nDv=(S.devis||[]).filter(d=>!["Refusé","Annulé"].includes(d.statut)&&!d.venteId).length;
  const colis=v=>{const p=prod(v.produitId);if(!v.numeroSuivi&&(!v.produitId&&!(v.lignes||[]).length||p&&isPrestation(p)))return"";
    if(v.colisStatut)return`<span class="chip ${/livr/i.test(v.colisStatut)?"ok":/relais|attente|retour|probl/i.test(v.colisStatut)?"warn":""}">${esc(v.colisStatut)}</span>`;
    const e=etapeVente(v);return e==="Livrée"?`<span class="chip ok">Livré</span>`:e==="Expédiée"?`<span class="chip">En route</span>`:e==="Retirée en main propre"?`<span class="chip">Retrait en main propre</span>`:`<span class="chip warn">${esc(e)}</span>`};
  const dc=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"}):"";
  const card=v=>{const s2=venteStatut(v);const p=prod(v.produitId);const r=venteReste(v);
    return`<button type="button" class="mvc" data-act="vfiche" data-id="${esc(v.id)}"><span class="l1"><b>${esc(v.client||"Cliente")}</b><span class="num">${eurC(venteTotal(v))}</span></span><small>${esc(v.numero||"")}${v.numero?" · ":""}${dc(v.date)}${(v.designation||(p?designation(p):"")).trim()?" · "+esc(v.designation||designation(p)):""}</small><span class="chs"><span class="chip ${s2[1]}">${s2[0]}${r&&r<venteTotal(v)?" · reste "+eurC(r):""}</span>${colis(v)}</span></button>`};
  const seg=`<div class="seg vseg" style="overflow-x:auto"><button aria-pressed="${f==="mois"&&!q}" data-act="filter" data-name="ventesFilter" data-val="tout">Toutes · ${base.length}</button><button aria-pressed="${f==="attente"}" data-act="filter" data-name="ventesFilter" data-val="attente">À encaisser · ${att.length}</button><button aria-pressed="false" data-act="page" data-p="devis">Devis · ${nDv}</button></div>`;
  return`${banner()}
  <div class="ag-bar" style="justify-content:space-between;margin:0"><button type="button" class="iconbtn" data-act="vmois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(k))}</strong><button type="button" class="iconbtn" data-act="vmois" data-d="1" aria-label="Mois suivant">›</button></div>
  <div class="mk"><div class="dk"><span class="dk-l">Chiffre d'affaires</span><b class="dk-v">${eurC(ca)}</b></div><button type="button" class="dk" data-act="filter" data-name="ventesFilter" data-val="${f==="attente"?"tout":"attente"}"><span class="dk-l">À encaisser · tous mois</span><b class="dk-v" style="color:${reste?"var(--bad)":"inherit"}">${eurC(reste)}</b></button></div>
  ${seg}
  <input class="search" id="q" type="search" placeholder="Chercher : cliente, n° de facture, n° de suivi…" value="${esc(S.q||"")}" aria-label="Rechercher dans toutes les ventes">
  ${loadingOr("ventes",L.length?`<div class="mvl">${L.map(card).join("")}</div>`:`<div class="empty">${q?"Aucune vente ne correspond.":f==="attente"?"Rien à encaisser : tout est payé.":"Aucune vente ce mois-ci."}</div>`)}
  ${k!==today().slice(0,7)&&f==="mois"?`<button class="alnk" data-act="vmois" data-d="0">Revenir à ce mois-ci</button>`:""}`;
}
function venteStatut(v){if(v.statut==="Payée")return["Payée","ok"];if(v.statut==="En attente de paiement"&&v.paiementEnCours)return["Paiement en cours","warn"];if(v.statut==="En attente de paiement")return venteEncaisse(v)>0?["Acompte reçu","warn"]:["À régler","bad"];return[v.statut||"",""]}
/* ---------- deux versions : téléphone (terrain) / ordinateur (bureau) ---------- */
const BUREAU=()=>window.matchMedia("(min-width:1024px)").matches;
{let was=null;window.addEventListener("resize",()=>{const b=BUREAU();if(was!==null&&b!==was&&typeof render==="function")render();was=b});window.addEventListener("load",()=>{was=BUREAU()})}
function vVentesBureau(){
  const k=S.vMois||today().slice(0,7);const f=S.ventesFilter==="attente"?"attente":"mois";
  const q=(S.q||"").trim().toLowerCase();const tous=S.ventes;const vrai=v=>!/^\s*\[test\]/i.test(v.client||"");
  /* la recherche cherche dans tous les mois ; « reste à encaisser » montre tous les mois */
  let L=q?tous.filter(v=>(v.client+" "+(v.designation||"")+" "+(v.numero||"")+" "+(v.ville||"")+" "+(v.numeroSuivi||"")+" "+(prod(v.produitId)?.code||"")).toLowerCase().includes(q)):f==="attente"?tous.filter(v=>v.statut==="En attente de paiement"):tous.filter(v=>ym(v.date)===k);
  L.sort((a,b)=>((b.date||"")+(b.creeLe||"")).localeCompare((a.date||"")+(a.creeLe||"")));
  const base=tous.filter(v=>dansCA(v)&&vrai(v)&&ym(v.date)===k);const ca=r2(base.reduce((t,v)=>t+venteTotal(v),0));
  const enc=r2(entreesMois(k).filter(x=>x.k==="ventes").reduce((t,x)=>t+x.m,0));
  const att=tous.filter(v=>v.statut==="En attente de paiement"&&vrai(v));const reste=r2(att.reduce((t,v)=>t+venteReste(v),0));
  const dc=d=>d?new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"}):"";
  const colis=v=>{const p=prod(v.produitId);if(!v.numeroSuivi&&(!v.produitId&&!(v.lignes||[]).length||p&&isPrestation(p)))return`<span class="note">—</span>`;
    if(v.colisStatut)return`<span class="chip ${/livr/i.test(v.colisStatut)?"ok":/relais|attente|retour|probl/i.test(v.colisStatut)?"warn":""}">${esc(v.colisStatut)}</span>`;
    const e=etapeVente(v);return e==="Livrée"?`<span class="chip ok">Livré</span>`:e==="Expédiée"?`<span class="chip">En cours</span>`:e==="Retirée en main propre"?`<span class="chip">Retrait en main propre</span>`:`<span class="chip warn">${esc(e)}</span>`};
  const suivi=v=>{if(!v.numeroSuivi)return`<span class="note">—</span>`;const u=suiviUrl(v.transporteur,v.numeroSuivi);return u?`<a class="mono" data-act="suivi-ext" href="${esc(u)}" target="_blank" rel="noopener">${esc(v.numeroSuivi)}</a>`:`<span class="mono">${esc(v.numeroSuivi)}</span>`};
  const sel=S.vSel?S.ventes.find(v=>v.id===S.vSel):null;
  const KP=(l,v,s2,c,attrs)=>`<${attrs?'button type="button" '+attrs:"div"} class="dk"><span class="dk-l">${l}</span><b class="dk-v"${c?` style="color:${c}"`:""}>${v}</b><small>${s2}</small></${attrs?"button":"div"}>`;
  const titre=q?"Résultats dans tous les mois":f==="attente"?"Tout ce qui reste à encaisser":"Ventes de "+monthName(k);
  const dv=sel?(S.devis||[]).filter(d=>d.venteId===sel.id):[];
  return`${banner()}
  <div class="vh"><div class="ag-bar" style="margin:0"><button type="button" class="iconbtn" data-act="vmois" data-d="-1" aria-label="Mois précédent">‹</button><strong>${esc(monthName(k))}</strong><button type="button" class="iconbtn" data-act="vmois" data-d="1" aria-label="Mois suivant">›</button>${k!==today().slice(0,7)?`<button type="button" class="alnk" data-act="vmois" data-d="0">Ce mois-ci</button>`:""}</div>
   <div style="display:flex;gap:10px;flex-wrap:wrap">${db&&canWrite?`<button class="btn" data-act="new" data-col="ventes">+ Nouvelle vente</button>`:""}</div></div>
  <div class="dks">${KP("Ventes de "+monthName(k),eurC(ca),base.length+" vente"+(base.length>1?"s":""))}${KP("Encaissé ce mois",eurC(enc),"acomptes et soldes")}${KP("Reste à encaisser · tous mois",eurC(reste),att.length+" vente"+(att.length>1?"s":"")+" · voir le détail ›",reste?"var(--bad)":"",`data-act="filter" data-name="ventesFilter" data-val="${f==="attente"?"tout":"attente"}"${f==="attente"?' aria-pressed="true"':""}`)}</div>
  <div class="vh" style="margin:6px 0 12px"><input class="search" id="q" type="search" placeholder="Rechercher : cliente, n° de facture, article, n° de suivi…" value="${esc(S.q||"")}" aria-label="Rechercher dans toutes les ventes" style="max-width:460px"><span class="note">${esc(titre)}${f==="attente"&&!q?` · <button class="alnk" data-act="filter" data-name="ventesFilter" data-val="tout">revenir au mois</button>`:""}</span></div>
  ${loadingOr("ventes",L.length?`<div class="tbx"><table class="bt2 vt3"><thead><tr><th>N°</th><th>Date</th><th>Cliente</th><th>Articles</th><th class="r">Total</th><th>Paiement</th><th>N° de suivi</th><th>Statut du colis</th></tr></thead><tbody>${L.map(v=>{const s2=venteStatut(v);const p=prod(v.produitId);const r=venteReste(v);
    return`<tr class="${sel&&v.id===sel.id?"sel":""}" data-act="vsel" data-id="${esc(v.id)}" tabindex="0"><td class="mono">${esc(v.numero||"")}</td><td>${dc(v.date)}</td><td><b>${esc(v.client||"")}</b>${v.ville?`<small class="note" style="display:block">${esc(v.ville)}</small>`:""}</td><td class="ell">${esc(v.designation||(p?designation(p):""))}</td><td class="r num">${eurC(venteTotal(v))}${r&&r<venteTotal(v)?`<small class="note" style="display:block">reste ${eurC(r)}</small>`:""}</td><td><span class="chip ${s2[1]}">${s2[0]}</span></td><td>${suivi(v)}</td><td>${colis(v)}</td></tr>`}).join("")}</tbody></table></div>`:`<div class="empty">${q?"Aucune vente ne correspond.":f==="attente"?"Rien à encaisser.":"Aucune vente ce mois-ci."}</div>`)}
  ${sel?`<aside class="vdr" aria-label="Vente ${esc(sel.numero||"")}"><div class="vdr-h"><div><span class="dk-l">${esc(sel.numero||"Vente")} · ${dfr(sel.date)}</span><h2>${esc(sel.client||"")}</h2></div><button type="button" class="iconbtn" data-act="vsel-off" aria-label="Fermer">✕</button></div>
    <div class="vdr-docs">${dv.map(d=>`<button type="button" class="vdoc" data-act="page" data-p="devisv" data-id="${esc(d.id)}"><span>Devis ${esc(d.numero||"")}</span>${devisChip(d)}</button>`).join("")}${sel.numero?`<button type="button" class="vdoc" data-act="page" data-p="facture" data-id="${esc(sel.id)}"><span>Facture ${esc(sel.numero)}</span><span class="note">voir ›</span></button>`:""}</div>
    ${ficheHtml(sel.id)}</aside>`:""}`}
/* notifications : devis et demandes, justificatifs manquants (tableau de bord ordinateur et téléphone) */
function notifData(){
  const dem=(S.demandes||[]).filter(d=>d.type!=="liste"&&!NOTIF_T.includes(d.type)&&!(d.type==="rdv"&&d.date)&&(d.statut||"Nouvelle")==="Nouvelle").sort((a,b)=>(b.envoyeLe||"").localeCompare(a.envoyeLe||""));
  const dv=(S.devis||[]).filter(d=>(d.statut==="Accepté"&&!d.venteId)||d.statut==="En attente"||devisRenouv(d)||(d.statut||"Brouillon")==="Brouillon");
  const nRow=(t,s,act)=>`<div class="nrow"><span class="at"><b>${t}</b><small>${s}</small></span><span class="nact">${act}</span></div>`;
  const dRows=[...dem.slice(0,4).map(d=>nRow(esc((d.type==="commande"?"Commande":d.type==="contact"?"Message":d.type==="retractation"?"Rétractation":"Demande")+" du site · "+(d.nom||"")),esc((d.message||d.prestation||"").slice(0,90))+(d.envoyeLe?" · "+depuis(d.envoyeLe):""),d.type==="retractation"?`<button type="button" class="btn small" data-act="page" data-p="demandes">Voir</button>`:`<button type="button" class="btn small" data-act="dem-devis" data-id="${esc(d.id)}">Répondre avec un prix</button>`)),
    ...dv.slice(0,4).map(d=>nRow(esc("Devis "+(d.numero||"")+" · "+(d.client||"")),d.statut==="Accepté"?"accepté"+(devisPaye(d)>0?" · acompte "+eurC(devisPaye(d))+" reçu":""):devisRenouv(d)?"renouvellement demandé":(d.statut||"Brouillon")==="Brouillon"?"à envoyer":"en attente · la cliente réfléchit",`<button type="button" class="alnk" data-act="page" data-p="devisv" data-id="${esc(d.id)}">${d.statut==="Accepté"?"Créer la vente":"Voir"} ›</button>`))];
  const J=[...S.depenses.filter(manqueJustif).map(x=>({c:"depenses",x,t:x.fournisseur||"Dépense",m:n(x.montant)})),...S.achats.filter(manqueJustif).map(x=>({c:"achats",x,t:(x.fournisseur||"Achat"),m:achatTotal(x)})),...S.financement.filter(manqueJustif).map(x=>({c:"financement",x,t:x.nature||"Financement",m:n(x.montant)}))].sort((a,b)=>(b.x.date||"").localeCompare(a.x.date||""));
  const jRows=J.slice(0,4).map(j=>nRow(esc(j.t)+" · "+eur(j.m),dfr(j.x.date)+(j.x.description?" · "+esc(j.x.description):""),`<button type="button" class="alnk" data-act="doc-pick" data-col="${j.c}" data-id="${esc(j.x.id)}" data-mode="set">Ajouter</button><button type="button" class="alnk" data-act="justif-opt" data-col="${j.c}" data-id="${esc(j.x.id)}" data-v="1">Pas besoin</button>`));
  /* prix sous le plancher (coût réel + marge minimale + frais de vente) : à revoir, rien ne change tout seul */
  const PB=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)&&!p.lotDef&&(stockQty(p)||0)>0).map(p=>({p,c:coutPiece(p)})).filter(x=>x.c&&x.c.prix>0&&x.c.prix<x.c.plancher);
  const pRows=PB.slice(0,4).map(x=>nRow(esc("Prix sous le plancher · "+(designation(x.p)||x.p.code||"")),"prix "+eurC(x.c.prix)+" · plancher "+eurC(x.c.plancher)+" · bénéfice "+eurC(x.c.ben),`<button type="button" class="alnk" data-act="edit" data-col="produits" data-id="${esc(x.p.id)}">Revoir le prix</button>`));
  if(pRows.length){dRows.push(...pRows);dv.push(...PB)}
  /* colis : livré, en attente de retrait, retour ou problème (lu chez La Poste) */
  const CN=S.ventes.filter(v=>v.colisNotif&&!/^\s*\[test\]/i.test(v.client||"")).sort((a,b)=>(b.colisDate||"").localeCompare(a.colisDate||""));
  const vusC=new Set();const cRows=CN.filter(v=>{const k=v.numeroSuivi||v.id;if(vusC.has(k))return false;vusC.add(k);return true}).slice(0,4).map(v=>nRow(esc("Colis "+(v.colisStatut||"")+" · "+(v.client||"")),esc((v.colisLibelle||"").slice(0,90))+(v.colisDate?" · "+depuis(v.colisDate):""),`<button type="button" class="alnk" data-act="page" data-p="expedition" data-id="${esc(v.id)}">Voir</button><button type="button" class="alnk" data-act="colis-vu" data-id="${esc(v.id)}">Vu</button>`));
  if(cRows.length){dRows.unshift(...cRows);dv.push(...cRows)}
  return{dem,dv,J,dRows,jRows}}
function vAccueilTel(){
  const k=S.month;const enc=r2(entreesMois(k).filter(x=>x.k==="ventes").reduce((t,x)=>t+x.m,0));
  const att=S.ventes.filter(v=>v.statut==="En attente de paiement"&&!/^\s*\[test\]/i.test(v.client||""));const reste=r2(att.reduce((t,v)=>t+venteReste(v),0));
  const nx=S.ventes.filter(expAFaire).length;const t0=today();const cfg=S.banqueCfg;
  const rdv=rdvListe().filter(d=>d.date===t0&&["Confirmé","À confirmer"].includes(rdvSt(d))&&!rdvHorsCal(d)).sort((a,b)=>String(a.heure).localeCompare(String(b.heure)));
  const h=new Date().getHours();const jour=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  const {dem,dv,J,dRows,jRows}=notifData();const nTot=dem.length+dv.length+J.length;
  const col=d=>d.avec==="fournisseur"?"var(--fg)":d.avec==="autre"?"#6b625b":"var(--marron)";
  return`${banner()}<div><h2 class="ah-t" style="font-size:36px;margin:0">${h<18?"Bonjour":"Bonsoir"}</h2><p class="note" style="margin:2px 0 0">${esc(jour.charAt(0).toUpperCase()+jour.slice(1))}</p></div>
  <div class="tbig">${db&&canWrite?`<button class="k" data-act="new" data-col="ventes"><i>€</i><b>Vendre</b><span>article, lot, pose</span></button>`:""}<button data-act="page" data-p="encaisser"><i>＋</i><b>Encaisser</b><span>${att.length?att.length+" à encaisser":"acompte, solde, Tap to Pay"}</span></button><button data-act="page" data-p="expeditions"><i>◫</i><b>Colis</b><span>${nx?nx+" à préparer":"aucun en attente"}</span></button>${db&&canWrite?`<button data-act="new" data-col="depenses"><i>⌁</i><b>Dépense</b><span>photo du ticket</span></button>`:""}</div>
  <button type="button" class="msolde" data-act="page" data-p="banque"><span class="dk-l">Solde Qonto</span><b class="num">${cfg&&cfg.solde!=null?eurC(n(cfg.solde)):"—"}</b><small>${cfg&&cfg.majLe?"synchronisé "+depuis(cfg.majLe):"ouvrez l'espace protégé pour le voir"}</small></button>
  <div class="mk"><div class="dk"><span class="dk-l">Encaissé · ${esc(monthName(k).split(" ")[0])}</span><b class="dk-v">${eurC(enc)}</b></div><button type="button" class="dk" data-act="page" data-p="encaisser"><span class="dk-l">À encaisser</span><b class="dk-v" style="color:${reste?"var(--bad)":"inherit"}">${eurC(reste)}</b><small>${att.length} vente${att.length>1?"s":""} ›</small></button></div>
  <section class="msec"><h2>Aujourd'hui <button class="alnk" data-act="agenda-jour" data-d="${t0}">Agenda ›</button></h2><div class="alist">${rdv.map(d=>`<button class="arow" data-act="agenda-jour" data-d="${t0}"><span class="dk-bar" style="background:${col(d)}"></span><span class="atime"><b>${esc(d.heure||"")}</b></span><span class="at"><b>${esc(d.nom||d.prestation||"Rendez-vous")}</b><small>${esc(d.prestation||"")}${rdvSt(d)==="À confirmer"?" · à confirmer":""}</small></span></button>`).join("")||`<div class="aempty">Rien de prévu aujourd'hui.</div>`}</div></section>
  <section class="msec"><h2>Notifications ${nTot?`<span class="chip ink">${nTot}</span>`:""}</h2>
   ${dRows.length?`<p class="dk-l">Devis et demandes</p><div class="nlist">${dRows.join("")}</div>`:""}
   ${jRows.length?`<p class="dk-l" style="margin-top:14px">Justificatifs manquants</p><div class="nlist">${jRows.join("")}</div>${J.length>4?`<button class="alnk" style="margin-top:8px" data-act="page" data-p="justificatifs">Voir les ${J.length} ›</button>`:""}`:""}
   ${nTot?"":`<div class="aempty">Rien à traiter. Tout est à jour.</div>`}</section>`}
/* téléphone : tout ce qui n'est pas dans le menu du bas */
function pPlus(){const nDv=(S.devis||[]).filter(d=>!["Refusé","Annulé"].includes(d.statut)&&!d.venteId).length;const cfg=S.banqueCfg;
  const t0=today();const nR=rdvListe().filter(d=>d.date===t0&&["Confirmé","À confirmer"].includes(rdvSt(d))&&!rdvHorsCal(d)).length;
  const nP=S.produits.filter(p=>p.statut!=="Archivé"&&n(p.remisePct)>0).length;const nL=lotsDef().length;
  const it=(attrs,t,sub)=>`<button class="row" ${attrs}><span class="t">${t}</span><span class="v">›</span><span class="s">${sub}</span></button>`;
  const g=(t,rows)=>`<div class="grp"><span class="dk-l">${t}</span><div class="list">${rows.join("")}</div></div>`;
  return`<div class="mplus"><h1 class="pt" style="margin:0">Plus</h1>
  ${g("Quotidien",[it('data-act="page" data-p="devis"',"Devis",nDv?nDv+" en cours":"aucun en cours"),it(`data-act="agenda-jour" data-d="${t0}"`,"Agenda",nR?nR+" rendez-vous aujourd'hui":"rendez-vous clientes et fournisseurs"),it('data-act="goto" data-tab="carnet" data-filter="clientes"',"Clients & fournisseurs","achats, devis, factures")])}
  ${g("Stock",[it('data-act="goto" data-tab="stock" data-filter="tout"',"Stock","chercher un article, voir ce qui manque"),it('data-act="goto" data-tab="stock" data-filter="lots"',"Lots",nL?nL+" modèle"+(nL>1?"s":"")+" de lot":"former et défaire les lots"),it('data-act="goto" data-tab="stock" data-filter="promos"',"Promotions",nP?nP+" en cours":"réductions de prix"),it('data-act="page" data-p="visuels"',"Visuels","affiches pour les réseaux")])}
  ${g("Argent",[it('data-act="page" data-p="banque"',"Banque Qonto",cfg&&cfg.solde!=null?eurC(n(cfg.solde)):"opérations, rapprochement"),it('data-act="goto" data-tab="frais" data-filter="mois"',"Argent","le mois en résumé")])}
  ${g("Compte",[it('data-act="page" data-p="aide"',"Aide","comment faire, tâche par tâche"),it('data-act="page" data-p="reglages"',"Réglages","plus confortable sur ordinateur")])}</div>`}
function pEncaisser(){const L=S.ventes.filter(v=>v.statut==="En attente de paiement"&&!/^\s*\[test\]/i.test(v.client||"")).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  return`${pageHead("Encaisser","Les ventes avec un reste à payer. Touchez une vente pour enregistrer le règlement.")}
  <div class="alist">${L.map(v=>`<button class="arow" data-act="edit" data-col="ventes" data-id="${esc(v.id)}"><span class="at"><b>${esc(v.client||"")}</b><small>${esc(v.numero||"")} · ${esc(v.designation||"")}</small></span><span class="av"><b class="num" style="color:var(--bad)">${eurC(venteReste(v))}</b><small class="note">sur ${eurC(venteTotal(v))}</small></span></button>`).join("")||`<div class="aempty">Rien à encaisser : tout est payé.</div>`}</div>`}


/* bureau : liste à gauche, fiche à droite */
function sp(list,p,def){if(!BUREAU())return list;const DET={devisv:pDevis,expedition:pExpedition,client:pClient};const id=S.selP===p&&S.sel?S.sel:def;
  return`<div class="bsplit"><div class="bl">${list}</div><aside class="br">${id&&DET[p]?DET[p](id):`<div class="empty">Sélectionnez une ligne.</div>`}</aside></div>`}

function pClientAD(key){const c=clienteDe(key);if(!c)return`${pageHead("Achats et devis","")}<div class="empty">Cliente introuvable.</div>`;
  const meme=x=>{const em=String(x.email||"").toLowerCase(),t=String(x.telephone||"").replace(/\D/g,"").slice(-9);return(c.email&&em&&em===String(c.email).toLowerCase())||(c.tel&&t&&t===String(c.tel).replace(/\D/g,"").slice(-9))||nomSimple(x.client||x.nom||"")===nomSimple(c.nom)};
  const vs=[...c.ventes].sort((a,b)=>(b.date||"").localeCompare(a.date||""));const dv=(S.devis||[]).filter(meme).filter(d=>devisEtat(d)[0]!=="Annulé").sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  return`<div class="pagehead noprint"><button class="linkbtn back" data-act="page" data-p="client" data-id="${esc(c.key)}">‹ ${esc(c.nom)}</button></div>
  <div><h2 class="ptitle">Achats et devis</h2><p class="note">${esc(c.nom)}</p></div>
  <div class="adcols">
   <section><h2>Devis <span class="chip">${dv.length}</span></h2><div class="list">${dv.map(d=>{const e=devisEtat(d);return`<button class="row" data-act="page" data-p="devisv" data-id="${esc(d.id)}"><span class="t">${esc(d.numero||"Devis")}${devisResume(d)?" · "+esc(devisResume(d)):""}</span><span class="v num">${eur(devisTotal(d))}</span><span class="s">${dfr(d.date)} <span class="chip ${e[2]}">${e[0]}</span>${e[1]?" · "+esc(e[1]):""}</span></button>`}).join("")||`<div class="empty">Aucun devis.</div>`}</div></section>
   <section><h2>Achats <span class="chip">${vs.length}</span></h2><div class="list">${vs.map(v=>{const p=prod(v.produitId);const s2=venteStatut(v);return`<button class="row" data-act="edit" data-col="ventes" data-id="${esc(v.id)}"><span class="t">${esc(v.designation||(p?designation(p):"Vente"))}</span><span class="v num">${eur(venteTotal(v))}</span><span class="s">${dfr(v.date)}${v.numero?" · "+esc(v.numero):""} <span class="chip ${s2[1]}">${s2[0]}</span></span></button>`}).join("")||`<div class="empty">Aucun achat.</div>`}</div></section>
  </div>`}
/* nom de famille : le mot en MAJUSCULES s'il y en a un, sinon le dernier mot */
function nomFamille(nom){const w=String(nom||"").replace(/^\s*(mme|mlle|m\.|madame|monsieur)\s+/i,"").trim().split(/\s+/).filter(Boolean);if(!w.length)return"";const up=w.find(x=>x.length>1&&x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x));return up||(w.length>1?w[w.length-1]:w[0])}
function lettreDe(s){const l=sansAcc(String(s||"").trim()).charAt(0).toUpperCase();return/[A-Z]/.test(l)?l:"#"}
function barreLettres(name,cur,dispo){const L="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");return`<div class="abc" role="group" aria-label="Filtrer par lettre"><button type="button" class="${!cur?"on":""}" data-act="lettre" data-name="${name}" data-val="">Tous</button>${L.map(x=>`<button type="button" class="${cur===x?"on":""}" data-act="lettre" data-name="${name}" data-val="${x}"${dispo.has(x)?"":" disabled"}>${x}</button>`).join("")}</div>`}

/* ---------- Vendre comme une caisse : 1. articles → panier, 2. cliente et paiement (le formulaire de vente, sans le haut) ---------- */
const CAISSE={items:[],rem:"",cat:"Création",mod:"",q:"",vue:"articles",remOuv:{}};
/* mêmes familles que le stock, puis les lots et les prestations ; une famille vide ne s'affiche pas */
const CAISSE_CATS=["Création","Bundles","Demi-têtes","Ponytails","Closures et frontals","Lots","Prestations"];
function caisseCats(){return CAISSE_CATS.filter(c=>["Création","Lots","Prestations"].includes(c)||S.produits.some(p=>p.statut!=="Archivé"&&!isPrestation(p)&&!p.lotDef&&catStock(p)===c))}
function caisseArticles(cat){
  const ok=p=>p.statut!=="Archivé"&&!isPrestation(p);
  if(!["Bundles","Lots","Prestations"].includes(cat))return S.produits.filter(p=>ok(p)&&catStock(p)===cat&&!p.lotDef).map(p=>({k:"p:"+p.id,type:"p",id:p.id,mod:p.modele||"",nom:(p.modele||designation(p))+(p.longueur?" "+p.longueur+"″":""),det:[p.construction,p.couleur].filter(Boolean).join(" · "),prix:prixRemise(p),avant:prixRemise(p)<prixBaseDe(p)?prixBaseDe(p):0,stock:stockQty(p)}));
  if(cat==="Bundles")return S.produits.filter(p=>ok(p)&&isBundle(p)).map(p=>({k:"p:"+p.id,type:"p",id:p.id,mod:p.modele||"",nom:(p.modele||"")+(p.longueur?" "+p.longueur+"″":""),det:[p.typeBundle||"Bundle",p.couleur].filter(Boolean).join(" · "),prix:prixRemise(p),avant:prixRemise(p)<prixBaseDe(p)?prixBaseDe(p):0,stock:stockQty(p)}));
  if(cat==="Lots")return[...lotsInfos().filter(x=>x.ok).map(x=>({k:"lot:"+x.i,type:"lot",id:"lot:"+x.i,mod:x.m==="Lots mixtes"?"Lots mélangés":x.m,nom:x.nom||(x.tousB?"Lot "+x.m:"Lot"),det:x.lab,prix:x.px,avant:x.px<x.tot?x.tot:0,stock:x.poss,lotStock:true})),
    ...S.produits.filter(p=>ok(p)&&p.lotDef).map(p=>({k:"p:"+p.id,type:"p",id:p.id,mod:p.modele||"",nom:designation(p),det:"lot déjà formé",prix:prixRemise(p),avant:0,stock:stockQty(p)}))];
  return psCatalogue().map(([nm,pr])=>({k:"ps:"+nm,type:"ps",id:nm,mod:"",nom:nm,det:"à partir de",prix:n(pr),avant:0,stock:null}))}
/* promos automatiques, comme sur le site : un lot reconnu dans le panier (articles ajoutés un par un), ou la remise automatique sur les bundles ; on garde la plus avantageuse */
/* promos automatiques, comme sur le site : un lot reconnu dans le panier (articles ajoutés un par un), ou la remise automatique sur les bundles ; on garde la plus avantageuse.
   parItem : la promo entière, portée par le dernier article concerné (affichée sous lui, dans le panier et sur la facture) */
function caisseAuto(I0){const R=S.reglages||{};const I=I0||CAISSE.items;const dispo={};I.forEach((x,i)=>{if(x.type==="p")dispo[x.id]=(dispo[x.id]||0)+x.qte});
  let lotRem=0;const noms=[];const partL={};
  for(const x of lotsInfos()){if(x.et!=="on"||!(x.rem>0)||!x.ok)continue;const need={};x.ps.forEach(p=>need[p.id]=(need[p.id]||0)+1);const nbU=x.ps.length;
    for(let g=0;g<20;g++){if(!Object.entries(need).every(([id,k])=>(dispo[id]||0)>=k))break;Object.entries(need).forEach(([id,k])=>{dispo[id]-=k;partL[id]=(partL[id]||0)+x.rem*k/nbU});lotRem+=x.rem;noms.push(x.nom||x.titre)}}
  const Bi=I.map((x,i)=>({x,i})).filter(o=>{const p=o.x.type==="p"&&prod(o.x.id);return p&&isBundle(p)});const nbB=Bi.reduce((t,o)=>t+o.x.qte,0);const t0=today();
  const T=n(R.lotBundleTaille)||3,pc=n(R.lotBundlePct),re=n(R.lotBundleRemise);const pcOk=pc>0&&(!R.lotPctDebut||t0>=R.lotPctDebut)&&(!R.lotPctFin||t0<=R.lotPctFin);
  const sB=Bi.reduce((t,o)=>t+o.x.qte*n(o.x.prixU),0);const bRem=pcOk&&nbB>=T?r2(sB*pc/100):!pc&&re>0?Math.floor(nbB/T)*re:0;
  const parItem={};
  /* la promo s'affiche en une seule ligne, sous le dernier article qu'elle concerne */
  if(lotRem>=bRem&&lotRem>0){const der=Math.max(...I.map((x,i)=>x.type==="p"&&partL[x.id]?i:-1));parItem[der]=r2(lotRem);
    const c={};noms.forEach(m=>c[m]=(c[m]||0)+1);return{rem:r2(lotRem),lib:"Promo "+Object.entries(c).map(([m,k])=>(k>1?k+" × ":"")+m).join(" + "),parItem}}
  if(bRem>0){parItem[Bi[Bi.length-1].i]=bRem;return{rem:bRem,lib:pcOk?"Promo −"+pc+" % dès "+T+" bundles":"Promo lot de "+T+" bundles",parItem}}
  return{rem:0,lib:"",parItem}}
function caisseTot(){const sous=r2(CAISSE.items.reduce((t,x)=>t+x.qte*n(x.prixU),0));const A=caisseAuto();const rem=r2(CAISSE.items.reduce((t,x)=>t+n(x.rem),0)+n(CAISSE.rem)+A.rem);return{sous,rem,auto:A,tot:r2(Math.max(0,sous-rem)),nb:CAISSE.items.reduce((t,x)=>t+x.qte,0)}}
function caissePanier(){const T=caisseTot();
  const L=CAISSE.items.map((x,i)=>`<div class="kl"><div class="kl1"><span><b>${esc(x.nom)}</b><small>${esc(x.det)}${x.type==="ps"?"":" · "+eurC(n(x.prixU))+" l'unité"}</small></span><b class="num">${eurC(r2(x.qte*n(x.prixU)))}</b></div>
    <div class="kl2"><span class="kq"><button type="button" data-act="k-moins" data-i="${i}" aria-label="Un de moins">−</button><b>${x.qte}</b><button type="button" data-act="k-plus" data-i="${i}" aria-label="Un de plus">+</button></span>
    ${x.type==="ps"?`<label class="kpx">Prix <input inputmode="decimal" data-kpx="${i}" value="${esc(String(x.prixU).replace(".",","))}" aria-label="Prix de ${esc(x.nom)}"> €</label>`:""}<button type="button" class="linkbtn kdel" data-act="k-del" data-i="${i}">Retirer</button></div>
    ${T.auto.parItem[i]?`<div class="kt kauto"><span>${esc(T.auto.lib)}</span><span>− ${eurC(T.auto.parItem[i])}</span></div>`:""}
    ${CAISSE.remOuv[i]||n(x.rem)?`<label class="krem">Remise <input inputmode="decimal" data-krem="${i}" value="${n(x.rem)?esc(String(x.rem).replace(".",",")):""}" placeholder="0"> €</label>`:`<button type="button" class="linkbtn ksub" data-act="k-rem" data-i="${i}">+ Remise</button>`}</div>`).join("");
  return`<div class="kpan"><h2 class="kh">Panier ${T.nb?`<span class="chip ink">${T.nb}</span>`:""}</h2>
   ${L||`<p class="note">Touchez un article pour l'ajouter.</p>`}
   ${CAISSE.items.length?`${CAISSE.remOuv.g||n(CAISSE.rem)?`<label class="krem">Remise sur tout le panier <input inputmode="decimal" data-krem="g" value="${n(CAISSE.rem)?esc(String(CAISSE.rem).replace(".",",")):""}" placeholder="0"> €</label>`:`<button type="button" class="linkbtn ksub" data-act="k-rem" data-i="g">+ Remise sur tout le panier</button>`}
   <div class="kt"><span>${T.nb} article${T.nb>1?"s":""}</span><span>${eurC(T.sous)}</span></div>${T.rem?`<div class="kt"><span>Remises sur les articles</span><span>− ${eurC(r2(T.rem-n(CAISSE.rem)))}</span></div>`:""}${n(CAISSE.rem)?`<div class="kt"><span>Remise sur tout le panier</span><span>− ${eurC(n(CAISSE.rem))}</span></div>`:""}
   <div class="kT"><b>À payer</b><span class="num" id="kTot">${eurC(T.tot)}</span></div>
   <button type="button" class="btn kgo" data-act="k-suite">Continuer · cliente et paiement ›</button>
   <button type="button" class="linkbtn ksub" data-act="k-vider">Vider le panier</button>`:""}
   <p class="note">Les prix des articles sont ceux de la fiche : pour baisser, « Remise ». Les prestations ont un prix de départ, modifiable.</p></div>`}
function pVendre(){
  const C=CAISSE;const q=(C.q||"").trim();const ws=nomSimple(q).split(/\s+/).filter(Boolean);
  let A=q?CAISSE_CATS.flatMap(caisseArticles):caisseArticles(C.cat);
  if(q)A=A.filter(a=>{const t=nomSimple(a.nom+" "+a.det+" "+(a.type==="p"?(prod(a.id)||{}).code||"":""));return ws.every(w=>t.includes(w))});
  const mods=q?[]:[...new Set(caisseArticles(C.cat).map(a=>a.mod).filter(Boolean))].sort();
  if(!q&&C.mod&&mods.includes(C.mod))A=A.filter(a=>a.mod===C.mod);
  A.sort((a,b)=>((b.stock==null||b.stock>0)-(a.stock==null||a.stock>0))||a.nom.localeCompare(b.nom,"fr",{numeric:true}));
  const dans=k=>CAISSE.items.filter(x=>x.k===k).reduce((t,x)=>t+x.qte,0);
  const tuiles=A.map(a=>{const nb=dans(a.k);const ep=a.stock!=null&&a.stock<=0;return`<button type="button" class="kt1${nb?" on":""}" data-act="k-add" data-k="${esc(a.k)}">${nb?`<span class="kn">${nb}</span>`:""}<b>${esc(a.nom)}</b><small>${esc(a.det)}</small><span class="kp"><span class="num">${eurC(a.prix)}</span>${a.avant?`<s>${eurC(a.avant)}</s>`:""}</span><small class="${ep?"bad":""}">${a.stock==null?"prestation":ep?(a.lotStock?"bundles manquants":"épuisé · sur commande"):a.lotStock?a.stock+" possible"+(a.stock>1?"s":""):a.stock+" en stock"}</small></button>`}).join("");
  const T=caisseTot();const tel=!BUREAU();
  if(tel&&C.vue==="panier")return`<div class="ph"><div><button class="linkbtn back" data-act="k-vue" data-v="articles">‹ Articles</button><h1 class="pt">Panier</h1></div><span class="note">2 / 3</span></div>${caissePanier()}${CAISSE.items.length?`<button type="button" class="btn ghost" data-act="k-vue" data-v="articles">+ Ajouter un article</button>`:""}`;
  return`<div class="ph"><div><h1 class="pt">Vendre</h1><p class="note">${tel?"1 / 3 · Articles":"Touchez les articles : ils vont dans le panier."}</p></div></div>
  <div class="kwrap"><div class="kleft">
   <div class="seg kcats">${caisseCats().map(c=>`<button aria-pressed="${!q&&C.cat===c}" data-act="k-cat" data-c="${c}">${c}</button>`).join("")}</div>
   <input class="search" id="kq" type="search" placeholder="Chercher : 22, body wave, plucking…" value="${esc(C.q)}" autocomplete="off">
   ${mods.length>1?`<div class="kmods"><button class="chip${!C.mod?" ink":""}" data-act="k-mod" data-m="">Tous</button>${mods.map(m=>`<button class="chip${C.mod===m?" ink":""}" data-act="k-mod" data-m="${esc(m)}">${esc(m)}</button>`).join("")}</div>`:""}
   <div class="kgrid">${tuiles||`<div class="empty">${q?"Aucun article trouvé.":"Rien dans cette catégorie."}</div>`}</div>
  </div>${tel?"":`<aside class="kright">${caissePanier()}</aside>`}</div>
  ${tel&&CAISSE.items.length?`<button type="button" class="kbar" data-act="k-vue" data-v="panier"><span><i>${T.nb}</i> Panier</span><b class="num">${eurC(T.tot)} ›</b></button>`:""}`}
let CAISSE_FORM=null;
function caisseVersVente(){
  const P=CAISSE.items.filter(x=>x.type!=="ps"),PS=CAISSE.items.filter(x=>x.type==="ps");const m=P[0];
  const art=x=>{if(x.type==="lot"){const L=lotDeVente({produitId:x.id});return L?{produitId:x.id,nom:L.nom,items:L.items,qte:x.qte,prixU:n(x.prixU)}:null}return{produitId:x.id,qte:x.qte,prixU:n(x.prixU)}};
  const base=m?(m.type==="lot"?{produitId:m.id,quantite:m.qte,prixTTC:n(m.prixU),packaging:"Bundle"}:{produitId:m.id,quantite:m.qte,prixTTC:n(m.prixU)}):{produitId:"",quantite:1,prixTTC:0};
  return{...base,articles:P.slice(1).map(art).filter(Boolean),prestas:PS.map(x=>({nom:x.nom+(x.qte>1?" × "+x.qte:""),prix:r2(x.qte*n(x.prixU))})),remise:caisseTot().rem||"",remisesDetail:caisseRemises()}}
/* chaque remise rattachée à sa ligne : main = premier article, a:N = autres articles, ps:N = prestations, global = tout le panier */
function caisseRemises(){const A=caisseAuto();const out=[];let ia=-1,ip=-1;const P0=CAISSE.items.findIndex(x=>x.type!=="ps");
  CAISSE.items.forEach((x,i)=>{let cible;if(x.type==="ps"){ip++;cible="ps:"+ip}else if(i===P0)cible="main";else{ia++;cible="a:"+ia}
    if(A.parItem[i])out.push({cible,montant:A.parItem[i],motif:A.lib});if(n(x.rem))out.push({cible,montant:r2(n(x.rem)),motif:"Remise"})});
  if(n(CAISSE.rem))out.push({cible:"global",montant:r2(n(CAISSE.rem)),motif:"Remise sur l'ensemble"});return out}
document.addEventListener("input",e=>{const t=e.target;
  if(t.id==="kq"){CAISSE.q=t.value;const pos=t.selectionStart;render();const k=$("#kq");if(k){k.focus();try{k.setSelectionRange(pos,pos)}catch(_){}}return}
  if(t.dataset&&t.dataset.kpx!=null){const x=CAISSE.items[+t.dataset.kpx];if(x){x.prixU=n(t.value);caisseMajTot()}return}
  if(t.dataset&&t.dataset.krem!=null){if(t.dataset.krem==="g")CAISSE.rem=n(t.value);else{const x=CAISSE.items[+t.dataset.krem];if(x)x.rem=n(t.value)}caisseMajTot()}});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&(t.dataset.kpx!=null||t.dataset.krem!=null)){render()}});
function caisseMajTot(){const T=caisseTot();const el=$("#kTot");if(el)el.textContent=eurC(T.tot)}
function caisseAction(a,b){const C=CAISSE;
  if(a==="k-cat"){C.cat=b.dataset.c;C.mod="";C.q="";render();return}
  if(a==="k-mod"){C.mod=b.dataset.m;render();return}
  if(a==="k-vue"){C.vue=b.dataset.v;window.scrollTo(0,0);render();return}
  if(a==="k-add"){const k=b.dataset.k;const ex=C.items.find(x=>x.k===k&&!n(x.rem));const all=CAISSE_CATS.flatMap(caisseArticles);const it=all.find(x=>x.k===k);if(!it)return;
    if(it.stock!=null&&it.stock-(C.items.filter(x=>x.k===k).reduce((t,x)=>t+x.qte,0))<=0)toast(it.lotStock?"Bundles manquants pour ce lot : vendu sur commande":"Plus en stock : vendu sur commande",3500);
    if(ex&&it.type!=="ps")ex.qte++;else C.items.push({k,type:it.type,id:it.id,nom:it.nom,det:it.type==="ps"?"Prestation":it.det,prixU:it.prix,qte:1,rem:""});render();return}
  const i=+b.dataset.i;const x=C.items[i];
  if(a==="k-plus"&&x){x.qte++;render();return}
  if(a==="k-moins"&&x){x.qte>1?x.qte--:C.items.splice(i,1);render();return}
  if(a==="k-del"&&x){C.items.splice(i,1);C.remOuv={};render();return}
  if(a==="k-rem"){C.remOuv[b.dataset.i]=true;render();setTimeout(()=>{const el=document.querySelector(`[data-krem="${b.dataset.i}"]`);if(el)el.focus()},0);return}
  if(a==="k-vider"){if(!b.dataset.ok){b.dataset.ok="1";b.textContent="Toucher encore pour vider";return}C.items=[];C.rem="";C.remOuv={};render();return}
  if(a==="k-suite"){if(!C.items.length)return;CAISSE_FORM=caisseVersVente();openForm("ventes",null,{...CAISSE_FORM});current.caisse=CAISSE_FORM;CAISSE_FORM=null;return}
  if(a==="k-retour"){if(current)closeSheet(true);S.page="vendre";render();return}}
function caisseVider(){CAISSE.items=[];CAISSE.rem="";CAISSE.remOuv={};CAISSE.vue="articles";CAISSE.q=""}
/* récapitulatif du panier dans la vente (phase 2) */
function caisseRecap(){const T=caisseTot();return`<div class="krecap"><div class="kh2"><b>Panier</b><button type="button" class="linkbtn" data-act="k-retour">Modifier le panier</button></div>
  ${CAISSE.items.map((x,i)=>`<div class="kt"><span>${esc(x.nom)}${x.qte>1?" × "+x.qte:""}</span><span>${eurC(r2(x.qte*n(x.prixU)))}</span></div>${T.auto.parItem[i]?`<div class="kt kauto ksubr"><span>${esc(T.auto.lib)}</span><span>− ${eurC(T.auto.parItem[i])}</span></div>`:""}${n(x.rem)?`<div class="kt ksubr"><span>Remise</span><span>− ${eurC(n(x.rem))}</span></div>`:""}`).join("")}
  ${n(CAISSE.rem)?`<div class="kt"><span>Remise sur tout le panier</span><span>− ${eurC(n(CAISSE.rem))}</span></div>`:""}</div>`}

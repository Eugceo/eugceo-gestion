"use strict";
/* ---------- visuels pour les réseaux : photo ou vidéo + EUGCEO + détails de l'article ---------- */
const VIS_FORMATS={post:[1080,1350,"Post 4:5"],story:[1080,1920,"Story / Réel 9:16"],carre:[1080,1080,"Carré 1:1"]};
let VIS={img:null,vid:null,src:"",type:"",raf:0,rec:null,out:null,audio:null};
function visTextes(p){
  if(!p)return{titre:"",l1:"",l2:"",prix:"",sur:"Nouvelle création"};
  const s=p.site||{};const titre=s.titre||((p.modele||"")+(p.longueur?" "+p.longueur+"″":""));
  const lace=[p.laceTaille,p.laceQualite].filter(Boolean).join(" ");
  const l1=[isBundle(p)?"Bundle":(p.construction||"").replace(/\s*\(.*\)/,""),lace].filter(Boolean).join(" · ");
  const de=n(p.densite);const l2=[p.cheveux,p.couleur,de?Math.round(de<10?de*100:de)+" %":""].filter(Boolean).join(" · ");
  const px=n(p.remisePct)>0?prixRemise(p):s.prix&&n(s.prix)>0?n(s.prix):prixBaseDe(p);
  return{titre,l1,l2:n(p.remisePct)>0?[("Au lieu de "+Math.round(prixBaseDe(p))+" € · −"+n(p.remisePct)+" %"),l2].filter(Boolean).join(" · "):l2,prix:px>0?String(Math.round(px))+" €":"",sur:stockQty(p)>0?"Disponible":"Sur commande"}}
function visMedias(p){const s=(p&&p.site)||{};const L=(Array.isArray(s.photos)?s.photos:[]).filter(x=>!/^videos\//.test(x)).map(x=>({u:pubUrl(x),t:"image"}));if(s.video)L.push({u:pubUrl(s.video),t:"video"});return L}
function pVisuel(){
  const fp=S.page==="fichePrix";VIS.promo=false;const ps=visProduits();
  const lotV=fp?null:lotParId(S.pageId);const p=fp||lotV?null:(prod(S.pageId)||null);const T=lotV?visTextesLot(lotV):visTextes(p);const md=visMedias(lotV?lotV.ps.find(Boolean):p);const PR=fp?prixPresets():[];const P0=PR[0]||{};
  setTimeout(()=>{visCharger(md[0]?md[0].u:"",md[0]?md[0].t:"image");visRestaurer()},0);
  const vidOk=!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream);
  return`${fp?pageHead("Fiche de prix","Une grille de prix aux couleurs d'EUGCEO, sur une photo ou une vidéo, prête à poster. Choisis ce que tu veux montrer : les prix se remplissent depuis l'app, et tout reste modifiable."):pageHead("Visuel pour les réseaux","Choisis un article, une photo ou une vidéo, et un format. Tu obtiens une image ou une vidéo prête à poster, avec EUGCEO et les détails de l'article.")}
  <div class="vis">
   <div class="vis-prev" data-act="vis-play"><canvas id="visCv" width="1080" height="1350" aria-label="Aperçu"></canvas></div>
   <form class="f vis-ctl" id="visForm" novalidate>
    ${fp?`${F("visTheme","Couleurs",`<select id="visTheme" name="visTheme"><option value="creme">Crème</option><option value="noir">Noir</option></select>`)}
    ${F("fpFond","Cadre du tableau",`<select id="fpFond" name="fpFond"><option value="plein">Plein</option><option value="leger">Léger (on devine la photo)</option><option value="aucun">Aucun (la photo ou la vidéo reste entière)</option></select>`,"Sans cadre, les textes passent en blanc avec une ombre pour rester lisibles sur la photo.")}
    <div class="field"><span class="lbl">Ce que je mets sur l'affiche</span>
     <label class="chk"><input type="checkbox" id="fpStock"> Seulement ce qui est en stock</label>${promoCase()}
     <div class="fp-list" id="fpList">${fpListe()}</div>
     <button type="button" class="sitebtn" data-act="lots-edit">Gérer les lots</button>
     <span class="hint">Coche les articles et les prestations à montrer. Les prix plus bas se remplissent tout seuls à chaque coche ; tu peux les retoucher ensuite (une nouvelle coche les recalcule).</span></div>`:""}
    ${fp?"":F("visProd","Article",`<select id="visProd" name="visProd" data-k="${esc(visKey())}">${visOptions(lotV?S.pageId:p?p.id:"")}</select>`,"Choisis un article pour remplir les textes tout seuls, ou « Autre » pour tout écrire toi-même. Dans les deux cas, chaque texte plus bas se modifie librement.")}
    ${fp?"":`<button type="button" class="sitebtn" data-act="lots-edit" style="margin:-6px 0 12px">Gérer les lots</button>${lotV?promoCase():""}`}
    <div class="field"><span class="lbl">Photo ou vidéo</span><div class="vis-ph">${md.map((x,i)=>`<button type="button" class="vis-th${i===0?" on":""}" data-act="vis-media" data-u="${esc(x.u)}" data-t="${x.t}">${x.t==="video"?`<video src="${esc(x.u)}#t=0.5" muted playsinline preload="metadata"></video><i>▶</i>`:`<img src="${esc(x.u)}" alt="">`}</button>`).join("")}
      <label class="vis-th vis-up"><input type="file" id="visFile" accept="image/*,video/*" hidden>+ Photo<br>ou vidéo</label></div>
      <span class="hint">${md.length?"Celles de la fiche « Sur le site », ou une du téléphone.":"Rien sur la fiche : prends une photo ou une vidéo du téléphone avec « + »."}</span></div>
    <div class="two">${F("visFmt","Format",`<select id="visFmt" name="visFmt">${Object.entries(VIS_FORMATS).map(([k,v])=>`<option value="${k}">${v[2]}</option>`).join("")}</select>`)}
     ${F("visMode","Type",`<select id="visMode" name="visMode"><option value="photo">Avec la photo ou la vidéo</option><option value="calque">Calque transparent seul</option></select>`)}</div>
    ${fp?"":F("visMise","Place des infos",`<select id="visMise" name="visMise"><option value="dessus">Sur la photo ou la vidéo</option><option value="dessous">Sous la vidéo, bande crème</option><option value="dessousNoir">Sous la vidéo, bande noire</option></select>`,"« Sous la vidéo » laisse l'image entière, sans rien dessus : idéal pour les plans filmés de près.")}
    ${F("visZoom","Taille de la photo ou vidéo (plus petite ↔ plus grande)",`<input type="range" id="visZoom" name="visZoom" min="40" max="200" value="100">`,"Au milieu = elle remplit tout le cadre. Plus petite : un fond flouté complète les bords.")}
    <div class="two">${F("visX","Position (gauche ↔ droite)",`<input type="range" id="visX" name="visX" min="0" max="100" value="50">`)}${F("visY","Position (haut ↔ bas)",`<input type="range" id="visY" name="visY" min="0" max="100" value="50">`)}</div>
    <div class="two">${F("visLogo","Logo EC EUGCEO",`<select id="visLogo" name="visLogo"><option value="hc">En haut, au centre</option><option value="hg">En haut, à gauche</option><option value="hd">En haut, à droite</option><option value="bd">En bas, à droite</option><option value="non">Pas de logo</option></select>`)}${F("visLogoT","Taille du logo",`<input type="range" id="visLogoT" name="visLogoT" min="50" max="150" value="100">`)}</div>
    <details class="vis-fx"><summary>Petit logo transparent</summary>
     <label class="chk"><input type="checkbox" id="visWm"> Afficher le petit logo EUGCEO transparent</label>
     <div class="two">${F("visWmX","Position (gauche ↔ droite)",`<input type="range" id="visWmX" min="0" max="100" value="85">`)}${F("visWmY","Position (haut ↔ bas)",`<input type="range" id="visWmY" min="0" max="100" value="88">`)}</div>
     <div class="two">${F("visWmT","Taille",`<input type="range" id="visWmT" min="40" max="250" value="100">`)}${F("visWmO","Transparence (plus léger ↔ plus visible)",`<input type="range" id="visWmO" min="10" max="100" value="45">`)}</div>
     ${F("visWmC","Couleur",`<select id="visWmC"><option value="#FFFFFF">Blanc</option><option value="#111111">Noir</option><option value="#C4A046">Or</option></select>`)}
    </details>
    <details class="vis-fx"><summary>Annonce et effets</summary>
     ${F("visAnn","Annonce (facultatif)",inp("visAnn","",'placeholder="ex. BLACK FRIDAY · −15 € SUR LES LOTS"'),"Un texte mis en avant pour une offre ou une nouvelle. Vide = pas d'annonce.")}
     <div class="two">${F("visAnnStyle","Forme",`<select id="visAnnStyle" name="visAnnStyle"><option value="bandeau">Bandeau</option><option value="pastille">Pastille ronde</option><option value="etiquette">Étiquette en coin</option></select>`)}${F("visAnnPos","Position",`<select id="visAnnPos" name="visAnnPos"><option value="haut">En haut</option><option value="milieu">Au milieu</option><option value="bas">En bas</option><option value="coin-d">Coin droit</option><option value="coin-g">Coin gauche</option></select>`)}</div>
     <div class="two">${F("visAnnColSel","Couleur de l'annonce",`<select id="visAnnColSel"><option value="#B3261E">Rouge</option><option value="#6E1423">Bordeaux</option><option value="#C4A046">Or</option><option value="#111111">Noir</option><option value="#FFFFFF">Blanc</option><option value="#E8A0B4">Rose</option><option value="#2E6B4F">Vert</option><option value="">Autre (à choisir à droite)</option></select>`)}${F("visAnnCol","Couleur exacte",`<input type="color" id="visAnnCol" name="visAnnCol" value="#B3261E" style="height:44px;padding:4px">`)}</div>
     <div class="two">${F("visFx","Effet sur le titre et l'annonce",`<select id="visFx" name="visFx"><option value="">Aucun</option><option value="ombre">Ombre</option><option value="lueur">Lueur dorée</option><option value="dore">Doré brillant</option><option value="contour">Contour doré</option></select>`)}${F("visAnim","Animation (vidéo)",`<select id="visAnim" name="visAnim"><option value="">Aucune</option><option value="fondu">Les textes apparaissent en fondu</option><option value="glisse">Les textes glissent vers le haut</option><option value="pulse">L'annonce bat doucement</option></select>`,"Visible dans les vidéos seulement.")}</div>
    </details>
    ${fp?`<h3 class="sec" style="margin:4px 0 0">Textes (écris ce que tu veux)</h3>
    ${F("visSur","Petit titre",inp("visSur","Tarifs"),"Ex. Tarifs, Nouveautés, Prix de lancement.")}
    ${F("visTitre","Titre",inp("visTitre","",'placeholder="Se remplit quand tu coches"'))}
    ${F("visCols","Colonnes (facultatif)",inp("visCols","",'placeholder="ex. Longueur ; Simple ; Doublé"'),"Titres des colonnes, séparés par « ; ». Vide = pas de ligne de titres.")}
    ${F("visLignes","Les prix",`<textarea id="visLignes" name="visLignes" rows="8" style="font-size:15px" placeholder="Coche des articles plus haut, ou écris : Bob 12″ ; 210 €"></textarea>`,"Une ligne par prix : le nom et le prix séparés par « ; » (ex. « Bob 12″ ; 210 € »). Plusieurs colonnes : « 20″ ; 85 € ; 90 € ». Un titre de partie : une ligne qui commence par # (ex. « # Perruques » ou « # Bundles ; Simple ; Doublé »).")}
    ${F("visNote","Petite note en bas",inp("visNote","",'placeholder="ex. −15 € par lot de 3 bundles"'))}
    ${F("visSite","En bas",inp("visSite","eugceo.fr"))}`:`
    <h3 class="sec" style="margin:4px 0 0">Textes (écris ce que tu veux)</h3>
    ${F("visSur","Petit titre",inp("visSur",T.sur),"Ex. Disponible, Sur commande, Nouvelle création, Pose réalisée.")}
    ${F("visTitre","Titre",inp("visTitre",T.titre,'placeholder="ex. Body Wave 24″"'))}
    ${F("visL1","Détail 1",inp("visL1",T.l1,'placeholder="ex. Lace 13x6 HD · Raw hair"'))}
    ${F("visL2","Détail 2",inp("visL2",T.l2,'placeholder="ex. Noir naturel · 250 %"'))}
    <div class="two">${F("visPrix","Prix",inp("visPrix",T.prix),"Vide = pas de prix.")}${F("visSite","En bas",inp("visSite","eugceo.fr"))}</div>
    `}
    <div id="visActs"></div>
    <p class="note" id="visNote"></p>
   </form>
  </div>`}
/* ---------- lots de bundles composés (modifiables dans « Modifier les lots ») ---------- */
/* un lot = une composition faite par la Maison : des articles précis (items), mélangés si besoin ; l'ancien format (modèle + longueurs) reste lu */
function lotsDef(){const R=S.reglages||{};return Array.isArray(R.lotsCompo)?R.lotsCompo.filter(L=>L&&((Array.isArray(L.items)&&L.items.length)||(L.m&&Array.isArray(L.lg)&&L.lg.length))):[]}
function eurLot(v){return v>0?(Math.abs(v-Math.round(v))<0.005?String(Math.round(v)):v.toFixed(2).replace(".",","))+" €":"—"}
function lotCourt(p,seul){if(!p)return"?";const lg=p.longueur?p.longueur+"″":"";return seul?(lg||designation(p)):[p.modele||designation(p),lg].filter(Boolean).join(" ")}
function lotInfo(L,i){let ps,miss=[];
  if(Array.isArray(L.items)&&L.items.length){ps=[];for(const it of L.items){const p=prod(it.produitId);const ok=p&&p.statut!=="Archivé";for(let k=0;k<Math.max(1,n(it.qte)||1);k++)ps.push(ok?p:null);if(!ok)miss.push(it.nom||(p?designation(p):"un article"))}}
  else{const lg0=[...L.lg].map(n).filter(x=>x>0).sort((a,b)=>a-b);ps=lg0.map(x=>S.produits.find(p=>isBundle(p)&&p.statut!=="Archivé"&&(p.modele||"")===L.m&&n(p.longueur)===x)||null);lg0.forEach((x,k)=>{if(!ps[k])miss.push("le bundle "+x+"″")})}
  const ok=ps.length>0&&ps.every(Boolean);const P=ps.filter(Boolean);
  const mods=[...new Set(P.map(p=>p.modele||""))];const memeModele=mods.length===1&&(L.items?true:true);const m=L.items?(mods.length===1&&P.every(isBundle)?mods[0]:mods.length===1?mods[0]:"Lots mixtes"):L.m;
  const tousB=!L.items||(P.length&&P.every(isBundle)&&mods.length===1);
  const cnt={};P.forEach(p=>cnt[p.id]=(cnt[p.id]||0)+1);
  const lab=!L.items?[...L.lg].map(n).filter(x=>x>0).sort((a,b)=>a-b).map(x=>x+"″").join(" + "):tousB?P.map(p=>n(p.longueur)).sort((a,b)=>a-b).map(x=>x+"″").join(" + "):Object.entries(cnt).map(([id,k])=>(k>1?k+" × ":"")+lotCourt(prod(id),false)).join(" + ");
  const lg=P.map(p=>n(p.longueur));
  const tot=ps.reduce((a,p)=>a+(p?prixBaseDe(p):0),0);const et=lotEtat(L);const o=lotPar(L);const rl=et==="on"||(et==="futur"&&promoForcee())?o.rem:0;let px=Math.round(Math.max(0,tot-(ok?rl:0))*100)/100;
  const poss=ok?Math.min(...Object.entries(cnt).map(([id,k])=>Math.floor(Math.max(0,stockQty(prod(id))||0)/k))):0;
  const titre=o.nom&&L.items?o.nom:"Lot "+(m&&m!=="Lots mixtes"?m+" ":"")+lab;
  return{i,m:m||"Lots",lg,ps,ok,miss,tot,px,poss,et,rem:o.rem,nom:o.nom,debut:o.debut,fin:o.fin,lab,titre,tousB}}
/* chaque lot a sa remise (rem, en €), son nom et ses dates ; les anciens lots suivent la remise commune */
function lotPar(L){const R=S.reglages||{};return L&&("rem" in L)?{rem:n(L.rem),debut:L.debut||"",fin:L.fin||"",nom:L.nom||""}:{rem:R.lotsActif?n(R.lotsRemise):0,debut:R.lotsDebut||"",fin:R.lotsFin||"",nom:R.lotsNom||""}}
function lotEtat(L,j){j=j||today();const o=lotPar(L);if(!(o.rem>0))return"off";if(o.fin&&j>o.fin)return"fini";if(o.debut&&j<o.debut)return"futur";return"on"}
function lotsRemiseActive(j){return lotsDef().some(L=>lotEtat(L,j)==="on")?1:0}
function lotOffre(){const L=lotsDef().find(L=>lotEtat(L)==="on")||lotsDef().find(L=>lotEtat(L)==="futur");return L?lotPar(L):null}
function lotsDates(){const o=lotOffre();return o&&(o.debut||o.fin)?(o.debut?" du "+dfr(o.debut).slice(0,5):"")+(o.fin?" au "+dfr(o.fin).slice(0,5):""):""}
function promoProchaine(){return lotsDef().some(L=>lotEtat(L)==="futur")}
function promoForcee(){return!!(VIS.promo&&promoProchaine())}
function promoCase(){if(!promoProchaine())return"";const o=lotOffre()||{};return`<label class="chk"><input type="checkbox" id="fpPromo"> Afficher les prix des lots à venir${o.nom?" ("+esc(o.nom)+")":""}${esc(lotsDates())}</label>`}
function lotsInfos(){return lotsDef().map(lotInfo)}
function lotParId(id){const m=/^lot:(\d+)$/.exec(id||"");if(!m)return null;const L=lotsDef()[+m[1]];return L?lotInfo(L,+m[1]):null}
function visTextesLot(x){const p=x.ps.find(Boolean)||{};return{titre:x.tousB?"Lot "+x.m:"Lot",l1:[x.lab,x.tousB?p.cheveux:""].filter(Boolean).join(" · "),l2:[x.px<x.tot?"Au lieu de "+eurLot(x.tot):"",p.couleur].filter(Boolean).join(" · "),prix:eurLot(x.px),sur:x.poss>0?"Disponible":"Sur commande"}}
function lotsBundleOpts(){const b=S.produits.filter(p=>isBundle(p)&&p.statut!=="Archivé");return{ms:[...new Set(b.map(p=>p.modele||"").filter(Boolean))].sort(),lgs:[...new Set(b.map(p=>n(p.longueur)).filter(Boolean))].sort((a,c)=>a-c)}}
function lotRow(L){const{ms,lgs}=lotsBundleOpts();const t=Math.max(n((S.reglages||{}).lotBundleTaille)||3,(L.lg||[]).length);const m=L.m||ms[0]||"";
  return`<div class="lotrow" style="--n:${t}"><select class="lotM" aria-label="Modèle">${[...new Set([...ms,m].filter(Boolean))].map(x=>`<option${x===m?" selected":""}>${esc(x)}</option>`).join("")}</select>${Array.from({length:t},(_,j)=>{const v=n((L.lg||[])[j]);return`<select class="lotL" aria-label="Longueur ${j+1}"><option value="">—</option>${[...new Set([...lgs,v].filter(Boolean))].sort((a,c)=>a-c).map(x=>`<option value="${x}"${x===v?" selected":""}>${x}″</option>`).join("")}</select>`}).join("")}<button type="button" class="iconbtn" data-act="lot-del" aria-label="Retirer ce lot">✕</button></div>`}
function openLots(){const ro=!(db&&canWrite);current={col:"lots"};const sh=$("#sheet");const L=lotsDef();const R=S.reglages||{};
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>Lots de bundles</h2></div></div>
  <div class="wrap"><form class="f" id="form" novalidate>
   <fieldset><legend>Remise sur ces lots</legend>
    <label class="chk"><input type="checkbox" id="lotsActif"${R.lotsActif?" checked":""}> Remise active</label>
    <div class="two">${F("lotsRemise","Remise par lot (€)",`<input id="lotsRemise" inputmode="decimal" value="${esc(R.lotsRemise??15)}">`)}${F("lotsNom","Nom de l'offre (facultatif)",`<input id="lotsNom" value="${esc(R.lotsNom||"")}" placeholder="ex. Black Friday">`)}</div>
    <div class="two">${F("lotsDebut","Du (facultatif)",`<input id="lotsDebut" type="date" value="${esc(R.lotsDebut||"")}">`)}${F("lotsFin","Au, inclus (facultatif)",`<input id="lotsFin" type="date" value="${esc(R.lotsFin||"")}">`)}</div>
    <p class="note">La remise ne s'applique que si la cliente prend un lot complet de la liste ci-dessous, sur le site comme dans les visuels. Case décochée = pas de remise. Dates vides = tant que la case est cochée.</p></fieldset>
   <p class="note">Pour chaque lot : le modèle, puis la longueur de chaque bundle. Le prix du lot se calcule tout seul (somme des prix, moins la remise si elle est active). Les lots servent sur le site, dans la fiche de prix et dans le visuel pour les réseaux.</p>
   <div id="lotRows">${L.map(lotRow).join("")}</div>
   ${ro?"":`<button type="button" class="btn ghost small" data-act="lot-add">+ Ajouter un lot</button>`}
   <p class="err" id="formErr" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";if(ro)sh.querySelectorAll("select,input,button[data-act^=lot]").forEach(e=>e.disabled=true)}
async function saveLots(){const arr=[...document.querySelectorAll("#lotRows .lotrow")].map(r=>({m:r.querySelector(".lotM").value,lg:[...r.querySelectorAll(".lotL")].map(x=>n(x.value)).filter(x=>x>0).sort((a,b)=>a-b)})).filter(L=>L.m&&L.lg.length);
  const o={lotsCompo:arr,lotsActif:!!$("#lotsActif").checked,lotsRemise:n($("#lotsRemise").value),lotsNom:$("#lotsNom").value.trim(),lotsDebut:$("#lotsDebut").value,lotsFin:$("#lotsFin").value};
  if(o.lotsDebut&&o.lotsFin&&o.lotsFin<o.lotsDebut){const eb=$("#formErr");eb.textContent="La date de fin est avant la date de début.";eb.hidden=false;return}
  try{await db.doc("reglages/prix").set({...S.reglages,...o,modifieLe:new Date().toISOString()});S.reglages={...S.reglages,...o};closeSheet();toast("Lots enregistrés");visListe()}
  catch(e){const eb=$("#formErr");eb.textContent=dbErr(e);eb.hidden=false}}
/* ---------- fiche de prix : choisir ce qu'on montre ---------- */
function fpGroupes(){
  const actifs=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p));const G=[];
  const court=p=>[(p.modele||"")+(p.longueur?" "+p.longueur+"″":""),isBundle(p)?"":p.laceTaille].filter(Boolean).join(" · ");
  const perr=actifs.filter(p=>!isBundle(p)&&prepBase(p)!==0.5).sort((a,b)=>designation(a).localeCompare(designation(b)));
  if(perr.length)G.push({k:"perr",t:"Perruques",items:perr.map(p=>({k:"p:"+p.id,l:court(p),px:prixBaseDe(p),q:stockQty(p),p}))});
  const demi=actifs.filter(p=>!isBundle(p)&&prepBase(p)===0.5);
  if(demi.length)G.push({k:"demi",t:"Demi-têtes et ponytails",items:demi.map(p=>({k:"p:"+p.id,l:court(p),px:prixBaseDe(p),q:stockQty(p),p}))});
  const B={};for(const p of actifs.filter(isBundle))(B[p.modele||"Bundles"]=B[p.modele||"Bundles"]||[]).push(p);
  for(const [m,ps] of Object.entries(B).sort())G.push({k:"b:"+m,t:"Bundles "+m,bundle:m,items:ps.sort((a,b)=>n(a.longueur)-n(b.longueur)||(ORD_T[a.typeBundle]??9)-(ORD_T[b.typeBundle]??9)).map(p=>({k:"p:"+p.id,l:court(p),px:prixBaseDe(p),q:stockQty(p),p}))});
  const LT=lotsInfos();if(LT.length)G.push({k:"lots",t:"Lots de bundles",lots:true,items:LT.map(x=>({k:"l:"+x.i,l:x.titre.replace(/^Lot /,"")+(x.ok?"":" ⚠"),px:x.px,q:x.poss,p:x.ps.find(Boolean)||{id:""},lot:x}))});
  const R=S.reglages,k=rdvCfg().km;const e=v=>v>0?Math.round(v)+" €":"—";
  G.push({k:"prest",t:"Prestations",prest:true,items:[
    ...POSES.map(([t,l])=>({k:"s:pose_"+t,l,px:posePrix(t),txt:e(posePrix(t))})),
    {k:"s:remise",l:"Remise en forme",px:n(R.remisePrix),txt:e(n(R.remisePrix))},
    {k:"s:dep",l:"Déplacement à domicile",txt:depTexte()}]});
  const op=SUPS.map(([kk,l])=>({k:"o:"+kk,l,a:n(R["sup_"+kk+"_p"]),b:n(R["sup_"+kk+"_b"])})).filter(x=>x.a||x.b);
  if(op.length)G.push({k:"opt",t:"Options",opt:true,items:op});
  return G}
/* ruptures marquées à la main pour les fiches de prix (barrées sur le visuel) ; gardées sur cet appareil */
function fpRupt(){if(!VIS.rupt){try{VIS.rupt=new Set(JSON.parse(localStorage.getItem("eug_rupt")||"[]"))}catch(_){VIS.rupt=new Set()}}return VIS.rupt}
function fpRuptSave(){try{localStorage.setItem("eug_rupt",JSON.stringify([...fpRupt()]))}catch(_){}}
function fpListe(){const RU=fpRupt();const seul=!!($("#fpStock")||{}).checked;const coch=new Set([...document.querySelectorAll("#fpList input[data-k]:checked")].map(x=>x.dataset.k).concat([...(VIS.cochAttente||[])]));
  return fpGroupes().map(g=>{const its=g.items.filter(i=>!seul||!i.p||i.q>0);if(!its.length)return"";
    const rg=its.filter(i=>i.p||i.lot);const toutR=rg.length&&rg.every(i=>RU.has(i.k));
    return`<div class="fp-g"><div class="fp-ghw"><label class="fp-gh"><input type="checkbox" data-g="${esc(g.k)}"> <b>${esc(g.t)}</b></label>${rg.length?`<label class="fp-r"><input type="checkbox" data-rg="${esc(g.k)}"${toutR?" checked":""}> tout en rupture</label>`:""}</div>${its.map(i=>`<div class="fp-iw${RU.has(i.k)?" rupt":""}"><label class="fp-i"><input type="checkbox" data-k="${esc(i.k)}" data-g="${esc(g.k)}"${coch.has(i.k)?" checked":""}> <span>${esc(i.l)}</span><em>${i.lot?eurLot(i.px)+(i.lot.px<i.lot.tot?" au lieu de "+eurLot(i.lot.tot):"")+" · "+(!i.lot.ok?"longueur introuvable":i.q>0?i.q+" possible"+(i.q>1?"s":""):"pas en stock"):i.p?(i.px>0?eur(i.px):"—")+(i.q!=null?" · "+(i.q>0?i.q+" en stock":"pas en stock"):""):i.txt||((i.a?eur(i.a):"—")+" / "+(i.b?eur(i.b):"—"))}</em></label>${i.p||i.lot?`<label class="fp-r"><input type="checkbox" data-r="${esc(i.k)}"${RU.has(i.k)?" checked":""}> rupture</label>`:""}</div>`).join("")}</div>`}).join("")||`<div class="empty">Rien en stock.</div>`}
function fpKey(){return JSON.stringify(lotsInfos().map(x=>[x.m,x.lab,x.px,x.poss]))+S.produits.map(p=>p.id+stockQty(p)+prixBaseDe(p)).join("|")}
/* compose la liste des prix à partir des cases cochées */
function fpCompose(){
  const coch=new Set([...document.querySelectorAll("#fpList input[data-k]:checked")].map(x=>x.dataset.k));const e=v=>v>0?Math.round(v)+" €":"—";
  const RU=fpRupt();const rl=(i,l)=>(RU.has(i.k)?"~":"")+l;const tR=(t,its,court)=>its.length&&its.every(i=>RU.has(i.k))?t+(court?" — rupture":" — rupture de stock"):t;
  const sections=[];const notes=[];
  for(const g of fpGroupes()){const its=g.items.filter(i=>coch.has(i.k));if(!its.length)continue;
    if(g.bundle){const types=[...new Set(its.map(i=>i.p.typeBundle||""))].sort((a,b)=>(ORD_T[a]??9)-(ORD_T[b]??9));const lgs=[...new Set(its.map(i=>n(i.p.longueur)))].sort((a,b)=>a-b);const lab=t=>t?t.replace(/\s*\(.*\)/,""):"Prix";
      if(types.length>1)sections.push({t:tR(g.t,its,true),cols:types.map(lab),rows:lgs.map(lg=>[(its.filter(x=>n(x.p.longueur)===lg).every(x=>RU.has(x.k))?"~":"")+lg+"″",...types.map(t=>{const i=its.find(x=>n(x.p.longueur)===lg&&(x.p.typeBundle||"")===t);return i?e(i.px):"—"})])});
      else sections.push({t:tR(g.t,its),cols:[],rows:its.map(i=>[rl(i,n(i.p.longueur)+"″"),e(i.px)])});
      {const R=S.reglages||{};const prochaine=n(R.lotBundlePct)>0&&R.lotPctFin&&R.lotPctFin>=today()&&!lotPctActif();
       const tx=prochaine?((R.lotPctNom?R.lotPctNom+" : ":"")+"−"+n(R.lotBundlePct)+" % dès "+(n(R.lotBundleTaille)||3)+" bundles"+(R.lotPctDebut?" du "+dfr(R.lotPctDebut).slice(0,5)+" au "+dfr(R.lotPctFin).slice(0,5):"")):(lotPctActif()&&R.lotPctNom?R.lotPctNom+" : ":"")+lotTexte();
       if(tx&&!notes.includes(tx))notes.push(tx)}}
    else if(g.lots){const M={};its.forEach(i=>(M[i.lot.m]=M[i.lot.m]||[]).push(i.lot));for(const [m,xs] of Object.entries(M))sections.push({t:tR(m==="Lots mixtes"||m==="Lots"?"Lots":"Lots "+m,xs.map(x=>({k:"l:"+x.i})),true),c0:"Lot",cols:["Au lieu de","Prix du lot"],rows:xs.map(x=>[(RU.has("l:"+x.i)?"~":"")+x.lab,x.px<x.tot?"~"+eurLot(x.tot):"",eurLot(x.px)])});
      {const o=lotOffre();const tx=o&&(lotsRemiseActive()||promoForcee())&&(o.nom||lotsDates())?((o.nom||"Offre")+lotsDates()):"";if(tx&&!notes.includes(tx))notes.push(tx)}}
    else if(g.opt)sections.push({t:g.t,cols:["Perruque","Bundle"],rows:its.map(i=>[i.l,i.a?e(i.a):"—",i.b?e(i.b):"—"])});
    else if(g.prest){sections.push({t:"Prestations",cols:[],rows:its.map(i=>[i.l,i.txt])});notes.push("À Cesson-Sévigné ou chez vous, sur rendez-vous")}
    else sections.push({t:tR(g.t,its),cols:[],rows:its.map(i=>[rl(i,i.l),e(i.px)])})}
  const ta=$("#visLignes");if(!ta)return;const set=(id,v)=>{const el=$("#"+id);if(el)el.value=v};
  if(sections.length===1){const x=sections[0];set("visTitre",x.t);set("visCols",x.cols.length?[x.c0||"Longueur",...x.cols].join(" ; "):"");ta.value=x.rows.map(r=>r.join(" ; ")).join("\n")}
  else{set("visTitre",sections.length?"Nos tarifs":"");set("visCols","");ta.value=sections.map(x=>["# "+[x.t,...x.cols].join(" ; "),...x.rows.map(r=>r.join(" ; "))].join("\n")).join("\n")}
  set("visNote",notes.join(" · "));if(VIS.out&&!VIS.rec){VIS.out=null;visActs()}visDraw()}
/* ---------- fiche de prix : contenus prêts à l'emploi ---------- */
function prixPresets(){
  const L=[];const actifs=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p));const e=v=>v>0?Math.round(v)+" €":"—";
  const G={};for(const p of actifs.filter(isBundle)){(G[p.modele||"Bundles"]=G[p.modele||"Bundles"]||[]).push(p)}
  for(const [m,ps] of Object.entries(G).sort()){const types=[...new Set(ps.map(p=>p.typeBundle||""))].sort((a,b)=>(ORD_T[a]??9)-(ORD_T[b]??9));const lgs=[...new Set(ps.map(p=>n(p.longueur)))].sort((a,b)=>a-b);
    const lab=t=>t?t.replace(/\s*\(.*\)/,""):"Prix";
    const lignes=lgs.map(lg=>[lg?lg+"″":"?",...types.map(t=>{const c=ps.find(p=>n(p.longueur)===lg&&(p.typeBundle||"")===t);return c?e(prixBaseDe(c)):"—"})].join(" ; ")).join("\n");
    const R=S.reglages;L.push({label:"Bundles "+m,titre:"Bundles "+m,sous:"Tarifs",cols:types.length>1?["Longueur",...types.map(lab)].join(" ; "):"",lignes,note:lotTexte()})}
  const court=p=>[(p.modele||"")+(p.longueur?" "+p.longueur+"″":""),p.laceTaille].filter(Boolean).join(" · ");
  const perr=actifs.filter(p=>!isBundle(p)&&prepBase(p)!==0.5).sort((a,b)=>prixBaseDe(b)-prixBaseDe(a));
  if(perr.length)L.push({label:"Perruques",titre:"Perruques",sous:"Tarifs",cols:"",lignes:perr.map(p=>court(p)+" ; "+e(prixBaseDe(p))).join("\n"),note:"Pose et options en supplément"});
  const demi=actifs.filter(p=>!isBundle(p)&&prepBase(p)===0.5);
  if(demi.length)L.push({label:"Demi-têtes et ponytails",titre:"Demi-têtes",sous:"Tarifs",cols:"",lignes:demi.map(p=>court(p)+" ; "+e(prixBaseDe(p))).join("\n"),note:""});
  const R=S.reglages;const k=rdvCfg().km;
  L.push({label:"Pose",titre:"La pose",sous:"Prestations",cols:"",lignes:[...POSES.map(([t,l])=>`${l} ; ${e(posePrix(t))}`),`Remise en forme ; ${e(n(R.remisePrix))}`,`Déplacement à domicile ; ${depTexte()}`].join("\n"),note:"À Cesson-Sévigné ou chez vous, sur rendez-vous"});
  const op=SUPS.map(([kk,l])=>{const a=n(R["sup_"+kk+"_p"]),b=n(R["sup_"+kk+"_b"]);return a||b?[l,a?e(a):"—",b?e(b):"—"].join(" ; "):""}).filter(Boolean);
  if(op.length)L.push({label:"Options (coloration, coupe…)",titre:"Les options",sous:"Personnalisation",cols:"Option ; Perruque ; Bundle",lignes:op.join("\n"),note:""});
  L.push({label:"Texte libre",titre:"",sous:"Tarifs",cols:"",lignes:"",note:""});
  return L}
function visProduits(){return S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p)).sort((a,b)=>designation(a).localeCompare(designation(b)))}
function visKey(){return visProduits().map(p=>p.id+designation(p)).join("|")+JSON.stringify(lotsDef())}
function visOptions(cur){const LT=lotsInfos();return`<option value="">Autre (pas dans la liste) : texte libre</option>${LT.length?`<optgroup label="Lots de bundles">${LT.map(x=>`<option value="lot:${x.i}"${"lot:"+x.i===cur?" selected":""}>Lot ${esc(x.m)} ${esc(x.lab)}</option>`).join("")}</optgroup><optgroup label="Articles">`:""}${visProduits().map(x=>`<option value="${esc(x.id)}"${x.id===cur?" selected":""}>${esc(designation(x))}</option>`).join("")}${LT.length?"</optgroup>":""}`}
/* la liste des articles se complète dès qu'ils sont chargés, sans toucher au reste de la page */
function visListe(){const fl=$("#fpList");if(fl){const k2=fpKey();if(fl.dataset.k!==k2){fl.dataset.k=k2;fl.innerHTML=fpListe()}}const sel=$("#visProd");if(!sel)return;const k=visKey();if(sel.dataset.k===k)return;const cur=sel.value;sel.innerHTML=visOptions(cur);sel.value=cur;sel.dataset.k=k}
function visActs(){const box=$("#visActs");if(!box)return;const vid=VIS.type==="video"&&$("#visMode").value!=="calque";
  const share=!!navigator.canShare;
  if(VIS.rec){box.innerHTML=`<div class="vis-rec"><b>Création de la vidéo… <span id="visPct">0 %</span></b><span>Laisse cette page ouverte jusqu'à la fin.</span><button type="button" class="btn ghost small" data-act="vis-stop">Arrêter</button></div>`;return}
  if(vid){box.innerHTML=`<div class="acts small"><button type="button" class="act main" data-act="vis-rec"><b>Créer la vidéo</b><span>Avec le son, durée de la vidéo</span></button>${VIS.out?`<button type="button" class="act" data-act="vis-dl"><b>Télécharger</b><span>${esc(VIS.out.ext.toUpperCase())} · ${Math.round(VIS.out.blob.size/1e5)/10} Mo</span></button>${share?`<button type="button" class="act" data-act="vis-share"><b>Partager</b><span>Instagram, TikTok…</span></button>`:""}`:""}</div>`;
    box.insertAdjacentHTML("beforeend",galBoutons(!!VIS.out));
    $("#visNote").textContent=VIS.out?"Vidéo prête. Si tu changes un texte, recrée-la avant de l'enregistrer.":"La vidéo est lue une fois en entier pendant la création (jusqu'à 90 secondes). Une fois créée, tu peux l'enregistrer dans « Mes visuels ».";return}
  box.innerHTML=`<div class="acts small"><button type="button" class="act main" data-act="vis-dl"><b>Télécharger</b><span>Image PNG</span></button>${share?`<button type="button" class="act" data-act="vis-share"><b>Partager</b><span>Instagram, WhatsApp…</span></button>`:""}</div>`;
  box.insertAdjacentHTML("beforeend",galBoutons(true));
  $("#visNote").textContent=$("#visMode").value==="calque"?"Calque transparent : à poser au-dessus de ta vidéo dans ton appli de montage.":"Ton travail en cours est gardé sur ce téléphone, même si l'app se met à jour. « Enregistrer » le range dans « Mes visuels », où tu peux le rouvrir et le modifier."}
/* ---------- travail en cours gardé + « Mes visuels » ---------- */
const VIS_SKIP=new Set(["visFile","visPreset","visProd","visArt","fpPromo"]);
function galBoutons(ok){if(!(db&&canWrite))return"";const g=VIS.gal;
  return`<div class="acts small" style="margin-top:8px"><button type="button" class="act${ok?"":" off"}" data-act="gal-save"${ok?"":" disabled"}><b>${g?"Mettre à jour":"Enregistrer"}</b><span>${g?"« "+esc(g.titre||"Sans titre")+" » dans Mes visuels":"Dans « Mes visuels »"}</span></button>${g?`<button type="button" class="act${ok?"":" off"}" data-act="gal-save" data-neuf="1"${ok?"":" disabled"}><b>Enregistrer une copie</b><span>Garde aussi l'ancienne</span></button>`:""}<button type="button" class="act" data-act="page" data-p="visuels"><b>Mes visuels</b><span>${(S.visuels||[]).length} enregistré${(S.visuels||[]).length>1?"s":""}</span></button></div>
  <button type="button" class="linkbtn" data-act="vis-raz" style="margin-top:6px">Repartir de zéro</button>`}
function visEtat(){const f=$("#visForm");if(!f)return null;const o={};f.querySelectorAll("input[id],select[id],textarea[id]").forEach(e=>{if(VIS_SKIP.has(e.id)||e.type==="file")return;o[e.id]=e.type==="checkbox"?e.checked:e.value});
  const coch=[...document.querySelectorAll("#fpList input[data-k]:checked")].map(x=>x.dataset.k);
  const media=VIS.srcSave?{p:VIS.srcSave.p,t:VIS.srcSave.t}:VIS.src&&!/^blob:/.test(VIS.src)?{u:VIS.src,t:VIS.type}:null;
  return{page:S.page,pageId:S.pageId||"",champs:o,coch,media}}
async function visMediaUrl(m){if(!m)return"";if(m.u)return m.u;if(m.p){const{data}=await sb.storage.from("visuels").createSignedUrl(m.p,3600*6);return data?data.signedUrl:""}return""}
async function visAppliquer(st){if(!st)return;VIS.noSave=true;try{
  if(st.coch&&$("#fpList")){const set=new Set(st.coch);VIS.cochAttente=set;document.querySelectorAll("#fpList input[data-k]").forEach(x=>x.checked=set.has(x.dataset.k))}
  for(const[k,v] of Object.entries(st.champs||{})){const e=$("#"+k);if(!e)continue;if(e.type==="checkbox")e.checked=!!v;else e.value=v}
  const det=document.querySelectorAll("#visForm details.vis-fx");if((st.champs||{}).visWm)det[0]&&(det[0].open=true);if((st.champs||{}).visAnn)det[1]&&(det[1].open=true);
  if(st.media){const u=await visMediaUrl(st.media);if(u&&$("#visCv")){document.querySelectorAll(".vis-th").forEach(x=>x.classList.toggle("on",x.dataset.u===u));visCharger(u,st.media.t||"image");if(st.media.p)VIS.srcSave={p:st.media.p,t:st.media.t||"image"}}}
  visDraw();visActs()}finally{VIS.noSave=false}}
function visCle(){return"eug_vis_"+S.page}
function visGarder(){if(VIS.noSave||!$("#visForm"))return;try{const st=visEtat();if(st)localStorage.setItem(visCle(),JSON.stringify(st))}catch(_){}}
function visRestaurer(){if(VIS.gal&&VIS.gal.page!==S.page)VIS.gal=null;
  if(VIS.galOuvrir){const g=VIS.galOuvrir;VIS.galOuvrir=null;visAppliquer(g.etat);return}
  let st=null;try{st=JSON.parse(localStorage.getItem(visCle())||"null")}catch(_){}
  if(st&&st.page===S.page&&(S.page==="fichePrix"||!S.pageId||st.pageId===(S.pageId||""))){if(S.page==="visuel"&&!S.pageId&&st.pageId){S.pageId=st.pageId;const sel=$("#visProd");if(sel)sel.value=st.pageId}visAppliquer(st)}}
async function visSourceEnvoyer(f){if(!(db&&canWrite)||f.size>100*1024*1024)return;const t=/^video\//.test(f.type)?"video":"image";
  const ext=((f.name||"").split(".").pop()||f.type.split("/")[1]||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");const path="sources/"+crypto.randomUUID()+"."+ext;
  const src=VIS.src;try{const{error}=await sb.storage.from("visuels").upload(path,f,{contentType:f.type,upsert:false});if(!error&&VIS.src===src){VIS.srcSave={p:path,t};visGarder()}}catch(_){}}
function visVignette(){return new Promise(r=>{const cv=$("#visCv");const w=360,h=Math.round(cv.height*360/cv.width);const c2=document.createElement("canvas");c2.width=w;c2.height=h;const x=c2.getContext("2d");x.fillStyle="#111";x.fillRect(0,0,w,h);x.drawImage(cv,0,0,w,h);c2.toBlob(b=>r(b),"image/jpeg",0.8)})}
async function galEnregistrer(b){if(!(db&&canWrite))return;const neuf=b.dataset.neuf==="1";let f;try{f=await visFichier()}catch(_){f=null}
  if(!f){toast(VIS.type==="video"?"Crée d'abord la vidéo, puis enregistre-la.":"Export impossible : prends la photo ou la vidéo depuis ton téléphone avec « + ».");return}
  b.disabled=true;const lab=b.querySelector("b");if(lab)lab.textContent="Enregistrement…";
  const old=!neuf&&VIS.gal?VIS.gal:null;const id=old?old.id:crypto.randomUUID();const now=new Date().toISOString();const B=sb.storage.from("visuels");
  try{const ext=(f.name.split(".").pop()||"png").toLowerCase();const pOut="sorties/"+id+"-"+Date.now()+"."+ext;
    let{error}=await B.upload(pOut,f,{contentType:f.type,upsert:false});if(error)throw error;
    const th=await visVignette();const pTh="vignettes/"+id+"-"+Date.now()+".jpg";if(th){const r2_=await B.upload(pTh,th,{contentType:"image/jpeg",upsert:false});if(r2_.error)throw r2_.error}
    const v=k=>($("#"+k)||{}).value||"";const titre=(v("visTitre")||v("visAnn")||(S.page==="fichePrix"?"Fiche de prix":"Visuel")).trim();
    const data={titre,page:S.page,pageId:S.pageId||"",etat:visEtat(),sortie:{p:pOut,type:f.type,nom:f.name,taille:f.size},vignette:th?pTh:"",video:/^video\//.test(f.type),format:v("visFmt"),creeLe:old?old.creeLe||now:now,modifieLe:now,par:myId||""};
    await db.collection("visuels").doc(id).set(data);
    if(old){const rm=[old.sortie&&old.sortie.p,old.vignette].filter(Boolean);if(rm.length)B.remove(rm).catch(()=>{})}
    VIS.gal={id,...data};toast(old?"Mis à jour dans « Mes visuels »":"Enregistré dans « Mes visuels »")}
  catch(e){toast("Enregistrement impossible : "+((e&&e.message)||"réessaie"))}
  visActs()}
/* ---------- page « Mes visuels » ---------- */
const GAL_URL={};
function pVisuels(){const L=[...(S.visuels||[])].sort((a,b)=>(b.modifieLe||"").localeCompare(a.modifieLe||""));const share=!!navigator.canShare;const ro=!(db&&canWrite);
  setTimeout(galVignettes,0);
  return`${pageHead("Mes visuels","Les affiches et vidéos enregistrées depuis le visuel réseaux et la fiche de prix. « Modifier » la rouvre avec tous ses réglages : en enregistrant, la nouvelle version remplace l'ancienne.")}
  <div class="morel"><button type="button" class="sitebtn" data-act="page" data-p="visuel">Nouveau visuel</button><button type="button" class="sitebtn" data-act="page" data-p="fichePrix">Nouvelle fiche de prix</button></div>
  <div class="gal">${L.map(d=>`<div class="gal-i"><div class="gal-th" data-gth="${esc(d.vignette||"")}">${d.video?"<i>▶</i>":""}</div>
    <b>${esc(d.titre||"Sans titre")}</b><span class="hint">${d.page==="fichePrix"?"Fiche de prix":"Visuel"} · ${d.video?"vidéo":"image"} · ${esc(dfr((d.modifieLe||"").slice(0,10)))}</span>
    <div class="gal-a">${ro?"":`<button type="button" class="sitebtn" data-act="gal-open" data-id="${esc(d.id)}">Modifier</button>`}<button type="button" class="sitebtn" data-act="gal-dl" data-id="${esc(d.id)}">Télécharger</button>${share?`<button type="button" class="sitebtn" data-act="gal-share" data-id="${esc(d.id)}">Partager</button>`:""}${ro?"":`<button type="button" class="sitebtn" data-act="gal-del" data-id="${esc(d.id)}">Supprimer</button>`}</div></div>`).join("")||`<div class="empty">Rien d'enregistré pour l'instant. Dans le visuel réseaux ou la fiche de prix, appuie sur « Enregistrer ».</div>`}</div>`}
async function galVignettes(){const els=[...document.querySelectorAll("[data-gth]")].filter(e=>e.dataset.gth);const need=[...new Set(els.map(e=>e.dataset.gth).filter(p=>!GAL_URL[p]))];
  if(need.length){const{data}=await sb.storage.from("visuels").createSignedUrls(need,3600*12);(data||[]).forEach(x=>{if(x.signedUrl)GAL_URL[x.path]=x.signedUrl})}
  document.querySelectorAll("[data-gth]").forEach(e=>{const u=GAL_URL[e.dataset.gth];if(u)e.style.backgroundImage=`url("${u}")`})}
async function galFichier(d){const{data,error}=await sb.storage.from("visuels").createSignedUrl(d.sortie.p,600);if(error||!data)throw error||new Error("introuvable");const r=await fetch(data.signedUrl);const bl=await r.blob();return new File([bl],d.sortie.nom||("EUGCEO-visuel."+(d.sortie.p.split(".").pop())),{type:d.sortie.type||bl.type})}
async function galAction(a,b){const d=(S.visuels||[]).find(x=>x.id===b.dataset.id);if(!d)return;
  if(a==="gal-open"){VIS.gal=d;VIS.galOuvrir=d;S.page=d.page;S.pageId=d.pageId||null;$("#view").dataset.page="";window.scrollTo(0,0);render();return}
  if(a==="gal-dl"||a==="gal-share"){try{const f=await galFichier(d);if(a==="gal-share"&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}
      const el=document.createElement("a");el.href=URL.createObjectURL(f);el.download=f.name;document.body.appendChild(el);el.click();setTimeout(()=>{URL.revokeObjectURL(el.href);el.remove()},4000)}catch(e){if(!e||e.name!=="AbortError")toast("Fichier introuvable.")}return}
  if(a==="gal-del"){if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Confirmer la suppression";setTimeout(()=>{if(b.isConnected){b.dataset.ok="";b.textContent="Supprimer"}},5000);return}
    b.disabled=true;try{await db.collection("visuels").doc(d.id).delete();const src=d.etat&&d.etat.media&&d.etat.media.p;const autre=src&&(S.visuels||[]).some(x=>x.id!==d.id&&x.etat&&x.etat.media&&x.etat.media.p===src);
      const rm=[d.sortie&&d.sortie.p,d.vignette,!autre&&src].filter(Boolean);if(rm.length)sb.storage.from("visuels").remove(rm).catch(()=>{});if(VIS.gal&&VIS.gal.id===d.id)VIS.gal=null;toast("Supprimé")}catch(e){b.disabled=false;toast(dbErr(e))}}}
/* changer d'article sans perdre la photo ou la vidéo ni les réglages : seuls les textes se remplissent */
function visChangerArticle(id){S.pageId=id||null;const lotV=lotParId(id);const p=lotV?null:(prod(id)||null);const T=lotV?visTextesLot(lotV):visTextes(p);
  for(const[k,v] of Object.entries({visTitre:T.titre,visL1:T.l1,visL2:T.l2,visPrix:T.prix,visSur:T.sur})){const e=$("#"+k);if(e)e.value=v||""}
  const md=visMedias(lotV?lotV.ps.find(Boolean):p);const box=document.querySelector(".vis-ph");
  if(box){box.querySelectorAll("button.vis-th").forEach(x=>x.remove());const up=box.querySelector(".vis-up");
    up.insertAdjacentHTML("beforebegin",md.map(x=>`<button type="button" class="vis-th${x.u===VIS.src?" on":""}" data-act="vis-media" data-u="${esc(x.u)}" data-t="${x.t}">${x.t==="video"?`<video src="${esc(x.u)}#t=0.5" muted playsinline preload="metadata"></video><i>▶</i>`:`<img src="${esc(x.u)}" alt="">`}</button>`).join(""))}
  if(!VIS.src&&md[0]){visCharger(md[0].u,md[0].t);const b0=box&&box.querySelector("button.vis-th");if(b0)b0.classList.add("on")}
  if(VIS.out&&!VIS.rec){VIS.out=null}visDraw();visActs();visGarder()}
function visStopLoop(){cancelAnimationFrame(VIS.raf);VIS.raf=0}
function visCharger(u,t){visStopLoop();VIS.srcSave=null;if(VIS.vid){try{VIS.vid.pause()}catch(_){}}VIS.src=u;VIS.type=t||"image";VIS.img=null;VIS.vid=null;VIS.pend=null;VIS.err="";VIS.out=null;VIS.audio=null;
  if(!u){visDraw();visActs();return}
  if(VIS.type==="video"){const vd=document.createElement("video");if(!/^blob:/.test(u))vd.crossOrigin="anonymous";vd.muted=true;vd.defaultMuted=true;vd.loop=true;vd.autoplay=true;vd.playsInline=true;vd.setAttribute("playsinline","");vd.setAttribute("muted","");vd.preload="auto";
    VIS.pend=vd;const pret=()=>{if(VIS.src!==u||VIS.vid===vd||!vd.videoWidth)return;VIS.vid=vd;VIS.pend=null;VIS.err="";vd.play().catch(()=>{});visLoop();visActs()};
    ["loadedmetadata","loadeddata","canplay","playing"].forEach(ev=>vd.addEventListener(ev,pret));
    vd.onerror=()=>{if(VIS.src!==u)return;VIS.err="Cette vidéo ne peut pas être lue ici.";VIS.pend=null;visDraw()};
    vd.src=u;try{vd.load()}catch(_){}vd.play().catch(()=>{});
    setTimeout(()=>{if(VIS.src===u&&!VIS.vid&&!VIS.err){VIS.err="Touche l'aperçu pour lancer la vidéo.";visDraw()}},4000);visDraw();visActs();return}
  const im=new Image();if(!/^blob:/.test(u))im.crossOrigin="anonymous";im.onload=()=>{if(VIS.src===u){VIS.img=im;VIS.err="";visDraw()}};im.onerror=()=>{if(VIS.src!==u)return;VIS.err="Cette photo ne peut pas être lue ici.";visDraw()};im.src=u;visDraw();visActs()}
/* pendant l'enregistrement : les textes sont dessinés une seule fois, seule l'image de la vidéo change */
function visImageRapide(cv){const v=k=>{const e=$("#"+k);return e?e.value:""};const W=cv.width,H=cv.height;const c=cv.getContext("2d");
  const mise=$("#visLignes")?"dessus":(v("visMise")||"dessus");const bH=mise==="dessus"?0:Math.round(H*(H/W>1.6?0.25:0.29));
  c.clearRect(0,0,W,H);visDrawMedia(c,W,H,H-bH,v);c.drawImage(VIS.ov,0,0)}
function visTick(){const cv=$("#visCv");if(!cv)return;
  if(VIS.rec&&VIS.vid&&$("#visMode").value!=="calque"){const a=($("#visAnim")||{}).value||"";const t=VIS.vid.currentTime||0;const fixe=!a||((a==="fondu"||a==="glisse")&&t>1.25);
    if(fixe){if(!VIS.ovOk){VIS.ovOnly=true;try{visDraw(true)}finally{VIS.ovOnly=false}const ov=VIS.ov||(VIS.ov=document.createElement("canvas"));ov.width=cv.width;ov.height=cv.height;const o=ov.getContext("2d");o.clearRect(0,0,ov.width,ov.height);o.drawImage(cv,0,0);VIS.ovOk=true}visImageRapide(cv)}
    else visDraw(true);
    if(VIS.track)try{VIS.track.requestFrame()}catch(_){}}
  else visDraw(true)}
function visLoop(){visStopLoop();const tick=()=>{if(!$("#visCv")||!VIS.vid){visStopLoop();if(VIS.vid&&!$("#visCv")){try{VIS.vid.pause()}catch(_){}}return}if(VIS.rvfc)return;visTick();VIS.raf=requestAnimationFrame(tick)};VIS.raf=requestAnimationFrame(tick)}
/* ---------- annonce, effets et animation ---------- */
function visAnimEtat(v){const a=v("visAnim");const vd=VIS.vid;if(!a||!vd||!(VIS.type==="video")||(vd.paused&&!VIS.rec))return{a:1,dy:0,t:0,anim:a};const t=vd.currentTime||0;const k=Math.min(1,Math.max(0,(t-0.2)/0.9));const e=1-Math.pow(1-k,3);
  if(a==="fondu")return{a:e,dy:0,t,anim:a};if(a==="glisse")return{a:e,dy:(1-e)*0.04,t,anim:a};return{a:1,dy:0,t,anim:a}}
function visFxTexte(c,t,x,y,W,v,col,fx){fx=fx===undefined?v("visFx"):fx;c.save();
  if(fx==="ombre"){c.shadowColor="rgba(0,0,0,.6)";c.shadowBlur=W*0.014;c.shadowOffsetY=W*0.004}
  else if(fx==="lueur"){c.shadowColor="rgba(242,210,120,.95)";c.shadowBlur=W*0.035}
  if(fx==="dore"){const fs=n((c.font.match(/(\d+)px/)||[])[1])||W*0.05;const g=c.createLinearGradient(0,y-fs*0.85,0,y+fs*0.1);g.addColorStop(0,"#FBEBB5");g.addColorStop(0.45,"#D9B45A");g.addColorStop(0.55,"#B8913A");g.addColorStop(1,"#8A6F2C");c.fillStyle=g;c.shadowColor="rgba(0,0,0,.35)";c.shadowBlur=W*0.006;c.shadowOffsetY=W*0.002}
  else c.fillStyle=col;
  c.fillText(t,x,y);
  if(fx==="contour"){c.shadowColor="transparent";c.lineWidth=Math.max(1.5,W*0.0025);c.strokeStyle="#D9B45A";c.strokeText(t,x,y)}
  c.restore()}
function visClair(hex){const m=/^#?([0-9a-f]{6})$/i.exec(hex||"");if(!m)return false;const v=parseInt(m[1],16);const r=v>>16&255,g=v>>8&255,b=v&255;return(0.299*r+0.587*g+0.114*b)>165}
function visFiligrane(c,W,H,v){const on=$("#visWm");if(!on||!on.checked)return;
  const x=(n(v("visWmX"))/100)*W,y=(n(v("visWmY"))/100)*H,s0=(n(v("visWmT"))||100)/100,al=(n(v("visWmO"))||45)/100,col=v("visWmC")||"#FFFFFF";
  const eh=W*0.04*s0,sc=eh/25,ew=42*sc,fs=Math.round(W*0.017*s0),sp=W*0.011*s0;const bh=eh+W*0.03*s0;
  /* le petit logo reste toujours entier dans l'image */
  c.save();c.font=`500 ${fs}px "Cormorant Garamond"`;const tw=[..."EUGCEO"].reduce((a,ch)=>a+c.measureText(ch).width,0)+sp*5;const bw=Math.max(ew,tw);
  const cx=Math.min(W-bw/2-W*0.02,Math.max(bw/2+W*0.02,x)),cy=Math.min(H-bh-W*0.02,Math.max(W*0.02,y-bh/2));
  c.globalAlpha=al;c.shadowColor=col==="#111111"?"rgba(255,255,255,.25)":"rgba(0,0,0,.3)";c.shadowBlur=W*0.006;
  const ecPath=document.querySelector("#ec path");if(ecPath){if(!VIS.P)VIS.P=new Path2D(ecPath.getAttribute("d"));c.save();c.translate(cx-ew/2,cy);c.scale(sc,sc);c.translate(-29,-39);c.fillStyle=col;c.fill(VIS.P);c.restore()}
  c.fillStyle=col;c.textBaseline="alphabetic";visSpaced(c,"EUGCEO",cx,cy+eh+W*0.03*s0,sp,"center");c.restore()}
function visFin(c,W,H,v,AN){c.restore();visFiligrane(c,W,H,v);const txt=v("visAnn").trim();if(!txt)return;
  const st=v("visAnnStyle")||"bandeau",pos=v("visAnnPos")||"haut",col=v("visAnnCol")||"#B3261E",tc=visClair(col)?"#141210":"#fff";const story=H/W>1.6;const fx0=v("visFx");const fxA=visClair(col)&&(fx0==="contour"||fx0==="dore"||fx0==="lueur")?"":fx0;
  c.save();c.globalAlpha=AN.anim==="fondu"||AN.anim==="glisse"?AN.a:1;
  const pulse=AN.anim==="pulse"&&AN.t?1+0.045*Math.sin(AN.t*5):1;
  c.textBaseline="middle";c.textAlign="center";
  if(st==="bandeau"){const bh=W*0.095;const yc=pos==="milieu"?H/2:pos==="bas"?H*(story?0.8:0.78):(story?H*0.07:H*0.05)+W*0.2;
    c.translate(W/2,yc);c.scale(pulse,pulse);c.fillStyle=col;c.fillRect(-W/2-10,-bh/2,W+20,bh);c.fillStyle=visClair(col)?"rgba(0,0,0,.25)":"rgba(255,255,255,.35)";c.fillRect(-W/2-10,-bh/2,W+20,Math.max(1,W*0.002));c.fillRect(-W/2-10,bh/2-Math.max(1,W*0.002),W+20,Math.max(1,W*0.002));
    const T=txt.toUpperCase();visFit(c,T,'600 {s}px Poppins',Math.round(W*0.042),W*0.88);const fs=n((c.font.match(/(\d+)px/)||[])[1]);c.font=`600 ${fs}px Poppins`;
    c.save();c.textBaseline="alphabetic";const sp=fs*0.12;const tw=[...T].reduce((a,ch)=>a+c.measureText(ch).width,0)+sp*(T.length-1);let x=-tw/2;const fx=v("visFx");
    c.textAlign="left";for(const ch of T){visFxTexte(c,ch,x,fs*0.36,W,v,tc,fxA);x+=c.measureText(ch).width+sp}c.restore()}
  else if(st==="pastille"){const r=W*0.14;const gch=pos==="coin-g";const bas=pos==="bas";const cx=gch?W*0.07+r:W-W*0.07-r;const cy=bas?H-(story?H*0.12:H*0.1)-r:(story?H*0.07:H*0.05)+W*0.17+r;
    c.translate(cx,cy);c.rotate(gch?-0.12:0.12);c.scale(pulse,pulse);c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=col;c.shadowColor="rgba(0,0,0,.3)";c.shadowBlur=W*0.02;c.fill();c.shadowColor="transparent";
    c.beginPath();c.arc(0,0,r*0.9,0,Math.PI*2);c.strokeStyle=visClair(col)?"rgba(0,0,0,.35)":"rgba(255,255,255,.6)";c.lineWidth=Math.max(1.5,W*0.002);c.stroke();
    const mots=txt.toUpperCase().split(/\s+/);const L=[];let cur="";c.font=`600 ${Math.round(W*0.034)}px Poppins`;for(const m of mots){const t2=cur?cur+" "+m:m;if(c.measureText(t2).width>r*1.45&&cur){L.push(cur);cur=m}else cur=t2}if(cur)L.push(cur);
    let fs=Math.round(W*0.034);while(fs>10&&(L.length*fs*1.15>r*1.4||L.some(l=>{c.font=`600 ${fs}px Poppins`;return c.measureText(l).width>r*1.55}))){fs--}c.font=`600 ${fs}px Poppins`;
    L.forEach((l,i)=>visFxTexte(c,l,0,(i-(L.length-1)/2)*fs*1.15,W,v,tc,fxA))}
  else{const gch=pos==="coin-g";const bh=W*0.075,len=W*0.9;c.translate(gch?0:W,0);c.rotate(gch?-Math.PI/4:Math.PI/4);c.scale(pulse,pulse);const yo=W*0.24;
    c.fillStyle=col;c.shadowColor="rgba(0,0,0,.3)";c.shadowBlur=W*0.015;c.fillRect(-len/2,yo-bh/2,len,bh);c.shadowColor="transparent";
    const T=txt.toUpperCase();visFit(c,T,'600 {s}px Poppins',Math.round(W*0.034),yo*1.45);visFxTexte(c,T,0,yo,W,v,tc,fxA)}
  c.restore()}
function visSpaced(c,t,x,y,sp,align){const chars=[...t];const w=chars.reduce((s,ch)=>s+c.measureText(ch).width,0)+sp*(chars.length-1);let cx=align==="center"?x-w/2:align==="right"?x-w:x;
  for(const ch of chars){c.fillText(ch,cx,y);cx+=c.measureText(ch).width+sp}return w}
function visFit(c,t,font,size,maxW){let s=size;c.font=font.replace("{s}",s);while(s>12&&c.measureText(t).width>maxW){s-=2;c.font=font.replace("{s}",s)}return s}
let visFontsOk=false;
function visDrawMedia(c,W,H,Hm,v){c.fillStyle="#111";c.fillRect(0,0,W,H);const src=VIS.vid||VIS.img;c.save();c.beginPath();c.rect(0,0,W,Hm);c.clip();
    if(src&&(src.videoWidth||src.width)){const sw=src.videoWidth||src.width,sh=src.videoHeight||src.height;const z=(n(v("visZoom"))||100)/100;const cov=Math.max(W/sw,Hm/sh);const sc=cov*z;const iw=sw*sc,ih=sh*sc;
      const fx=(v("visX")===""?50:n(v("visX")))/100,fy=(v("visY")===""?50:n(v("visY")))/100;
      if(iw<W-1||ih<Hm-1){const bw=sw*cov*1.1,bh=sh*cov*1.1;const tc=VIS.tiny||(VIS.tiny=document.createElement("canvas"));const k=48/W;tc.width=48;tc.height=Math.max(2,Math.round(Hm*k));const tx=tc.getContext("2d");tx.drawImage(src,(W-bw)/2*k,(Hm-bh)/2*k,bw*k,bh*k);c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";c.drawImage(tc,0,0,W,Hm);c.restore();c.fillStyle="rgba(0,0,0,.45)";c.fillRect(0,0,W,Hm)}
      const x0=iw>W?(W-iw)*fx:(W-iw)*fx,y0=(Hm-ih)*fy;c.drawImage(src,x0,y0,iw,ih)}
    else if($("#visLignes")&&!VIS.src){const cr=v("visTheme")!=="noir";const g0=c.createRadialGradient(W/2,H*0.35,W*0.1,W/2,H/2,H*0.8);g0.addColorStop(0,cr?"#FBF8F3":"#2a2420");g0.addColorStop(1,cr?"#EDE6DB":"#0d0c0b");c.fillStyle=g0;c.fillRect(0,0,W,H)}
    else{c.fillStyle="#F4F0EA";c.fillRect(0,0,W,H);c.fillStyle="#8A6F2C";c.font='400 30px Poppins';c.textAlign="center";c.fillText(VIS.err||(VIS.src?"Chargement…":"Choisis une photo ou une vidéo"),W/2,Hm/2)}c.restore()}
function visDraw(sync){
  const cv=$("#visCv");if(!cv)return;
  if(!visFontsOk&&!sync){Promise.all(['500 80px "Cormorant Garamond"','400 30px Poppins','500 30px Poppins'].map(f=>document.fonts.load(f))).then(()=>{visFontsOk=true;visDraw()}).catch(()=>{visFontsOk=true;visDraw()});}
  const v=k=>{const e=$("#"+k);return e?e.value:""};
  const[W,H]=VIS_FORMATS[v("visFmt")||"post"];if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}const c=cv.getContext("2d");
  const calque=v("visMode")==="calque";c.clearRect(0,0,W,H);
  const mise=(!$("#visLignes")&&!calque)?(v("visMise")||"dessus"):"dessus";const bH=mise==="dessus"?0:Math.round(H*(H/W>1.6?0.25:0.29));const Hm=H-bH;
  if(!calque&&!VIS.ovOnly)visDrawMedia(c,W,H,Hm,v);
  const AN=visAnimEtat(v);c.save();c.globalAlpha=AN.a;c.translate(0,AN.dy*H);
  if(bH)visBande(c,W,H,Hm,v);
  if(bH){visFin(c,W,H,v,AN);return}
  const lp=v("visLogo")||"hc",lt=(n(v("visLogoT"))||100)/100;
  const clair=!!$("#visLignes")&&!VIS.src&&v("visTheme")!=="noir"&&!calque;
  let g;if(lp[0]==="h"&&!clair){g=c.createLinearGradient(0,0,0,H*0.22);g.addColorStop(0,"rgba(0,0,0,.45)");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.fillRect(0,0,W,H*0.22)}
  const fiche=!!$("#visLignes");
  if(!fiche){g=c.createLinearGradient(0,H*0.5,0,H);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(.55,"rgba(0,0,0,.55)");g.addColorStop(1,"rgba(0,0,0,.85)");c.fillStyle=g;c.fillRect(0,H*0.5,W,H*0.5)}
  const story=H/W>1.6;const M=W*0.075;const top=story?H*0.07:H*0.05;
  c.textAlign="left";c.textBaseline="alphabetic";
  if(lp!=="non"){const eh=W*0.06*lt,s=eh/25,ew=42*s;const fs=Math.round(W*0.028*lt),sp=W*0.02*lt;c.font=`500 ${fs}px "Cormorant Garamond"`;
    const tw=[..."EUGCEO"].reduce((a,ch)=>a+c.measureText(ch).width,0)+sp*5;const bw=Math.max(ew,tw);
    const bh=eh+W*0.045*lt;const ly=lp==="bd"?H-(story?H*0.09:H*0.065)-W*0.16-bh:top;
    const cx=lp==="hg"?M+bw/2:(lp==="hd"||lp==="bd")?W-M-bw/2:W/2;
    const ecPath=document.querySelector("#ec path");if(ecPath){if(!VIS.P)VIS.P=new Path2D(ecPath.getAttribute("d"));c.save();c.translate(cx-ew/2,ly);c.scale(s,s);c.translate(-29,-39);c.fillStyle="#C4A046";c.fill(VIS.P);c.restore()}
    c.fillStyle=clair?"#111":"#fff";c.font=`500 ${fs}px "Cormorant Garamond"`;visSpaced(c,"EUGCEO",cx,ly+eh+W*0.045*lt,sp,"center")}
  if(fiche){visFiche(c,W,H,story,M,lp,lt,top,v,clair);visFin(c,W,H,v,AN);return}
  let y=H-(story?H*0.09:H*0.065);
  const site=v("visSite").trim(),prix=v("visPrix").trim(),l2=v("visL2").trim(),l1=v("visL1").trim(),titre=v("visTitre").trim(),sur=v("visSur").trim();
  if(site){c.font=`400 ${Math.round(W*0.02)}px Poppins`;c.fillStyle="rgba(255,255,255,.72)";visSpaced(c,site.toUpperCase(),M,y,W*0.006,"left")}
  if(prix){c.font=`500 ${Math.round(W*0.06)}px "Cormorant Garamond"`;c.fillStyle="#C4A046";c.textAlign="right";c.fillText(prix,W-M,y+W*0.004);c.textAlign="left"}
  y-=W*0.06;c.fillStyle="#C4A046";c.fillRect(M,y,W*0.12,Math.max(2,W*0.0022));y-=W*0.04;
  c.fillStyle="rgba(255,255,255,.88)";
  for(const l of[l2,l1].filter(Boolean)){visFit(c,l,'400 {s}px Poppins',Math.round(W*0.03),W-2*M);c.fillText(l,M,y);y-=W*0.05}
  if(titre){const s=visFit(c,titre,'500 {s}px "Cormorant Garamond"',Math.round(W*(story?0.1:0.09)),W-2*M);visFxTexte(c,titre,M,y-W*0.005,W,v,"#fff");y-=s*1.05}
  if(sur){c.font=`500 ${Math.round(W*0.02)}px Poppins`;c.fillStyle="#C4A046";visSpaced(c,sur.toUpperCase(),M,y,W*0.008,"left")}
  visFin(c,W,H,v,AN)}
function visBande(c,W,H,Hm,v){
  const noir=v("visMise")==="dessousNoir";const K=noir?{f:"#111",t:"#fff",d:"rgba(255,255,255,.7)",o:"#C4A046",s:"rgba(255,255,255,.55)"}:{f:"#F7F2EA",t:"#141210",d:"rgba(20,18,16,.65)",o:"#8A6F2C",s:"rgba(20,18,16,.5)"};
  c.fillStyle=K.f;c.fillRect(0,Hm,W,H-Hm);c.fillStyle=K.o;c.fillRect(0,Hm,W,Math.max(2,W*0.003));
  const M=W*0.07,bh=H-Hm,lt=(n(v("visLogoT"))||100)/100;c.textBaseline="alphabetic";
  const site=v("visSite").trim(),prix=v("visPrix").trim(),l2=v("visL2").trim(),l1=v("visL1").trim(),titre=v("visTitre").trim(),sur=v("visSur").trim();
  /* à droite : logo puis prix */
  let rw=0;const lp=v("visLogo")||"hc";
  if(lp!=="non"){const eh=W*0.05*lt,s=eh/25,ew=42*s,fs=Math.round(W*0.022*lt),sp=W*0.014*lt;c.font=`500 ${fs}px "Cormorant Garamond"`;const tw=[..."EUGCEO"].reduce((a,ch)=>a+c.measureText(ch).width,0)+sp*5;rw=Math.max(ew,tw);const cx=W-M-rw/2,ly=Hm+bh*0.14;
    const ecPath=document.querySelector("#ec path");if(ecPath){if(!VIS.P)VIS.P=new Path2D(ecPath.getAttribute("d"));c.save();c.translate(cx-ew/2,ly);c.scale(s,s);c.translate(-29,-39);c.fillStyle="#C4A046";c.fill(VIS.P);c.restore()}
    c.fillStyle=K.t;visSpaced(c,"EUGCEO",cx,ly+eh+W*0.035*lt,sp,"center")}
  if(prix){c.font=`500 ${Math.round(W*0.075)}px "Cormorant Garamond"`;c.fillStyle=K.o;c.textAlign="right";c.fillText(prix,W-M,Hm+bh*0.78);rw=Math.max(rw,c.measureText(prix).width);c.textAlign="left"}
  /* à gauche : textes */
  const lw=W-2*M-rw-W*0.05;let y=Hm+bh*0.2;
  if(sur){c.font=`500 ${Math.round(W*0.019)}px Poppins`;c.fillStyle=K.o;visSpaced(c,sur.toUpperCase(),M,y,W*0.007,"left");y+=W*0.075}else y+=W*0.04;
  if(titre){const fs=visFit(c,titre,'500 {s}px "Cormorant Garamond"',Math.round(W*0.075),lw);visFxTexte(c,titre,M,y,W,v,K.t);y+=W*0.055}
  c.fillStyle=K.d;for(const l of[l1,l2].filter(Boolean)){visFit(c,l,'400 {s}px Poppins',Math.round(W*0.026),lw);c.fillText(l,M,y);y+=W*0.042}
  if(site){c.font=`400 ${Math.round(W*0.018)}px Poppins`;c.fillStyle=K.s;visSpaced(c,site.toUpperCase(),M,H-bh*0.09,W*0.006,"left")}
}
function visFiche(c,W,H,story,M,lp,lt,top,v,clair){
  const fd=v("fpFond")||"plein",media=!!(VIS.vid||VIS.img)&&!!VIS.src&&v("visMode")!=="calque",sans=fd==="aucun";
  const cr=v("visTheme")!=="noir"&&!(sans&&(media||v("visMode")==="calque"));const K=cr?{fond:"rgba(250,247,242,.95)",bord:"rgba(138,111,44,.55)",txt:"#1a1714",titre:"#111",or:"#8A6F2C",trait:"#B8954A",doux:"rgba(26,23,20,.55)",ligne:"rgba(26,23,20,.09)",pts:"rgba(138,111,44,.45)",vide:"rgba(26,23,20,.3)",note:"rgba(26,23,20,.7)",site:clair?"rgba(26,23,20,.75)":"rgba(255,255,255,.85)"}
    :{fond:"rgba(17,17,17,.72)",bord:"rgba(196,160,70,.55)",txt:"rgba(255,255,255,.92)",titre:"#fff",or:"#C4A046",trait:"#C4A046",doux:"rgba(255,255,255,.6)",ligne:"rgba(255,255,255,.08)",pts:"rgba(196,160,70,.45)",vide:"rgba(255,255,255,.35)",note:"rgba(255,255,255,.75)",site:"rgba(255,255,255,.8)"};
  const rows=v("visLignes").split("\n").map(l=>l.trim()).filter(Boolean).map(l=>l.split(/\s*;\s*/));
  const cols=v("visCols").trim()?v("visCols").split(/\s*;\s*/):[];const nc=Math.max(cols.length,...rows.map(r=>r.length),1);
  const sous=v("visSur").trim(),titre=v("visTitre").trim(),note=v("visNote").trim(),site=v("visSite").trim();
  const logoH=lp[0]==="h"?W*0.06*lt+W*0.07*lt:0;const yMin=(lp[0]==="h"?top+logoH+W*0.03:H*0.06),yMax=H-(story?H*0.1:H*0.085);
  const P=W*0.065,x0=M*0.7,x1=W-M*0.7,iw=x1-x0-2*P;
  /* hauteurs */
  const hSous=sous?W*0.03:0,hTit=titre?W*(story?0.095:0.085):0,hHead=cols.length?W*0.05:0,hNote=note?W*0.055:0;
  const avail=yMax-yMin-2*P-hSous-hTit-W*0.05-hHead-hNote;const rowH=Math.max(W*0.042,Math.min(W*(story?0.11:0.075),avail/Math.max(1,rows.length)));
  const hTot=2*P+hSous+hTit+W*0.05+hHead+rows.length*rowH+hNote;const yT=Math.max(yMin,yMin+(yMax-yMin-hTot)/2),yB=yT+hTot;
  /* panneau */
  const r=W*0.025;c.save();c.beginPath();c.moveTo(x0+r,yT);c.arcTo(x1,yT,x1,yB,r);c.arcTo(x1,yB,x0,yB,r);c.arcTo(x0,yB,x0,yT,r);c.arcTo(x0,yT,x1,yT,r);c.closePath();
  if(!sans){c.fillStyle=fd==="leger"?(cr?"rgba(250,247,242,.6)":"rgba(17,17,17,.42)"):K.fond;c.fill();c.strokeStyle=K.bord;c.lineWidth=Math.max(1.5,W*0.0018);c.stroke()}c.restore();
  c.save();if(sans&&!cr){Object.assign(K,{txt:"#fff",or:"#F2D98E",trait:"#F2D98E",pts:"rgba(255,255,255,.55)",ligne:"rgba(255,255,255,.18)",bord:"rgba(242,217,142,.6)",note:"#fff",doux:"rgba(255,255,255,.85)"});c.shadowColor="rgba(0,0,0,.8)";c.shadowBlur=W*0.016;c.shadowOffsetY=W*0.002}
  let y=yT+P;const L0=x0+P,R0=x1-P;c.textAlign="center";
  if(sous){c.font=`500 ${Math.round(W*0.02)}px Poppins`;c.fillStyle=K.or;visSpaced(c,sous.toUpperCase(),W/2,y+W*0.018,W*0.008,"center");y+=hSous}
  if(titre){const fs=visFit(c,titre,'500 {s}px "Cormorant Garamond"',Math.round(W*(story?0.08:0.072)),iw);c.textAlign="center";visFxTexte(c,titre,W/2,y+fs*0.85,W,v,K.titre);y+=hTit}
  c.fillStyle=K.trait;c.fillRect(W/2-W*0.06,y+W*0.012,W*0.12,Math.max(2,W*0.0022));y+=W*0.05;
  /* colonnes de prix à droite */
  const nv=nc-1,cw=nv>0?Math.min(W*0.2,iw*0.58/nv):0;const cx=i=>R0-(nv-1-i)*cw;
  if(cols.length){c.font=`500 ${Math.round(W*0.022)}px Poppins`;c.fillStyle=K.doux;c.textAlign="left";c.fillText((cols[0]||"").toUpperCase(),L0,y+W*0.03);c.textAlign="right";for(let i=1;i<nc;i++)c.fillText((cols[i]||"").toUpperCase(),cx(i-1),y+W*0.03);y+=hHead}
  const fp=Math.round(rowH*0.56);let fl=Math.round(rowH*0.42);
  /* une seule taille pour tous les noms : celle du plus long */
  for(const rw of rows){if(/^#/.test(rw[0]||""))continue;const nvr=rw.length>2?rw.length-1:1;const lm=nvr>1?iw-(nc-1)*Math.min(W*0.2,iw*0.58/Math.max(1,nc-1))-W*0.02:iw*0.62;const sz=visFit(c,rw[0]||"",'400 {s}px Poppins',fl,lm);if(sz<fl)fl=sz}
  rows.forEach((rw,ri)=>{const by=y+rowH*0.68;c.textAlign="left";c.fillStyle=K.txt;
    if(/^#/.test(rw[0]||"")){const t=rw[0].replace(/^#\s*/,"").toUpperCase();
      /* le titre de section ne doit jamais passer sous les en-têtes de colonnes : on mesure la place libre et on réduit si besoin */
      c.font=`500 ${Math.round(W*0.02)}px Poppins`;let libre=iw;for(let i=1;i<rw.length;i++){const x0=cx(i-1)-c.measureText((rw[i]||"").toUpperCase()).width;libre=Math.min(libre,x0-L0-W*0.03)}
      let fs=Math.round(Math.min(W*0.026,rowH*0.34)),sp=W*0.006;const larg=()=>{c.font=`500 ${fs}px Poppins`;return[...t].reduce((a,ch)=>a+c.measureText(ch).width,0)+sp*(t.length-1)};
      while(larg()>libre&&fs>W*0.014){fs-=1;sp=Math.max(W*0.002,sp*0.92)}
      c.font=`500 ${fs}px Poppins`;c.fillStyle=K.or;visSpaced(c,t,L0,by,sp,"left");
      c.font=`500 ${Math.round(W*0.02)}px Poppins`;c.fillStyle=K.doux;c.textAlign="right";for(let i=1;i<rw.length;i++)c.fillText((rw[i]||"").toUpperCase(),cx(i-1),by);
      c.fillStyle=K.bord;c.fillRect(L0,y+rowH-2,iw,Math.max(1,W*0.0012));y+=rowH;return}
    let lab=rw[0]||"";const rup=/^~/.test(lab);if(rup)lab=lab.slice(1).trim()+" · rupture";const labMax=rw.length>2?iw-nv*cw-W*0.02:iw*0.62;c.font=`400 ${fl}px Poppins`;c.fillStyle=rup?K.doux:K.txt;c.fillText(lab,L0,by);
    if(nv===1||rw.length===2){const pr=rw[rw.length-1]||"";if(rw.length>=2){c.font=`500 ${fp}px "Cormorant Garamond"`;const pw=c.measureText(pr).width;c.font=`400 ${fl}px Poppins`;const lw=c.measureText(lab).width;
        c.fillStyle=K.pts;for(let dx=L0+Math.min(lw,labMax)+W*0.02;dx<R0-pw-W*0.02;dx+=W*0.014)c.fillRect(dx,by-W*0.004,Math.max(2,W*0.0025),Math.max(2,W*0.0025));
        c.font=`500 ${fp}px "Cormorant Garamond"`;c.fillStyle=rup?K.doux:K.or;c.textAlign="right";c.fillText(pr,R0,by)}}
    else{c.font=`500 ${fp}px "Cormorant Garamond"`;c.textAlign="right";for(let i=1;i<nc;i++){let t=rw[i]||"";const barre=/^~/.test(t);if(barre){t=t.slice(1).trim();c.save();c.font=`400 ${Math.round(fp*0.72)}px "Cormorant Garamond"`;c.fillStyle=K.doux;c.fillText(t,cx(i-1),by);const w=c.measureText(t).width;c.fillRect(cx(i-1)-w,by-fp*0.2,w,Math.max(1.5,W*0.0018));c.restore();continue}c.fillStyle=rup?K.doux:t==="—"||!t?K.vide:K.or;c.fillText(t||"—",cx(i-1),by)}}
    if(rup){c.fillStyle=K.doux;c.fillRect(L0,by-fl*0.32,iw,Math.max(1.5,W*0.0018))}
    if(ri<rows.length-1){c.fillStyle=K.ligne;c.fillRect(L0,y+rowH-1,iw,1)}
    y+=rowH});
  if(note){c.font=`italic 400 ${Math.round(W*0.022)}px Poppins`;c.fillStyle=K.note;c.textAlign="center";visFit(c,note,'italic 400 {s}px Poppins',Math.round(W*0.022),iw);c.fillText(note,W/2,y+W*0.04)}
  if(site){c.textAlign="left";c.font=`400 ${Math.round(W*0.02)}px Poppins`;c.fillStyle=K.site;visSpaced(c,site.toUpperCase(),W/2,H-(story?H*0.05:H*0.035),W*0.006,"center")}
  c.restore();c.textAlign="left"}
function visMime(){const L=["video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4;codecs=avc1.4D0028,mp4a.40.2","video/mp4;codecs=avc1.42E028,mp4a.40.2","video/mp4;codecs=avc1","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm","video/mp4"];for(const m of L)if(MediaRecorder.isTypeSupported(m))return m;return""}
async function visRec(){
  const vd=VIS.vid,cv=$("#visCv");if(!vd||!cv)return;const mime=visMime();
  let stream;VIS.track=null;VIS.ovOk=false;try{const s0=cv.captureStream(0);const tr=s0.getVideoTracks()[0];if(tr&&typeof tr.requestFrame==="function"){stream=s0;VIS.track=tr}else{s0.getTracks().forEach(x=>x.stop());stream=cv.captureStream(30)}}catch(_){stream=cv.captureStream(30)}
  try{if(!VIS.audio){const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();const src=ac.createMediaElementSource(vd);const dest=ac.createMediaStreamDestination();src.connect(dest);VIS.audio={ac,dest}}
    await VIS.audio.ac.resume();VIS.audio.dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t))}catch(_){}
  let rec;try{rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:12e6}:{videoBitsPerSecond:12e6})}catch(e){toast("Ce navigateur ne sait pas créer de vidéo. Utilise le calque transparent.");return}
  const parts=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  const dur=Math.min(90,vd.duration||90);VIS.rec=rec;VIS.out=null;visActs();
  rec.onstop=()=>{VIS.rvfc=false;VIS.track=null;VIS.ovOk=false;visLoop();vd.ontimeupdate=null;vd.onended=null;vd.loop=true;vd.muted=true;vd.play().catch(()=>{});const type=(rec.mimeType||mime||"video/webm").split(";")[0];
    VIS.out={blob:new Blob(parts,{type}),ext:type.includes("mp4")?"mp4":"webm"};VIS.rec=null;visActs();if(VIS.out.ext==="webm")$("#visNote").textContent="Vidéo prête en WEBM, le format de ce navigateur. Si Instagram la refuse, crée-la depuis ton iPhone : il donne du MP4."};
  vd.pause();vd.loop=false;vd.currentTime=0;vd.muted=false;
  await new Promise(r=>{vd.onseeked=()=>{vd.onseeked=null;r()};setTimeout(r,800)});
  if(typeof vd.requestVideoFrameCallback==="function"){VIS.rvfc=true;visStopLoop();const cb=()=>{if(!VIS.rec||VIS.vid!==vd)return;visTick();vd.requestVideoFrameCallback(cb)};vd.requestVideoFrameCallback(cb)}
  rec.start(500);vd.play().catch(()=>{});
  vd.ontimeupdate=()=>{const p=$("#visPct");if(p)p.textContent=Math.min(100,Math.round(vd.currentTime/dur*100))+" %";if(vd.currentTime>=dur&&rec.state==="recording")rec.stop()};
  vd.onended=()=>{if(rec.state==="recording")rec.stop()}}
function visBlob(){return new Promise(r=>{const cv=$("#visCv");cv.toBlob(b=>r(b),"image/png")})}
function visNom(ext){const t=($("#visTitre")||{}).value||"visuel";return"EUGCEO-"+t.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^\w]+/g,"-").replace(/^-|-$/g,"")+"-"+(($("#visFmt")||{}).value||"post")+"."+(ext||"png")}
async function visFichier(){const vid=VIS.type==="video"&&$("#visMode").value!=="calque";if(vid){if(!VIS.out)return null;return new File([VIS.out.blob],visNom(VIS.out.ext),{type:VIS.out.blob.type})}const b=await visBlob();return b?new File([b],visNom("png"),{type:"image/png"}):null}
async function visDl(){try{const f=await visFichier();if(!f)return;const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}catch(_){toast("Export impossible : prends la photo ou la vidéo depuis ton téléphone avec « + ».")}}
async function visShare(){try{const f=await visFichier();if(!f)return;if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else visDl()}catch(e){if(e&&e.name!=="AbortError")visDl()}}


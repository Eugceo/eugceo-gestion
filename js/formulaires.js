"use strict";
/* ---------- formulaires ---------- */
const FORMS={
  ventes:{title:"Vente",fields:fVente},
  achats:{title:"Achat de marchandise",fields:fAchat},
  depenses:{title:"Dépense",fields:fDepense},
  produits:{title:"Produit",fields:fProduit},
  financement:{title:"Apport ou remboursement",fields:fFin},
  mouvements:{title:"Correction de stock",fields:fMouv},
  abonnements:{title:"Abonnement",fields:fAbo},
  matieres:{title:"Matière première",fields:fMatiere},
  codes_promo:{title:"Ambassadrice",fields:fAmb}
};
function fMatiere(d){
  const pc=d.prixCond!==undefined?d.prixCond:d.prix;const ct=d.contenance||1;
  return`${F("nom","Nom",inp("nom",d.nom,'placeholder="ex. Oxydant 20 vol." required'))}
  ${F("prixCond","Prix payé (€)",money("prixCond",pc),"Prix du flacon, du tube, du pot…")}
  <div class="two">${F("contenance","Contenance",money("contenance",d.contAchat??ct))}${F("uniteAchat","Unité",sel("uniteAchat",["ml","L","g","kg","unité"],d.uniteAchat||(["ml","g"].includes(d.unite)?d.unite:"unité")))}</div>
  <p class="note">Ex. flacon de 1 L : contenance 1, unité L. Tube : contenance 1, unité « unité ». Dans une vente, tu notes ce que tu utilises en ml, en g ou en unités (0,5 pour un demi-tube).</p>
  <div class="preview" id="pvMat"></div>
  ${F("fournisseur","Fournisseur",inp("fournisseur",d.fournisseur))}
  <p class="note">Ce prix sert au calcul du prix de revient dans la fiche de création. L'achat lui-même se saisit en « Dépense », catégorie « Produits de travail ».</p>`;
}
function opt(list,cur,blank){if(cur&&!list.includes(cur))list=[...list,cur];return(blank!==undefined?`<option value="">${esc(blank)}</option>`:"")+list.map(x=>`<option${x===cur?" selected":""}>${esc(x)}</option>`).join("")}
function F(id,label,inner,hint){return`<div class="field"><label for="${id}">${esc(label)}</label>${inner}${hint?`<span class="hint">${hint}</span>`:""}</div>`}
function inp(id,v,attrs=""){return`<input id="${id}" name="${id}" value="${esc(v??"")}" ${attrs}>`}
function money(id,v){return inp(id,v===undefined||v===null||v===""?"":String(v).replace(".",","),'inputmode="decimal" autocomplete="off"')}
function dateI(id,v){return inp(id,v,'type="date"')}
function sel(id,list,cur,blank){return`<select id="${id}" name="${id}">${opt(list,cur,blank)}</select>`}
/* vente : produits + lots de bundles composés (le lot retire chaque bundle du stock) */
/* prestations au choix dans une vente : poses, remise en forme, options (prix « perruque ») et autres prestations de la fiche stock */
function psCatalogue(){const R=S.reglages,c=[["Pose simple",n(R.pose_simple)],["Pose avec layers",n(R.pose_layers)],["Pose de tissage",n(R.pose_tissage)],["Remise en forme",n(R.remisePrix)]];
  for(const[k,l]of SUPS){const a=n(R["sup_"+k+"_p"]);if(a)c.push([l,a])}
  for(const p of S.produits)if(isPrestation(p)&&p.statut!=="Archivé"&&!isPose(p)&&!isRemise(p)){const nm=prestaNom(p);if(!c.some(x=>sansAcc(x[0])===sansAcc(nm)))c.push([nm,n(prestaPrix(p))])}
  return c.filter(x=>x[0])}
function psLine(x){x=x||{};const C=psCatalogue();const known=x.nom&&C.some(c=>c[0]===x.nom);const autre=x.nom&&!known;
  return`<div class="line psl"><select class="psNom" aria-label="Prestation">${x.nom?"":`<option value="" disabled selected>Choisir…</option>`}${C.map(([nm,pr])=>`<option value="${esc(nm)}" data-p="${pr}"${nm===x.nom?" selected":""}>${esc(nm)}${pr?" · "+eur(pr):""}</option>`).join("")}<option value="__autre"${autre?" selected":""}>Autre (montant forfaitaire)…</option></select>
   <input class="psLib" placeholder="Nom (ex. création sur mesure)" value="${autre?esc(x.nom):""}"${autre?"":" hidden"} aria-label="Nom de la prestation"><input class="psPrix" inputmode="decimal" placeholder="Prix €" value="${x.prix!=null&&x.prix!==""?String(x.prix).replace(".",","):""}" aria-label="Prix"><button type="button" class="linkbtn" data-act="ps-del" aria-label="Retirer">✕</button></div>`}
function readPrestas(){return[...document.querySelectorAll("#psLines .psl")].map(l=>{const s0=l.querySelector(".psNom").value;const nom=s0==="__autre"?l.querySelector(".psLib").value.trim():s0;return{nom,prix:n(l.querySelector(".psPrix").value)}}).filter(x=>x.nom||x.prix)}
const psSomme=v=>r2((Array.isArray(v.prestas)?v.prestas:[]).reduce((t,x)=>t+n(x.prix),0)+artSomme(v));
/* articles en plus de l'article principal : chacun sort du stock et apparaît sur la facture */
const artSomme=v=>r2((Array.isArray(v.articles)?v.articles:[]).reduce((t,x)=>t+(n(x.qte)||1)*n(x.prixU),0));
function artNom(x){if(x.nom)return x.nom;const pa=prod(x.produitId);return pa?designation(pa):"Article"}
function arLine(x){x=x||{};const LT=lotsInfos();const lotOpts=LT.filter(l=>l.ok).map(l=>`<option value="lot:${l.i}" data-p="${l.px}"${x.produitId==="lot:"+l.i&&!x.items?" selected":""}>Lot ${esc(l.m)} ${esc(l.lab)} · ${eur(l.px)} · ${l.poss} possible${l.poss>1?"s":""}</option>`).join("");
  const sauve=/^lot/.test(x.produitId||"")&&Array.isArray(x.items)?`<option value="${esc(x.produitId)}" data-p="${esc(x.prixU)}" selected>${esc(x.nom||"Lot")}</option>`:"";const L0=S.produits.filter(p=>!isPrestation(p)&&(p.statut!=="Archivé"||p.id===x.produitId)).sort((a,b)=>designation(a).localeCompare(designation(b)));
  return`<div class="line arl"><select class="arP" aria-label="Article">${x.produitId?"":`<option value="" disabled selected>Choisir un article…</option>`}${L0.map(p=>{const q=stockQty(p);return`<option value="${esc(p.id)}" data-p="${prixRemise(p)}"${p.id===x.produitId?" selected":""}>${esc(designation(p))} · ${eur(prixRemise(p))}${q!==null?" · "+Math.max(0,q)+" en stock":""}</option>`}).join("")}${lotOpts||sauve?`<optgroup label="Lots de bundles">${sauve}${lotOpts}</optgroup>`:""}</select><input class="arQ" inputmode="numeric" value="${esc(x.qte||1)}" aria-label="Quantité"><input class="arPrix" inputmode="decimal" placeholder="Prix €" value="${x.prixU!=null&&x.prixU!==""?String(x.prixU).replace(".",","):""}" aria-label="Prix unitaire"><button type="button" class="linkbtn" data-act="ar-del" aria-label="Retirer">✕</button></div>`}
function readArticles(){const av=(current&&current.orig&&Array.isArray(current.orig.articles))?current.orig.articles:[];
  return[...document.querySelectorAll("#arLines .arl")].map(l=>{const sl=l.querySelector(".arP");const o={produitId:sl.value,qte:Math.max(1,n(l.querySelector(".arQ").value)||1),prixU:n(l.querySelector(".arPrix").value)};
    if(/^lot/.test(o.produitId)){const opt=sl.selectedOptions[0];const old=av.find(a=>a.produitId===o.produitId&&Array.isArray(a.items)&&opt&&opt.textContent===a.nom);
      if(old){o.nom=old.nom;o.items=old.items}else{const L=lotDeVente({produitId:o.produitId});if(L){o.nom=L.nom;o.items=L.items}else o.produitId=""}}
    return o}).filter(x=>x.produitId)}
function prodSelectVente(d){const h=prodSelect("produitId",d.produitId).replace('<option value="">Choisir…</option>','<option value="">Aucun (prestations seules)</option>');const LT=lotsInfos();const cur=d.produitId||"";
  const opts=LT.map(x=>`<option value="lot:${x.i}"${cur==="lot:"+x.i&&!d.lotItems?" selected":""}>Lot ${esc(x.m)} ${esc(x.lab)} (${x.poss} possible${x.poss>1?"s":""})</option>`).join("");
  const sauve=/^lot/.test(cur)&&Array.isArray(d.lotItems)?`<option value="${esc(cur)}" selected>${esc(d.designation||"Lot")}</option>`:"";
  if(!opts&&!sauve)return h;return h.replace('<option value="">Aucun (prestations seules)</option>',`<option value="">Aucun (prestations seules)</option><optgroup label="Lots de bundles">${sauve}${opts}</optgroup>`)}
function lotDeVente(d){if(!/^lot/.test(d.produitId||""))return null;const x=lotParId(d.produitId);
  if(x&&x.ok){const need={};x.ps.forEach(p=>need[p.id]=(need[p.id]||0)+1);return{nom:x.titre,items:Object.entries(need).map(([produitId,qte])=>({produitId,qte})),tot:x.tot,rem:r2(x.tot-x.px)}}
  return null}
function prodSelect(id,cur,onlyStock,withArch){
  const arch=withArch?S.produits.filter(p=>p.statut==="Archivé"&&p.id!==cur&&!isPrestation(p)).sort((a,b)=>a.code.localeCompare(b.code)):[];
  const ps=S.produits.filter(p=>p.statut!=="Archivé"||p.id===cur).filter(p=>!onlyStock||!isPrestation(p)).sort((a,b)=>a.code.localeCompare(b.code));
  const pre=ps.filter(isPrestation),st=ps.filter(p=>!isPrestation(p)&&stockQty(p)>0),ru=ps.filter(p=>!isPrestation(p)&&stockQty(p)<=0);
  const o=p=>`<option value="${esc(p.id)}"${p.id===cur?" selected":""}>${esc(p.code)}${isPrestation(p)?"":" ("+stockQty(p)+")"}</option>`;
  return`<select id="${id}" name="${id}"><option value="">Choisir…</option>${!onlyStock&&pre.length?`<optgroup label="Prestations">${pre.map(o).join("")}</optgroup>`:""}${st.length?`<optgroup label="En stock">${st.map(o).join("")}</optgroup>`:""}${ru.length?`<optgroup label="En rupture">${ru.map(o).join("")}</optgroup>`:""}${arch.length?`<optgroup label="Archivés (réactivés à l'achat)">${arch.map(o).join("")}</optgroup>`:""}</select>`;
}
/* ---------- ce que la société doit ---------- */
function normPers(x){const v=String(x||"").trim();const l=v.toLowerCase();if(l.includes("danerik"))return"Danerik BAJAZET";if(l.includes("eug")&&l.includes("saiti")||l==="eugène"||l==="eugene")return"Eugène Arnaud SAITI";return v}
function personnesConnues(){const set=new Set(["Danerik BAJAZET","Eugène Arnaud SAITI"]);for(const f of S.financement)if(f.personne)set.add(normPers(f.personne));return[...set]}
const DETTE_NAT={"Emprunt reçu":1,"Apport en compte courant d'associé":1,"Remboursement d'emprunt":-1,"Remboursement de compte courant":-1};
function dettes(){
  const by={};const add=(k,l)=>{(by[k]=by[k]||{lignes:[],total:0}).lignes.push(l);by[k].total=r2(by[k].total+l.m)};
  for(const f of S.financement){const sg=DETTE_NAT[f.nature];if(!sg)continue;add(normPers(f.personne)||"Non précisé",{d:f.date,t:f.nature,s:f.description||"",m:sg*n(f.montant),col:"financement",id:f.id})}
  for(const a of S.achats){if(a.datePaiement||!n(a.quantite))continue;add(normPers(a.fournisseur)||"Fournisseur",{d:a.date,ech:a.echeance||"",t:"Achat "+(a.ref||"")+" non payé",s:(prod(a.produitId)||{}).code||"",m:achatTotal(a),col:"achats",id:a.id,payable:true})}
  for(const d of S.depenses){if(d.datePaiement)continue;add(normPers(d.fournisseur)||"Fournisseur",{d:d.date,ech:d.echeance||"",t:"Dépense "+(d.ref||"")+" non payée",s:d.description||d.categorie||"",m:n(d.montant),col:"depenses",id:d.id,payable:true})}
  const late=v=>v.lignes.some(l=>l.ech&&l.ech<today())?1:0;
  return Object.entries(by).filter(([k,v])=>Math.abs(v.total)>0.004).sort((a,b)=>late(b[1])-late(a[1])||b[1].total-a[1].total);
}
function echeanceInfo(l){if(!l.ech)return"";const j=Math.round((new Date(l.ech)-new Date(today()))/864e5);
  if(j<0)return` <span class="chip bad">en retard de ${-j} j</span>`;if(j<=7)return` <span class="chip warn">${j===0?"aujourd'hui":"dans "+j+" j"}</span>`;return` <span class="chip">avant le ${dfr(l.ech)}</span>`}
function pDettes(){
  const L2=dettes();const tot=r2(L2.reduce((t,[k,v])=>t+v.total,0));
  return`${pageHead("Ce que la société doit","Avances des associés, achats et dépenses pas encore payés.")}
  <section class="hero"><p class="eyebrow">Total dû</p><div class="money-big num">${eur(tot)}</div></section>
  ${L2.map(([k,v])=>`<section style="display:flex;flex-direction:column;gap:8px"><div class="kvline"><h2>${esc(k)}</h2><b class="num" style="font-size:18px">${eur(v.total)}</b></div>
   <div class="list">${v.lignes.sort((a,b)=>(a.ech||"9999").localeCompare(b.ech||"9999")||(a.d||"").localeCompare(b.d||"")).map(l=>`<div class="docrow row" style="cursor:default"><button class="docinfo linkrow" data-act="edit" data-col="${l.col}" data-id="${esc(l.id)}"><b>${esc(l.t)}</b><span>${dfr(l.d)}${l.s?" · "+esc(l.s):""}${echeanceInfo(l)}</span></button><span class="docctl"><b class="num" style="color:${l.m<0?"var(--ok)":"inherit"}">${l.m<0?"− ":""}${eur(Math.abs(l.m))}</b>${l.payable&&db&&canWrite?`<button type="button" class="btn ghost small" data-act="payer" data-col="${l.col}" data-id="${esc(l.id)}">Payé aujourd'hui</button>`:""}</span></div>`).join("")}</div>
   ${db&&canWrite&&v.lignes.some(l=>l.col==="financement")?`<button type="button" class="linkbtn addline" data-act="rembourser" data-p="${esc(k)}" data-m="${r2(v.lignes.filter(l=>l.col==="financement").reduce((t,l)=>t+l.m,0))}">+ Enregistrer un remboursement à ${esc(k.split(" ")[0])}</button>`:""}
  </section>`).join("")||`<div class="empty">La société ne doit rien à personne.</div>`}
  <p class="note">Un remboursement d'avance s'enregistre comme « Remboursement d'emprunt » : il fait baisser la dette et sort de la trésorerie. Un achat ou une dépense se règle avec « Payé aujourd'hui », ou en ouvrant la ligne pour mettre une autre date.</p>`;
}
async function marquerPaye(b){b.disabled=true;try{await db.collection(b.dataset.col).doc(b.dataset.id).update({datePaiement:today(),modifieLe:new Date().toISOString()});toast("Marqué payé")}catch(e){b.disabled=false;toast(dbErr(e))}}
/* ---------- justificatifs partout ---------- */
function docCtl(col,id,path,mode,idx){
  const ro=!(db&&canWrite)||!assets;
  const up=(lbl,m)=>ro?"":`<button type="button" class="linkbtn" data-act="doc-pick" data-col="${col}" data-id="${esc(id)}" data-mode="${m}"${idx!==undefined?` data-idx="${idx}"`:""}>${lbl}</button>`;
  if(path){setTimeout(hydrateAtt,0);return`<span class="docctl"><span class="attlink hint" data-att="${esc(path)}">…</span>${up("Remplacer",mode==="add"?"replace":"set")}${mode==="add"&&!ro?`<button type="button" class="linkbtn rmdoc" data-act="doc-rm" data-col="${col}" data-id="${esc(id)}" data-idx="${idx}">Retirer</button>`:""}</span>`}
  const rec=Array.isArray(S[col])?S[col].find(x=>x.id===id):null;const opt=rec&&(rec.sansJustif||col==="mouvements");
  const bo=ro||!rec||col==="mouvements"||col==="produits"?"":`<button type="button" class="linkbtn" data-act="justif-opt" data-col="${col}" data-id="${esc(id)}" data-v="${rec.sansJustif?"0":"1"}">${rec.sansJustif?"Le rendre obligatoire":"Pas besoin"}</button>`;
  return`<span class="docctl">${opt?`<span class="chip">${col==="mouvements"?"pas nécessaire":"facultatif"}</span>`:`<span class="chip warn">aucun justificatif</span>`}${up("Ajouter","set")}${bo}</span>`;
}
function produitDocs(p){
  const docs=Array.isArray(p.docs)?p.docs:[];
  const ach=S.achats.filter(a=>a.produitId===p.id).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const ven=S.ventes.filter(v=>v.produitId===p.id).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const mv=S.mouvements.filter(m=>m.produitId===p.id).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const row=(t,s,ctl)=>`<div class="docrow"><div class="docinfo"><b>${t}</b><span>${s}</span></div>${ctl}</div>`;
  return`<fieldset><legend>Justificatifs</legend>
   ${docs.map((d,i)=>row(esc(d.nom||"Document"),"Document de la fiche",docCtl("produits",p.id,d.path,"add",i))).join("")}
   ${ach.map(a=>row("Achat "+esc(a.ref||""),dfr(a.date)+" · "+esc(a.fournisseur||"")+" · "+n(a.quantite)+" × "+eur(n(a.prixUnit)),docCtl("achats",a.id,a.justificatif,"set"))).join("")}
   ${ven.map(v=>row("Vente "+esc(v.numero||""),dfr(v.date)+" · "+esc(v.client||""),`<span class="docctl"><button type="button" class="linkbtn" data-act="facture" data-id="${esc(v.id)}">Voir la facture</button></span>`)).join("")}
   ${mv.map(m=>row("Correction",dfr(m.date)+" · "+esc(m.motif)+" · "+n(m.quantite),docCtl("mouvements",m.id,m.justificatif,"set"))).join("")}
   ${!docs.length&&!ach.length&&!ven.length&&!mv.length?`<p class="note">Aucun document pour cette perruque.</p>`:""}
   ${db&&canWrite&&assets?`<button type="button" class="linkbtn addline" data-act="doc-pick" data-col="produits" data-id="${esc(p.id)}" data-mode="add">+ Ajouter un document à la fiche</button><span class="hint">Par exemple : facture d'origine, attestation de vente, photo.</span>`:""}
  </fieldset>`;
}
let docTarget=null;
/* ---------- Scan de justificatif : repère le document sur la photo, le redresse et en fait un PDF ---------- */
let CV=null;
async function cvLoad(){if(CV)return CV;
  await loadLib("vendor/opencv.js",()=>!!window.cv);let c=window.cv;
  for(let t=0;t<450&&!(window.cv&&window.cv.Mat);t++)await new Promise(r=>setTimeout(r,100));c=window.cv;
  if(!c||!c.Mat)throw new Error("opencv");CV={cv:c};return CV} /* emballé : l'objet cv a une méthode then qui bloquerait un await */
function scOrder(p){const s=[...p].sort((a,b)=>(a.x+a.y)-(b.x+b.y)),tl=s[0],br=s[3],r=[s[1],s[2]].sort((a,b)=>(a.y-a.x)-(b.y-b.x));return[tl,r[0],br,r[1]]}
function scDetect(cv,cnv){
  const W=cnv.width,H=cnv.height,A=W*H;const src=cv.imread(cnv),g=new cv.Mat();cv.cvtColor(src,g,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(g,g,new cv.Size(5,5),0);
  const essais=[m=>{cv.Canny(g,m,40,140);cv.dilate(m,m,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(5,5)))},
                m=>{cv.threshold(g,m,0,255,cv.THRESH_BINARY+cv.THRESH_OTSU);cv.morphologyEx(m,m,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(9,9)))}];
  let best=null;
  for(const f of essais){if(best)break;const m=new cv.Mat();f(m);const cs=new cv.MatVector(),h=new cv.Mat();cv.findContours(m,cs,h,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE);let ba=0;
    for(let i=0;i<cs.size();i++){const c=cs.get(i),a=cv.contourArea(c);if(a<A*0.12||a>A*0.995){c.delete();continue}const hull=new cv.Mat();cv.convexHull(c,hull);const peri=cv.arcLength(hull,true);
      for(const eps of[0.02,0.04,0.06,0.08]){const ap=new cv.Mat();cv.approxPolyDP(hull,ap,eps*peri,true);
        if(ap.rows===4){const aa=cv.contourArea(ap);if(aa>ba){ba=aa;best=[0,1,2,3].map(j=>({x:ap.data32S[j*2],y:ap.data32S[j*2+1]}))}ap.delete();break}ap.delete()}
      hull.delete();c.delete()}
    cs.delete();h.delete();m.delete()}
  src.delete();g.delete();return best?scOrder(best):null}
function scWarp(cv,full,pts,mode){
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);let w=Math.max(d(pts[0],pts[1]),d(pts[3],pts[2])),h=Math.max(d(pts[0],pts[3]),d(pts[1],pts[2]));
  const k=Math.min(1,2200/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
  const src=cv.imread(full),out=new cv.Mat();
  const a=cv.matFromArray(4,1,cv.CV_32FC2,pts.flatMap(p=>[p.x,p.y])),b=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,w,0,w,h,0,h]);
  const M=cv.getPerspectiveTransform(a,b);cv.warpPerspective(src,out,M,new cv.Size(w,h),cv.INTER_LINEAR,cv.BORDER_REPLICATE);
  // fond blanc : on divise chaque canal par une estimation du fond (papier), calculée en petit
  const fond=(ch)=>{const s=new cv.Mat(),bg=new cv.Mat(),sz=new cv.Size(Math.max(8,Math.round(w/4)),Math.max(8,Math.round(h/4)));cv.resize(ch,s,sz,0,0,cv.INTER_AREA);
    cv.dilate(s,s,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(7,7)));cv.medianBlur(s,s,15);cv.resize(s,bg,new cv.Size(w,h),0,0,cv.INTER_LINEAR);
    const r=new cv.Mat();cv.divide(ch,bg,r,255);s.delete();bg.delete();return r};
  let res=new cv.Mat();
  if(mode==="nb"){const g=new cv.Mat();cv.cvtColor(out,g,cv.COLOR_RGBA2GRAY);const r=fond(g);r.convertTo(res,-1,1.25,-50);g.delete();r.delete()}
  else{const rgb=new cv.Mat();cv.cvtColor(out,rgb,cv.COLOR_RGBA2RGB);const v=new cv.MatVector();cv.split(rgb,v);const o=new cv.MatVector();
    for(let i=0;i<3;i++){const ch=v.get(i),r=fond(ch),r2=new cv.Mat();r.convertTo(r2,-1,1.12,-22);o.push_back(r2);ch.delete();r.delete();r2.delete()}
    cv.merge(o,res);v.delete();o.delete();rgb.delete()}
  const cnv=document.createElement("canvas");cv.imshow(cnv,res);[src,out,a,b,M,res].forEach(m=>m.delete());return cnv}
async function scPdf(cnv){await loadLib("vendor/jspdf.umd.min.js",()=>window.jspdf);
  const W=595.28,H=W*cnv.height/cnv.width;const pdf=new jspdf.jsPDF({unit:"pt",format:[W,H],orientation:H>=W?"portrait":"landscape"});
  pdf.addImage(cnv.toDataURL("image/jpeg",0.85),"JPEG",0,0,W,H);const blob=pdf.output("blob");
  return new File([blob],"scan-"+today()+".pdf",{type:"application/pdf"})}
function scLoadImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{res(im);setTimeout(()=>URL.revokeObjectURL(u),1000)};im.onerror=rej;im.src=u})}
/* renvoie un PDF scanné, la photo d'origine (si choisi ou en cas d'échec) ou null (annulé) */
async function scanImage(file){
  scanImage.last=null;if(!file||!/^image\//.test(file.type||""))return file;
  let im;try{im=await scLoadImg(file)}catch(e){return file}
  const k=Math.min(1,2600/Math.max(im.naturalWidth,im.naturalHeight));const full=document.createElement("canvas");full.width=Math.round(im.naturalWidth*k);full.height=Math.round(im.naturalHeight*k);full.getContext("2d").drawImage(im,0,0,full.width,full.height);
  const FW=full.width,FH=full.height;let pts=[{x:FW*.08,y:FH*.08},{x:FW*.92,y:FH*.08},{x:FW*.92,y:FH*.92},{x:FW*.08,y:FH*.92}];let mode="couleur";
  const box=document.createElement("div");box.className="scan";box.innerHTML=`<div class="scan-top"><b>Scanner le justificatif</b><span id="scMsg">Recherche du document…</span></div>
    <div class="scan-stage"><div class="scan-wrap"><img alt=""><svg><polygon/></svg>${[0,1,2,3].map(i=>`<i data-i="${i}"></i>`).join("")}</div></div>
    <div class="scan-bar"><div class="seg"><button type="button" data-m="couleur" class="on">Couleur</button><button type="button" data-m="nb">Noir et blanc</button></div>
    <div class="scan-btns"><button type="button" class="btn ghost small" data-sc="annuler">Annuler</button><button type="button" class="btn ghost small" data-sc="photo">Garder la photo</button><button type="button" class="btn small" data-sc="ok" disabled>Valider en PDF</button></div></div>`;
  document.body.appendChild(box);const img=box.querySelector("img"),wrap=box.querySelector(".scan-wrap"),poly=box.querySelector("polygon"),hs=[...box.querySelectorAll("i")],msg=box.querySelector("#scMsg"),okB=box.querySelector('[data-sc="ok"]');
  img.src=full.toDataURL("image/jpeg",0.8);
  const draw=()=>{const r=wrap.getBoundingClientRect(),sx=r.width/FW,sy=r.height/FH;hs.forEach((h,i)=>{h.style.left=pts[i].x*sx+"px";h.style.top=pts[i].y*sy+"px"});box.querySelector("svg").setAttribute("viewBox",`0 0 ${r.width} ${r.height}`);poly.setAttribute("points",pts.map(p=>p.x*sx+","+p.y*sy).join(" "))};
  img.onload=draw;window.addEventListener("resize",draw);
  let drag=-1;hs.forEach((h,i)=>h.addEventListener("pointerdown",e=>{drag=i;h.setPointerCapture(e.pointerId);e.preventDefault()}));
  box.addEventListener("pointermove",e=>{if(drag<0)return;const r=wrap.getBoundingClientRect();pts[drag]={x:Math.max(0,Math.min(FW,(e.clientX-r.left)*FW/r.width)),y:Math.max(0,Math.min(FH,(e.clientY-r.top)*FH/r.height))};draw()});
  box.addEventListener("pointerup",()=>{drag=-1});box.addEventListener("pointercancel",()=>{drag=-1});
  box.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{mode=b.dataset.m;box.querySelectorAll("[data-m]").forEach(x=>x.classList.toggle("on",x===b))});
  let cv=null;
  cvLoad().then(o=>{const c=o.cv;cv=c;const s=Math.min(1,800/Math.max(FW,FH)),sm=document.createElement("canvas");sm.width=Math.round(FW*s);sm.height=Math.round(FH*s);sm.getContext("2d").drawImage(full,0,0,sm.width,sm.height);
    let p=null;try{p=scDetect(c,sm)}catch(e){console.warn("scan",e)}
    if(p){pts=p.map(q=>({x:q.x/s,y:q.y/s}));msg.textContent="Document repéré. Déplacez les coins si besoin."}else msg.textContent="Document non repéré : placez les 4 coins vous-même.";
    okB.disabled=false;draw()}).catch(()=>{msg.textContent="Le scanner n'a pas pu se charger (connexion ?). Vous pouvez garder la photo.";});
  return await new Promise(res=>{box.addEventListener("click",async e=>{const b=e.target.closest("[data-sc]");if(!b)return;const a=b.dataset.sc;
    const fin=v=>{window.removeEventListener("resize",draw);box.remove();res(v)};
    if(a==="annuler")return fin(null);if(a==="photo"){scanImage.last=full;return fin(file)}
    if(a==="ok"&&cv){okB.disabled=true;okB.textContent="Création du PDF…";await new Promise(r=>setTimeout(r,30));
      try{const cnv=scWarp(cv,full,pts,mode);scanImage.last=cnv;fin(await scPdf(cnv))}catch(err){console.warn("scan",err);msg.textContent="Le scan a échoué. Vous pouvez garder la photo.";okB.disabled=false;okB.textContent="Valider en PDF"}}})})}

/* ---------- Lecture du justificatif (gratuite, dans l'app) : préremplit la dépense ---------- */
let TW=null;
function ocrWorker(){if(TW)return TW;const base=new URL("vendor/tess/",location.href).href;
  TW=loadLib("vendor/tess/tesseract.min.js",()=>window.Tesseract).then(()=>Tesseract.createWorker("fra",1,{workerPath:base+"worker.min.js",corePath:base,langPath:base+"lang",workerBlobURL:false})).then(w=>({w}));
  TW.catch(()=>{TW=null});return TW}
const sansAcc=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const CAT_MOTS=[[/la poste|colissimo|chronopost|mondial relay|\bups\b|\bdhl\b|boxtal|packlink|relais colis|gls\b/,"Expédition des commandes"],
  [/douane|droits? d.import|dedouan/,"Frais de douane et d'import"],
  [/carton|emballage|raja|papier bulle|scotch|adhesif/,"Packaging et emballages"],
  [/colle|teinture|got2b|bold hold|lace|spray|mousse|gel\b|pinceau|bonnet|peigne/,"Produits de travail (colle, teinture…)"],
  [/orange|\bsfr\b|bouygues|free mobile|\bfree\b|sosh|red by sfr/,"Téléphone et internet"],
  [/ionos|github|google|apple\.com|adobe|canva|shopify|microsoft|openai|anthropic|supabase|notion|abonnement|licence/,"Site internet, logiciels, abonnements"],
  [/sncf|ouigo|carburant|gazole|sp95|sp98|e10|essence|peage|autoroute|parking|hotel|restaurant|uber|bolt|ratp|air france|total ?energies|esso|station/,"Déplacements, hébergement, repas"],
  [/bureau vallee|office depot|papeterie|cartouche|encre|ramette/,"Fournitures de bureau"],
  [/vistaprint|imprim|meta platforms|facebook|instagram|tiktok|publicite|photographe/,"Publicité, photos, impressions"],
  [/assurance|\baxa\b|maif|macif|hiscox|allianz/,"Assurances"],
  [/infogreffe|\binpi\b|guichet unique|legalstart|greffe/,"Frais d'immatriculation et formalités"],
  [/comptab|expert[- ]comptable|avocat|notaire|honoraire/,"Honoraires (comptable, juridique)"],
  [/formation|cours\b/,"Formation"],
  [/leroy merlin|castorama|bricorama|brico|outil|action\b/,"Petit matériel et outillage"]];
/* marques et enseignes fréquentes : reconnues même sans dépense passée */
const MARQUES=[["amazon","Amazon"],["aliexpress","AliExpress"],["alibaba","Alibaba"],["temu","Temu"],["shein","Shein"],["la poste","La Poste"],["colissimo","Colissimo"],["chronopost","Chronopost"],["mondial relay","Mondial Relay"],["boxtal","Boxtal"],["packlink","Packlink"],["dhl","DHL"],["ups","UPS"],["ionos","IONOS"],["github","GitHub"],["google","Google"],["apple","Apple"],["canva","Canva"],["adobe","Adobe"],["microsoft","Microsoft"],["anthropic","Anthropic"],["openai","OpenAI"],["supabase","Supabase"],["stripe","Stripe"],["qonto","Qonto"],["orange","Orange"],["bouygues","Bouygues Telecom"],["sfr","SFR"],["free mobile","Free Mobile"],["sosh","Sosh"],["action","Action"],["carrefour","Carrefour"],["leclerc","E.Leclerc"],["auchan","Auchan"],["intermarche","Intermarché"],["lidl","Lidl"],["super u","Super U"],["hyper u","Hyper U"],["monoprix","Monoprix"],["casino","Casino"],["sephora","Sephora"],["marionnaud","Marionnaud"],["nocibe","Nocibé"],["bureau vallee","Bureau Vallée"],["office depot","Office Depot"],["raja","RAJA"],["vistaprint","Vistaprint"],["leroy merlin","Leroy Merlin"],["castorama","Castorama"],["ikea","IKEA"],["fnac","Fnac"],["darty","Darty"],["boulanger","Boulanger"],["cdiscount","Cdiscount"],["sncf","SNCF"],["ouigo","OUIGO"],["uber","Uber"],["bolt","Bolt"],["total ?energies","TotalEnergies"],["esso","Esso"],["avia","Avia"],["infogreffe","Infogreffe"],["inpi","INPI"],["legalstart","Legalstart"],["axa","AXA"],["hiscox","Hiscox"],["maif","MAIF"],["macif","MACIF"],["allianz","Allianz"],["meta platforms","Meta"],["facebook","Meta"],["tiktok","TikTok"]];
const MOIS_FR=["janv","fevr","mars","avri","mai","juin","juil","aout","sept","octo","nove","dece"],MOIS_EN=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
/* signature du haut du justificatif : sert à reconnaître un fournisseur déjà corrigé une fois */
function ocrSigDe(L2){const l=L2.slice(0,5).find(x=>(x.match(/[A-Za-zÀ-ÿ]/g)||[]).length>=3&&!/facture|invoice|ticket|receipt|date|total|order|t[ée]l|siret|siren|tva|caisse|bienvenue|welcome|merci/i.test(x));return l?sansAcc(l).replace(/[^a-z0-9]/g,"").slice(0,24):""}
function lireJustif(t){
  /* corrections des confusions fréquentes de lecture : O→0, l/I→1 au milieu des chiffres */
  let T=String(t||"").replace(/\r/g,"").replace(/(?<=\d)[Oo](?=[\d,.])|(?<=[\d,.])[Oo](?=\d)/g,"0").replace(/(?<=\d)[lI|](?=[\d,.])|(?<=[\d,.])[lI|](?=\d)/g,"1").replace(/(\d)\s+([,.])\s*(\d{2})(?!\d)/g,"$1$2$3");
  const L2=T.split("\n").map(x=>x.trim()).filter(Boolean),low=sansAcc(T),r={};
  const amt=s=>[...String(s).matchAll(/(?<![\d,.])(\d{1,3}(?:[ . ]\d{3})+|\d+)\s?[,.]\s?(\d{2})(?![\d%])/g)].map(x=>Number(x[1].replace(/[ . ]/g,"")+"."+x[2])).filter(x=>x>0&&x<100000);
  /* montant payé : on cherche d'abord les lignes « net à payer / total TTC / grand total… », jamais sous-total, HT, TVA, rendu, remise, livraison seule */
  const exclu=/sous[\s-]*total|sub[\s-]*total|total\s*h\.?\s?t|\bht\b|hors\s*taxe|tva(?!.*t\.?t\.?c)|\bvat\b|\btax(es)?\b(?!.*incl)|rendu|monnaie|change\s*due|remise|reduction|discount|economi|saving|avoir|fidelit|points?\s*(gagn|cumul)/i;
  const debutExclu=/^\s*(frais\s*de\s*)?(livraison|shipping|port|delivery)\b/i;
  const prio=[/net\s*[aà]\s*payer/i,/total\s*[aà]\s*payer/i,/total\s*t\.?\s?t\.?\s?c/i,/montant\s*t\.?\s?t\.?\s?c/i,/grand\s*total/i,/(order|invoice)\s*total/i,/total\s*(due|paid|amount|eur|€)/i,/amount\s*(paid|due|charged)/i,/montant\s*(pay[ée]|d[ûu]|r[ée]gl[ée]|d[ée]bit[ée])/i,/[aà]\s*payer/i,/\btotal\b/i,/\bmontant\b/i,/\b(cb|carte|visa|mastercard|paid|pay[ée])\b/i];
  for(const re of prio){for(let i=0;i<L2.length&&r.montant==null;i++){const l=sansAcc(L2[i]);if(!re.test(l)||exclu.test(l)||debutExclu.test(l))continue;let a=amt(L2[i]);if(!a.length&&L2[i+1])a=amt(L2[i+1]);if(a.length)r.montant=a[a.length-1]}if(r.montant!=null)break}
  if(r.montant==null){const a=amt(T);if(a.length)r.montant=Math.max(...a)}
  if(/(\$|\busd\b|us\s?dollar)/i.test(T)&&!/€|\beur\b|euro/i.test(T))r.devise="USD";
  /* date : de préférence celle de la ligne « date / facture / commande », sinon la première trouvée */
  const auj=new Date(),lim=new Date(auj.getTime()+2*864e5),ok=(y,m,d)=>{if(y<100)y+=2000;const dt=new Date(y,m-1,d);return m>=1&&m<=12&&d>=1&&d<=31&&y>=2020&&dt<=lim&&dt.getMonth()===m-1?`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`:null};
  const mois=w=>{w=sansAcc(w).replace(/\./g,"");if(w.length<3)return -1;let k=MOIS_FR.findIndex(x=>w.startsWith(x)||x.startsWith(w));if(k<0)k=MOIS_EN.findIndex(x=>w.startsWith(x));return k};
  const dates=[];
  L2.forEach((l,i)=>{const lo=sansAcc(l);
    for(const m of l.matchAll(/\b(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(\d{4}|\d{2})\b/g)){const v=ok(+m[3],+m[2],+m[1]);if(v)dates.push({v,i})}
    for(const m of l.matchAll(/\b(20\d{2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\b/g)){const v=ok(+m[1],+m[2],+m[3]);if(v)dates.push({v,i})}
    for(const m of lo.matchAll(/\b(\d{1,2})(?:er|st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/g)){const k=mois(m[2]);if(k>=0){const v=ok(+m[3],k+1,+m[1]);if(v)dates.push({v,i})}}
    for(const m of lo.matchAll(/\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g)){const k=mois(m[1]);if(k>=0){const v=ok(+m[3],k+1,+m[2]);if(v)dates.push({v,i})}}});
  if(dates.length){const cle=dates.find(d=>/date|emis|factur|invoice|order|commande|paiement|payment|le\s+\d/i.test(sansAcc(L2[d.i])));r.date=(cle||dates.sort((a,b)=>a.i-b.i)[0]).v}
  {const m=T.match(/(?:n[°o]\s*(?:de\s*)?(?:facture|commande)|facture\s*(?:n[°o.]*|num[ée]ro|#|no)?|invoice\s*(?:n[°o.]*|number|#|no|id)?|order\s*(?:n[°o.]*|number|#|no|id)|receipt\s*(?:n[°o.]*|#|no)?|ticket\s*(?:n[°o.]*|#)?|commande\s*(?:n[°o.]*|#))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/_.]{2,})/i);if(m&&/\d/.test(m[1]))r.numFacture=m[1].replace(/[.]$/,"")}
  /* fournisseur : 1) déjà corrigé une fois  2) déjà dans vos dépenses ou achats  3) enseigne connue  4) site internet  5) première ligne du ticket */
  /* parmi plusieurs noms trouvés, on garde celui qui apparaît le plus haut (l'en-tête), pas un « Apple Pay » en bas du ticket */
  const premier=liste=>{let best=null,pos=1e9;for(const[k,nom]of liste){const m=new RegExp("(^|[^a-z0-9])"+k+"($|[^a-z0-9])").exec(low);if(m&&m.index<pos){pos=m.index;best=nom}}return best||undefined};
  r.ocrSig=ocrSigDe(L2);
  const appris=r.ocrSig&&S.depenses.filter(a=>a.ocrSig===r.ocrSig&&a.fournisseur).sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0];
  if(appris)r.fournisseur=appris.fournisseur;
  if(!r.fournisseur){const connus=[...new Set([...S.depenses,...(S.achats||[])].map(a=>a.fournisseur).filter(Boolean))].sort((a,b)=>b.length-a.length);
    r.fournisseur=premier(connus.map(k=>[sansAcc(k).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),k]).filter(x=>x[0].length>=3))}
  if(!r.fournisseur)r.fournisseur=premier(MARQUES);
  if(!r.fournisseur){const m=low.match(/(?:www\.|@)?\b([a-z0-9][a-z0-9-]{2,})\.(fr|com|net|eu|cn|de|es|it|be|co\.uk|io)\b/);if(m&&!/gmail|hotmail|yahoo|outlook|icloud|wanadoo|live|msn/.test(m[1]))r.fournisseur=m[1].charAt(0).toUpperCase()+m[1].slice(1)}
  if(!r.fournisseur){const l=L2.slice(0,6).find(x=>{const lt=(x.match(/[A-Za-zÀ-ÿ]/g)||[]).length;return lt>=3&&lt/x.length>.55&&!/facture|invoice|ticket|receipt|date|t[ée]l|siret|siren|tva|www|@|http|\d{2}[\/.]\d{2}|caisse|bienvenue|welcome|merci|thank/i.test(x)});if(l)r.fournisseur=l.replace(/\s{2,}/g," ").slice(0,40)}
  if(appris&&appris.categorie)r.categorie=appris.categorie;
  if(!r.categorie&&r.fournisseur){const prev=S.depenses.filter(a=>a.fournisseur===r.fournisseur).sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0];if(prev&&prev.categorie)r.categorie=prev.categorie}
  if(!r.categorie){const c=CAT_MOTS.find(([re])=>re.test(low));if(c&&L.categories.includes(c[1]))r.categorie=c[1]}
  if(/\b(cb|carte bancaire|carte|visa|mastercard|sans contact|contactless|card)\b/.test(low))r.moyen="Carte bancaire";else if(/especes|\bcash\b/.test(low))r.moyen="Espèces";else if(/cheque/.test(low))r.moyen="Chèque";else if(/virement|bank transfer|wire/.test(low))r.moyen="Virement";else if(/paypal/.test(low))r.moyen="PayPal";
  return r}
/* image préparée pour la lecture : taille confortable, gris, contraste étiré (ou noir et blanc net si « dur ») */
async function ocrPrep(cnv,dur){
  const W=cnv.width,k=W<1100?Math.min(2,1500/W):W>2000?2000/W:1;const c=document.createElement("canvas");c.width=Math.round(W*k);c.height=Math.round(cnv.height*k);
  const g=c.getContext("2d",{willReadFrequently:true});g.imageSmoothingQuality="high";g.drawImage(cnv,0,0,c.width,c.height);
  if(dur){try{const{cv}=await cvLoad();const a=cv.imread(c),gr=new cv.Mat(),b=new cv.Mat();cv.cvtColor(a,gr,cv.COLOR_RGBA2GRAY);cv.adaptiveThreshold(gr,b,255,cv.ADAPTIVE_THRESH_GAUSSIAN_C,cv.THRESH_BINARY,31,12);cv.imshow(c,b);a.delete();gr.delete();b.delete();return c}catch(e){console.warn("ocrPrep",e)}}
  const im=g.getImageData(0,0,c.width,c.height),d=im.data,h=new Uint32Array(256);
  for(let i=0;i<d.length;i+=4){const y=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;d[i]=y;h[y]++}
  const tot=d.length/4;let lo=0,hi=255,acc=0;for(;lo<255&&(acc+=h[lo])<tot*.01;lo++);acc=0;for(;hi>0&&(acc+=h[hi])<tot*.02;hi--);const sp=Math.max(1,hi-lo);
  for(let i=0;i<d.length;i+=4){const v=Math.max(0,Math.min(255,(d[i]-lo)*255/sp));d[i]=d[i+1]=d[i+2]=v}
  g.putImageData(im,0,0);return c}
/* PDF : on lit directement le texte du fichier (facture numérique) ; si c'est un PDF scanné, on lit l'image de la 1re page */
let PDFJS=null;
async function pdfjsLoad(){if(PDFJS)return PDFJS;await loadLib("vendor/pdfjs/pdf.min.js",()=>window.pdfjsLib);pdfjsLib.GlobalWorkerOptions.workerSrc=new URL("vendor/pdfjs/pdf.worker.min.js",location.href).href;PDFJS={p:pdfjsLib};return PDFJS}
async function pdfLire(file){
  const say=ocrSay;say("Lecture du justificatif…");
  try{const{p}=await pdfjsLoad();const doc=await p.getDocument({data:await file.arrayBuffer()}).promise;let txt="";
    for(let n=1;n<=Math.min(doc.numPages,3);n++){const pg=await doc.getPage(n);const tc=await pg.getTextContent();const lignes=[];
      for(const it of tc.items){if(!it.str||!it.str.trim())continue;const y=Math.round(it.transform[5]),x=it.transform[4];let l=lignes.find(q=>Math.abs(q.y-y)<=3);if(!l){l={y,m:[]};lignes.push(l)}l.m.push({x,s:it.str})}
      lignes.sort((a,b)=>b.y-a.y);txt+=lignes.map(l=>l.m.sort((a,b)=>a.x-b.x).map(q=>q.s).join(" ")).join("\n")+"\n"}
    if(txt.replace(/\s/g,"").length>=40)return ocrAppliquer(lireJustif(txt));
    const pg=await doc.getPage(1),vp=pg.getViewport({scale:2.5}),c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;return ocrPrefill(c)}
  catch(e){console.warn("pdf",e);say("Le PDF n'a pas pu être lu : complétez les champs à la main.")}}
function ocrSay(t){const e=$("#ocrMsg");if(e){e.textContent=t;e.hidden=!t}}
async function ocrPrefill(cnv){
  const say=ocrSay;
  say(TW?"Lecture du justificatif…":"Lecture du justificatif… (la première fois, cela prend un peu plus de temps)");
  try{
    const{w}=await ocrWorker();
    await w.setParameters({tessedit_pageseg_mode:"3",preserve_interword_spaces:"1"});
    let r=lireJustif((await w.recognize(await ocrPrep(cnv,false))).data.text);
    /* il manque quelque chose : deuxième lecture, image en noir et blanc net, lecture ligne par ligne */
    if(r.montant==null||!r.date||!r.fournisseur){
      say("Lecture du justificatif… (deuxième passage)");
      try{await w.setParameters({tessedit_pageseg_mode:"4"});const r2=lireJustif((await w.recognize(await ocrPrep(cnv,true))).data.text);
        for(const k of Object.keys(r2))if(r[k]==null||r[k]==="")r[k]=r2[k]}catch(e){console.warn("ocr2",e)}}
    ocrAppliquer(r);
  }catch(e){console.warn("ocr",e);say("La lecture n'a pas marché (connexion ?). Complétez les champs à la main.")}}
function ocrAppliquer(r){
  const sh=$("#sheet");if(!sh||sh.hidden||!current||current.col!=="depenses")return;
  const NOMS={date:"date",fournisseur:"fournisseur",categorie:"catégorie",montant:"montant",numFacture:"n° de facture",moyen:"moyen de paiement"};const faits=[];
  const set=(k,v,force)=>{const el=sh.querySelector(`[name="${k}"]`);if(!el||v==null||v==="")return;if(el.value&&!force)return;el.value=k==="montant"?String(v.toFixed(2)).replace(".",","):v;el.classList.add("ocr");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));if(NOMS[k])faits.push(NOMS[k])};
  const dEl=sh.querySelector('[name="date"]'),pEl=sh.querySelector('[name="datePaiement"]');const dDef=!dEl||!dEl.value||dEl.value===today(),pDef=!pEl||!pEl.value||pEl.value===today();
  set("date",r.date,dDef);if(r.date&&pDef)set("datePaiement",r.date,true);
  set("fournisseur",r.fournisseur);set("categorie",r.categorie);set("montant",r.montant);set("numFacture",r.numFacture);set("moyen",r.moyen,true);
  /* mémorise la signature du justificatif avec la dépense : si vous corrigez le fournisseur, la prochaine fois il sera reconnu */
  const f=$("#form");if(f&&r.ocrSig){let h=f.querySelector('[name="ocrSig"]');if(!h){h=document.createElement("input");h.type="hidden";h.name="ocrSig";f.appendChild(h)}h.value=r.ocrSig}
  ocrSay(faits.length?"Lu sur le justificatif : "+faits.join(", ")+"."+(r.devise==="USD"?" Attention : montant en dollars, à convertir en euros.":"")+" Vérifiez les champs surlignés avant d'enregistrer.":"Le justificatif n'a pas pu être lu clairement : complétez les champs à la main.")}
function pickDoc(b){cvLoad().catch(()=>{});docTarget={col:b.dataset.col,id:b.dataset.id,mode:b.dataset.mode,idx:b.dataset.idx===undefined?null:Number(b.dataset.idx)};let i=$("#docFile");if(!i){i=document.createElement("input");i.type="file";i.id="docFile";i.accept="image/*,application/pdf";i.hidden=true;document.body.appendChild(i)}i.value="";i.click()}
async function docUploaded(file){
  const t=docTarget;docTarget=null;if(!t||!file)return;file=await scanImage(file);if(!file)return;toast("Envoi du fichier…");
  try{
    let type=file.type;if(!type&&/\.pdf$/i.test(file.name))type="application/pdf";
    const r=await assets.upload(file,type?{type}:undefined);
    const ref=db.collection(t.col).doc(t.id);const now=new Date().toISOString();
    if(t.col==="produits"&&(t.mode==="add"||t.mode==="replace")){const p=prod(t.id);const docs=[...(Array.isArray(p&&p.docs)?p.docs:[])];const nom=file.name.replace(/\.[^.]+$/,"").slice(0,60)||"Document";
      if(t.mode==="replace"&&t.idx!==null&&docs[t.idx])docs[t.idx]={...docs[t.idx],path:r.id};else docs.push({nom,path:r.id});
      await ref.update({docs,modifieLe:now})}
    else await ref.update({justificatif:r.id,modifieLe:now});
    toast("Justificatif enregistré");refreshDocsView();
  }catch(e){toast(e&&e.code==="unsupported_type"?"Format refusé : photo ou PDF.":e&&e.code==="too_large"?"Fichier trop lourd (20 Mo max).":"L'envoi a échoué.")}
}
async function docRemove(b){
  const p=prod(b.dataset.id);if(!p)return;const docs=[...(p.docs||[])];docs.splice(Number(b.dataset.idx),1);
  try{await db.collection("produits").doc(p.id).update({docs,modifieLe:new Date().toISOString()});toast("Document retiré");refreshDocsView()}catch(e){toast(dbErr(e))}
}
function refreshDocsView(){setTimeout(()=>{if(current&&current.col==="produits"&&current.id){const box=$("#prodDocs");const p=prod(current.id);if(box&&p)box.innerHTML=produitDocs(p)}else render()},600)}
function pJustificatifs(){
  const f=S.docFilter||"tout";const items=[];
  for(const a of S.achats){const p=prod(a.produitId);items.push({d:a.date,t:"Achat "+(a.ref||""),s:(a.fournisseur||"")+" · "+(p?p.code:"")+" · "+eur(achatTotal(a)),col:"achats",id:a.id,path:a.justificatif,opt:a.sansJustif})}
  for(const d of S.depenses)items.push({d:d.date,t:"Dépense "+(d.ref||""),s:(d.fournisseur||"")+" · "+(d.description||d.categorie||"")+" · "+eur(n(d.montant)),col:"depenses",id:d.id,path:d.justificatif,opt:d.sansJustif});
  for(const x of S.financement)items.push({d:x.date,t:x.nature,s:(x.description||"")+" · "+eur(n(x.montant)),col:"financement",id:x.id,path:x.justificatif,opt:x.sansJustif});
  for(const m of S.mouvements){const p=prod(m.produitId);items.push({d:m.date,t:"Correction",s:m.motif+" · "+(p?p.code:""),col:"mouvements",id:m.id,path:m.justificatif,opt:m.sansJustif})}
  for(const p of S.produits)(p.docs||[]).forEach((d,i)=>items.push({d:"",t:"Fiche "+p.code,s:d.nom||"Document",col:"produits",id:p.id,path:d.path,idx:i}));
  let L2=items;if(f==="manquants")L2=items.filter(x=>!x.path&&!x.opt&&x.col!=="produits"&&x.col!=="mouvements");
  const q=(S.q||"").trim().toLowerCase();if(q)L2=L2.filter(x=>(x.t+" "+x.s).toLowerCase().includes(q));
  L2.sort((a,b)=>(b.d||"").localeCompare(a.d||""));
  return`${pageHead("Justificatifs","Tous les documents, au même endroit. « Ajouter » pour envoyer une photo ou un PDF ; « Pas besoin » si cette ligne n'a pas de justificatif (elle ne sera plus comptée comme manquante).")}
  ${filterBar("docFilter",f,[["tout","Tout"],["manquants","Manquants"]])}
  <input class="search" id="q" type="search" placeholder="Chercher un fournisseur, un code, un numéro" value="${esc(S.q||"")}">
  <div class="list">${L2.map(x=>`<div class="docrow row" style="cursor:default"><div class="docinfo"><b>${esc(x.t)}</b><span>${x.d?dfr(x.d)+" · ":""}${esc(x.s)}</span></div>${docCtl(x.col,x.id,x.path,x.col==="produits"?"add":"set",x.idx)}</div>`).join("")||`<div class="empty">Rien ici.</div>`}</div>
  <p class="note">Les factures clientes se trouvent dans Gestion → Factures.</p>`;
}
function attach(d){return`<label class="chk"><input type="checkbox" name="sansJustif"${d.sansJustif?" checked":""}> Justificatif facultatif <span class="hint">(petite dépense, ticket non fourni…) : ne sera plus compté comme manquant</span></label><div class="field"><span class="lbl">Justificatif (photo ou PDF)</span><div class="att" id="attBox">${attView(d.justificatif)}</div>${assets?`<input type="file" id="attFile" accept="image/*,application/pdf">`:""}<input type="hidden" id="justificatif" name="justificatif" value="${esc(d.justificatif||"")}"><p class="note ocrmsg" id="ocrMsg" hidden></p></div>`}
function attView(id){if(!id)return`<span class="hint">Aucun fichier.</span>`;setTimeout(hydrateAtt,0);return`<span data-att="${esc(id)}" class="hint">Chargement du fichier…</span><button type="button" class="linkbtn" data-act="att-clear">Retirer</button>`}
/* Durées : accepte 1h30, 1h, 35min, 0h35, 1:30, 1,5 */
function parseDuree(v){v=String(v??"").trim().toLowerCase().replace(/\s/g,"");if(!v)return 0;
  let m=v.match(/^(\d+)(?:h|:)(\d{1,2})?(?:min|mn|m)?$/);if(m)return Math.round((Number(m[1])+(m[2]?Number(m[2])/60:0))*10000)/10000;
  m=v.match(/^(\d+)(?:min|mn|m)$/);if(m)return Math.round(Number(m[1])/60*10000)/10000;
  return n(v)}
function fmtDuree(h){h=n(h);if(!h)return"";const t=Math.round(h*60);const H=Math.floor(t/60),M=t%60;return H?(H+"h"+(M?String(M).padStart(2,"0"):"")):(M+"min")}
function trLine(t){t=t||{};const opts=Object.keys(TRAVAUX);const known=opts.includes(t.nom);
  return`<div class="line tr"><select class="trNom" aria-label="Travail">${opts.map(o=>`<option${(known?t.nom:"Autre")===o?" selected":""}>${esc(o)}</option>`).join("")}</select><input class="trLib" placeholder="Quel travail ?" value="${esc(known?(t.lib||""):(t.nom||""))}" aria-label="Quel travail ?"${known&&t.nom!=="Autre"?" hidden":""}><input class="trH" value="${t.heures===undefined?"":fmtDuree(t.heures)}" placeholder="1h30" aria-label="Durée"><span class="u"></span><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
function prixU(x){return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",minimumFractionDigits:2,maximumFractionDigits:x<1?4:2}).format(x).replace(/\u202f/g,"\u00a0")}
function mtLine(m){m=m||{};const list=[...S.matieres].sort((a,b)=>(a.nom||"").localeCompare(b.nom||""));
  return`<div class="line mt"><select class="mtId" aria-label="Matière"><option value="">Choisir…</option>${list.map(x=>`<option value="${esc(x.id)}" data-prix="${n(x.prix)}"${x.id===m.id?" selected":""}>${esc(x.nom)} (${prixU(n(x.prix))}/${esc(x.unite||"unité")})</option>`).join("")}${m.id&&!list.some(x=>x.id===m.id)?`<option value="${esc(m.id)}" data-prix="${n(m.prix)}" selected>${esc(m.nom||"Matière supprimée")}</option>`:""}</select><input class="mtQ" inputmode="decimal" value="${m.qte===undefined?"1":String(m.qte).replace(".",",")}" aria-label="Quantité"><span class="u">${esc((S.matieres.find(x=>x.id===m.id)||{}).unite||"×")}</span><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
function readLines(){
  const travaux=[...document.querySelectorAll("#trLines .line")].map(l=>{const nom=l.querySelector(".trNom").value;const lib=l.querySelector(".trLib").value.trim();return{nom:nom==="Autre"&&lib?lib:nom,lib:nom==="Autre"?"":lib,heures:parseDuree(l.querySelector(".trH").value)}}).filter(x=>x.heures>0);
  const matieres=[...document.querySelectorAll("#mtLines .line")].map(l=>{const sel=l.querySelector(".mtId");const o=sel.selectedOptions[0];const mm=S.matieres.find(x=>x.id===sel.value);return{id:sel.value,nom:mm?mm.nom:(o?o.textContent:""),prix:mm?n(mm.prix):n(o&&o.dataset.prix),qte:n(l.querySelector(".mtQ").value)}}).filter(x=>x.id&&x.qte>0);
  return{travaux,matieres};
}
function avLine(x){x=x||{};return`<div class="line av"><select class="avMoyen" aria-label="Moyen">${L.paiements.map(o=>`<option${o===(x.moyen||"Espèces")?" selected":""}>${esc(o)}</option>`).join("")}</select><input class="avM" inputmode="decimal" placeholder="€" value="${x.montant===""||x.montant==null?"":String(x.montant).replace(".",",")}" aria-label="Montant"><input class="avD" type="date" value="${esc(x.date||"")}" aria-label="Date (vide = date du versement)" title="Date de ce paiement (vide = date du versement)"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
function readAv(){return[...document.querySelectorAll("#avLines .line")].map(l=>{const d=(l.querySelector(".avD")||{}).value||"";return{moyen:l.querySelector(".avMoyen").value,montant:n(l.querySelector(".avM").value),...(d?{date:d}:{})}}).filter(x=>x.montant>0)}
function detailAv(v){return Array.isArray(v.avanceDetail)&&v.avanceDetail.length?v.avanceDetail.map(x=>eur(n(x.montant))+" "+String(x.moyen||"").toLowerCase()+(x.date&&x.date!==v.avanceDate?" le "+dfr(x.date):"")).join(" + "):""}
function portHintDep(){const k=rdvCfg().km;return`Chez la cliente : <input id="kmDep" inputmode="decimal" placeholder="km" aria-label="Distance en km" style="width:5em;padding:4px 6px;font-size:14px;display:inline-block"> km → ${n(k.forfait)>0?"forfait "+eur(n(k.forfait)):eur(n(k.prix))+" par tranche de "+esc(k.tranche)+" km"+(k.allerRetour?" (aller-retour)":"")}. Vide si c'est à Cesson.`}
function fVente(d){
  const paid=d.statut||"Payée";
  return`${d.id&&d.statut==="Payée"&&d.numero?`<p class="note" style="margin:0 0 6px;padding:10px 12px;border:1px solid var(--hair);border-radius:12px">Facture ${esc(d.numero)} payée. Si vous changez ce qui figure dessus (cliente, articles, prix, remise, port, date), elle sera annulée par un avoir et remplacée par une nouvelle facture avec un nouveau numéro. L'ancienne reste consultable.</p>`:""}${F("date","Date de la vente",dateI("date",d.date||today()))}
  ${F("client","Cliente (nom et prénom)",inp("client",d.client,'autocomplete="off" required list="dlClientes"')+`<datalist id="dlClientes">${(()=>{try{return clientesConnues().map(c=>`<option value="${esc(c.nom)}">${esc([c.tel,c.adresse].filter(Boolean).join(" · "))}</option>`).join("")}catch(_){return""}})()}</datalist>`,d.id?"":"Cliente déjà venue : choisissez-la, ses coordonnées se remplissent toutes seules.")}
  ${CAISSE_FORM?`${caisseRecap()}<input type="hidden" name="produitId" id="produitId" value="${esc(d.produitId||"")}"><input type="hidden" name="quantite" id="quantite" value="${esc(d.quantite||1)}"><input type="hidden" name="prixTTC" id="prixTTC" value="${esc(d.prixTTC||0)}"><input type="hidden" name="remise" id="remise" value="${esc(d.remise||"")}"><input type="hidden" name="supplements" id="supplements" value=""><input type="hidden" name="couleurSpe" value="Naturelle"><input type="hidden" name="collection" value="Basique"><input type="hidden" name="packaging" value="${esc(d.packaging||"Standard")}">
  ${F("port","Frais de port ou de déplacement (€)",money("port",d.port))}<div class="preview" id="pvVente" hidden></div>`:`
  ${F("produitId","Produit, lot ou prestation",prodSelectVente(d))}<div id="ruptBox">${d.id?"":ruptureLot(d.produitId)}</div>
  <div class="field"><span class="lbl">Autres articles</span><div class="lines" id="arLines">${(Array.isArray(d.articles)?d.articles:[]).map(arLine).join("")}</div><button type="button" class="linkbtn addline" data-act="ar-add">+ Ajouter un autre article</button><span class="hint">Article ou lot. Pour vendre plusieurs choses ensemble : chacun sort du stock et a sa ligne sur la facture. Le prix se met tout seul et reste modifiable.</span></div>
  <div class="field"><span class="lbl">Prestations</span><div class="lines" id="psLines">${(Array.isArray(d.prestas)?d.prestas:[]).map(psLine).join("")}</div><button type="button" class="linkbtn addline" data-act="ps-add">+ Ajouter une prestation</button><span class="hint">Customisation, plucking, coloration, pose… le prix se met tout seul et reste modifiable. Chaque prestation apparaît sur la facture avec son prix.</span></div>
  ${d.id?"":`<button type="button" class="linkbtn advt" data-act="adv-toggle">Afficher tous les détails</button>`}
  <fieldset class="adv"><legend>Fiche de création</legend>
    <div class="two">${F("couleurSpe","Couleur obtenue",`<select id="couleurSpe" name="couleurSpe"><option value="Naturelle">Naturelle (pas de changement)</option>${refCouleurs().map(c=>`<option${c.nom===d.couleurSpe?" selected":""}>${esc(c.nom)}</option>`).join("")}${d.couleurSpe&&d.couleurSpe!=="Naturelle"&&!refCouleurs().some(c=>c.nom===d.couleurSpe)?`<option selected>${esc(d.couleurSpe)}</option>`:""}</select>`,"Liste modifiable dans Accueil → Référentiel.")}</div>
    <div class="two">${F("collection","Collection",sel("collection",Object.keys(BONUS["Collection"]),d.collection||"Basique"))}${F("packaging","Packaging",sel("packaging",L.packaging,d.packaging||(isBundle(prod(d.produitId))?"Bundle":"Standard")))}</div>
    <div class="field"><span class="lbl">Travaux réalisés (temps)</span><span class="hint">Écris le temps comme tu le dis : 1h30, 35min, 2h, 0h45.</span><div class="lines" id="trLines">${(Array.isArray(d.travaux)?d.travaux:(d.id?[{nom:"Préparation de base",heures:d.heures===""||d.heures==null?S.reglages.tempsDefaut:d.heures}]:[])).map(trLine).join("")}</div><button type="button" class="linkbtn addline" data-act="tr-add">+ Ajouter un travail</button></div>
    <div class="field"><span class="lbl">Matières utilisées</span><div class="lines" id="mtLines">${(d.matieres||[]).map(mtLine).join("")}</div><button type="button" class="linkbtn addline" data-act="mt-add">+ Ajouter une matière</button>${S.matieres.length?"":`<span class="hint">Ta liste de matières est vide : ajoute-les dans Stock → Matières (ex. tube de coloration, oxydant).</span>`}</div>
  </fieldset>
  <div class="two">${F("quantite","Quantité",inp("quantite",d.quantite||1,'inputmode="numeric"'))}${F("prixTTC","Prix unitaire (€)",money("prixTTC",d.prixTTC),"Prix de base de la fiche produit. Si tu vends moins cher, tape ton prix : la différence passe toute seule en remise.")}</div>
  <input type="hidden" name="remisePrixU" id="remisePrixU" value="${esc(d.remisePrixU??"")}"><input type="hidden" name="remisePrix" id="remisePrix" value="${esc(d.remisePrix??"")}">
  <div class="adv">${F("supplements","Suppléments (€)",money("supplements",d.id&&psSomme(d)?r2(n(d.supplements)-psSomme(d))||"":d.supplements),`<span id="supHint">${esc(supTexte(d.supDetail))||"Coloration, coupe, matières… se calculent tout seuls depuis la fiche de création."}</span>`)}</div>
  <div class="two">${F("remise","Remise (€)",money("remise",d.remise))}${F("port",isPrestation(prod(d.produitId))?"Frais de déplacement (€)":"Frais de port (€)",money("port",d.port),`<span id="portHint">${isPrestation(prod(d.produitId))?portHintDep():""}</span>`)}</div>
  <div class="preview" id="pvVente"></div>`}
  <fieldset class="adv"><legend>Ambassadrice</legend>
    ${F("codePromo","Code d'une ambassadrice",inp("codePromo",d.codePromo,'autocomplete="off" autocapitalize="characters" style="text-transform:uppercase"'),"Une seule fois par cliente, à partir du minimum d'achat. Pas avec une cagnotte.")}
    <label class="check" id="cagBox"><input type="checkbox" id="utiliserCagnotte"${d.cagnotteCode?" checked":""}> <span>Utiliser sa cagnotte sur cette vente</span></label>
    <input type="hidden" name="cagnotteCode" id="cagnotteCode" value="${esc(d.cagnotteCode||"")}"><input type="hidden" name="cagnotteLe" id="cagnotteLe" value="${esc(d.cagnotteLe||"")}">
    <div class="preview" id="pvCode"></div>
  </fieldset>
  ${d.id?"":`<div class="two">${F("acompteDemande","Acompte demandé (€)",money("acompteDemande",d.acompteDemande),"Pour un acompte payé en ligne, générez plutôt un devis : la cliente paiera l'acompte depuis le devis.")}<div class="field"><span class="lbl">À payer</span><b class="apayer" id="aPayer">—</b></div></div>`}
  <fieldset${d.id?"":' class="adv"'}><legend>Paiement</legend>
    <div class="two">${F("statut","Statut",sel("statut",L.statutsVente,paid))}${F("paiement","Moyen",sel("paiement",L.paiements,d.paiement||"Carte bancaire"))}</div>
    ${F("dateEncaissement","Date d'encaissement",dateI("dateEncaissement",d.dateEncaissement||(d.id?"":today())),"Le jour où l'argent est arrivé (vente payée).")}
  </fieldset>
  <fieldset id="expBox" class="adv"${isPrestation(prod(d.produitId))?" hidden":""}><legend>Expédition</legend>
    <div class="two">${F("etape","Étape",sel("etape",ETAPES,d.etape||"À préparer"))}${F("transporteur","Transporteur",sel("transporteur",TRANSPORTEURS,d.transporteur||"Colissimo"))}</div>
    ${F("numeroSuivi","Numéro de suivi",inp("numeroSuivi",d.numeroSuivi,'autocomplete="off"'),d.email?"En passant à « Expédiée » avec un numéro de suivi, la cliente reçoit un e-mail avec le lien de suivi.":"Ajoute l'e-mail de la cliente (Coordonnées) pour qu'elle reçoive le suivi par e-mail.")}
    ${d.mailExpeditionLe?`<p class="note">E-mail d'expédition envoyé le ${dfr(String(d.mailExpeditionLe).slice(0,10))}.</p>`:""}
    ${d.numeroSuivi&&suiviUrl(d.transporteur,d.numeroSuivi)?`<p class="note"><a href="${esc(suiviUrl(d.transporteur,d.numeroSuivi))}" target="_blank" rel="noopener">Voir le suivi du colis</a></p>`:""}
  </fieldset>
  <fieldset${d.id?"":' class="adv"'}><legend>Avance versée</legend>
    ${F("avanceType","Type d'avance",sel("avanceType",["Aucune","Acompte","Arrhes"],d.avanceType||"Aucune"),"Acompte : la vente est ferme, la cliente doit tout payer. Arrhes : elle peut annuler en les perdant (statut « Annulée »).")}
    <div class="two">${F("avanceMontant","Montant (€)",money("avanceMontant",d.avanceMontant))}${F("avanceDate","Date du versement",dateI("avanceDate",d.avanceDate))}</div>
    <div class="field"><span class="lbl">Payée comment ?</span><span class="hint">Si l'avance a été payée en plusieurs fois ou de plusieurs façons (ex. 35 € en espèces + 65 € par virement), détaille ici : le montant se calcule tout seul. Date vide = date du versement. Le dernier paiement qui solde la vente ne se met pas ici : passe la vente en « Payée » avec sa date et son moyen de paiement.</span><div class="lines" id="avLines">${(Array.isArray(d.avanceDetail)?d.avanceDetail:[]).map(avLine).join("")}</div><button type="button" class="linkbtn addline" data-act="av-add">+ Ajouter un moyen de paiement</button></div>
  </fieldset>
  <details class="more"${d.adresse||d.ville||d.email||d.telephone?" open":""}><summary>Coordonnées et adresse pour la facture</summary><div>
    <div class="two">${F("email","E-mail",inp("email",d.email,'type="email" autocomplete="off"'))}${F("telephone","Téléphone",inp("telephone",d.telephone,'type="tel"'))}</div>
    ${F("adresse","Adresse",inp("adresse",d.adresse))}${F("complement","Complément d'adresse",inp("complement",d.complement,'placeholder="Bâtiment, appartement, résidence, lieu-dit…"'))}${F("ville","Code postal et ville",inp("ville",d.ville))}${F("destination","Destination",sel("destination",L.destinations,d.destination||"France métropolitaine"))}
  </div></details>
  ${d.id?"":`<button type="button" class="btn ghost small" data-act="vente-devis" style="align-self:flex-start">Générer un devis</button>`}
  ${F("commentaire","Commentaire",`<textarea id="commentaire" name="commentaire">${esc(d.commentaire||"")}</textarea>`)}
  ${d.id||d.statut?"":`<div class="field" id="payBox"><span class="lbl">Comment la cliente paie ?</span><div class="kmods">${[...L.paiements,"Pas encore payée"].map(x=>`<button type="button" class="chip" data-act="pay-choix" data-v="${esc(x)}" aria-pressed="false">${esc(x)}</button>`).join("")}</div><span class="hint" id="payHint">À choisir avant « Enregistrer ».</span></div>`}
  ${d.id||!(db&&canWrite)?"":`<div class="vgo"><span class="lbl">Ou encaisser maintenant</span>
    <button type="button" class="btn vgo-tap" data-act="vente-go" data-m="tap">Encaisser avec Tap to Pay (Qonto)</button>
    <span class="vgo-ou">ou envoyer la facture pour paiement</span>
    <div class="vgo-3"><button type="button" class="btn ghost" data-act="vente-go" data-m="mail">E-mail</button><button type="button" class="btn ghost" data-act="vente-go" data-m="sms">SMS</button><button type="button" class="btn ghost" data-act="vente-go" data-m="wa">WhatsApp</button></div>
    <span class="hint">« Enregistrer » plus bas garde la vente sans rien envoyer.</span></div>`}`;
}
function fAchat(d){
  return`${F("date","Date de la facture",dateI("date",d.date||today()))}
  <div class="two">${F("fournisseur","Fournisseur",inp("fournisseur",d.fournisseur,'list="dlFour" autocomplete="off"'))}${F("pays","Pays",inp("pays",d.pays||"Chine"))}</div>
  <datalist id="dlFour">${[...new Set(S.achats.map(a=>a.fournisseur).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  ${F("numFacture","N° de facture du fournisseur",inp("numFacture",d.numFacture))}
  ${F("produitId","Produit acheté",prodSelect("produitId",d.produitId,true,true),"")}
  <button type="button" class="linkbtn addline" data-act="new-prod">+ Nouveau produit (pas encore dans la liste)</button>
  <div class="three">${F("quantite","Quantité",inp("quantite",d.quantite,'inputmode="numeric"'))}${F("prixUnit","Prix unitaire",money("prixUnit",d.prixUnit))}${F("devise","Devise",sel("devise",L.devises,d.devise||"EUR"))}</div>
  <div class="two">${F("taux","Taux de change (1 devise = … €)",money("taux",d.taux),"Seulement si ce n'est pas en euros.")}${F("frais","Frais d'approche (€)",money("frais",d.frais),"Transport, douane, frais du site.")}</div>
  <div class="preview" id="pvAchat"></div>
  <div class="two">${F("datePaiement","Payé le",dateI("datePaiement",d.datePaiement??(d.id?"":today())))}${F("moyen","Moyen",sel("moyen",L.paiements,d.moyen||"Carte bancaire"))}</div>
  ${F("echeance","À payer avant le",dateI("echeance",d.echeance),"Seulement si ce n'est pas encore payé. Laisse « Payé le » vide.")}
  ${F("dateReception","Reçu le",dateI("dateReception",d.dateReception),"Laisse vide tant que le colis n'est pas arrivé : le stock n'augmente qu'à la réception.")}
  ${attach(d)}
  ${F("commentaire","Commentaire",`<textarea id="commentaire" name="commentaire">${esc(d.commentaire||"")}</textarea>`)}`;
}
function fDepense(d){
  return`${!d.id&&assets&&db&&canWrite?`<button type="button" class="btn scanbtn" data-act="scan-dep">Scanner le justificatif<small>l'app lit le ticket et remplit les champs</small></button>`:""}${F("date","Date de la facture",dateI("date",d.date||today()))}
  ${F("fournisseur","Fournisseur",inp("fournisseur",d.fournisseur,'list="dlFour2" autocomplete="off"'))}
  <datalist id="dlFour2">${[...new Set(S.depenses.map(a=>a.fournisseur).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  ${F("categorie","Catégorie",sel("categorie",L.categories,d.categorie,"Choisir…"))}
  ${F("description","Description",inp("description",d.description))}
  <div class="two">${F("montant","Montant payé (€)",money("montant",d.montant))}${F("numFacture","N° de facture",inp("numFacture",d.numFacture))}</div>
  <div class="two">${F("datePaiement","Payé le",dateI("datePaiement",d.datePaiement??(d.id?"":today())))}${F("moyen","Moyen",sel("moyen",L.paiements,d.moyen||"Carte bancaire"))}</div>
  ${F("echeance","À payer avant le",dateI("echeance",d.echeance),"Seulement si ce n'est pas encore payé. Laisse « Payé le » vide.")}
  <fieldset class="immo"><legend>Bien durable (téléphone, ordinateur, machine…)</legend>
   <label class="chk"><input type="checkbox" id="immo" name="immo"${d.immo?" checked":""}> Amortir ce bien : son coût est réparti sur plusieurs années</label>
   ${F("duree","Durée d'utilisation",`<select id="duree" name="duree">${[1,2,3,4,5,7,10].map(y=>`<option value="${y}"${n(d.duree||3)===y?" selected":""}>${y} an${y>1?"s":""}</option>`).join("")}</select>`,"Téléphone, ordinateur : 3 ans en général.")}
   <p class="note" id="immoNote"></p>
  </fieldset>
  ${attach(d)}
  ${F("commentaire","Commentaire",`<textarea id="commentaire" name="commentaire">${esc(d.commentaire||"")}</textarea>`)}
  <p class="note">Un abonnement (domiciliation, téléphone…) se met dans « Abonnement », pas ici.</p>`;
}
function fProduit(d){
  const models=refModeles().map(m=>m.nom),colors=refCouleurs().map(c=>c.nom);
  return`${F("modele","Modèle",inp("modele",d.modele,'list="dlMod" autocomplete="off" required'),"Choisis dans la liste ou écris un nouveau modèle.")}
  <datalist id="dlMod">${models.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  ${F("construction","Construction",sel("construction",L.constructions,d.construction,"—"))}
  <div class="two">${F("longueur","Longueur (pouces)",inp("longueur",d.longueur,'inputmode="numeric"'))}${F("densite","Densité (%)",money("densite",d.densite?(n(d.densite)<10?n(d.densite)*100:n(d.densite)):""),"ex. 250")}</div>
  ${F("couleur","Couleur",inp("couleur",d.couleur,'list="dlCol" autocomplete="off"'))}
  <datalist id="dlCol">${colors.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  <div class="two">${F("prixAchat","Prix d'achat (€)",money("prixAchat",d.prixAchat),d.id&&achatInfo(d).reel?"Pour le prix, l'app utilise le coût moyen de tes achats : "+eur(achatInfo(d).v)+" par pièce. Ce champ sert pour les articles sans achat. 0 pour une prestation.":"0 pour une prestation. Dès qu'un achat est saisi, l'app utilise le coût moyen des achats.")}${F("seuil","Seuil d'alerte",inp("seuil",d.seuil,'inputmode="numeric"'),"Alerte quand le stock descend à ce nombre.")}</div>
  ${F("prixBase","Prix de base, customisation comprise (€)",money("prixBase",d.prixBase),`Le prix de vente normal de cet article, préparation de base comprise. Dans une vente, il s'affiche tout seul et les suppléments (coloration, coupe…) s'ajoutent.${d.modele&&!isPrestation(d)?" Prix conseillé : "+eur(prixBaseConseille(d))+".":""}`)}
  ${isPrestation(d)?"":`<div class="two">${F("remisePct","Remise (%)",inp("remisePct",d.remisePct?String(d.remisePct):"",'inputmode="decimal" placeholder="ex. 30"'),"Vide ou 0 = pas de remise.")}<div class="field"><span class="lbl">Prix après remise</span><b class="num" id="rpOut" style="font-size:20px;padding-top:8px">—</b></div></div>`}
  <div class="preview" id="pvProd"></div>
  <details class="more"><summary>Plus de détails : lace, cheveux, bundle, poids</summary><div>
  <div class="two">${F("laceTaille","Taille de lace",sel("laceTaille",L.laceTailles,d.laceTaille,"Pas de lace"))}${F("laceQualite","Qualité de lace",sel("laceQualite",L.laceQualites,d.laceQualite,"—"))}</div>
  ${F("cheveux","Qualité de cheveux",sel("cheveux",L.cheveux,d.cheveux,"—"))}
  ${F("typeBundle","Type de bundle",sel("typeBundle",L.typesBundle,d.typeBundle,"—"),"Pour les bundles seulement.")}
  <div class="two">${F("poidsAnnonce","Poids annoncé (g)",inp("poidsAnnonce",d.poidsAnnonce,'inputmode="numeric"'))}${F("poidsReel","Poids réel pesé (g)",inp("poidsReel",d.poidsReel,'inputmode="numeric"'),"Un poids sous l'annonce baisse le prix conseillé.")}</div>
  </div></details>
  <details class="more"${n(d.stockDepart)?" open":""}><summary>Déjà en stock au départ</summary><div>
    <div class="two">${F("stockDepart","Quantité au départ",inp("stockDepart",d.stockDepart||0,'inputmode="numeric"'))}${F("coutDepart","Coût unitaire (€)",money("coutDepart",d.coutDepart))}</div>
    <p class="note">Seulement pour les pièces déjà là au début de l'exercice (apport, stock existant). Une pièce achetée se saisit dans « Achat ».</p>
  </div></details>
  ${d.id?`<details class="more"><summary>Justificatifs</summary><div><div id="prodDocs">${produitDocs(d)}</div></div></details>`:""}
  ${d.id?`<details class="more"><summary>Transformations</summary><div>${transfoBloc(d)}</div></details>`:""}
  <details class="more"><summary>Sur le site eugceo.fr</summary><div>${siteFields(d)}</div></details>
  ${F("statut","Statut",sel("statut",["Actif","Archivé"],d.statut||"Actif"),"Archivé : ne se vend plus, disparaît des listes.")}`;
}
function fFin(d){
  return`${attach(d)}${F("date","Date",dateI("date",d.date||today()))}
  ${F("nature","Nature",sel("nature",Object.keys(L.natures),d.nature||"Emprunt reçu"),"Argent avancé par un associé = « Emprunt reçu ». Son remboursement = « Remboursement d'emprunt ».")}
  ${F("personne","Qui a apporté ou est remboursé",inp("personne",d.personne,'list="dlPers" autocomplete="off" placeholder="ex. Danerik BAJAZET"'),"Sert au suivi de ce que la société doit à chacun.")}
  <datalist id="dlPers">${personnesConnues().map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  ${F("description","Description",inp("description",d.description,'placeholder="ex. Avance frais de greffe"'))}
  ${F("montant","Montant (€)",money("montant",d.montant))}
  ${F("compte","Compte",sel("compte",["Banque","Caisse"],d.compte||"Banque"),"Caisse = de la main à la main, en espèces. Pour un dépôt d'espèces à la banque ou un retrait pour la caisse, choisis la nature correspondante : les deux comptes bougent ensemble.")}
  ${F("commentaire","Commentaire",`<textarea id="commentaire" name="commentaire">${esc(d.commentaire||"")}</textarea>`)}`;
}
function fMouv(d){
  return`${attach(d)}${F("date","Date",dateI("date",d.date||today()))}
  ${F("produitId","Produit",prodSelect("produitId",d.produitId,true))}
  ${F("motif","Motif",sel("motif",Object.keys(L.motifs),d.motif||"Perte ou défaut"),"Le sens (entrée ou sortie) dépend du motif.")}
  ${F("quantite","Quantité",inp("quantite",d.quantite||1,'inputmode="numeric"'))}
  ${F("commentaire","Commentaire",`<textarea id="commentaire" name="commentaire">${esc(d.commentaire||"")}</textarea>`)}`;
}
function fAbo(d){
  return`${F("fournisseur","Fournisseur",inp("fournisseur",d.fournisseur))}
  ${F("description","Description",inp("description",d.description))}
  ${F("categorie","Catégorie",sel("categorie",L.categories,d.categorie,"Choisir…"))}
  <div class="two">${F("montant","Montant (€)",money("montant",d.montant))}${F("frequence","Fréquence",sel("frequence",Object.keys(L.frequences),d.frequence||"Mensuel"))}</div>
  <div class="two">${F("jour","Jour du prélèvement",inp("jour",d.jour,'inputmode="numeric"'))}${F("moyen","Moyen",sel("moyen",L.paiements,d.moyen||"Carte bancaire"))}</div>
  <div class="two">${F("debut","Début",dateI("debut",d.debut||today()))}${F("fin","Fin (si arrêté)",dateI("fin",d.fin))}</div>
  <div class="field"><span class="lbl">Mois avec un montant différent</span><span class="hint">Par exemple le premier mois facturé au prorata. Les autres mois gardent le montant habituel.</span><div class="lines" id="abLines">${Object.entries(d.montantsMois||{}).sort().map(([k,v])=>abLine(k,v)).join("")}</div><button type="button" class="linkbtn addline" data-act="ab-add">+ Ajouter un mois</button></div>`;
}
function abLine(k,v){return`<div class="line av"><input type="month" class="abK" value="${esc(k||ym(today()))}" aria-label="Mois"><input class="abV" inputmode="decimal" placeholder="€" value="${v===undefined||v===""?"":String(v).replace(".",",")}" aria-label="Montant"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`}
const NUMERIC=new Set(["acompteDemande","duree","remisePct","remisePrixU","remisePrix","supplements","prixBase","prixCond","contenance","prix","quantite","prixTTC","remise","port","heures","avanceMontant","prixUnit","taux","frais","montant","prixAchat","seuil","stockDepart","coutDepart","jour","longueur","densite","poidsAnnonce","poidsReel"]);
let current=null;
function openChooser(){
  const sh=$("#sheet");
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><h2>Ajouter</h2><button class="linkbtn" data-act="close">Fermer</button></div></div>
  <div class="wrap"><div class="choices">
    <button class="choice" data-act="new" data-col="ventes"><b>Vente</b><span>Une perruque vendue ou une prestation.</span></button>
    <button class="choice" data-act="dv-new"><b>Devis</b><span>Un prix à faire accepter par une cliente.</span></button>
    <button class="choice" data-act="new" data-col="achats"><b>Achat</b><span>De la marchandise à revendre.</span></button>
    <button class="choice" data-act="new" data-col="depenses"><b>Dépense</b><span>Frais, matériel, packaging, pub…</span></button>
    <button class="choice" data-act="new" data-col="produits"><b>Produit</b><span>Nouvelle référence, code automatique.</span></button>
    <button class="choice" data-act="new" data-col="abonnements"><b>Abonnement</b><span>Prélèvement qui revient.</span></button>
    <button class="choice" data-act="new" data-col="financement"><b>Apport</b><span>Argent mis ou repris par un associé.</span></button>
    <button class="choice" data-act="new" data-col="mouvements"><b>Correction</b><span>Retour, perte, échantillon, inventaire.</span></button>
    <button class="choice" data-act="new" data-col="matieres"><b>Matière</b><span>Coloration, oxydant, colle… avec son prix.</span></button>
  </div></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";
}
function openForm(col,id,prefill){
  const d=id?{...(S[col].find(x=>x.id===id)||{})}:{...(prefill||{})};
  current={col,id:id||null,orig:d,del:false};
  const sh=$("#sheet");delete sh.dataset.dirty;const ro=!(db&&canWrite);
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">${id?"‹ Fermer":"Annuler"}</button><h2>${esc(FORMS[col].title)}${d.ref?` <span class="chip">${esc(d.ref)}</span>`:""}</h2>${ro?"":`<button class="linkbtn" data-act="save">Enregistrer</button>`}</div></div>
  <div class="wrap"><form class="f" id="form" novalidate>${FORMS[col].fields(d)}
  <p class="err" id="formErr" hidden></p>
  ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  ${id&&col==="produits"?`<button class="btn ghost" type="button" data-act="vis-open" data-id="${esc(id)}">Visuel pour les réseaux</button>`:""}
  ${id&&col==="ventes"?`<button class="btn ghost" type="button" data-act="facture" data-id="${esc(id)}">Voir la facture${d.numero?" "+esc(d.numero):""}</button>`:""}
  ${id&&col==="ventes"&&!ro&&livPossible(d)?`<button class="btn ghost" type="button" data-act="liv-add" data-id="${esc(id)}">Ajouter des frais de livraison</button><p class="note">Si la cliente avait choisi le retrait mais veut finalement être livrée : les frais s'ajoutent à la vente et un lien de paiement est créé.</p><div id="livBox"></div>`:""}
  ${id&&col==="ventes"&&!ro&&venteReste(d)>0?slAskHtml({...d,id})+`<button class="linkbtn" type="button" data-act="solde-link" data-id="${esc(id)}">Lien à partager (WhatsApp, SMS…)</button><div id="soldeBox"></div>`:""}
  ${id&&col==="ventes"&&d.origine==="site"?`<p class="note">Vente créée automatiquement par un paiement sur eugceo.fr${d.email?" · "+esc(d.email):""}${d.telephone?" · "+esc(d.telephone):""}.</p>`:""}
  ${id&&!ro&&!estPaye(col,d)&&(col!=="codes_promo"||!S.ventes.some(v=>v.codePromo===id||v.cagnotteCode===id))?`<button class="btn danger" type="button" data-act="del">Supprimer</button>`:""}
  ${id&&!ro&&estPaye(col,d)?`<p class="note">${col==="ventes"?"Achat payé : il ne peut plus être supprimé. S'il faut l'annuler, passez-le en « Annulée » ou « Remboursée ».":"Payé : ne peut plus être supprimé, il apparaît dans la banque."}</p>`:""}
  ${id&&col==="codes_promo"&&S.ventes.some(v=>v.codePromo===id||v.cagnotteCode===id)?`<p class="note">Ce code a déjà servi à des ventes : il ne peut pas être supprimé (sa cagnotte et l'historique en dépendent). Pour qu'il ne marche plus, mets « Code actif » sur Non.</p>`:""}
  ${id?`<p class="note" id="byline"></p>`:""}
  </form></div>`;
  if(col==="produits")setTimeout(rpMaj,0);
  {const fm=$("#form");if(fm)fm.classList.toggle("simple",col==="ventes"&&!id)}
  sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0;
  if(ro)sh.querySelectorAll("input,select,textarea").forEach(e=>e.disabled=true);
  livePreview();
  if(id&&d.par){const b=$("#byline");if(b)b.textContent+=" Saisi par "+String(d.par).split("@")[0]+"."}
}
function closeSheet(keepReturn){const _s=$("#sheet");if(_s)delete _s.dataset.dirty;if(!keepReturn&&S.returnTo&&current&&current.col==="produits"){const r=S.returnTo;S.returnTo=null;openForm(r.col,r.id,r.draft);return}$("#sheet").hidden=true;$("#sheet").innerHTML="";document.body.style.overflow="";current=null}
function formData(){
  const o={};$("#form").querySelectorAll("input[name],select[name],textarea[name]").forEach(e=>{if(e.type==="checkbox"){o[e.name]=e.checked;return}let v=e.value.trim();if(NUMERIC.has(e.name))v=v===""?"":n(v);o[e.name]=v});
  if(current&&current.col==="ventes"&&current.caisse&&!$("#psLines")){o.prestas=current.caisse.prestas||[];o.articles=current.caisse.articles||[];o._supField=0;o.supplements=r2(psSomme(o))}
  if(current&&current.col==="ventes"&&current.caisse)o.remisesDetail=current.caisse.remisesDetail||[];
  if(current&&current.col==="ventes"&&$("#psLines")){o.prestas=readPrestas();o.articles=$("#arLines")?readArticles():[];o._supField=n(o.supplements);o.supplements=r2(o._supField+psSomme(o))}
  if(current&&current.col==="ventes"&&$("#trLines")){const l=readLines();o.travaux=l.travaux;o.matieres=l.matieres;o.heures=r2(l.travaux.reduce((s,x)=>s+x.heures,0))}
  if(current&&current.col==="abonnements"&&$("#abLines")){const m={};document.querySelectorAll("#abLines .line").forEach(l=>{const k=l.querySelector(".abK").value,v=l.querySelector(".abV").value.trim();if(/^\d{4}-\d{2}$/.test(k)&&v!=="")m[k]=n(v)});o.montantsMois=m}
  if(current&&current.col==="ventes"&&$("#avLines")){const av=readAv();o.avanceDetail=av;if(av.length){o.avanceMontant=r2(av.reduce((t,x)=>t+x.montant,0));const el=$("#avanceMontant");if(el&&n(el.value)!==o.avanceMontant)el.value=String(o.avanceMontant).replace(".",",");if(o.avanceType==="Aucune"){o.avanceType="Acompte";const at=$("#avanceType");if(at)at.value="Acompte"}}}
  return o;
}
function livePreview(){
  if(!current)return;const c=current.col;const f=$("#form");if(!f)return;const d=formData();
  if(c==="ventes"){const pr=isPrestation(prod(d.produitId));const lb=f.querySelector('label[for="port"]');if(lb&&lb.dataset.pr!==String(pr)){lb.dataset.pr=String(pr);lb.textContent=pr?"Frais de déplacement (€)":"Frais de port (€)";const h=$("#portHint");if(h)h.innerHTML=pr?portHintDep():""}const xb=$("#expBox");if(xb)xb.hidden=pr}
  if(c==="produits"){
    {const pb=$("#prixBase");if(pb){const pr0={...d,id:current.id,type:n(d.prixAchat)===0?"Prestation":"Marchandise"};const want=isPrestation(pr0)||!d.modele||!n(d.prixAchat)?0:prixBaseConseille(pr0);
      if(want&&(pb.value===""||(current.autoBase!==undefined&&n(pb.value)===current.autoBase))){pb.value=String(want);d.prixBase=want}current.autoBase=want||undefined;
      const h=pb.closest(".field")&&pb.closest(".field").querySelector(".hint");if(h&&want){const ti=transportInfo(pr0),ai=achatInfo(pr0);const ftx=fourchetteTexte(catAchat(pr0),pr0.longueur,ai.v);const fmo=fourchetteMoy(pr0);const pq=prixPourquoi(pr0);if(pq){h.textContent=pq+" Tu peux le modifier."}else h.textContent=(ftx?ftx+"\n":"")+"Calculé automatiquement à partir du prix d'achat retenu ("+eur(coutBasePrix(pr0))+(coutBasePrix(pr0)>ai.v?", moyenne de la fourchette":ai.reel?", moyenne de tes achats":"")+"), du transport ("+"forfait : "+eur(ti.v)+")"+(prixGrille(pr0)>0?" — bundle : grille "+esc(pr0.typeBundle)+" ("+eur(n(S.reglages["grille"+(T_CODES[pr0.typeBundle]||"")]))+" à 20″, "+eur(n(S.reglages.grillePas))+" tous les 2″) : ":margeCibleDe(pr0)>0?", de la préparation et de l'emballage, avec "+Math.round(margeCibleDe(pr0)*100)+" % de marge : ":" et des caractéristiques : ")+eur(want)+". Tu peux le modifier. Dans une vente, ce prix s'affiche tout seul et les suppléments (coloration, coupe…) s'ajoutent."}}}
    {const ha=$("#prixAchat");const hh=ha&&ha.closest(".field")&&ha.closest(".field").querySelector(".hint");if(hh){const px={...d,id:current.id,type:"Marchandise"};const c0=catAchat(px);const F=c0&&n(px.longueur)?fourchetteDe(c0,px.longueur):null;const ai=achatInfo(px);
      if(F&&!F.vide){const mo=F.moy,mine=n(d.prixAchat)?ai.v:0;hh.textContent="Moyenne d'achat "+c0+" "+px.longueur+"″ : "+eur(mo)+" (fourchette "+eur(F.min)+" – "+eur(F.max)+")"+(mine?" · ton prix : "+eur(mine)+(ai.reel?" (moyenne de tes achats)":"")+" → le calcul prend "+eur(Math.max(mo,mine))+(mine>F.max?" · ⬆ au-dessus de la fourchette":mine<F.min?" · ⬇ bon prix":""):" · tape ton prix d'achat : le calcul prendra le plus haut des deux.")}
      else hh.textContent=c0&&n(px.longueur)?"Pas encore de moyenne pour ce type et cette longueur : le calcul prend ton prix d'achat. 0 pour une prestation.":"Remplis le type et la longueur pour voir la moyenne d'achat. 0 pour une prestation."}}
    const p={...d,type:n(d.prixAchat)===0?"Prestation":"Marchandise"};const code=codeFor(p,current.id,current.orig.code);
    const b0=baseCode(p);const ex=!current.id&&p.type==="Marchandise"&&b0?S.produits.find(x=>x.code===b0):null;
    if(ex){$("#pvProd").innerHTML=ex.statut==="Archivé"?`<span>Cette référence existe déjà (archivée) : <span class="code">${esc(ex.code)}</span>. En enregistrant, elle sera simplement réactivée.</span>`:`<span class="err">Ce produit existe déjà : <span class="code">${esc(ex.code)}</span>. Inutile de le recréer.</span>`;return}
    $("#pvProd").innerHTML=code?`<span>Code créé automatiquement${p.type==="Prestation"?" (prestation : prix d'achat à 0)":""}</span><span class="code">${esc(code)}</span><span>${esc(designation(p))}</span>`:`<span>Le code apparaît dès que le modèle est rempli.</span>`;
  }
  if(c==="ventes"){const p0=prod(d.produitId);const det=prixVenteDetail(p0,d);const el=$("#prixTTC");
    if(det&&el){if(el.value===""||(current.autoPrix!==undefined&&n(el.value)===current.autoPrix)){el.value=String(det.base).replace(".",",");d.prixTTC=det.base}current.autoPrix=det.base;
      const es=$("#supplements");if(es){if(es.value===""||(current.autoSup!==undefined&&n(es.value)===current.autoSup)){es.value=det.supTotal?String(det.supTotal).replace(".",","):"";d.supplements=r2(det.supTotal+psSomme(d))}current.autoSup=det.supTotal}
      const h=$("#supHint");if(h)h.textContent=supTexte(det.sup)||"Aucun supplément : coloration, coupe, matières… s'ajoutent ici tout seuls.";}}
  if(c==="ventes"&&n(d.remisePrixU)){const want=r2(n(d.remisePrixU)*Math.max(1,n(d.quantite)||1));if(want!==n(d.remisePrix)){remisePrixSet(d.remisePrixU);d.remisePrix=want;d.remise=n(($("#remise")||{}).value)}}
  if(c==="ventes")pvCode(d);
  if(c==="ventes"){
    const p=prod(d.produitId);const box=$("#pvVente");
    if(!p){box.innerHTML=psSomme(d)?`<span>${[...(d.articles||[]).map(x=>esc(artNom(x))+" "+eur((n(x.qte)||1)*n(x.prixU))),...(d.prestas||[]).map(x=>esc(x.nom||"?")+" "+eur(n(x.prix)))].join(" + ")}</span><span>Total à payer : <b class="num">${eur(venteTotal({...d,quantite:1,prixTTC:0}))}</b></span>`:`<span>Choisis le produit ou ajoute une prestation.</span>`;return}
    const pp=coutVente(p,d);const pc=prixConseille(p,pp,d.couleurSpe,d.niveau,d.collection);const qte=Math.max(1,n(d.quantite)||1);
    const net=n(d.prixTTC)?(venteBrut(d)-n(d.remise))/qte:0;const sq=stockQty(p);
    const tot=venteTotal(d);
    box.innerHTML=`<span>${esc(designation(p))}${sq===null?"":` · <b>${sq}</b> en stock`}</span>
      ${(()=>{const det=prixVenteDetail(p,d);if(!det)return`<span${pc.prix===null?" hidden":""}>${pc.label||"Prix conseillé"} <b class="num">${eur(pc.prix||0)}</b> <button type="button" class="linkbtn" data-act="use-price" data-v="${pc.prix}">Utiliser ce prix</button></span>`;
        const parts=[`base ${eur(det.base)}${det.q>1?" × "+det.q:""}`].concat(det.colMontant?[`collection ${d.collection} ${eur(det.colMontant)}`]:[]).concat(det.lignes.map(x=>`${x.nom.toLowerCase()} ${eur(x.montant)}`)).concat(det.mat?[`matières ${eur(det.mat)}`]:[]);
        return`<span>Prix : ${parts.join(" + ")} = <b class="num">${eur(det.total)}</b></span>`})()}
      ${n(d.remisePrix)?`<span>Dont remise sur le prix de base : <b class="num">${eur(d.remisePrix)}</b> (vendu ${eur(r2(n(d.prixTTC)-n(d.remisePrixU)))} au lieu de ${eur(d.prixTTC)}) <button type="button" class="linkbtn" data-act="rp-cancel">Annuler</button></span>`:""}
      <span>Prix plancher <b class="num">${eur(pp.plancher)}</b>${isPrestation(p)?" · coef. "+String(pc.coef).replace(".",","):" par pièce"}</span>
      <span>Prix de revient <b class="num">${eur(pp.revient)}</b> = pièce ${eur(pp.achat)} + travail ${fmtDuree(pp.heures)||"0"} ${eur(pp.mo)} + matières ${eur(pp.mat)} + packaging ${eur(pp.pack)}${pp.transport?" + transport "+eur(pp.transport):""}</span>
      ${net&&net>=pp.plancher?`<span>Marge sur cette vente : <b class="num">${eur(net*(1-n(S.reglages.fraisVente))-pp.revient)}</b> par pièce, après frais de vente</span>`:""}
      ${net&&net<pp.plancher?`<span class="chip bad" style="align-self:flex-start">Sous le prix plancher</span>`:""}
      <span>Total à payer : <b class="num">${eur(tot)}</b>${n(d.avanceMontant)&&d.avanceType!=="Aucune"?` · reste ${eur(Math.max(0,tot-n(d.avanceMontant)))}`:""}</span>`;
  }
  if(c==="matieres"){const u=d.uniteAchat||"unité";const f=u==="L"||u==="kg"?1000:1;const ct=(n(d.contenance)||1)*f;const pu=n(d.prixCond)/ct;const base=u==="L"?"ml":u==="kg"?"g":u;
    $("#pvMat").innerHTML=n(d.prixCond)?`<span>Soit <b>${prixU(pu)}</b> par ${esc(base)}</span>${base!=="unité"?`<span>Exemple : 100 ${esc(base)} = ${eur(pu*100)}</span>`:`<span>Exemple : un demi = ${eur(pu*0.5)}</span>`}`:`<span>Indique le prix payé et la contenance.</span>`}
  if(c==="depenses"){const nt=$("#immoNote");if(nt){const m=n(d.montant),y=n(d.duree)||3;nt.textContent=d.immo?(m?`Charge d'environ ${eur(r2(m/y))} par an pendant ${y} an${y>1?"s":""}, au prorata la première année.`:""):m>500?"Plus de 500 € : s'il s'agit d'un bien que la société garde plusieurs années, cochez « Amortir ».":"";const fd=$("#duree");if(fd)fd.closest(".field").hidden=!d.immo}}
  if(c==="achats"){
    const tot=achatTotal(d);const q=n(d.quantite);
    const pa=prod(d.produitId);const ft=pa?fourchetteTexte(catAchat(pa),pa.longueur,prixAchatEur(d)):"";
    $("#pvAchat").innerHTML=`<span>Coût total <b class="num">${eur(tot)}</b>${q?` · ${eur(tot/q)} par pièce`:""}</span>${ft?`<span>${esc(ft)}</span>`:""}`;
  }
}
function validate(col,d){
  const e=[];
  if(col==="ventes"){const PS=Array.isArray(d.prestas)?d.prestas:[];if(!d.client)e.push("le nom de la cliente");if(!d.produitId&&!PS.length&&!(d.articles||[]).length)e.push("le produit ou une prestation");if((d.articles||[]).some(x=>!(n(x.prixU)>0)))e.push("le prix de chaque autre article");if(d.produitId&&!n(d.prixTTC))e.push("le prix");if(PS.some(x=>!x.nom))e.push("le nom de chaque prestation");if(PS.some(x=>!(x.prix>0)))e.push("le prix de chaque prestation");if(d.avanceType!=="Aucune"&&!n(d.avanceMontant))e.push("le montant de l'avance");
    const ck=checkCode(d);if(ck.err)return ck.err}
  if(col==="achats"){if(!d.produitId)e.push("le produit");if(!n(d.quantite))e.push("la quantité");if(!n(d.prixUnit))e.push("le prix unitaire");if(d.devise!=="EUR"&&!n(d.taux))e.push("le taux de change")}
  if(col==="depenses"){if(d.categorie===IMMO_CAT)d.immo=true;if(d.immo){d.categorie=IMMO_CAT;d.duree=n(d.duree)||3}if(!d.fournisseur)e.push("le fournisseur");if(!d.categorie)e.push("la catégorie");if(!n(d.montant))e.push("le montant")}
  if(col==="produits"){if(!d.modele)e.push("le modèle")}
  if(col==="financement"){if(!n(d.montant))e.push("le montant")}
  if(col==="mouvements"){if(!d.produitId)e.push("le produit");if(!n(d.quantite))e.push("la quantité")}
  if(col==="codes_promo"){if(!current.id){if(!normCode(d.code)&&d.cliente)d.code=codeAuto(d.cliente);const c=normCode(d.code);if(c.length<3)return"Le code doit faire au moins 3 lettres ou chiffres.";if((S.codes||[]).some(x=>x.id===c))return"Le code "+c+" existe déjà."}if(!d.cliente)e.push("le nom");if(!d.email&&!telSimple(d.telephone))e.push("son e-mail ou son téléphone")}
  if(col==="matieres"){if(!d.nom)e.push("le nom");if(!n(d.prixCond))e.push("le prix payé")}
  if(col==="abonnements"){if(!d.fournisseur)e.push("le fournisseur");if(!n(d.montant))e.push("le montant");if(!d.debut)e.push("la date de début")}
  if(d.date===""&&"date"in d)e.push("la date");
  return e.length?"Il manque "+e.join(", ")+".":"";
}
async function save(){
  if(!current||!db)return;const {col,id,orig}=current;const d=formData();
  const err=validate(col,d)||(col==="ventes"&&!id&&!current.apres&&$("#payBox")&&!current.payChoix?"Choisissez comment la cliente paie (ou « Pas encore payée »).":"");const eb=$("#formErr");
  if(err&&!validate(col,d)){const h=$("#payHint");if(h){h.textContent="À choisir avant d'enregistrer.";h.classList.add("err")}const pb=$("#payBox");if(pb)pb.scrollIntoView({block:"center",behavior:"smooth"})}
  if(err){eb.textContent=err;eb.hidden=false;return}
  if(col==="produits"){d.type=n(d.prixAchat)===0?"Prestation":"Marchandise";if(n(d.densite)>=10)d.densite=n(d.densite)/100;
    const base=baseCode(d);const same=S.produits.filter(x=>x.id!==id&&(x.code===base||(x.code||"").startsWith(base+"-")&&/^\d+$/.test(x.code.slice(base.length+1))));
    if(!id&&d.type==="Marchandise"&&same.length){const ex=same[0];
      if(ex.statut==="Archivé"){try{await db.collection("produits").doc(ex.id).update({statut:"Actif",modifieLe:new Date().toISOString()});toast("Cette référence existait (archivée) : elle est réactivée");afterProduct(ex.id)}catch(e){eb.textContent=dbErr(e);eb.hidden=false}return}
      eb.textContent="Ce produit existe déjà : "+ex.code+". Choisis-le dans la liste au lieu de le recréer.";eb.hidden=false;return}
    d.code=codeFor(d,id,orig.code);const st=readSiteFields();if(st){if(st.prix===""&&n(d.prixBase)>0)st.prix=n(d.prixBase);d.site=st}}
  if(col==="ventes"){const p=prod(d.produitId);/* facture déjà numérotée, même article : on garde le nom écrit dessus, même si la fiche produit a été renommée depuis */
    const fige=orig.numero&&orig.produitId===d.produitId&&orig.designation;d.designation=fige?orig.designation:p?designation(p):"";if(d.statut!=="Payée")d.dateEncaissement="";
    if(!d.produitId){d.quantite=1;d.prixTTC=0;d.designation=[...(d.articles||[]).map(artNom),...(d.prestas||[]).map(x=>x.nom)].filter(Boolean).join(" + ")}
    let cv=coutVente(p,d);
    if(/^lot/.test(d.produitId||"")){const L0=d.produitId===orig.produitId&&Array.isArray(orig.lotItems)?{nom:orig.designation,items:orig.lotItems}:lotDeVente(d);
      if(!L0){const eb=$("#formErr");eb.textContent="Ce lot n'existe plus ou un de ses bundles est introuvable : choisis-le à nouveau.";eb.hidden=false;return}
      d.designation=L0.nom;d.lotItems=L0.items;let rv=0,pl=0;for(const it of L0.items){const pi=prod(it.produitId);const c=pi&&coutVente(pi,{...d,produitId:pi.id,quantite:1,heures:0,travaux:[],matieres:[],packaging:"Aucun"});if(c){rv+=c.revient*it.qte;pl+=c.plancher*it.qte}}
      rv+=d.packaging==="Bundle"?n(S.reglages.packBundle):0;cv={revient:r2(rv),plancher:Math.round(pl)}}else d.lotItems=null;
    if(cv){d.revient=cv.revient;d.plancher=cv.plancher}if(!orig.numero||(estTest(d.client)&&!/^TEST-/.test(orig.numero)))d.numero=estTest(d.client)?"TEST-"+Date.now().toString(36).toUpperCase():nextFacture(d.date);
    {const det=p?prixVenteDetail(p,d):null;const sp=d._supField!==undefined?n(d._supField):n(d.supplements);d.supDetail=(sp>0?(det&&Math.abs(det.supTotal-sp)<0.01?det.sup:[{nom:"Suppléments",montant:sp}]):[]).concat((d.articles||[]).map((x,k)=>{const q=n(x.qte)||1;const pa=prod(x.produitId);const o=(orig.numero&&orig.supDetail||[]).find(y=>y.cible==="a:"+k&&((orig.articles||[])[k]||{}).produitId===x.produitId);return{nom:o?o.nom:artNom(x),qte:q,pu:n(x.prixU),montant:r2(q*n(x.prixU)),code:pa?pa.code:"",cible:"a:"+k,presta:true,article:true}})).concat((d.prestas||[]).map((x,k)=>({nom:x.nom,montant:x.prix,cible:"ps:"+k,presta:true})));delete d._supField}
    if(d.etape==="Expédiée"&&orig.etape!=="Expédiée"&&!d.expedieLe)d.expedieLe=today();
    if(["Livrée","Retirée en main propre"].includes(d.etape)&&!orig.livreLe)d.livreLe=today();
    d.codePromo=normCode(d.codePromo);
    if(d.codePromo){const c=(S.codes||[]).find(x=>x.id===d.codePromo);const T=tauxAmb(c);const keep=orig.codePromo===d.codePromo;d.parrainPct=keep&&orig.parrainPct!=null?orig.parrainPct:T.pf;d.parrainGainPct=keep&&orig.parrainGainPct!=null?orig.parrainGainPct:T.pg}else{d.parrainPct="";d.parrainGainPct=""}
    if(d.cagnotteCode){const amb=(S.codes||[]).find(x=>x.id===d.cagnotteCode);const st=amb?etatAmb(amb,id):{solde:0};d.cagnotteMontant=Math.min(n(d.remise),st.solde);d.cagnotteLe=d.cagnotteLe||d.date}else{d.cagnotteMontant="";d.cagnotteLe=""}}
  if(col==="codes_promo"){d.actif=d.actif!=="Non";if(!id){d.code=normCode(d.code);d.creeLe=new Date().toISOString()}}
  if(col==="produits"){const pp=plancherSite({...orig,...d});if(pp!=="")d.plancherSite=pp}
  if(col==="matieres"){const u=d.uniteAchat||"unité";const f=u==="L"||u==="kg"?1000:1;d.contAchat=n(d.contenance)||1;d.contenance=d.contAchat*f;d.unite=u==="L"?"ml":u==="kg"?"g":u;d.prix=Math.round(n(d.prixCond)/d.contenance*10000)/10000}
  if(col==="achats"&&!orig.ref)d.ref=nextRef("achats","A-",5);
  if((col==="achats"||col==="depenses")&&d.datePaiement)d.echeance=d.echeance||"";
  if(col==="achats"){const pa=prod(d.produitId);if(pa&&pa.statut==="Archivé"){try{await db.collection("produits").doc(pa.id).update({statut:"Actif",modifieLe:new Date().toISOString()})}catch(_){}}}
  if(col==="depenses"&&!orig.ref)d.ref=nextRef("depenses","D-",5);
  const demId=current.demId,devisId=current.devisId,rdvId=current.rdvId;const body={...orig,...d};delete body.id;
  body.excel=orig.excel==="ok"?"modifié":(orig.excel||"nouveau");
  body.modifieLe=new Date().toISOString();if(!orig.id){body.creeLe=body.modifieLe;if(myId)body.par=myId}
  const btns=document.querySelectorAll('[data-act="save"],#form .btn[type="submit"]');btns.forEach(b=>b.disabled=true);
  try{
    if(col==="ventes"&&id&&orig&&orig.statut==="Payée"&&orig.numero){const avant={...orig};delete avant.versions;delete avant.id;delete avant.anciennes;delete avant.avoirs;body.versions=[...(Array.isArray(orig.versions)?orig.versions:[]),{le:new Date().toISOString(),par:myId||"",avant}].slice(-20);
      /* la facture payée a changé : un avoir annule l'ancienne, une nouvelle facture prend un nouveau numéro ; l'ancienne reste consultable */
      if(factChange(orig,body)){const t0=today();const T=estTest(body.client);const av=T?"TEST-AV-"+Date.now().toString(36).toUpperCase():nextAvoir(t0);const m0=venteTotal(orig);
        body.avoirs=[...(Array.isArray(orig.avoirs)?orig.avoirs:[]),{numero:av,date:t0,facture:orig.numero,montant:m0}];
        body.anciennes=[...(Array.isArray(orig.anciennes)?orig.anciennes:[]),{numero:orig.numero,date:orig.dateFacture||orig.date,avoir:av,avoirDate:t0,montant:m0,avant}];
        body.numero=T?"TEST-"+(Date.now()+1).toString(36).toUpperCase():nextFacture(t0);body.dateFacture=t0;body.factureEnvoyeeLe="";body.factureEnvoyeeA="";
        setTimeout(()=>toast("Facture "+orig.numero+" annulée par l'avoir "+av+" · nouvelle facture "+body.numero,9000),300)}}
    const ref=id?db.collection(col).doc(id):col==="codes_promo"?db.collection(col).doc(d.code):db.collection(col).doc();
    await ref.set(body);
    if(demId){try{await db.collection("demandes").doc(demId).update({statut:"Traitée",traiteLe:new Date().toISOString()})}catch(_){}}
    if(rdvId){try{const r=rdvListe().find(x=>x.id===rdvId);await db.collection("demandes").doc(rdvId).update({venteId:ref.id,...(r&&rdvPasse(r)&&r.honore==null?{honore:true,honoreLe:new Date().toISOString()}:{})})}catch(_){}}
    if(devisId){try{await db.collection("devis").doc(devisId).update({venteId:ref.id})}catch(_){}}
    if(col==="ventes"&&!id&&current&&current.caisse){caisseVider();if(S.page==="vendre"){S.page=null;S.tab="ventes"}}
    if(col==="ventes"&&!id&&current&&current.apres){const m=current.apres;setTimeout(()=>venteApres(ref.id,m),500)}
    if(col==="ventes"&&body.etape==="Expédiée"&&!orig.mailExpeditionLe&&body.email&&body.numeroSuivi){
      try{await mailExpedition(body);await db.collection("ventes").doc(ref.id).update({mailExpeditionLe:new Date().toISOString()});setTimeout(()=>toast("E-mail de suivi envoyé à "+body.email,5000),300)}
      catch(e){setTimeout(()=>toast("Expédition enregistrée, mais l'e-mail n'est pas parti ("+String(e&&(e.code||e.message)||e).slice(0,50)+")"),300)}}
    if(["depenses","achats","financement"].includes(col)&&body.justificatif&&body.justificatif!==orig.justificatif)setTimeout(()=>bqPousserPour(col,ref.id),600);
    if(col==="produits"&&S.returnTo){toast("Produit créé : "+body.code);afterProduct(ref.id,body);return}
    if(["ventes","achats","depenses","produits","financement","abonnements","matieres","mouvements"].includes(col)&&Array.isArray(S[col])){
      const pA=col==="achats"?prod(body.produitId):null;const avant=pA&&!isPrestation(pA)?{...coutPiece(pA),deja:S.achats.some(x=>x.produitId===pA.id&&x.id!==ref.id&&n(x.quantite)>0)}:null;
      const rec={id:ref.id,...body};const i=S[col].findIndex(x=>x.id===ref.id);if(i>=0)S[col][i]=rec;else S[col].push(rec);
      if(avant){achatCarte(pA,body,avant);render();toast(orig.id?"Modifié":"Enregistré");return}
      const y=$("#sheet").scrollTop;openForm(col,ref.id);$("#sheet").scrollTop=y;toast(orig.id?"Modifié":"Enregistré");render();
    }else{closeSheet(true);toast(orig.id?"Modifié":"Enregistré")}
  }catch(e){btns.forEach(b=>b.disabled=false);eb.textContent=dbErr(e);eb.hidden=false;if(e&&e.code==="invalid_argument"){canWrite=false;render()}}
}
function afterProduct(pid,body){
  if(body&&!S.produits.some(x=>x.id===pid))S.produits.push({id:pid,...body});
  if(S.returnTo){const r=S.returnTo;S.returnTo=null;openForm(r.col,r.id,{...r.draft,produitId:pid,prixUnit:r.draft.prixUnit||(body&&body.prixAchat)||""})}else closeSheet(true);
}
/* un achat payé (vente encaissée, achat ou dépense réglé) ne se supprime pas */
/* vente d'essai : cliente dont le nom commence par [test] ; hors chiffres, numéros TEST-…, supprimable */
function estPaye(col,d){if(!d||(col==="ventes"&&estTest(d.client)))return false;if(col==="ventes")return d.statut==="Payée"||d.statut==="Remboursée"||encaissements(d).length>0;if(col==="achats"||col==="depenses")return!!d.datePaiement;return false}
async function del(btn){
  if(!current||!db)return;if(current.orig&&estPaye(current.col,current.orig)){toast("Payé : ne peut pas être supprimé");return}
  if(!btn.classList.contains("armed")){btn.classList.add("armed");btn.textContent="Confirmer la suppression";return}
  const {col,id,orig}=current;
  try{
    if(orig.excel==="ok"||orig.excel==="modifié")await db.collection("suppressions").add({collection:col,ref:orig.ref||"",resume:(orig.code||orig.client||orig.fournisseur||orig.description||""),date:new Date().toISOString(),par:myId||""});
    await db.collection(col).doc(id).delete();closeSheet();toast("Supprimé");
  }catch(e){const eb=$("#formErr");eb.textContent=dbErr(e);eb.hidden=false}
}
function dbErr(e){const c=e&&e.code;
  if(c==="invalid_argument")return"Enregistrement refusé : ton accès ne permet pas de modifier. Demande le niveau « Éditeur ».";
  if(c==="quota_exceeded")return"La base est pleine. Préviens Danerik.";
  if(c==="unavailable"||c==="resource_exhausted")return"Connexion instable. Réessaie dans un instant.";
  return"Impossible d'enregistrer pour le moment. Réessaie.";}
async function pointer(btn){
  if(!db||!canWrite)return;const a=S.abonnements.find(x=>x.id===btn.dataset.id);if(!a)return;
  const k=btn.dataset.k;const mois=new Set(a.mois||[]);mois.has(k)?mois.delete(k):mois.add(k);
  btn.disabled=true;
  try{await db.collection("abonnements").doc(a.id).update({mois:[...mois].sort(),excel:a.excel==="ok"?"modifié":(a.excel||"nouveau"),modifieLe:new Date().toISOString()})}catch(e){toast(dbErr(e))}
  btn.disabled=false;
}
function openReglages(){
  const R=S.reglages;const ro=!(db&&canWrite);
  current={col:"reglages"};
  const sh=$("#sheet");
  const row=(id,l,h)=>F(id,l,money(id,["fraisVente","margeMin","margeMinBundle","margeCible","margeCibleDemi","margeCibleBundle"].includes(id)?r2(n(R[id])*100):R[id]),h);
  sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Annuler</button><h2>Réglages des prix</h2></div></div>
  <div class="wrap"><form class="f" id="form" novalidate>
   <p class="note" style="margin:0">L'essentiel est en haut. Le reste est rangé : touchez un titre pour l'ouvrir.</p>
   <fieldset><legend>L'essentiel</legend>
    <div class="two">${row("multPrix","Prix de base = prix d'achat ×","2 = le double du prix d'achat, jamais sous le plancher.")}${row("arrondi","Arrondi du prix (€)","5 = aux 5 € les plus proches. 0 = à l'euro.")}</div>
    <div class="two">${row("fraisVente","Frais de vente (% du prix)")}${row("margeMin","Marge minimale perruques (%)","Sous ce prix, l'app vous prévient.")}</div></fieldset>
   <details class="more"><summary>Tarifs de pose et remise en forme</summary><div>
    <div class="three">${row("pose_simple","Pose simple (€)")}${row("pose_layers","Pose avec Layers (€)")}${row("pose_tissage","Pose de tissage (€)")}</div>
    <div class="two">${row("remisePrix","Remise en forme (€)")}${row("remiseH","Temps compris (h)")}</div>
    <p class="note">Prix fixes, proposés tout seuls dans une vente : vous pouvez toujours en mettre un autre.</p></div></details>
   <details class="more"><summary>Suppléments : coloration, coupe…</summary><div>
    <table class="vt fl sup3"><thead><tr><th>Travail</th><th>Perruque (€)</th><th>Par bundle (€)</th></tr></thead><tbody>${SUPS.map(([k,l])=>`<tr><td>${esc(l)}</td><td>${money("sup_"+k+"_p",R["sup_"+k+"_p"]).replace("<input",`<input aria-label="${esc(l)} perruque"`)}</td><td>${money("sup_"+k+"_b",R["sup_"+k+"_b"]).replace("<input",`<input aria-label="${esc(l)} par bundle"`)}</td></tr>`).join("")}</tbody></table>
    ${row("coefMatieres","Matières : coût ×","Teinture, oxydant… comptés à leur coût multiplié par ce nombre.")}</div></details>
   <details class="more"><summary>Bundles : grille et plancher</summary><div>
    <div class="three">${row("grilleSD","Simple (SD) 20″ (€)")}${row("grilleDD","Doublé (DD) 20″ (€)")}${row("grilleSDD","Super doublé (SDD) 20″ (€)")}</div>
    <div class="two">${row("grillePas","Écart tous les 2″ (€)")}${row("margeMinBundle","Marge minimale bundles (%)")}</div>
    <div class="three">${row("coefBaseBundle","Coefficient de base")}${row("packBundle","Emballage bundle (€)")}${row("transportBundle","Transport + import (€)")}</div>
    <p class="note">Prix d'un bundle de 20″ selon son type, puis le même écart tous les 2″. Prix vide = calculé au coefficient. Jamais sous le plancher. Comme pour les perruques, la grille ne sert que si le bundle n'a pas de prix d'achat.</p></div></details>
   <details class="more"><summary>Coûts : temps, transport, emballage</summary><div>
    <div class="two">${row("tauxH","Taux horaire création (€/h)")}${row("tauxPrest","Taux horaire prestation (€/h)")}</div>
    <div class="two">${row("transport","Transport + import par pièce (€)","Fret, douane, TVA import.")}${row("tempsDefaut","Temps par défaut (h)")}</div>
    <div class="three">${row("packStandard","Pack Standard (€)")}${row("packPremium","Pack Premium (€)")}${row("packSignature","Pack Signature (€)")}</div></div></details>
   <details class="more"><summary>Boutique en ligne</summary><div>
    <div class="three">${row("livraisonFR","Livraison métropole (€)")}${row("livraisonDOM","Livraison outre-mer (€)")}${row("acomptePct","Acompte sur commande (%)")}</div>
    <p class="note">Pour les paiements sur eugceo.fr. Gardez les CGV cohérentes si vous les changez.</p></div></details>
   <details class="more"><summary>Remise automatique sur les bundles et ambassadrices</summary><div>
    <p class="note">Les lots et les réductions se gèrent dans Stock › Promotions. Ici : la remise qui s'applique toute seule dès un certain nombre de bundles.</p>
    <div class="two">${row("lotBundleTaille","Dès combien de bundles")}${row("lotBundleRemise","Remise par lot (€)","0 = pas de remise.")}</div>
    ${row("lotBundlePct","Ou remise en % sur tous les bundles","Pendant les dates ci-dessous, elle remplace la remise en €. 0 = aucune.")}
    <div class="three">${F("lotPctNom","Nom",inp("lotPctNom",R.lotPctNom||"",'placeholder="ex. Black Friday"'))}${F("lotPctDebut","Du",dateI("lotPctDebut",R.lotPctDebut||""))}${F("lotPctFin","Au (inclus)",dateI("lotPctFin",R.lotPctFin||""))}</div>
    <div class="three">${row("parrainPct","Ambassadrices : remise et gain (%)")}${row("parrainMin","Achat minimum (€)")}${row("parrainDelai","Délai avant gain (jours)")}</div></div></details>
   <details class="more"><summary>Calcul de secours (coefficients)</summary><div>
    <p class="note">Sert seulement pour un article sans prix d'achat, ou si « prix d'achat × » est à 0.</p>
    <div class="two">${row("coefBase","Coefficient de base")}${row("multMin","Minimum = prix d'achat ×")}</div>
    <div class="three">${row("margeCible","Marge perruques (%)")}${row("margeCibleDemi","Demi-têtes et ponytails (%)")}${row("margeCibleBundle","Bundles (%)")}</div>
    <p class="note">Prix conseillé = prix de revient × coefficient ÷ (1 − frais de vente), arrondi.<br>Prix plancher = (prix d'achat + temps × taux + emballage + transport) × (1 + marge) ÷ (1 − frais de vente).</p></div></details>
   <p class="err" id="formErr" hidden></p>
   ${ro?"":`<button class="btn" type="submit">Enregistrer</button>`}
  </form></div>`;
  sh.hidden=false;document.body.style.overflow="hidden";
  if(ro)sh.querySelectorAll("input").forEach(e=>e.disabled=true);
}
async function saveReglages(){
  const o={};$("#form").querySelectorAll("input[name]").forEach(e=>{o[e.name]=["lotPctNom","lotPctDebut","lotPctFin"].includes(e.name)?e.value.trim():n(e.value)});
  o.fraisVente=o.fraisVente/100;o.margeMin=o.margeMin/100;["margeMinBundle","margeCible","margeCibleDemi","margeCibleBundle"].forEach(k=>{if(k in o)o[k]=o[k]/100});
  if(o.fraisVente>=1){const eb=$("#formErr");eb.textContent="Les frais de vente doivent être sous 100 %.";eb.hidden=false;return}
  try{await db.doc("reglages/prix").set({...S.reglages,...o,excel:"modifié",modifieLe:new Date().toISOString()});closeSheet();toast("Réglages enregistrés")}
  catch(e){const eb=$("#formErr");eb.textContent=dbErr(e);eb.hidden=false}
}
async function uploadFile(file){
  if(!assets||!file)return;file=await scanImage(file);const box=$("#attBox");if(!file||!box)return;
  if(current&&current.col==="depenses"&&!current.id){if(scanImage.last)ocrPrefill(scanImage.last);else if(/pdf/i.test(file.type||"")||/\.pdf$/i.test(file.name||""))pdfLire(file)}
  box.innerHTML=`<span class="hint">Envoi en cours…</span>`;
  let type=file.type;if(!type&&/\.pdf$/i.test(file.name))type="application/pdf";
  try{const r=await assets.upload(file,type?{type}:undefined);$("#justificatif").value=r.id;box.innerHTML=attView(r.id)}
  catch(e){const c=e&&e.code;box.innerHTML=`<span class="err">${c==="unsupported_type"?"Format refusé : envoie une photo (JPEG, PNG) ou un PDF.":c==="too_large"?"Fichier trop lourd (20 Mo maximum).":"L'envoi a échoué. Réessaie."}</span>`;$("#justificatif").value=current&&current.orig.justificatif||""}
}

/* ---------- événements ---------- */
{const hq=document.getElementById("hq"),hr=document.getElementById("hres");
  hq.addEventListener("input",()=>{const q=hq.value.trim();if(q.length<2){hr.hidden=true;return}hr.innerHTML=gsearchHtml(q);hr.hidden=false});
  hq.addEventListener("keydown",e=>{if(e.key==="Escape"){hq.value="";hr.hidden=true}});
  document.addEventListener("click",e=>{if(!e.target.closest(".hs"))hr.hidden=true});
  document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("tr[data-act]"))e.target.click()})}
document.addEventListener("input",e=>{if(e.target.id==="dvRefusLibre"){const d=S.devis.find(x=>x.id===S.dvRefus);if(d)$("#dvRefusTxt").value=dvRefusTexte(d,"autre",e.target.value);return}
  if(e.target.id==="dv_acompte"){dvPreview()}
  if(e.target.id==="bqq"){S.bqq=e.target.value;const p0=e.target.selectionStart;render();const x=$("#bqq");if(x){x.focus();x.setSelectionRange(p0,p0)}}});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&t.dataset.sel){S[t.dataset.sel]=t.value;S.vSel=null;render()}});
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act],button[data-tab]");if(!b)return;
  const a=b.dataset.act;
  if(b.dataset.nm)closeSheet(true);
  if(!a&&b.dataset.tab){S.tab=b.dataset.tab;S.page=null;S.q="";window.scrollTo(0,0);render();return}
  if(a==="vis-open"){closeSheet(true);VIS.gal=null;S.page="visuel";S.pageId=b.dataset.id;$("#view").dataset.page="";window.scrollTo(0,0);render();return}
  if(a==="lots-edit"){S.tab="stock";S.page=null;S.stockFilter="lots";window.scrollTo(0,0);render();return}
  if(b.closest("#hres")){$("#hres").hidden=true;$("#hq").value=""}
  if(a==="suivi-ext")return;
  if(a==="compta-dl"){exportCompta(b);return}
  if(a==="sauvegarde-mail"){sauvegardeMail(b);return}
  if(a==="push-on"){pushOn(b);return}
  if(a==="push-off"){pushOff();return}
  if(a==="push-test"){navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(s=>sb.functions.invoke("notifier",{body:{action:"test",endpoint:s?s.endpoint:""}})).then(r=>toast(r.data&&r.data.ko&&!r.data.ok?"La notification n'est pas partie":"Notification envoyée")).catch(()=>toast("Échec de l'envoi"));return}
  if(a==="notif-lu"){const L2=(S.demandes||[]).filter(d=>NOTIF_T.includes(d.type)&&(d.statut||"Nouvelle")==="Nouvelle");Promise.all(L2.map(d=>db.collection("demandes").doc(d.id).update({statut:"Traitée",traiteLe:new Date().toISOString()}))).then(()=>toast("Notifications marquées comme lues")).catch(e=>toast(dbErr(e)));return}
  if(a==="scan-dep"){cvLoad().catch(()=>{});ocrWorker();const i=$("#attFile");if(i)i.click();return}
  if(a==="plus-open"){openChooser();return}
  if(a==="page"&&BUREAU()&&b.closest(".bl")&&["devisv","expedition","client"].includes(b.dataset.p)){S.sel=b.dataset.id;S.selP=b.dataset.p;render();return}
  if(a==="bq-sync"){bqSync(b);return}
  if(a==="bq-push"){b.disabled=true;b.textContent="Envoi…";(async()=>{let k0=0;for(const t of (S.banque||[]))if(bqAEnvoyer(t).length)k0+=await bqPousser(t,true);render();toast(k0?k0+" justificatif"+(k0>1?"s":"")+" envoyé"+(k0>1?"s":"")+" à Qonto (visibles dans Qonto d'ici quelques minutes)":"Aucun justificatif n'a pu être envoyé.",6000)})();return}
  if(a==="bq-sel"){S.bqSel=b.dataset.id;if(!BUREAU()){const t=S.banque.find(x=>x.id===b.dataset.id);if(t){const sh=$("#sheet");current=null;sh.innerHTML=`<div class="sheet-head"><div class="wrap"><h2>Opération</h2><button class="xbtn" data-act="close" aria-label="Fermer">✕</button></div></div><div class="wrap fiche">${bqDetail(t)}</div>`;sh.hidden=false;document.body.style.overflow="hidden"}return}render();return}
  if(a==="bq-link"){const t=S.banque.find(x=>x.id===b.dataset.id);if(t){const c=bqCandidats(t)[+b.dataset.i];if(c&&c.col==="stripe"){bqLierStripe(t,c).then(()=>{render();toast("Virement Stripe associé · frais "+eur(c.frais)+" enregistrés en dépense",5000)}).catch(e=>{console.error(e);toast("Enregistrement refusé. Réessayez.")});if(!BUREAU())closeSheet(true);return}if(c){setTimeout(()=>bqPousser(t,false),800);bqMaj(t,{lien:c.col==="multi"?{col:"multi",items:c.items,label:c.label,le:new Date().toISOString()}:{col:c.col,id:c.id,part:c.part||"",label:c.label,le:new Date().toISOString()}},"Associé");if(!BUREAU())closeSheet(true)}}return}
  if(a==="bq-un"){const t=S.banque.find(x=>x.id===b.dataset.id);if(t)bqMaj(t,{lien:null,ignore:""},"Dissocié");return}
  if(a==="bq-ign"){const t=S.banque.find(x=>x.id===b.dataset.id);if(t)bqMaj(t,{ignore:b.dataset.r},"Noté");return}
  if(a==="bq-open"){const t=S.banque.find(x=>x.id===b.dataset.id);let li=t&&bqLien(t);if(li&&li.col==="multi")li=(li.items||[])[0];if(li){closeSheet(true);if(li.col==="ventes")vFiche(li.id);else if(li.col!=="financement")openForm(li.col,li.id)}return}
  if(a==="bq-ret"){const t=S.banque.find(x=>x.id===b.dataset.id);if(t){(async()=>{try{const r=await db.collection("financement").add({nature:"Retrait d'espèces pour la caisse",montant:Math.abs(n(t.montant)),date:t.date,description:"Retrait au distributeur ("+t.libelle+")",compte:"Banque",creeLe:new Date().toISOString(),excel:"nouveau",...(myId?{par:myId}:{})});const id=r.id||(r.path||"").split("/").pop();await bqMaj(t,{lien:{col:"financement",id,label:"Retrait pour la caisse · "+eur(Math.abs(n(t.montant))),le:new Date().toISOString()}},"Retrait enregistré : "+eur(Math.abs(n(t.montant)))+" passent dans la caisse");if(!BUREAU())closeSheet(true)}catch(e){console.error(e);toast("Enregistrement refusé. Réessayez.")}})()}return}
  if(a==="bq-dep"){const t=S.banque.find(x=>x.id===b.dataset.id);if(t){closeSheet(true);S.bqPending=t.id;openForm("depenses",null,{date:t.date,datePaiement:t.date,montant:Math.abs(n(t.montant)),fournisseur:t.libelle,moyen:t.type==="card"?"Carte bancaire":"Virement"})}return}
  if(a==="bq-auto"){bqAuto(false);return}
  if(a==="bq-pasbesoin"){const t=(S.banque||[]).find(x=>x.id===b.dataset.id);if(t)bqMaj(t,{sansJustif:b.dataset.v!=="0"},b.dataset.v!=="0"?"Marqué : pas besoin de justificatif":"Justificatif de nouveau demandé");return}
  if(a==="vfiche"){vFiche(b.dataset.id);return}
  if(a==="pay-choix"){if(!current||current.col!=="ventes")return;const v=b.dataset.v;current.payChoix=v;
    document.querySelectorAll('[data-act="pay-choix"]').forEach(x=>{const on=x===b;x.classList.toggle("ink",on);x.setAttribute("aria-pressed",on)});
    const st=$("#statut"),pm=$("#paiement"),de=$("#dateEncaissement");
    if(v==="Pas encore payée"){if(st)st.value="En attente de paiement";if(de)de.value=""}else{if(st)st.value="Payée";if(pm)pm.value=v;if(de&&!de.value)de.value=today()}
    const h=$("#payHint");if(h){h.textContent=v==="Pas encore payée"?"La vente restera « à encaisser ».":"Payée aujourd'hui, "+v.toLowerCase()+".";h.classList.remove("err")}return}
  if(a==="vente-go"){if(!current||current.col!=="ventes")return;const m=b.dataset.m;const st=$("#statut");if(st)st.value="En attente de paiement";const de=$("#dateEncaissement");if(de)de.value="";
    if(m!=="tap"&&m!=="mail"){const t=($("#telephone")||{}).value||"";if(!t.trim()){const det=$("#telephone")&&$("#telephone").closest("details");if(det)det.open=true;toast("Ajoutez le téléphone de la cliente");$("#telephone")&&$("#telephone").focus();return}}
    if(m==="mail"){const e=($("#email")||{}).value||"";if(!e.trim()){const det=$("#email")&&$("#email").closest("details");if(det)det.open=true;toast("Ajoutez l'e-mail de la cliente");$("#email")&&$("#email").focus();return}}
    current.apres=m;save();return}
  if(a==="vente-devis"){if(!current||current.col!=="ventes")return;const d=formData();const p=prod(d.produitId);const q=Math.max(1,n(d.quantite)||1);
    const lignes=[];if(d.produitId)lignes.push({libelle:d.designation||(p?designation(p):""),qte:q,prix:n(d.prixTTC),produitId:/^lot:/.test(d.produitId)?"":d.produitId});
    (d.articles||[]).forEach(x=>lignes.push({libelle:artNom(x),qte:n(x.qte)||1,prix:n(x.prixU),produitId:/^lot/.test(x.produitId)?"":x.produitId}));
    (d.prestas||[]).forEach(x=>lignes.push({libelle:x.libelle||x.nom||"Prestation",qte:n(x.qte)||1,prix:n(x.prix)}));
    closeSheet();openDevis(null,{client:d.client,email:d.email,telephone:d.telephone,lignes:lignes.length?lignes:[{libelle:"",qte:1,prix:""}],remise:n(d.remise)||"",port:n(d.port)||""});toast("Devis prêt : vérifiez puis envoyez-le");return}
  if(a==="vpay"){closeSheet();venteApres(b.dataset.id,b.dataset.m);return}
  if(a==="tap-qonto"){const go=()=>{location.href="shortcuts://run-shortcut?name="+encodeURIComponent("Qonto")};
    try{navigator.clipboard.writeText(b.dataset.m).then(go,go)}catch(_){go()}
    setTimeout(()=>{if(document.visibilityState==="visible")toast("Qonto ne s'est pas ouvert ? Créez le raccourci « Qonto » dans l'app Raccourcis (voir Aide).",7000)},2500);return}
  if(a==="tap-ok"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;b.disabled=true;const up={statut:"Payée",paiement:"Carte bancaire",tapToPay:true,dateEncaissement:today(),modifieLe:new Date().toISOString()};db.collection("ventes").doc(v.id).update(up).then(()=>{Object.assign(v,up);closeSheet();toast("Paiement enregistré : vente payée");render()}).catch(e=>{b.disabled=false;toast(dbErr(e))});return}
  if(a==="bqmois"){const k=S.bqMois||today().slice(0,7);S.bqMois=addMonths(k,Number(b.dataset.d));render();return}
  if(a==="xmois"){const k=S.xMois||today().slice(0,7);S.xMois=addMonths(k,Number(b.dataset.d));render();return}
  if(a==="exp-livre"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v)return;b.disabled=true;const up={etape:"Livrée",livreLe:new Date().toISOString(),colisStatut:"Livré"};db.collection("ventes").doc(v.id).update(up).then(()=>{Object.assign(v,up);toast("Colis marqué livré");render()}).catch(e=>{b.disabled=false;toast(dbErr(e))});return}
  if(a==="dvmois"){const k=S.dvMois||today().slice(0,7);S.dvMois=addMonths(k,Number(b.dataset.d));render();return}
  if(a==="vsel-off"){S.vSel=null;render();return}
  if(a==="vmois"){const k=S.vMois||today().slice(0,7);S.vMois=b.dataset.d==="0"?today().slice(0,7):addMonths(k,Number(b.dataset.d));S.ventesFilter="tout";render();return}
  if(a==="vsel"){if(!BUREAU()){vFiche(b.dataset.id);return}S.vSel=b.dataset.id;render();return}
  if(a==="vsort"){if(S.vSort===b.dataset.k)S.vDir=-(S.vDir||-1);else{S.vSort=b.dataset.k;S.vDir=b.dataset.k==="client"||b.dataset.k==="ville"?1:-1}render();return}
  if(a==="adv-toggle"){const f=$("#form");if(f){f.classList.toggle("simple");b.textContent=f.classList.contains("simple")?"Afficher tous les détails":"Masquer les détails"}return}
  if(a==="lit-open"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v){const now=new Date().toISOString();litMaj(v,{litige:{motif:$("#l_motif").value,desc:$("#l_desc").value.trim(),statut:"Ouvert",ouvertLe:now,notes:[]}},"Litige ouvert")}return}
  if(a==="lit-note"){const v=S.ventes.find(x=>x.id===b.dataset.id);const t=($("#l_note")||{}).value.trim();if(v&&t){const L=litDe(v);litMaj(v,{litige:{...L,notes:[...(L.notes||[]),{t,le:new Date().toISOString()}]}},"Note ajoutée")}return}
  if(a==="lit-statut"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v){const L=litDe(v);litMaj(v,{litige:{...L,statut:b.dataset.s,...(b.dataset.s==="Résolu"?{resoluLe:new Date().toISOString()}:{})}},b.dataset.s==="Résolu"?"Litige marqué résolu":"Litige rouvert")}return}
  if(a==="remise-ok"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v)remiseOk(v,b);return}
  if(a==="remise-annuler"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v)remiseAnnuler(v,b);return}
  if(a==="sig-effacer"){sigEffacer();return}
  if(a==="exp-ok"){const v=S.ventes.find(x=>x.id===b.dataset.id);if(v)expConfirmer(v,b);return}
  if(a==="exp-annuler"){if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Touchez encore : la vente repasse en « Préparée »";return}const v=S.ventes.find(x=>x.id===b.dataset.id);if(v){const up={etape:"Préparée",expedieLe:null};db.collection("ventes").doc(v.id).update(up).then(()=>{Object.assign(v,up);render();toast("Confirmation annulée (l'e-mail déjà envoyé ne peut pas être repris)",6000)}).catch(()=>toast("Refusé. Réessayez."))}return}
  if(a==="vexp"){closeSheet(true);S.page="expedition";S.pageId=b.dataset.id;window.scrollTo(0,0);render();return}
  if(a==="vfact"){closeSheet(true);S.page="facture";S.pageId=b.dataset.id;window.scrollTo(0,0);render();return}
  if(a==="rdv-wk"){S.rdvWk=b.dataset.d==="0"?0:(S.rdvWk||0)+Number(b.dataset.d);render();return}
  if(a==="nav-more"){const sh=$("#sheet");const it=[['data-act="page" data-p="devis"',"Devis","Acomptes à distance"],['data-act="page" data-p="factures"',"Factures","Retrouver et renvoyer une facture"],['data-act="goto" data-tab="carnet" data-filter="clientes"',"Clientes","Fiches, achats, ambassadrices"],['data-tab="stock"',"Stock","Articles, tarifs, lots"],['data-act="page" data-p="banque"',"Banque Qonto","Opérations, rapprochement"],['data-act="page" data-p="stripe"',"Stripe","Paiements par carte, virements, frais"],['data-tab="frais"',"Argent","Banque, dépenses, résultat"],['data-act="page" data-p="visuels"',"Visuels","Affiches et vidéos"],['data-act="page" data-p="reglages"',"Réglages","Prix, site, société"]];
    sh.innerHTML=`<div class="sheet-head"><div class="wrap"><h2>Menu</h2><button class="linkbtn" data-act="close">Fermer</button></div></div><div class="wrap"><div class="choices">${it.map(([at,t,sub])=>`<button class="choice" data-nm="1" ${at}><b>${t}</b><span>${sub}</span></button>`).join("")}</div></div>`;sh.hidden=false;return}
  if(a==="rdv-new"){openRdvNouveau();return}
  if(a==="agenda-jour"){S.rdvFilter="mois";S.rdvJour=b.dataset.d||today();S.rdvMois=(b.dataset.d||today()).slice(0,7);S.page="rdv";S.pageId=null;window.scrollTo(0,0);render();return}
  if(a==="agenda-sel"){S.rdvJour=b.dataset.d;render();return}
  if(a==="agenda-mois"){const k=S.rdvMois||today().slice(0,7);S.rdvMois=b.dataset.d==="0"?today().slice(0,7):addMonths(k,Number(b.dataset.d));S.rdvJour=S.rdvMois===today().slice(0,7)?today():S.rdvMois+"-01";render();return}
  if(a==="rdv-new-avec"){openRdvNouveau(null,{avec:b.dataset.avec,date:b.dataset.d});return}
  if(a==="rdv-edit"){const d=rdvListe().find(x=>x.id===b.dataset.id);if(d)openRdvNouveau(d);return}
  if(a==="rdv-del"){const d=rdvListe().find(x=>x.id===b.dataset.id);if(!d)return;if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Confirmer la suppression";setTimeout(()=>{if(b.isConnected){b.dataset.ok="";b.textContent="Supprimer"}},5000);return}
    b.disabled=true;db.collection("demandes").doc(d.id).delete().then(()=>{toast("Rendez-vous supprimé");render()}).catch(e=>{b.disabled=false;toast(dbErr(e))});return}
  if(a==="gal-save"){galEnregistrer(b);return}
  if(a==="gal-open"||a==="gal-dl"||a==="gal-share"||a==="gal-del"){galAction(a,b);return}
  if(a==="vis-raz"){try{localStorage.removeItem(visCle())}catch(_){}VIS.gal=null;VIS.galOuvrir=null;$("#view").dataset.page="";render();return}
  if(a==="lot-add"){const box=$("#lotRows");if(box){box.insertAdjacentHTML("beforeend",lotRow({}));const f=$("#form");if(f)f.dataset.dirty="1"}return}
  if(a==="lot-del"){const r=b.closest(".lotrow");if(r){r.remove();const f=$("#form");if(f)f.dataset.dirty="1"}return}
  if(a==="vis-media"){if(VIS.rec)return;document.querySelectorAll(".vis-th").forEach(x=>x.classList.toggle("on",x===b));visCharger(b.dataset.u,b.dataset.t);return}
  if(a==="vis-rec"){visRec();return}
  if(a==="fp-seul"||a==="fp-ajout"){const x=prixPresets()[n(($("#visPreset")||{}).value)]||{};const ta=$("#visLignes");if(!ta)return;
    if(a==="fp-seul"){[["visTitre","titre"],["visSur","sous"],["visCols","cols"],["visNote","note"]].forEach(([id,k])=>{const el=$("#"+id);if(el)el.value=x[k]||(k==="sous"?"Tarifs":"")});ta.value=x.lignes||""}
    else{const head="# "+(x.titre||x.label||"")+(x.cols?" ; "+x.cols.split(/\s*;\s*/).slice(1).join(" ; "):"");const cur=ta.value.trim();
      if(cur&&!/^#/.test(cur)){const t0=($("#visTitre")||{}).value||"";const c0=($("#visCols")||{}).value||"";ta.value="# "+t0+(c0?" ; "+c0.split(/\s*;\s*/).slice(1).join(" ; "):"")+"\n"+cur;const ct=$("#visCols");if(ct)ct.value="";const tt=$("#visTitre");if(tt&&t0)tt.value="Nos tarifs"}
      ta.value=(ta.value.trim()?ta.value.trim()+"\n":"")+head+"\n"+(x.lignes||"");const nt=$("#visNote");if(nt&&x.note&&!nt.value.includes(x.note))nt.value=(nt.value?nt.value+" · ":"")+x.note}
    ta.closest("form").dataset.dirty="1";if(VIS.out&&!VIS.rec){VIS.out=null;visActs()}visDraw();return}
  if(a==="vis-play"){const vd=VIS.pend||VIS.vid;if(vd)vd.play().catch(()=>{});return}
  if(a==="vis-stop"){if(VIS.rec&&VIS.rec.state==="recording")VIS.rec.stop();return}
  if(a==="vis-dl"){visDl();return}
  if(a==="vis-share"){visShare();return}
  if(a==="rdv-st"){rdvStatut(b);return}
  if(a==="rdv-mail"){rdvMail(b);return}
  if(a==="rdvp-add"){const bx=$("#rdvPrest");if(bx){bx.insertAdjacentHTML("beforeend",rdvPrestLigne({}));const fm=bx.closest("form");if(fm)fm.dataset.dirty="1"}return}
  if(a==="rdv-honore"){rdvHonore(b);return}
  if(a==="rdv-rembourse"){rdvRembourse(b);return}
  if(a==="rdv-garde-vente"){const d=rdvListe().find(x=>x.id===b.dataset.id);if(d)rdvGardeVente(d);return}
  if(a==="rdv-vente"){const d=rdvListe().find(x=>x.id===b.dataset.id);if(d){rdvVersVente(d);return}if(d)openForm("ventes",null,{client:d.nom,email:d.email||"",telephone:d.telephone||"",date:d.date,port:d.lieu==="domicile"?d.fraisDeplacement||"":"",commentaire:"Rendez-vous du "+dfr(d.date)+" à "+d.heure+" · "+(d.prestation||"")});return}
  if(a==="page"){if(b.dataset.p==="visuel"||b.dataset.p==="fichePrix")VIS.gal=null;if(b.dataset.f)S.rdvFilter=b.dataset.f;S.page=b.dataset.p||null;if(b.dataset.id)S.pageId=b.dataset.id;window.scrollTo(0,0);render();return}
  if(a==="facture"){if(current)closeSheet();S.page="facture";S.pageId=b.dataset.id;window.scrollTo(0,0);render();return}
  if(a==="avoir"||a==="fancienne"){if(current)closeSheet();S.page=a;S.pageId=b.dataset.id+"|"+b.dataset.k;window.scrollTo(0,0);render();return}
  if(a==="print"){window.print();return}
  if(a==="fact-pdf"){factPdfDl(b);return}
  if(a==="fact-mail"){factMail(b);return}
  if(a==="doc-pick"){pickDoc(b);return}
  if(/^k-/.test(a)){caisseAction(a,b);return}
  if(a==="stk-cat"){S.stkCat=b.dataset.c||"";S.stkMod="";window.scrollTo(0,0);render();return}
  if(a==="stk-mod"){S.stkMod=b.dataset.m;window.scrollTo(0,0);render();return}
  if(["lot-offre-del","promo-off","pr-add","pr-rm","pr-type","pr-lotmode","pr-save","pr-edit-lot","pr-edit-p","pr-annuler"].includes(a)){lotAction(a,b);return}
  if(a==="lettre"){S[b.dataset.name]=b.dataset.val||"";render();return}
  if(a==="four-fiche"){openFourFiche(b.dataset.id);return}
  if(a==="four-fiche-save"){fourFicheSave();return}
  if(a==="four-doc"){fourDoc(b.dataset.id);return}
  if(a==="lot-former"){if(!b.dataset.ok){b.dataset.ok="1";const t0=b.textContent;b.textContent="Toucher encore : les bundles sortent du stock";setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent=t0}},5000);return}lotFormer(+b.dataset.i,b);return}
  if(a==="lot-defaire"){lotDefaire(b.dataset.id,b);return}
  if(a==="justif-opt"){const v=b.dataset.v==="1";b.disabled=true;db.collection(b.dataset.col).doc(b.dataset.id).update({sansJustif:v,modifieLe:new Date().toISOString()}).then(()=>toast(v?"Marqué : pas besoin de justificatif":"Justificatif de nouveau demandé")).catch(e=>{b.disabled=false;toast(dbErr(e))});return}
  if(a==="recu"){marquerRecu(b);return}
  if(a==="payer"){marquerPaye(b);return}
  if(a==="rembourser"){openForm("financement",null,{nature:"Remboursement d'emprunt",personne:b.dataset.p,montant:n(b.dataset.m),description:"Remboursement d'avance"});return}
  if(a==="doc-rm"){docRemove(b);return}
  if(a==="solde-link"){lienSolde(b);return}
  if(a==="sl-ask"){slAsk(b);return}
  if(a==="sl-send"){slSend(b);return}
  if(a==="sl-cancel"){const x=$("#slBox-"+b.dataset.id)||$("#soldeBox");if(x)x.innerHTML="";return}
  if(a==="sl-share"){if(navigator.share&&window.__slShare)navigator.share({text:window.__slShare.text}).catch(()=>{}) /* le lien est déjà dans le texte : pas de doublon */;return}
  if(a==="sl-copy"){if(window.__slShare&&navigator.clipboard)navigator.clipboard.writeText(window.__slShare.url).then(()=>toast("Lien copié"),()=>{});return}
  if(a==="tf-open"){openTransfo(b.dataset.id);return}
  if(a==="tf-back"){openForm("produits",b.dataset.id);return}
  if(a==="tf-save"){saveTransfo();return}
  if(a==="dv-new"){openDevis();return}
  if(a==="dv-add"){$("#dvLines").insertAdjacentHTML("beforeend",dvLine({qte:1}));return}
  if(a==="dv-rm"){b.closest(".line").remove();dvPreview();return}
  if(a==="dv-save"){saveDevis();return}
  if(a==="dv-edit"){openDevis(b.dataset.id);return}
  if(a==="dv-send"){devisEnvoyer(b.dataset.id);return}
  if(a==="dv-share"){if(navigator.share&&window.__dvShare)navigator.share(window.__dvShare).catch(()=>{});return}
  if(a==="dv-copy"){if(window.__dvShare&&navigator.clipboard)navigator.clipboard.writeText(window.__dvShare.url).then(()=>toast("Lien copié"),()=>{});return}
  if(a==="dv-mail"){devisMail(b.dataset.id);return}
  if(a==="dv-st"){devisStatut(b.dataset.id,b.dataset.st);return}
  if(a==="dv-st2"){if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Toucher encore : le devis sera supprimé";setTimeout(()=>{if(b.isConnected)b.classList.remove("armed")},5000);return}devisStatut(b.dataset.id,b.dataset.st);return}
  if(a==="dv-ac"){const el=$("#dv_acompte");if(el){el.value=String(b.dataset.v).replace(".",",");dvPreview()}return}
  if(a==="dv-resa"){db.collection("devis").doc(b.dataset.id).update({resaLevee:b.dataset.v==="1"}).then(()=>toast(b.dataset.v==="1"?"Créations débloquées : elles sont de nouveau en vente":"Créations de nouveau réservées")).catch(e=>toast(dbErr(e)));return}
  if(a==="dv-renouv-ok"){const d=S.devis.find(x=>x.id===b.dataset.id);if(d){const now=new Date();const up={statut:"Envoyé",envoyeLe:now.toISOString(),limite:new Date(now.getTime()+48*3600e3).toISOString(),renouvReponse:"accepté",resaLevee:false};
    db.collection("devis").doc(d.id).update(up).then(()=>{Object.assign(d,up);devisEnvoyer(d.id);toast("Devis renouvelé pour 48 h : envoyez-lui le lien")}).catch(e=>toast(dbErr(e)))}return}
  if(a==="dv-renouv-non"){S.dvRefus=b.dataset.id;render();return}
  if(a==="dv-renouv-send"){dvRefusEnvoyer(b.dataset.id,b);return}
  if(a==="dv-vente"){const d=S.devis.find(x=>x.id===b.dataset.id);if(d){
    /* la vente reprend les lignes du devis : la création (ou le lot) devient le produit, le reste devient des lignes de prestation avec leur prix */
    const L0=(d.lignes||[]).filter(l=>n(l.prix)>0||l.produitId||l.lot);
    const estProd=l=>(l.lot&&n(l.qte||1)<=1)||(l.produitId&&prod(l.produitId)&&!isPrestation(prod(l.produitId)));
    const prods=L0.filter(estProd),main=prods[0];
    const autres=L0.filter(l=>l!==main&&estProd(l));
    const articles=autres.map(l=>{if(l.lot){const L=lotDeVente({produitId:l.lot});return L?{produitId:l.lot,nom:L.nom,items:L.items,qte:n(l.qte)||1,prixU:n(l.prix)}:null}return{produitId:l.produitId,qte:n(l.qte)||1,prixU:n(l.prix)}}).filter(Boolean);
    const prestas=L0.filter(l=>l!==main&&!(autres.includes(l)&&articles.some(a=>a.produitId===(l.lot||l.produitId)))).map(l=>{const q=n(l.qte)||1;return{nom:(l.libelle||"Prestation")+(q!==1?" × "+String(q).replace(".",","):""),prix:r2(q*n(l.prix))}}).filter(x=>x.prix>0);
    const base=main?(main.lot?{produitId:main.lot,packaging:"Bundle",quantite:1,prixTTC:n(main.prix)}:{produitId:main.produitId,quantite:n(main.qte)||1,prixTTC:n(main.prix)}):{produitId:"",quantite:1,prixTTC:0};
    /* les remises du devis suivent leur ligne : sous la création principale, sous chaque article, sous chaque prestation, et l'ensemble en bas */
    const cib=new Map();if(main)cib.set(main,"main");{let ka=0,kp=0;L0.forEach(l=>{if(l===main)return;if(autres.includes(l)&&articles.some(a=>a.produitId===(l.lot||l.produitId)))cib.set(l,"a:"+(ka++));else if(r2((n(l.qte)||1)*n(l.prix))>0)cib.set(l,"ps:"+(kp++))})}
    let remisesDetail=[];for(const l of L0){const c=cib.get(l);if(!c)continue;if(n(l.remAuto))remisesDetail.push({cible:c,montant:r2(n(l.remAuto)),motif:l.remAutoLib||"Promo"});if(n(l.rem))remisesDetail.push({cible:c,montant:r2(n(l.rem)),motif:"Remise"})}
    if(remisesDetail.length&&dvGlob(d))remisesDetail.push({cible:"global",montant:r2(dvGlob(d)),motif:"Remise sur l'ensemble"});
    if(Math.abs(remisesDetail.reduce((t,r)=>t+r.montant,0)-n(d.remise))>0.01)remisesDetail=[];
    openForm("ventes",null,{...base,prestas,articles,remise:n(d.remise)||"",remisesDetail,client:d.client,adresse:d.adresse,complement:d.complement||"",ville:d.ville,date:today(),port:d.port||"",...(()=>{const pa=devisPaye(d),tt=devisTotal(d),le=(Array.isArray(d.paiementsRecus)&&d.paiementsRecus.length?d.paiementsRecus[d.paiementsRecus.length-1].le:d.acomptePaye&&d.acomptePaye.le)||"";
      if(pa>0&&pa>=tt-0.009)return{statut:"Payée",avanceType:"Aucune",avanceMontant:"",dateEncaissement:String(le).slice(0,10)||today(),paiement:"Carte bancaire"};
      if(pa>0)return{statut:"En attente de paiement",avanceType:"Acompte",avanceMontant:pa,avanceDate:String(le).slice(0,10),paiement:"Carte bancaire"};
      return{statut:"En attente de paiement",avanceType:"Aucune",avanceMontant:""}})(),email:d.email||"",telephone:d.telephone||"",commentaire:"Devis "+d.numero+(devisPaye(d)>0?" · "+eur(devisPaye(d))+" payés en ligne":"")});current.devisId=d.id;

    if(Math.abs(venteTotal({...base,prestas,articles,supplements:psSomme({prestas,articles}),remise:n(d.remise),port:n(d.port)})-devisTotal(d))>0.01)toast("Attention : le total de la vente ne correspond pas exactement au devis, vérifiez les lignes.",9000)}return}
  if(a==="rp-send"){sendReply();return}
  if(a==="dem-reply"){openReply(b.dataset.id);return}
  if(a==="dem-devis"){const dm=(S.demandes||[]).find(x=>x.id===b.dataset.id);if(dm){const p=dm.produitId?prod(dm.produitId):null;const pr=p&&p.site&&p.site.prix;const lib=dm.produit||(p?(p.site&&p.site.titre)||designation(p):"")||dm.prestation||"";openDevis(null,{client:dm.nom,email:dm.email,telephone:dm.telephone,lignes:[{libelle:lib,qte:1,prix:pr||""}]});current.demId=dm.id}return}
  if(a==="m-add"){pickMedia(b.dataset.g,"produit");return}
  if(a==="pg-media"){pickMedia(b.dataset.g==="video"?"video":"image","page");mediaTarget.group=b.dataset.g;return}
  if(a==="m-left"||a==="m-right"||a==="m-rm"){mediaAction(a,b);return}
  if(a==="site-page"){openSitePage(b.dataset.k);return}
  if(a==="site-save"){saveSitePage();return}
  if(a==="site-open"){openOuverture(true);return}
  if(a==="site-close"){openOuverture(false);return}
  if(a==="site-open-ok"){setOuvert(true,b);return}
  if(a==="site-close-ok"){setOuvert(false,b);return}
  if(a==="apercu-copy"){apercuCopy();return}
  if(a==="annonce"){openAnnonce();return}
  if(a==="annonce-send"){sendAnnonce(b);return}
  if(a==="liste-copy"){const t=listeAttente().map(d=>d.email).join(", ");if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>toast("E-mails copiés"),()=>{});return}
  if(a==="sec-add"){$("#secLines").insertAdjacentHTML("beforeend",secLine({}));return}
  if(a==="sec-up"||a==="sec-down"){const l=b.closest(".secline");if(a==="sec-up"&&l.previousElementSibling)l.parentNode.insertBefore(l,l.previousElementSibling);if(a==="sec-down"&&l.nextElementSibling)l.parentNode.insertBefore(l.nextElementSibling,l);return}
  if(a==="line-rm2"){b.closest(".secline").remove();return}
  if(a==="dem-ok"){demStatut(b.dataset.id,"Traitée");return}
  if(a==="dem-re"){demStatut(b.dataset.id,"Nouvelle");return}
  if(a==="dem-vente"){const dm=(S.demandes||[]).find(x=>x.id===b.dataset.id);if(dm){openForm("ventes",null,{client:dm.nom,produitId:dm.produitId,date:today()});current.demId=dm.id}return}
  if(a==="new-prod"&&current&&current.col==="achats"){S.returnTo={col:"achats",id:current.id,draft:{...current.orig,...formData()}};openForm("produits");const h=$("#sheet h2");if(h)h.textContent="Nouveau produit";return}
  if(a==="inv-save"){saveInventaire();return}
  if(a==="export-xlsx"){exportExcel();return}
  if(a==="rf-add"){$("#rfLines").insertAdjacentHTML("beforeend",`<div class="line rf"><input class="rfNom" placeholder="Nom" aria-label="Couleur"><input class="rfCode" placeholder="CODE" aria-label="Code"><input class="rfBonus" inputmode="decimal" value="0" aria-label="Bonus"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`);return}
  if(a==="fq-add"){const box=$("#fqLines");if(box){const fm=box.closest("form");if(fm)fm.dataset.dirty="1";box.insertAdjacentHTML("beforeend",fqLine());}return}
  if(a==="lx-add"){const x=LISTES.find(y=>y.k===b.dataset.k);const box=document.querySelector(`.lxLines[data-k="${b.dataset.k}"]`);if(x&&box){const fm=box.closest("form");if(fm)fm.dataset.dirty="1";box.insertAdjacentHTML("beforeend",lxLine(x,{}));const i=box.lastElementChild.querySelector("input");if(i)i.focus()}return}
  if(a==="rm-add"){$("#rmLines").insertAdjacentHTML("beforeend",`<div class="line rm3"><input class="rmNom" placeholder="Nom" aria-label="Modèle"><input class="rmCode" placeholder="CODE" aria-label="Code"><input class="rmBonus" inputmode="decimal" value="0" aria-label="Bonus"><button type="button" class="linkbtn rm" data-act="line-rm" aria-label="Retirer">✕</button></div>`);return}
  if(a==="four-achat"){const f=fournisseursListe().find(x=>x.key===b.dataset.id);openForm("achats",null,f?{fournisseur:f.nom,pays:f.pays||"Chine"}:{});return}
  if(a==="four-dep"){const f=fournisseursListe().find(x=>x.key===b.dataset.id);openForm("depenses",null,f?{fournisseur:f.nom}:{});return}
  if(a==="recu-cmd"||a==="payer-cmd"){lotUpdate(b,a==="recu-cmd"?"dateReception":"datePaiement");return}
  if(a==="goto"){S.page=null;S.tab=b.dataset.tab;const fl=b.dataset.filter;if(S.tab==="ventes")S.ventesFilter=fl;if(S.tab==="stock")S.stockFilter=fl;if(S.tab==="frais")S.fraisFilter=fl;if(S.tab==="carnet"&&fl)S.carnetTab=fl;S.q="";window.scrollTo(0,0);render()}
  else if(a==="mprev"){S.month=addMonths(S.month,-1);render()}
  else if(a==="mnext"){S.month=addMonths(S.month,1);render()}
  else if(a==="filter"){if(b.dataset.name==="stockFilter"){S.stkCat="";S.stkMod=""}S[b.dataset.name]=b.dataset.val;render()}
  else if(a==="edit"){e.preventDefault();openForm(b.dataset.col,b.dataset.id)}
  else if(a==="new"&&b.dataset.col==="ventes"&&!b.dataset.pre&&db&&canWrite){if(!$("#sheet").hidden)closeSheet(true);S.page="vendre";S.pageId=null;CAISSE.vue="articles";window.scrollTo(0,0);render()}
  else if(a==="new"){const pre=b.dataset.pre==="depot"?{nature:"Dépôt d'espèces à la banque",description:"Dépôt d'espèces",date:today()}:b.dataset.pre==="retrait"?{nature:"Retrait d'espèces pour la caisse",description:"Retrait pour la caisse",date:today()}:undefined;openForm(b.dataset.col,null,pre)}
  else if(a==="close"){closeSheet()}
  else if(a==="save"){current&&current.col==="reglages"?saveReglages():current&&current.col==="lots"?saveLots():current&&current.col==="rdvNew"?saveRdvNouveau():save()}
  else if(a==="del"){del(b)}
  else if(a==="pointer"){pointer(b)}
  else if(a==="reglages"){openReglages()}
  else if(a==="site-add"){siteAdd(b)}
  else if(a==="liv-add"){ajouterLivraison(b)}
  else if(a==="new-amb"){openForm("codes_promo",null,{actif:true})}
  else if(a==="ps-add"){$("#psLines").insertAdjacentHTML("beforeend",psLine());livePreview()}
  else if(a==="ar-add"){$("#arLines").insertAdjacentHTML("beforeend",arLine());const f=$("#form");if(f)f.dataset.dirty="1";livePreview()}
  else if(a==="ar-del"){b.closest(".line").remove();livePreview()}
  else if(a==="ps-del"){b.closest(".line").remove();livePreview()}
  else if(a==="tr-add"){$("#trLines").insertAdjacentHTML("beforeend",trLine({nom:"Coloration",heures:TRAVAUX["Coloration"]}));livePreview()}
  else if(a==="mt-add"){$("#mtLines").insertAdjacentHTML("beforeend",mtLine({qte:1}));livePreview()}
  else if(a==="ab-add"){$("#abLines").insertAdjacentHTML("beforeend",abLine("",""));livePreview()}
  else if(a==="av-add"){const box=$("#avLines");box.insertAdjacentHTML("beforeend",avLine({moyen:box.children.length?"Virement":"Espèces"}));const i=box.lastElementChild.querySelector(".avM");if(i)i.focus();livePreview()}
  else if(a==="line-rm"){const fm=b.closest("#refForm");if(fm)fm.dataset.dirty="1";b.closest(".line").remove();livePreview()}
  else if(a==="rp-cancel"){remisePrixSet(0);livePreview()}
  else if(a==="prix-apply"){prixApply(b)}
  else if(a==="client-devis"){const c=clienteDe(b.dataset.id);if(c)openDevis(null,{client:c.nom,email:c.email,telephone:c.tel,adresse:c.adresse,complement:c.complement||"",ville:c.ville})}
  else if(a==="client-vente"){const c=clienteDe(b.dataset.id);if(c)openForm("ventes",null,{client:c.nom,email:c.email,telephone:c.tel,adresse:c.adresse,complement:c.complement||"",ville:c.ville,date:today()})}
  else if(a==="use-price"){const f=$("#prixTTC");if(f){f.value=String(b.dataset.v);livePreview()}}
  else if(a==="pw-toggle"){const f=$("#lgPw");if(f){const show=f.type==="password";f.type=show?"text":"password";b.textContent=show?"Masquer":"Afficher";b.setAttribute("aria-pressed",String(show))}}
  else if(a==="att-clear"){$("#justificatif").value="";$("#attBox").innerHTML=attView("")}
});
$("#plusBtn").addEventListener("click",openChooser);
/* ---------- navigation : chaque page a sa place dans l'historique ---------- */
const NAV_ST=["tab","page","pageId","ventesFilter","stockFilter","fraisFilter","carnetTab","rdvFilter"];
function navSnap(){const o={};NAV_ST.forEach(k=>o[k]=S[k]??null);return o}
function navKey(o){return JSON.stringify([o.tab,o.page,o.pageId])}
let navAvant=null,navY=0;
document.addEventListener("click",e=>{
  /* un clic hors du formulaire ouvert (sur l'ordinateur) le ferme et ouvre ce qui est cliqué */
  const sh=$("#sheet");if(sh&&!sh.hidden&&!e.target.closest("#sheet")&&!e.target.closest(".toast,.login,.majbar,.scan")&&e.target.closest("body")){
    if(sh.dataset.dirty&&!confirm("Fermer sans enregistrer les changements ?")){e.preventDefault();e.stopImmediatePropagation();return}
    closeSheet(true)}
  const b=e.target.closest("button.back");
  if(b&&history.state&&history.state.d>0){e.preventDefault();e.stopImmediatePropagation();history.back();return}
  navAvant=navKey(navSnap());navY=window.scrollY},true);
window.addEventListener("click",()=>{if(navAvant===null)return;const k=navKey(navSnap());if(k!==navAvant){
  try{history.replaceState({...(history.state||navSnap()),y:navY},"");history.pushState({...navSnap(),d:((history.state&&history.state.d)||0)+1,y:0},"")}catch(_){}}navAvant=null});
window.addEventListener("popstate",e=>{const st=e.state;if(!st)return;
  const sh=$("#sheet");if(sh&&!sh.hidden){closeSheet(true)}
  NAV_ST.forEach(k=>{if(k in st)S[k]=st[k]});$("#view").dataset.page="";doRender();setTimeout(()=>window.scrollTo(0,st.y||0),30)});
try{if(!history.state)history.replaceState({...navSnap(),d:0,y:0},"")}catch(_){}
document.addEventListener("input",e=>{if(e.target.closest&&e.target.closest("#sheet form"))$("#sheet").dataset.dirty="1"},true);$("#plusTop").addEventListener("click",openChooser);
document.addEventListener("submit",e=>{e.preventDefault();if(current&&["annonce","ouverture"].includes(current.col))return;if(current&&current.col==="reglages")saveReglages();else if(current&&current.col==="lots")saveLots();else if(current&&current.col==="rdvNew")saveRdvNouveau();else save()});
document.addEventListener("change",e=>{if(e.target.id==="produitId"&&current&&current.col==="ventes"){const r=$("#ruptBox");if(r)r.innerHTML=current.id?"":ruptureLot(e.target.value)}});
document.addEventListener("change",e=>{if(e.target.id!=="client"||!current||current.col!=="ventes"||current.id)return;let c=null;try{c=clientesConnues().find(x=>nomSimple(x.nom)===nomSimple(e.target.value))}catch(_){}if(!c)return;
  const set=(id,v)=>{const el=$("#"+id);if(el&&v&&!el.value){el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))}};set("email",c.email);set("telephone",c.tel);
  const v=String(c.adresse||"");const m=v.match(/^(.*?),?\s*(\d{5}\s+.+)$/);if(m){set("adresse",m[1]);set("ville",m[2])}else set("adresse",v);toast("Coordonnées de "+c.nom+" reprises")});
document.addEventListener("input",e=>{if(current&&current.col==="ventes"&&e.target.closest&&e.target.closest("#form")){const el=$("#aPayer");if(el)try{el.textContent=eurC(venteTotal(formData()))}catch(_){}}});
document.addEventListener("input",e=>{
  if(e.target.matches&&e.target.matches('input[name="ville"],input[name="cpVille"],#dv_ville'))villeAuto(e.target);
  if(e.target.id==="cliente"&&current&&current.col==="codes_promo"&&!current.id){const c=$("#code");if(c&&(!c.value||c.value===current.autoCode)){current.autoCode=e.target.value.trim()?codeAuto(e.target.value):"";c.value=current.autoCode}}
  if(e.target.id==="code"&&current&&current.col==="codes_promo")current.autoCode=null;
  if(e.target.id==="gq"||e.target.id==="cq"||e.target.id==="fq"){const id=e.target.id;S[id]=e.target.value;const pos=e.target.selectionStart;if(id==="cq")document.getElementById("view").dataset.page="";doRender();const q=$("#"+id);if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch(_){}}return}
  if(e.target.id==="q"){S.q=e.target.value;const pos=e.target.selectionStart;doRender();const q=$("#q");if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch(_){}}return}
  if(e.target.closest("#visForm")){if(e.target.id==="visPreset")return;
    if(e.target.id==="fpPromo"){VIS.promo=e.target.checked;const L0=$("#fpList");if(L0){L0.innerHTML=fpListe();fpCompose()}else{const x=lotParId(S.pageId);if(x){const T=visTextesLot(x);for(const [k,v] of Object.entries({visTitre:T.titre,visL1:T.l1,visL2:T.l2,visPrix:T.prix,visSur:T.sur})){const el=$("#"+k);if(el)el.value=v}visDraw()}}return}
    if(e.target.id==="fpStock"){const L0=$("#fpList");if(L0){L0.innerHTML=fpListe();if(e.target.checked){fpCompose()}}return}
    if(e.target.dataset&&(e.target.dataset.r!==undefined||e.target.dataset.rg!==undefined)&&e.target.type==="checkbox"){const RU=fpRupt();const on=e.target.checked;
      const ks=e.target.dataset.r!==undefined?[e.target.dataset.r]:[...document.querySelectorAll(`#fpList input[data-k][data-g="${CSS.escape(e.target.dataset.rg)}"]`)].map(x=>x.dataset.k).filter(k=>/^[pl]:/.test(k));
      ks.forEach(k=>on?RU.add(k):RU.delete(k));fpRuptSave();const L0=$("#fpList");if(L0){const coch=[...L0.querySelectorAll("input[data-k]:checked")].map(x=>x.dataset.k);L0.innerHTML=fpListe();coch.forEach(k=>{const x=L0.querySelector(`input[data-k="${CSS.escape(k)}"]`);if(x)x.checked=true})}fpCompose();return}
    if(e.target.dataset&&e.target.dataset.g!==undefined&&e.target.type==="checkbox"){VIS.cochAttente=null;if(!e.target.dataset.k){document.querySelectorAll(`#fpList input[data-k][data-g="${CSS.escape(e.target.dataset.g)}"]`).forEach(x=>x.checked=e.target.checked)}fpCompose();return}
    if(e.target.id==="visArt"){const pr=prod(e.target.value);if(pr){const ta=$("#visLignes");const px=prixBaseDe(pr);const lab=[(pr.modele||"")+(pr.longueur?" "+pr.longueur+"″":""),isBundle(pr)?"":pr.laceTaille].filter(Boolean).join(" · ");
      ta.value=(ta.value.trim()?ta.value.trim()+"\n":"")+lab+" ; "+(px>0?Math.round(px)+" €":"");e.target.value="";if(VIS.out&&!VIS.rec){VIS.out=null;visActs()}visDraw()}return}
    if(e.target.id==="visProd"){visChangerArticle(e.target.value);return}if(VIS.out&&!VIS.rec){VIS.out=null;visActs()}visDraw();return}
  if(e.target.id==="kmDep"){const k=rdvCfg().km;const km=n(e.target.value);const pt=$("#port");if(pt){pt.value=km>0?String(fraisDep(km)).replace(".",","):"";}livePreview();return}
  if(e.target.closest("#form"))livePreview();
  if(e.target.closest("#dvForm"))dvPreview();
  if(e.target.closest("#tfForm"))tfPreview();
});
document.addEventListener("input",e=>{if(e.target.closest&&e.target.closest("#visForm"))setTimeout(visGarder,0)});
document.addEventListener("change",e=>{if(e.target.closest&&e.target.closest("#visForm"))setTimeout(visGarder,0)});
document.addEventListener("change",e=>{
  if(e.target.id==="dvPrestaAdd"&&e.target.value){const v=e.target.value;let l;if(v.startsWith("libre:"))l={libelle:v.slice(6),qte:1,prix:""};else{const p=prod(v);if(p){const px=isPrestation(p)?prestaPrix(p):(prixRemise(p)||prixBaseDe(p));l={libelle:isPrestation(p)?prestaNom(p):(designation(p)||p.code),qte:1,prix:px||"",produitId:p.id}}}
    if(l){const L=$("#dvLines");const vide=[...L.querySelectorAll(".line")].find(x=>!x.querySelector(".dvLib").value.trim()&&!x.querySelector(".dvP").value.trim());if(vide)vide.outerHTML=dvLine(l);else L.insertAdjacentHTML("beforeend",dvLine(l));const ob=$("#dv_objet");if(ob&&!ob.value.trim())ob.value=l.libelle;dvPreview()}e.target.value="";return}
  if(e.target.id==="dvRefusK"){const d=S.devis.find(x=>x.id===S.dvRefus);const li=$("#dvRefusLibre");li.hidden=e.target.value!=="autre";if(d)$("#dvRefusTxt").value=dvRefusTexte(d,e.target.value,li.value);return}
  if(e.target.id==="dvLotAdd"&&e.target.value){const x=lotParId(e.target.value);if(x){$("#dvLines").insertAdjacentHTML("beforeend",dvLine({libelle:"Lot "+x.m+" "+x.lab,qte:1,prix:x.tot,lot:e.target.value,rem:r2(x.tot-x.px)>0?r2(x.tot-x.px):""}));dvPreview()}e.target.value="";return}
  if(e.target.id==="rn_prest"){const o=e.target.selectedOptions[0];const d=$("#rn_duree");if(d&&o)d.value=o.dataset.d||"60";const ab=$("#rn_autreBox");if(ab)ab.hidden=!!e.target.value;return}
  if(e.target.id==="rn_qui"){const x=(VIS.rnPers||[])[+e.target.value];const set=(k,v)=>{const el=$("#"+k);if(el)el.value=v||""};if(x){set("rn_nom",x.nom);set("rn_tel",x.tel);set("rn_email",x.email);if(x.adresse)set("rn_adr",x.adresse)}else{set("rn_nom","");set("rn_tel","");set("rn_email","")}return}
  if(e.target.id==="rn_lieu"){const bx=$("#rn_domBox");if(bx)bx.hidden=e.target.value!=="domicile";return}
  if(["rn_date","rn_heure","rn_duree"].includes(e.target.id)){const f=$("#form");if(f)delete f.dataset.force;const eb=$("#formErr");if(eb)eb.hidden=true}
  if(e.target.id==="visFile"){const f=e.target.files&&e.target.files[0];if(f&&!VIS.rec){document.querySelectorAll(".vis-th").forEach(x=>x.classList.remove("on"));e.target.closest(".vis-th").classList.add("on");visCharger(URL.createObjectURL(f),/^video\//.test(f.type)?"video":"image");visSourceEnvoyer(f)}return}
  if(e.target.id==="visProd"||e.target.id==="visFmt"||e.target.id==="visMode"||e.target.id==="visLogo"||e.target.id==="visTheme"||e.target.id==="fpFond"||e.target.id==="visMise"||["visAnnStyle","visAnnPos","visFx","visAnim","visAnnColSel","visWm","visWmC"].includes(e.target.id)){if(e.target.id==="visAnnColSel"&&e.target.value){const ci=$("#visAnnCol");if(ci)ci.value=e.target.value}if(e.target.id==="visProd"){if(S.pageId!==(e.target.value||null))visChangerArticle(e.target.value)}else{if(!VIS.rec)VIS.out=null;visDraw();visActs()}return}
  if(e.target.id==="utiliserCagnotte"){toggleCagnotte(e.target.checked);return}
  if(e.target.id==="prixTTC"&&current&&current.col==="ventes"){prixSousBase();return}
  if(e.target.classList&&e.target.classList.contains("arP")){const l=e.target.closest(".line"),o=e.target.selectedOptions[0];l.querySelector(".arPrix").value=String(n(o&&o.dataset.p)).replace(".",",");livePreview()}
  if(e.target.classList&&e.target.classList.contains("psNom")){const l=e.target.closest(".line"),o=e.target.selectedOptions[0],lib=l.querySelector(".psLib"),px=l.querySelector(".psPrix");lib.hidden=e.target.value!=="__autre";if(!lib.hidden){lib.value="";lib.focus();px.value=""}else px.value=String(n(o&&o.dataset.p)).replace(".",",");livePreview();return}
  if(e.target.id==="produitId"&&current&&current.col==="ventes"&&n(($("#remisePrix")||{}).value))remisePrixSet(0);
  if(e.target.id==="produitId"&&current&&current.col==="ventes"){const pp=prod(e.target.value);if(pp&&n(pp.remisePct)>0)setTimeout(()=>{remisePrixSet(r2(prixBaseDe(pp)-prixRemise(pp)));livePreview();toast("Remise de "+n(pp.remisePct)+" % appliquée : "+eur(prixRemise(pp))+" au lieu de "+eur(prixBaseDe(pp)))},60)}
  if(e.target.id==="produitId"&&current&&current.col==="ventes"&&/^lot:/.test(e.target.value)){const L0=lotDeVente({produitId:e.target.value});if(L0){const set=(k,v)=>{const el=$("#"+k);if(el){el.value=String(v).replace(".",",");el.dispatchEvent(new Event("input",{bubbles:true}))}};set("quantite",1);set("prixTTC",L0.tot);set("remise",L0.rem||"");const pk=$("#packaging");if(pk)pk.value="Bundle"}}
  if(e.target.id==="produitId"&&current&&current.col==="ventes"&&!current.id){const box=$("#trLines");const p=prod(e.target.value);if(box&&p){const base=box.querySelector(".line .trNom");const h=prepBase(p);
    const pk=$("#packaging");if(pk&&isPrestation(p))pk.value="Aucun";else if(pk&&isBundle(p))pk.value="Bundle";else if(pk&&pk.value==="Bundle")pk.value="Standard";
    if(isPose(p)&&!box.children.length)box.insertAdjacentHTML("beforeend",trLine({nom:"Pose",heures:n(S.reglages.poseBaseH)||1.5}));
    else if(isRemise(p)&&!box.children.length)box.insertAdjacentHTML("beforeend",trLine({nom:"Remise en forme",heures:n(S.reglages.remiseH)}));
    else if(!box.children.length&&h)box.insertAdjacentHTML("beforeend",trLine({nom:"Préparation de base",heures:h}));
    else if(base&&base.value==="Préparation de base")base.closest(".line").querySelector(".trH").value=fmtDuree(h)}}
  if(e.target.id==="docFile"&&e.target.files[0]){docUploaded(e.target.files[0]);return}
  if(e.target.id==="mediaFile"&&e.target.files.length){mediaChosen([...e.target.files]);return}
  if(e.target.id==="attFile"&&e.target.files[0])uploadFile(e.target.files[0]);
  else if(e.target.classList&&e.target.classList.contains("mtId")){const m=S.matieres.find(x=>x.id===e.target.value);const u=e.target.closest(".line").querySelector(".u");if(u)u.textContent=m&&m.unite?m.unite:"×";livePreview()}
  else if(e.target.classList&&e.target.classList.contains("trNom")){const ln=e.target.closest(".line");ln.querySelector(".trLib").hidden=e.target.value!=="Autre";const h=ln.querySelector(".trH");h.value=fmtDuree(TRAVAUX[e.target.value]??0);livePreview()}
  else if(e.target.closest("#form"))livePreview();
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#sheet").hidden)closeSheet()});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches&&e.target.matches('.row[role="button"]'))e.target.click()});


/* ---------- référentiel modifiable (modèles, couleurs) ---------- */
const DEFAULT_COULEURS=[
  ["Noir Naturel","NN",0],["Brun Naturel","BN",0],["Châtain","CHT",0],["Gris Naturel","GR",0.07],
  ["Blond Doré","BD",0.05],["Blond Miel","BM",0.05],["Blond Platine","BP",0.07],["Décoloré","DEC",0.07],
  ["Rouge Cerise","RC",0.05],["Burgundy","BG",0.05],["Auburn","AU",0.05],["Cuivré","CU",0.06],["Ginger","GI",0.06],
  ["Mèches Caramel","MC",0.04],["Highlights","HL",0.04],["Balayage","BAL",0.06],["Ombré","OM",0.08],
  ["Rose Poudré","RP",0.1],["Violet Prune","VP",0.1],["Bleu Électrique","BE",0.1],["Vert Émeraude","VE",0.1],["Jaune Pastel","JP",0.1]
].map(([nom,code,bonus])=>({nom,code,bonus}));
function refCouleurs(){const r=S.referentiel&&Array.isArray(S.referentiel.couleurs)?S.referentiel.couleurs:null;return r&&r.length?r:DEFAULT_COULEURS}
function refModeles(){const r=S.referentiel&&Array.isArray(S.referentiel.modeles)?S.referentiel.modeles:null;return r&&r.length?r:Object.entries(MODEL_CODES).map(([nom,code])=>({nom,code}))}
function bonusModele(nom){const m=refModeles().find(x=>x.nom===nom);if(m&&m.bonus!=null&&m.bonus!=="")return n(m.bonus);return (BONUS["Texture"][nom])||0}
function codeModele(nom){const m=refModeles().find(x=>x.nom===nom);return m?m.code:(MODEL_CODES[nom]||"")}
function codeCouleur(nom){const c=refCouleurs().find(x=>x.nom===nom);return c?c.code:(COLOR_CODES[nom]||"")}
function bonusCouleur(nom){if(!nom||nom==="Naturelle")return 0;const c=refCouleurs().find(x=>x.nom===nom);if(c)return n(c.bonus);return (BONUS["Couleur spéciale"][nom])||0}

/* ---------- société ---------- */
const DEF_SOCIETE={denomination:"EUGCEO",forme:"SASU",capital:1000,adresse:"",cpVille:"",siren:"",siret:"",eori:"",villeRcs:"",tvaIntra:"",president:"",email:"",site:"",iban:"",bic:"",titulaire:"",
  debutExercice:"2026-10-12",finExercice:"2027-12-31",banqueDebut:0,apportNature:500,tva:"Non",tauxTva:0.2,isTauxReduit:0.15,isPlafond:42500,isTauxNormal:0.25,
  conditions:"Paiement à réception de la facture.",mention:""};
function soc(){return{...DEF_SOCIETE,...(S.societe||{})}}

/* ---------- numérotation ---------- */
function nextRef(col,prefix,digits){let max=0;for(const x of S[col]){const m=String(x.ref||x.numero||"").match(new RegExp("^"+prefix.replace(/[-]/g,"\\-")+"(\\d+)$"));if(m)max=Math.max(max,Number(m[1]))}return prefix+String(max+1).padStart(digits,"0")}
/* ---------- ambassadrices : code choisi, -X % pour la cliente (une fois), cagnotte en euros pour l'ambassadrice ---------- */
function RP(){const r=S.reglages||{};return{pct:n(r.parrainPct)||10,min:n(r.parrainMin)||150,delai:n(r.parrainDelai)||14}}
function normCode(s){return String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,20)}
function nomSimple(s){return String(s||"").replace(/^\s*\[test\]\s*/i,"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim()}
function telSimple(t){const d=String(t||"").replace(/\D/g,"");return d.length>=9?d.slice(-9):""}
function estTest(nom){return/^\s*\[test\]/i.test(nom||"")}
/* même règle que la base (est_titulaire) : même e-mail, ou même téléphone, ou même nom si ni e-mail ni téléphone connus */
function estTitulaire(c,nom,email,tel){const em=String(email||"").toLowerCase().trim(),tl=telSimple(tel),nm=nomSimple(nom);
  return!!((em&&String(c.email||"").toLowerCase()===em)||(tl&&telSimple(c.telephone)===tl)||(!c.email&&!telSimple(c.telephone)&&nm&&nomSimple(c.cliente)===nm))}
function ambDe(nom,email,tel){return(S.codes||[]).find(c=>estTitulaire(c,nom,email,tel))||null}
function tauxAmb(c){const R=RP();const g=k=>c&&c[k]!==""&&c[k]!=null?n(c[k]):null;return{pf:g("pctFilleule")??R.pct,pg:g("pctGain")??R.pct,min:g("min")??R.min}}
function addDays(d,k){const x=new Date((d||today())+"T12:00:00");x.setDate(x.getDate()+k);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")}
function netCreations(v){return r2(venteBrut(v)-n(v.remise))}
/* même calcul que la base (_parrainage_etat) */
function etatAmb(c,exclId){
  const R=RP(),t=today(),T=tauxAmb(c);const vs=S.ventes.filter(v=>v.id!==exclId&&dansCA(v));const cmd=new Map();
  for(const v of vs){if(v.codePromo!==c.id||estTest(v.client))continue;const k=v.paiementId||v.id;
    const o=cmd.get(k)||{payee:true,d:"",cliente:v.client,date:v.date,ca:0,gain:0};o.payee=o.payee&&v.statut==="Payée";
    const dd=v.dateEncaissement||v.date||"";if(dd>o.d)o.d=dd;const net=netCreations(v);o.ca=r2(o.ca+net);
    o.gain=r2(o.gain+net*(v.parrainGainPct!==""&&v.parrainGainPct!=null?n(v.parrainGainPct):T.pg)/100);cmd.set(k,o)}
  let gains=0,att=0,ca=0;const list=[];
  for(const o of cmd.values()){o.acquis=addDays(o.d,R.delai);o.ok=o.payee&&o.acquis<=t;if(o.ok)gains+=o.gain;else att++;ca+=o.ca;list.push(o)}
  list.sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const utilise=r2(vs.filter(v=>v.cagnotteCode===c.id).reduce((s2,v)=>s2+n(v.cagnotteMontant),0));
  return{...T,gains:r2(gains),utilise,solde:Math.max(0,r2(gains-utilise)),enAttente:att,commandes:list,ca:r2(ca)}
}
function dejaParrainee(d,exclId){return S.ventes.some(v=>v.id!==exclId&&v.codePromo&&dansCA(v)&&(d.email||telSimple(d.telephone)||d.client)&&estTitulaire({cliente:v.client,email:v.email,telephone:v.telephone},d.client,d.email,d.telephone))}
/* la promotion en % ne vaut qu'entre ses dates (dates vides = toujours) */
function lotPctActif(j){const R=S.reglages||{};j=j||today();if(!(n(R.lotBundlePct)>0))return 0;if(R.lotPctDebut&&j<R.lotPctDebut)return 0;if(R.lotPctFin&&j>R.lotPctFin)return 0;return n(R.lotBundlePct)}
function lotVente(d){const p=prod(d.produitId);const R=S.reglages||{};const t=n(R.lotBundleTaille)||3,rm=n(R.lotBundleRemise),pc=lotPctActif(d.date);if(!isBundle(p))return 0;const q=Math.max(1,n(d.quantite)||1);
  if(pc>0)return q>=t?Math.min(r2(q*n(d.prixTTC)*pc/100),margeVente(d)):0;if(!(rm>0))return 0;return Math.min(Math.floor(q/t)*rm,margeVente(d))}
/* texte de la remise par lot, partout pareil */
function lotTexte(j){const R=S.reglages||{};const t=n(R.lotBundleTaille)||3;if(lotPctActif(j))return"−"+n(R.lotBundlePct)+" % dès "+t+" bundles";if(n(R.lotBundleRemise)>0)return"−"+Math.round(n(R.lotBundleRemise))+" € par lot de "+t+" bundles";return""}
function sousTotalVente(d){return venteBrut(d)}
/* marge disponible avant le prix plancher, pour cette vente */
function margeVente(d){const p=prod(d.produitId);const pp=p?coutVente(p,d):null;const q=Math.max(1,n(d.quantite)||1);return pp?Math.max(0,r2(venteBrut(d)-pp.plancher*q)):sousTotalVente(d)}
function checkCode(d){
  const site=current&&current.orig&&current.orig.origine==="site";const edit=current&&current.orig&&current.orig.codePromo;
  const code=normCode(d.codePromo);
  if(code&&d.cagnotteCode)return{err:"Pas de cumul : soit le code d'une ambassadrice, soit la cagnotte."};
  if(!code)return{};
  const c=(S.codes||[]).find(x=>x.id===code);
  if(!c)return{err:"Code inconnu : "+code+"."};
  if(c.actif===false&&!edit)return{err:"Le code "+code+" est désactivé."};
  if(estTitulaire(c,d.client,d.email,d.telephone))return{err:"C'est le code de "+(c.cliente||"cette ambassadrice")+" : elle ne peut pas l'utiliser pour elle-même."};
  const T=tauxAmb(c);
  if(!site&&!edit&&sousTotalVente(d)<T.min)return{err:"Ce code demande un achat d'au moins "+eur(T.min)+" (ici "+eur(sousTotalVente(d))+")."};
  if(!site&&dejaParrainee(d,current&&current.id))return{err:(d.client||"Cette cliente")+" a déjà profité d'un code d'ambassadrice : c'est une fois par cliente."};
  return{ok:true,c,T,remise:Math.min(r2(sousTotalVente(d)*T.pf/100),margeVente(d))};
}
function setRemise(d,want){const el=$("#remise");if(!el)return;const rp=n(d.remisePrix);if(el.value===""||n(el.value)===r2(n(current.autoRemise)+rp)){const v=r2(want+rp);el.value=String(v).replace(".",",");d.remise=v}current.autoRemise=want}
/* vendu sous le prix de base : la différence devient une remise */
function rpMaj(){const b=n(($("#prixBase")||{}).value),pc=n(($("#remisePct")||{}).value),o=$("#rpOut");if(!o)return;const r=pc>0&&b>0?Math.round(b*(1-pc/100)):b;o.innerHTML=b>0?(r<b?`${eurC(r)} <s class="muted" style="font-size:14px">${eurC(b)}</s>`:eurC(b)):"—";const sp=$("#site_prix");if(sp&&b>0&&(pc>0||sp.dataset.auto==="1")){sp.value=String(r).replace(".",",");sp.dataset.auto=pc>0?"1":""}}
document.addEventListener("input",e=>{if(e.target.id==="remisePct"||e.target.id==="prixBase")rpMaj()});
document.addEventListener("change",e=>{const t=e.target;if((t.id==="remise"||t.id==="dv_remise")&&/%/.test(t.value)){const pc=n(t.value.replace("%",""));let base=0;
  if(t.id==="remise")base=Math.max(1,n(($("#quantite")||{}).value)||1)*n(($("#prixTTC")||{}).value)+n(($("#supplements")||{}).value);
  else document.querySelectorAll("#dvLines .line, .line.dv").forEach(l=>{const ins=l.querySelectorAll("input");let q=1,pr=0;ins.forEach(i=>{if(/qte|Qte|qty/i.test(i.className+i.name))q=n(i.value)||1;if(/prix|Prix/i.test(i.className+i.name))pr=n(i.value)});base+=q*pr});
  const v=r2(base*pc/100);t.value=v?String(v).replace(".",","):"";t.dispatchEvent(new Event("input",{bubbles:true}));toast("Remise de "+pc+" % = "+eur(v))}});
function remisePrixSet(rpu){const q=Math.max(1,n(($("#quantite")||{}).value)||1);const eu=$("#remisePrixU"),et=$("#remisePrix"),er=$("#remise");if(!eu||!et||!er)return;
  const old=n(et.value),neu=r2(n(rpu)*q);eu.value=rpu?String(r2(rpu)):"";et.value=neu?String(neu):"";const v=r2(Math.max(0,n(er.value)-old+neu));er.value=v?String(v).replace(".",","):""}
function prixSousBase(){if(!current||current.col!=="ventes")return;const el=$("#prixTTC");const base=current.autoPrix;if(!el||!(base>0))return;const v=n(el.value);
  if(v>0&&v<base){const rpu=r2(n(($("#remisePrixU")||{}).value)+base-v);el.value=String(base).replace(".",",");remisePrixSet(rpu);toast("Vendu "+eur(v)+" au lieu de "+eur(base)+" : la différence ("+eur(r2(base-v))+" par pièce) est comptée en remise.")}
  livePreview()}
function pvCode(d){
  const box=$("#pvCode");if(!box)return;const out=[];const amb=ambDe(d.client,d.email,d.telephone);
  const st=amb?etatAmb(amb,current&&current.id):null;
  const cb=$("#cagBox");if(cb)cb.hidden=!(d.cagnotteCode||(st&&st.solde>0));
  if(amb)out.push(`<span>${esc(d.client||amb.cliente)} est ambassadrice (code <span class="code">${esc(amb.id)}</span>) : cagnotte <b class="num">${eur(st.solde)}</b>${st.enAttente?` · ${st.enAttente} commande${st.enAttente>1?"s":""} en attente`:""}</span>`);
  if(d.cagnotteCode&&amb){const want=Math.min(st.solde,margeVente(d));setRemise(d,want);out.push(`<span>Cagnotte utilisée : remise <b class="num">${eur(want)}</b>${want<st.solde?` (le reste, ${eur(r2(st.solde-want))}, est gardé)`:""}.</span>`)}
  const ck=checkCode(d);
  if(ck.err)out.push(`<span class="err">${esc(ck.err)}</span>`);
  else if(ck.ok){setRemise(d,ck.remise);out.push(`<span>Code ${esc(ck.c.id)} (${esc(ck.c.cliente||"")}) : −${ck.T.pf} % → remise <b class="num">${eur(ck.remise)}</b>. L'ambassadrice gagnera ${ck.T.pg} % de ce que paie la cliente, ${RP().delai} jours après le paiement.</span>`)}
  const lot=!d.cagnotteCode&&!ck.ok&&!ck.err?lotVente(d):0;
  if(lot>0){setRemise(d,lot);out.push(`<span>${esc(lotTexte())} : remise <b class="num">${eur(lot)}</b> appliquée.</span>`)}
  else if(!d.cagnotteCode&&!ck.ok&&current.autoRemise!==undefined){const el=$("#remise");if(el&&n(el.value)===current.autoRemise){el.value="";d.remise=""}current.autoRemise=undefined}
  box.innerHTML=out.join("")||`<span>Si la cliente vient de la part d'une ambassadrice, écris son code ici.</span>`;
}
function toggleCagnotte(on){
  const d=formData();const amb=ambDe(d.client,d.email,d.telephone);
  const cc=$("#cagnotteCode"),cl=$("#cagnotteLe"),box=$("#utiliserCagnotte");
  if(on){const st=amb?etatAmb(amb,current&&current.id):null;
    if(!st||!st.solde){box.checked=false;toast(amb?"Sa cagnotte est vide pour l'instant":"Cette cliente n'est pas ambassadrice");return}
    cc.value=amb.id;cl.value=d.date||today();const pc=$("#codePromo");if(pc)pc.value="";
  }else{cc.value="";cl.value="";const el=$("#remise");if(el&&current.autoRemise!==undefined&&n(el.value)===current.autoRemise){el.value="";current.autoRemise=undefined}}
  livePreview();
}
/* prix plancher de chaque produit en ligne, gardé pour le paiement sur le site (jamais montré au public) */
function plancherSite(p){const pp=prixPlancher(p,prepBase(p),isPrestation(p)?"Aucun":isBundle(p)?"Bundle":"Standard");return pp?pp.plancher:""}
let syncPl=false;
async function syncPlanchers(){
  if(syncPl||!db||!canWrite||!S.reglagesOk||!S.loaded.has("produits"))return;syncPl=true;
  try{for(const p of S.produits){if(!(p.site&&p.site.enLigne))continue;const v=plancherSite(p);if(v!==""&&n(p.plancherSite)!==v){try{await db.collection("produits").doc(p.id).update({plancherSite:v})}catch(_){}}}}finally{syncPl=false}
}
/* code automatique : 2 premières lettres de chacun des deux premiers mots du nom + 4 chiffres, jamais déjà pris (ex. Aïcha Dupont → AIDU4821) */
function codeAuto(nom){const m=nomSimple(nom).replace(/[^a-z ]/g,"").split(" ").filter(Boolean);const pre=((m[0]||"").slice(0,2)+((m[1]||"").slice(0,2)||"EC")).toUpperCase()||"EUGC";const pris=new Set((S.codes||[]).map(c=>c.id));
  for(let i=0;i<500;i++){const c=pre+String(Math.floor(Math.random()*10000)).padStart(4,"0");if(!pris.has(c))return c}return pre+Date.now().toString().slice(-6)}
function fAmb(d){const R=RP();
  return`${d.id?`<p class="note">Code <span class="code">${esc(d.id)}</span></p>`:F("code","Code",inp("code",d.code,'autocomplete="off" autocapitalize="characters" style="text-transform:uppercase" placeholder="Créé automatiquement"'),"Il se crée tout seul : 2 lettres du prénom, 2 lettres du nom et 4 chiffres (ex. AIDU4821). Tu peux aussi l'écrire toi-même.")}
  ${F("cliente","Nom et prénom",inp("cliente",d.cliente,'autocomplete="off" required'))}
  <div class="two">${F("email","E-mail",inp("email",d.email,'type="email" autocomplete="off"'))}${F("telephone","Téléphone",inp("telephone",d.telephone,'type="tel"'))}</div>
  <p class="hint">L'e-mail ou le téléphone sert à la reconnaître : elle ne peut pas utiliser son propre code, et c'est comme ça qu'elle accède à sa cagnotte sur le site.</p>
  <div class="two">${F("pctFilleule","Remise pour la cliente (%)",inp("pctFilleule",d.pctFilleule,'inputmode="decimal" placeholder="'+R.pct+'"'))}${F("pctGain","Gain de l'ambassadrice (%)",inp("pctGain",d.pctGain,'inputmode="decimal" placeholder="'+R.pct+'"'))}</div>
  ${F("min","Achat minimum (€)",inp("min",d.min,'inputmode="decimal" placeholder="'+R.min+'"'),"Laisse vide pour garder les valeurs des Réglages des prix.")}
  ${F("actif","Code actif",sel("actif",["Oui","Non"],d.actif===false||d.actif==="Non"?"Non":"Oui"),"Un code désactivé ne marche plus, mais sa cagnotte reste utilisable.")}`;
}
function pAmbassadrices(){
  const R=RP();const rows=(S.codes||[]).map(c=>({c,e:etatAmb(c)})).sort((a,b)=>(b.c.actif!==false)-(a.c.actif!==false)||b.e.ca-a.e.ca||String(a.c.cliente||"").localeCompare(String(b.c.cliente||"")));
  return`${pageHead("Ambassadrices","Les clientes choisies qui font connaître la Maison. Une cliente qui utilise leur code a une remise sur ses créations, une seule fois, à partir d'un minimum d'achat. L'ambassadrice gagne un pourcentage de ce que paie la cliente, en euros, "+R.delai+" jours après le paiement. Sa cagnotte s'utilise sur ses propres achats, jamais sous le prix plancher.")}
  ${db&&canWrite?`<button type="button" class="btn" data-act="new-amb">+ Nouvelle ambassadrice</button>`:""}
  <div class="list">${rows.map(({c,e})=>`<button class="row" data-act="edit" data-col="codes_promo" data-id="${esc(c.id)}"><span class="t">${esc(c.cliente||"Ambassadrice")}${c.actif===false?' <span class="chip">désactivé</span>':""}</span><span class="v"><span class="code">${esc(c.id)}</span></span>
    <span class="s">−${e.pf} % cliente · ${e.pg} % pour elle · dès ${eur(e.min)}<br>${e.commandes.length?`${e.commandes.length} commande${e.commandes.length>1?"s":""} · ${eur(e.ca)} de ventes apportées`:"Pas encore de commande"} · cagnotte <b>${eur(e.solde)}</b>${e.enAttente?` · ${e.enAttente} en attente`:""}${e.utilise?` · ${eur(e.utilise)} déjà utilisés`:""}</span></button>`).join("")||`<div class="empty">Aucune ambassadrice pour l'instant.</div>`}</div>
  <p class="note">Les taux par défaut se changent dans Réglages des prix ; chaque ambassadrice peut avoir les siens.</p>`;
}
/* cliente, articles, date ou montants de la facture : si l'un d'eux change, il faut un avoir (pas pour la date d'encaissement ni le moyen de paiement) */
function factChange(a,b){const k=v=>JSON.stringify([v.client,v.adresse||"",v.complement||"",v.ville||"",v.date,v.produitId||"",v.designation||"",n(v.quantite)||1,n(v.prixTTC),(v.supDetail||[]).map(x=>[x.nom,n(x.montant)]),(v.articles||[]).map(x=>[x.produitId,n(x.qte),n(x.prixU)]),n(v.remise),n(v.port),venteTotal(v)]);return k(a)!==k(b)}
function nextAvoir(date){const y=(date||today()).slice(0,4);let max=0;for(const v of S.ventes)for(const a of (v.avoirs||[])){const m=String(a.numero||"").match(new RegExp("^AV-"+y+"-(\\d+)$"));if(m)max=Math.max(max,Number(m[1]))}return"AV-"+y+"-"+String(max+1).padStart(3,"0")}
function nextFacture(date){const y=(date||today()).slice(0,4);return nextRef("ventes","EC-"+y+"-",3)}


/* après une nouvelle vente : Tap to Pay, ou facture envoyée par e-mail, SMS, WhatsApp */
async function venteApres(id,m){const v=S.ventes.find(x=>x.id===id);if(!v){setTimeout(()=>venteApres(id,m),500);return}
  const tot=venteReste(v)>0?venteReste(v):venteTotal(v);const partiel=tot<venteTotal(v);
  if(m==="tap"){current={col:"tap"};const sh=$("#sheet");sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Plus tard</button><h2>Tap to Pay</h2></div></div>
    <div class="wrap" style="display:flex;flex-direction:column;gap:16px;padding-top:20px"><span class="dk-l">À encaisser · ${esc(v.client||"")}</span><b class="tap-m">${eurC(tot)}</b>
    <button class="btn" data-act="tap-qonto" data-m="${esc(String(r2(tot).toFixed(2)).replace(".",","))}">Ouvrir Qonto</button>
    <ol class="note" style="margin:0;padding-left:20px;line-height:1.9"><li>Dans Qonto, touchez <b>Tap to Pay</b>.</li><li>Entrez ce montant (il est aussi copié : collez-le si Qonto le permet).</li><li>La cliente pose sa carte ou son téléphone.</li><li>Quand Qonto affiche ✓, touchez le bouton ci-dessous.</li></ol>
    <button class="btn ghost" data-act="tap-ok" data-id="${esc(v.id)}">Paiement accepté</button><p class="note">« Plus tard » : la vente reste à encaisser.</p></div>`;sh.hidden=false;document.body.style.overflow="hidden";return}
  if(m==="mail"){S.page="facture";S.pageId=v.id;window.scrollTo(0,0);render();toast("Facture prête : touchez « Envoyer par e-mail »",6000);return}
  const t=await assurerJeton(v);const url=t?PAY_SITE+t:"";const prenom=String(v.client||"").split(/\s+/).find(x=>x&&x!==x.toUpperCase())||"";
  const txt=`Bonjour${prenom?" "+prenom:""}, voici votre facture EUGCEO ${v.numero||""} ${partiel?"(reste à régler : "+eur(tot)+")":"d'un montant de "+eur(tot)}.${url?" Vous pouvez la régler ici : "+url:""} Merci pour votre confiance. La Maison EUGCEO`;
  const tel=String(v.telephone||"").replace(/[^\d+]/g,"").replace(/^0(\d{9})$/,"+33$1");
  const lien=m==="wa"?"https://wa.me/"+tel.replace(/^\+/,"")+"?text="+encodeURIComponent(txt):"sms:"+tel+"?&body="+encodeURIComponent(txt);
  window.open(lien,"_blank");toast(m==="wa"?"WhatsApp s'ouvre avec le message prêt":"Le SMS s'ouvre avec le message prêt",5000)}

/* après un achat : ce que coûte vraiment la pièce, et ce que rapporte le prix de vente */
function achatCarte(p,a,avant){const ap=coutPiece(p);const q=n(a.quantite)||1;const pu=r2(prixAchatEur(a));const fr=n(a.frais)>0?r2(n(a.frais)/q):0;
  const sansPrix=!(n(p.prixBase)>0)&&!(p.site&&n(p.site.prix)>0);const sug=sansPrix?prixBaseConseille(p):0;const sous=ap.prix>0&&ap.prix<ap.plancher;
  const L=(l,v)=>`<div class="kt"><span>${l}</span><span class="num">${v}</span></div>`;
  const sh=$("#sheet");sh.innerHTML=`<div class="sheet-head"><div class="wrap"><button class="linkbtn" data-act="close">Fermer</button><h2>Achat enregistré</h2></div></div>
  <div class="wrap" style="display:flex;flex-direction:column;gap:14px;padding-top:16px;max-width:560px">
   <div><span class="dk-l">${esc(designation(p)||p.code||"")}</span></div>
   <div class="kbox">
    ${L("Cette commande, par pièce",eur(r2(pu+fr))+` <small class="muted">(${eur(pu)}${fr?" + "+eur(fr)+" de frais":" · frais non saisis"})</small>`)}
    ${L("Coût réel d'une pièce",(avant.deja&&Math.abs(avant.revient-ap.revient)>0.004?`<s class="muted">${eur(avant.revient)}</s> → `:"")+`<b>${eur(ap.revient)}</b>`)}
    ${ap.prix>0&&!sansPrix?L("Prix de vente","<b>"+eur(ap.prix)+"</b>")+L("Bénéfice par vente",`<b style="color:${ap.ben>0?"var(--ok,#2f6b47)":"var(--bad)"}">${eur(ap.ben)}</b> (${ap.pct} %)`):""}
    ${L("Plancher",eur(ap.plancher)+(ap.prix>0&&!sansPrix?(sous?` <b style="color:var(--bad)">⚠ prix en dessous</b>`:" ✓"):""))}
   </div>
   ${sansPrix?`<p class="note">Cet article n'a pas encore de prix de vente. Prix proposé (achat × ${String(n(S.reglages.multPrix)||2).replace(".",",")}, jamais sous le plancher) :</p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><input id="acPrix" inputmode="decimal" value="${sug||""}" style="width:110px"> €<button class="btn" data-act="ac-prix" data-id="${esc(p.id)}">Mettre ce prix</button></div>`
   :sous?`<p class="note">Le prix ne couvre plus le coût, la marge minimale et les frais. Rien ne change sans vous.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" data-act="close">Garder ${eur(ap.prix)}</button><button class="btn" data-act="ac-prix" data-id="${esc(p.id)}" data-v="${Math.ceil(ap.plancher/(n(S.reglages.arrondi)||5))*(n(S.reglages.arrondi)||5)}">Passer à ${eur(Math.ceil(ap.plancher/(n(S.reglages.arrondi)||5))*(n(S.reglages.arrondi)||5))}</button></div>`:""}
  </div>`;sh.hidden=false;document.body.style.overflow="hidden";sh.scrollTop=0}
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="ac-prix"]');if(!b)return;const p=prod(b.dataset.id);if(!p||!db)return;
  const v=n(b.dataset.v||($("#acPrix")||{}).value);if(!(v>0)){toast("Indiquez un prix");return}
  try{const up={prixBase:v,modifieLe:new Date().toISOString(),...(p.site?{site:{...p.site,prix:v}}:{})};await db.collection("produits").doc(p.id).update(up);Object.assign(p,up);closeSheet(true);toast("Prix de vente : "+eur(v));render()}catch(err){toast(dbErr(err))}});

/* suivi des colis La Poste : relire maintenant, ou marquer une notification de colis comme vue */
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="colis-maj"],[data-act="colis-vu"]');if(!b)return;e.stopPropagation();
  if(b.dataset.act==="colis-maj"){b.disabled=true;try{const{data,error}=await sb.functions.invoke("colis-suivi",{body:{}});if(error)throw error;
    toast(data&&data.error==="non_configure"?"Clé La Poste absente":data&&data.colis?(data.changes?data.changes+" colis mis à jour":"Aucun changement")+" · "+data.colis+" suivi"+(data.colis>1?"s":""):"Aucun colis en cours à suivre")}catch(err){toast("Le suivi n'a pas pu être lu")}b.disabled=false;return}
  const v=S.ventes.find(x=>x.id===b.dataset.id);if(!v||!db)return;const L=S.ventes.filter(x=>x.colisNotif&&(x.numeroSuivi&&x.numeroSuivi===v.numeroSuivi||x.id===v.id));
  try{for(const x of L){await db.collection("ventes").doc(x.id).update({colisNotif:false});x.colisNotif=false}render()}catch(err){toast(dbErr(err))}},true);
/* copier une valeur (EORI, SIRET…) dans le presse-papiers */
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="copier"]');if(!b)return;e.stopPropagation();const v=b.dataset.v||"";
  (navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(()=>toast("Copié : "+v)).catch(()=>toast(v))},true);

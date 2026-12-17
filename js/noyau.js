"use strict";

/* ---------- Référentiel (repris du classeur, onglet RÉFÉRENTIEL) ---------- */
const MODEL_CODES={"Bob":"BOB","Body Wave":"BW","Boucle Customisé":"BCU","Burmese Curly":"BC","Loose Deep":"LD","Loose Wave":"LWV","Pixie Curly":"PC","Ponytail":"PT","Straight":"ST","Water Wave":"WW","Deep Wave":"DW","Kinky Curly":"KC","Kinky Straight":"KS","Jerry Curly":"JC","Afro Curly":"AC","Yaki Straight":"YS","Pose (prestation)":"POSE","Remise en forme (prestation)":"REMISE","Coloration (prestation)":"COLO"};
const COLOR_CODES={"Noir Naturel":"NN","Brun Naturel":"BN","Gris Naturel":"GR","Blond Doré":"BD","Blond Platine":"BP","Rouge Cerise":"RC","Burgundy":"BG","Ginger":"GI","Mèches Caramel":"MC","Rose Poudré":"RP","Violet Prune":"VP","Bleu Électrique":"BE","Vert Émeraude":"VE","Jaune Pastel":"JP","Ombré":"OM"};
const T_CODES={"Lace Wig":"LW","Frontal Wig":"FW","Closure Wig":"CW","Full Lace Wig":"FL","360 Lace Wig":"360","Glueless Wig":"GL","Demi-tête (Half Wig)":"HW","U-Part Wig":"UP","V-Part Wig":"VP","Ponytail (Queue de cheval)":"PT","Bundle (Tissage)":"BU","Closure":"CL","Frontal":"FR","13x6":"13X6","13x4":"13X4","7x7":"7X7","6x6":"6X6","5x5":"5X5","4x4":"4X4","2x6":"2X6","2x4":"2X4","T-Part":"T-PART","Ultra HD Lace":"UHD","HD Lace":"HD","Transparent Lace":"TR","Raw Hair":"RAW","Virgin Hair":"VIR","Remy Hair":"REM","Burmese Hair":"BUR","Cambodian Hair":"CAM","Human Hair":"HUM","Brazilian Hair":"BRZ","Mongolian Hair":"MON","Peruvian Hair":"PER","Malaysian Hair":"MAL","Indian Hair":"IND","Vietnamese Hair":"VIE","Simple (SD)":"SD","Doublé (DD)":"DD","Super doublé (SDD)":"SDD"};
const L={
  constructions:["Lace Wig","Frontal Wig","Closure Wig","Full Lace Wig","360 Lace Wig","Glueless Wig","Demi-tête (Half Wig)","U-Part Wig","V-Part Wig","Ponytail (Queue de cheval)","Bundle (Tissage)","Closure","Frontal"],
  laceTailles:["13x6","13x4","7x7","6x6","5x5","4x4","2x6","2x4","T-Part"],
  laceQualites:["Ultra HD Lace","HD Lace","Transparent Lace"],
  cheveux:["Raw Hair","Virgin Hair","Remy Hair","Burmese Hair","Cambodian Hair","Human Hair","Brazilian Hair","Mongolian Hair","Peruvian Hair","Malaysian Hair","Indian Hair","Vietnamese Hair"],
  paiements:["Carte bancaire","Virement","PayPal","Espèces","Chèque","Autre"],
  statutsVente:["Payée","En attente de paiement","Annulée","Remboursée"],
  devises:["EUR","USD","CNY"],
  categories:["Matériel et équipements (amortis)","Frais de douane et d'import","Transport des achats","Expédition des commandes","Packaging et emballages","Produits de travail (colle, teinture…)","Petit matériel et outillage","Fournitures de bureau","Publicité, photos, impressions","Site internet, logiciels, abonnements","Honoraires (comptable, juridique)","Frais d'immatriculation et formalités","Assurances","Frais bancaires et commissions","Téléphone et internet","Déplacements, hébergement, repas","Loyer et charges du local","Formation","Cadeaux et échantillons clientes","Autres charges"],
  natures:{"Capital social versé":1,"Apport en compte courant d'associé":1,"Emprunt reçu":1,"Subvention reçue":1,"Remboursement de TVA reçu":1,"Autre entrée d'argent":1,"Remboursement de compte courant":-1,"Remboursement d'emprunt":-1,"Paiement de la TVA":-1,"Paiement de l'impôt sur les sociétés":-1,"Autre sortie d'argent":-1,"Dépôt d'espèces à la banque":1,"Retrait d'espèces pour la caisse":-1},
  motifs:{"Retour cliente":1,"Perte ou défaut":-1,"Usage interne / démonstration":-1,"Échantillon offert":-1,"Inventaire : surplus trouvé":1,"Inventaire : manquant":-1,"Transformation (sortie)":-1,"Transformation (entrée)":1},
  destinations:["France métropolitaine","Union européenne","Guyane","Guadeloupe","Martinique","La Réunion","Mayotte","Suriname","Autre pays hors UE"],
  packaging:["Aucun","Bundle","Standard","Premium","Signature"],
  typesBundle:["Simple (SD)","Doublé (DD)","Super doublé (SDD)"],
  frequences:{"Mensuel":1,"Trimestriel":3,"Annuel":12}
};
const DEF_REGLAGES={tauxH:25,transport:8,packStandard:3,packPremium:7,packSignature:15,expedition:6,tempsDefaut:0.5,tauxPrest:15,fraisVente:0.12,margeMin:0.3,coefBase:1.45,poseH1:2,posePrix1:35,poseH2:4,posePrix2:70,poseBaseH:1.5,poseBasePrix:35,posePasH:0.5,posePasPrix:10,pose_simple:35,pose_layers:65,pose_tissage:70,remisePrix:35,remiseH:1,livraisonFR:12.99,livraisonDOM:19,acomptePct:40,coefBaseBundle:1.5,packBundle:1,transportBundle:2,arrondi:5,parrainPct:10,parrainMin:150,lotBundleTaille:3,lotBundleRemise:15,lotBundlePct:0,lotPctNom:"",lotPctDebut:"",lotPctFin:"",coefMatieres:2,sup_coloration_p:40,sup_coloration_b:15,sup_decoloration_p:60,sup_decoloration_b:20,sup_lissage_p:20,sup_lissage_b:8,sup_layers_p:25,sup_layers_b:0,sup_customisation_p:25,sup_customisation_b:0,sup_bouclage_p:25,sup_bouclage_b:10,sup_coupe_p:15,sup_coupe_b:5,sup_plucking_p:15,sup_plucking_b:0,parrainPlafond:250,parrainDelai:14};
/* Bonus du coefficient (onglet RÉFÉRENTIEL du classeur) */
const BONUS={
  "Construction":{"Lace Wig":0.1,"Frontal Wig":0.15,"Closure Wig":0.08,"Full Lace Wig":0.25,"360 Lace Wig":0.2,"Glueless Wig":0.08,"Demi-tête (Half Wig)":-0.2,"U-Part Wig":0.05,"V-Part Wig":0.05,"Ponytail (Queue de cheval)":0,"Bundle (Tissage)":0,"Closure":0.04,"Frontal":0.07},
  "Taille de lace":{"13x6":0.12,"13x4":0.1,"7x7":0.08,"6x6":0.06,"5x5":0.04,"4x4":0.02,"2x6":0.03,"2x4":0.02,"T-Part":0.03},
  "Qualité de lace":{"Ultra HD Lace":0.15,"HD Lace":0.1,"Transparent Lace":0.07},
  "Qualité de cheveux":{"Raw Hair":0.15,"Virgin Hair":0.1,"Remy Hair":0.08,"Burmese Hair":0.06,"Cambodian Hair":0.06,"Human Hair":0.05,"Brazilian Hair":0.05,"Mongolian Hair":0.05,"Peruvian Hair":0.04,"Malaysian Hair":0.04,"Indian Hair":0.03,"Vietnamese Hair":0.06},
  "Couleur spéciale":{"Naturelle":0,"Ginger":0.06,"Blond":0.05,"Burgundy":0.05,"Ombre":0.08,"Décoloré":0.07,"Mèches":0.04,"Fantasy":0.1},
  "Collection":{"Basique":0,"Premium":0.1,"Signature":0.25,"Unique":0.4},
  "Niveau de travail":{"Standard":0,"Styling":0.05,"Full Custom":0.12,"Luxury Finish":0.2},
  "Type de bundle":{"Simple (SD)":0,"Doublé (DD)":0.1,"Super doublé (SDD)":0.18},
  "Texture":{"Straight":0,"Bob":0,"Ponytail":0,"Yaki Straight":0.02,"Body Wave":0.02,"Kinky Straight":0.03,"Loose Wave":0.03,"Water Wave":0.04,"Deep Wave":0.04,"Loose Deep":0.04,"Indian Curly":0.05,"Jerry Curly":0.05,"Burmese Curly":0.06,"Pixie Curly":0.06,"Kinky Curly":0.06,"Afro Curly":0.06,"Boucle Customisé":0.06}
};
/* Listes modifiables depuis Référentiel (reglages/referentiel → listes) */
const LISTES=[
  {k:"constructions",t:"Constructions",b:"Construction",c:1},
  {k:"laceTailles",t:"Tailles de lace",b:"Taille de lace",c:1},
  {k:"laceQualites",t:"Qualités de lace",b:"Qualité de lace",c:1},
  {k:"cheveux",t:"Qualités de cheveux",b:"Qualité de cheveux",c:1},
  {k:"typesBundle",t:"Types de bundle",b:"Type de bundle",c:1},
  {k:"collections",t:"Collections",b:"Collection"},
  {k:"paiements",t:"Moyens de paiement"},
  {k:"categories",t:"Catégories de dépenses"}
];
let DEF_LISTES=null;
function listeDefaut(x){
  const noms=x.k==="collections"?Object.keys(BONUS["Collection"]):L[x.k];
  return noms.map(nom=>({nom,...(x.c?{code:T_CODES[nom]||""}:{}),...(x.b?{bonus:(BONUS[x.b]||{})[nom]||0}:{})}));
}
function applyListes(){
  if(!DEF_LISTES){DEF_LISTES={};LISTES.forEach(x=>DEF_LISTES[x.k]=listeDefaut(x))}
  const R=(S.referentiel&&S.referentiel.listes)||{};
  LISTES.forEach(x=>{
    const v=Array.isArray(R[x.k])&&R[x.k].length?R[x.k]:DEF_LISTES[x.k];
    if(x.k!=="collections")L[x.k]=v.map(i=>i.nom);
    if(x.c)v.forEach(i=>{if(i.code)T_CODES[i.nom]=i.code});
    if(x.b){BONUS[x.b]={};v.forEach(i=>BONUS[x.b][i.nom]=n(i.bonus))}
  });
}
function refListe(k){applyListes();const R=(S.referentiel&&S.referentiel.listes)||{};return Array.isArray(R[k])&&R[k].length?R[k]:DEF_LISTES[k]}
const PALIERS={
  longueur:[[0,-0.45],[10,-0.42],[12,-0.38],[14,-0.3],[16,-0.2],[18,-0.08],[20,-0.06],[22,-0.03],[24,0],[26,0.02],[28,0.05],[30,0.08],[32,0.11],[34,0.14],[36,0.17],[38,0.2],[40,0.23]],
  longueurBundle:[[0,-0.12],[12,-0.08],[14,-0.06],[16,-0.04],[18,0],[20,0.03],[22,0.06],[24,0.09],[26,0.12],[28,0.15],[30,0.18],[32,0.21],[34,0.24],[36,0.27],[38,0.3],[40,0.33]],
  densite:[[2,0.04],[2.2,0.06],[2.5,0.08],[3,0.11]],
  prix:[[0,0.15],[20,0.12],[40,0.1],[60,0.08],[80,0.06],[100,0.04],[120,0.03],[140,0.02],[160,0.01],[180,0],[200,-0.01],[220,-0.02],[240,-0.03],[260,-0.04],[280,-0.05],[300,-0.06]]
};
function palier(t,v){if(v===""||v==null)return 0;v=n(v);let b=null;for(const [k,x] of t){if(v>=k)b=x}return b===null?0:b}
const COLS=["produits","ventes","achats","depenses","financement","abonnements","mouvements","matieres"];
/* Travaux proposés dans la fiche de création (durée par défaut en heures, modifiable) */
const TRAVAUX={"Pose":2,"Remise en forme":1,"Préparation de base":1.5,"Coloration":1.5,"Décoloration":2,"Lissage":1,"Layers (dégradé)":1,"Customisation":1,"Bouclage":1,"Coupe":0.5,"Plucking":0.5,"Autre":0.5};
function prepBase(p){if(!p||isPrestation(p))return 0;if(p.construction==="Bundle (Tissage)")return 0;if(["Demi-tête (Half Wig)","Ponytail (Queue de cheval)"].includes(p.construction))return 0.5;return 1.5}

/* ---------- état ---------- */
/* médiateur de la consommation (adhésion du 17/12/2026 au 17/12/2029) : devis et factures */
const MEDIATEUR="Médiateur de la consommation : CM2C, 49 rue de Ponthieu, 75008 Paris · www.cm2c.net";
const S={banque:[],banqueCfg:null,devis:[],demandes:[],codes:[],referentiel:null,societe:null,page:null,pageId:null,produits:[],ventes:[],achats:[],depenses:[],financement:[],abonnements:[],mouvements:[],matieres:[],reglages:{...DEF_REGLAGES},loaded:new Set(),tab:"accueil",carnetTab:"clientes",month:ym(today()),fraisFilter:"mois",ventesFilter:"tout",stockFilter:"dispo",q:""};
NAV_KEYS=["tab","page","pageId","month","fraisFilter","ventesFilter","stockFilter","carnetTab"];navRestore();
let db=null,assets=null,user=null,myId=null,canWrite=true,dbState="wait";

/* ---------- utilitaires ---------- */
function today(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function ym(s){return (s||"").slice(0,7)}
function n(v){if(v===null||v===undefined||v==="")return 0;const x=typeof v==="number"?v:parseFloat(String(v).replace(/\s/g,"").replace(",","."));return isFinite(x)?x:0}
function r2(x){return Math.round(x*100)/100}
const fmtE=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"});
function eur(x){return fmtE.format(r2(x)).replace(/ /g," ")}
function eurC(x){const v=r2(x);return Number.isInteger(v)?eur(v).replace(/,00(?=\s|\u202f|\u00a0|€)/,""):eur(v)}
function dfr(s){if(!s)return"";const [y,m,d]=s.split("-");return d+"/"+m+"/"+y}
/* « il y a 4 min », « hier »… */
function depuis(iso){const t=Date.parse(iso);if(!t)return"";const m=Math.round((Date.now()-t)/60000);if(m<1)return"à l'instant";if(m<60)return"il y a "+m+" min";const h=Math.round(m/60);if(h<24)return"il y a "+h+" h";const j=Math.round(h/24);return j===1?"hier":"il y a "+j+" j"}
function monthName(k){const [y,m]=k.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}
function addMonths(k,d){let [y,m]=k.split("-").map(Number);m+=d;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return y+"-"+String(m).padStart(2,"0")}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function $(sel,root=document){return root.querySelector(sel)}
function toast(msg,ms){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,ms||(/\(/.test(msg)?15000:2600))}
function initials(s){s=String(s||"").trim();if(!s)return"";const i=s.indexOf(" ");const a=s[0]+(i>=0?(s[i+1]||""):(s[1]||""));return a.toUpperCase().replace(/[ÉÈÊ]/g,"E")}

/* ---------- codes produits (même règle que le classeur) ---------- */
function baseCode(p){
  if(!p.modele)return"";
  const mod=codeModele(p.modele)||initials(p.modele);
  if(isPrestation(p))return"PR-"+mod;
  const parts=[mod];
  const cons=(T_CODES[p.construction]||"")+(p.longueur?String(p.longueur):"");
  if(cons)parts.push(cons);
  if(isBundle(p)&&p.typeBundle)parts.push(T_CODES[p.typeBundle]||initials(p.typeBundle));
  const taille=p.laceTaille?(T_CODES[p.laceTaille]||String(p.laceTaille).toUpperCase().replace(/\s/g,"")):"";
  const lace=taille+(T_CODES[p.laceQualite]||"");
  if(lace)parts.push(lace);
  const de=n(p.densite);if(de)parts.push(String(Math.round(de<10?de*100:de)));
  if(p.cheveux)parts.push(T_CODES[p.cheveux]||initials(p.cheveux));
  if(p.couleur)parts.push(codeCouleur(p.couleur)||initials(p.couleur));
  return parts.join("-");
}
function codeFor(p,selfId,oldCode){
  const base=baseCode(p);if(!base)return"";
  const others=S.produits.filter(x=>x.id!==selfId);
  if(oldCode&&(oldCode===base||(oldCode.startsWith(base+"-")&&/^\d+$/.test(oldCode.slice(base.length+1))))&&!others.some(x=>x.code===oldCode))return oldCode;
  return uniqueCode(base,selfId);
}
function uniqueCode(base,selfId){
  const used=new Set(S.produits.filter(x=>x.id!==selfId).map(x=>x.code));
  if(!used.has(base))return base;
  let k=2;while(used.has(base+"-"+k))k++;return base+"-"+k;
}
function isPrestation(p){if(!p)return false;return p.type?p.type==="Prestation":n(p.prixAchat)===0}
function designation(p){
  if(!p)return"";
  let s=p.modele||"";
  if(p.longueur)s+=" "+p.longueur+"″";
  if(p.construction)s+=" · "+p.construction;
  if(p.laceTaille)s+=" "+p.laceTaille;
  if(p.laceQualite)s+=" "+p.laceQualite;
  if(p.cheveux)s+=" · "+p.cheveux;
  if(p.couleur)s+=" · "+p.couleur;
  return s;
}
function prod(id){return S.produits.find(p=>p.id===id)}

/* ---------- calculs ---------- */
/* montant des créations avant remise : quantité × prix unitaire + suppléments (coloration, matières…) */
function venteBrut(v){return r2(Math.max(1,n(v.quantite)||1)*n(v.prixTTC)+n(v.supplements))}
function venteTotal(v){return r2(venteBrut(v)-n(v.remise)+n(v.port))}
function venteEncaisse(v){
  const t=venteTotal(v);
  if(v.statut==="Payée")return t;
  if(v.statut==="Remboursée")return 0;
  if(v.statut==="Annulée")return v.avanceType==="Arrhes"?n(v.avanceMontant):0;
  return v.avanceType&&v.avanceType!=="Aucune"?n(v.avanceMontant):0;
}
function venteReste(v){return v.statut==="En attente de paiement"?r2(venteTotal(v)-venteEncaisse(v)):0}
function dansCA(v){return v.statut==="Payée"||v.statut==="En attente de paiement"}
function achatTotal(a){return r2(n(a.quantite)*n(a.prixUnit)*(a.devise&&a.devise!=="EUR"?n(a.taux)||1:1)+n(a.frais))}
function stockQty(p){
  if(isPrestation(p))return null;
  let q=n(p.stockDepart);
  for(const a of S.achats)if(a.produitId===p.id&&a.dateReception)q+=n(a.quantite);
  for(const v of S.ventes){if(v.statut==="Annulée")continue;if(Array.isArray(v.lotItems)){for(const it of v.lotItems)if(it.produitId===p.id)q-=n(it.qte)*Math.max(1,n(v.quantite)||1)}else if(v.produitId===p.id)q-=Math.max(1,n(v.quantite)||1);if(Array.isArray(v.articles))for(const it of v.articles){if(Array.isArray(it.items)){for(const x of it.items)if(x.produitId===p.id)q-=n(x.qte)*Math.max(1,n(it.qte)||1)}else if(it.produitId===p.id)q-=Math.max(1,n(it.qte)||1)}}
  for(const m of S.mouvements)if(m.produitId===p.id)q+=n(m.quantite)*(L.motifs[m.motif]||-1);
  return q;
}
function coutMoyen(p){
  let q=n(p.stockDepart),v=q*n(p.coutDepart);
  for(const a of S.achats)if(a.produitId===p.id){q+=n(a.quantite);v+=achatTotal(a)}
  return q>0?v/q:n(p.prixAchat);
}
/* coût d'achat moyen (sans les frais d'approche) de tous les achats du produit, sinon le prix d'achat de la fiche */
function achatInfo(p){if(!p||isPrestation(p))return{v:0,reel:false};let q=0,v=0;const L2=p.id?(S.achats||[]).filter(a=>a.produitId===p.id&&n(a.quantite)>0&&n(a.prixUnit)>0):[];
  for(const a of L2){q+=n(a.quantite);v+=n(a.quantite)*n(a.prixUnit)*(a.devise&&a.devise!=="EUR"?n(a.taux)||1:1)}
  if(q>0&&n(p.stockDepart)>0&&n(p.coutDepart)>0){q+=n(p.stockDepart);v+=n(p.stockDepart)*n(p.coutDepart)}
  return q>0?{v:r2(v/q),reel:true,nb:L2.length}:{v:n(p.prixAchat),reel:false}}
function achatDe(p){return achatInfo(p).v}
function heuresVente(d){const t=Array.isArray(d.travaux)?d.travaux:null;if(t)return t.reduce((s,x)=>s+n(x.heures),0);return d.heures===""||d.heures==null?n(S.reglages.tempsDefaut):n(d.heures)}
function matieresVente(d){return Array.isArray(d.matieres)?r2(d.matieres.reduce((s,x)=>s+n(x.qte)*n(x.prix),0)):0}
/* ---------- prix de vente = prix de base (customisation standard comprise) + suppléments ---------- */
const SUPS=[["coloration","Coloration"],["decoloration","Décoloration"],["lissage","Lissage"],["layers","Layers (dégradé)"],["customisation","Customisation"],["bouclage","Bouclage"],["coupe","Coupe"],["plucking","Plucking"]];
function supTarif(nom,bundle){const x=SUPS.find(([,l])=>l===nom);if(!x)return 0;return n(S.reglages["sup_"+x[0]+(bundle?"_b":"_p")])}
function margeCibleDe(p){const R=S.reglages;const k=isBundle(p)?"margeCibleBundle":prepBase(p)===0.5?"margeCibleDemi":"margeCible";return R[k]!==undefined&&R[k]!==""?n(R[k]):n(R.margeCible)}
/* fourchettes */
/* ---------- fourchettes d'achat (Référentiel) ---------- */
const FCATS=["SD","DD","SDD","Perruque","Demi-tête"];
const DEF_FOURCHETTES=[
  ["SD",0,16,24,34],["SD",18,18,32,42],["SD",20,20,36,46],["SD",22,22,42,54],["SD",24,24,46,58],["SD",26,26,57,70],["SD",28,30,62,75],
  ["DD",0,16,30,40],["DD",18,18,39,51],["DD",20,20,43,55],["DD",22,22,51,64],["DD",24,24,56,69],["DD",26,26,68,81],["DD",28,30,73,86],
  ["SDD",0,16,36,49],["SDD",18,18,48,62],["SDD",20,20,53,67],["SDD",22,22,63,77],["SDD",24,24,68,82],["SDD",26,26,81,98],["SDD",28,30,87,104],
  ["Perruque",0,14,"","",130,250],["Perruque",16,20,"",""],["Perruque",22,24,"","",195,300],["Perruque",26,40,"","",235,410],
  ["Demi-tête",0,16,"",""],["Demi-tête",18,40,"",""]
].map(([cat,lmin,lmax,min,max,venteMin,venteMax])=>({cat,lmin,lmax,min,max,venteMin:venteMin??"",venteMax:venteMax??""}));
function fourchettesRef(){const r=S.referentiel&&Array.isArray(S.referentiel.fourchettes)?S.referentiel.fourchettes:null;return r&&r.length?r:DEF_FOURCHETTES}
function catAchat(p){if(!p||isPrestation(p))return"";if(isBundle(p))return T_CODES[p.typeBundle]||"";return prepBase(p)===0.5?"Demi-tête":"Perruque"}
function prixAchatEur(a){return n(a.prixUnit)*(a.devise&&a.devise!=="EUR"?n(a.taux)||1:1)}
function ligneFourchette(cat,lg){lg=n(lg);return fourchettesRef().find(f=>f.cat===cat&&lg>=n(f.lmin)&&lg<=n(f.lmax))}
/* fourchette effective : bornes saisies + prix réels des achats (un prix à plus de 30 % hors des bornes n'est pas pris en compte) */
function fourchetteDe(cat,lg){const f=ligneFourchette(cat,lg);if(!f)return null;const mn=n(f.min),mx=n(f.max),seed=mn>0&&mx>=mn;
  const obs=[],hors=[];
  for(const a of (S.achats||[])){if(!(n(a.quantite)>0&&n(a.prixUnit)>0))continue;const p=prod(a.produitId);if(!p||catAchat(p)!==cat)continue;const L2=n(p.longueur);if(!(L2>=n(f.lmin)&&L2<=n(f.lmax)))continue;
    const v=r2(prixAchatEur(a));if(seed&&(v<mn*0.7||v>mx*1.3))hors.push(v);else for(let i=0;i<n(a.quantite);i++)obs.push(v)}
  if(!seed&&!obs.length)return{f,vide:true,hors};
  const lo=Math.min(...(seed?[mn]:[]),...obs),hi=Math.max(...(seed?[mx]:[]),...obs);
  const pts=(seed?[(mn+mx)/2]:[]).concat(obs);/* le marché compte comme une pièce : tes achats pèsent de plus en plus */
  return{f,min:r2(lo),max:r2(hi),moy:r2(pts.reduce((t,x)=>t+x,0)/pts.length),nb:obs.length,hors}}
function fourchetteTexte(cat,lg,prix){const F=fourchetteDe(cat,lg);if(!F)return"";const lab=cat+" "+(!n(F.f.lmin)?"≤ "+F.f.lmax:n(F.f.lmin)===n(F.f.lmax)?F.f.lmax:F.f.lmin+"–"+F.f.lmax)+"″";
  if(F.vide)return`Fourchette ${lab} : pas encore de prix (elle se remplira avec tes achats).`;
  const t=`Fourchette ${lab} : ${eur(F.min)} – ${eur(F.max)} (moy. ${eur(F.moy)}${F.nb?", "+F.nb+" pièce"+(F.nb>1?"s":"")+" achetée"+(F.nb>1?"s":""):""})`;
  if(!(prix>0))return t;const v=n(prix);
  return t+(v>F.max?" · ⬆ au-dessus : à négocier":v<F.min?" · ⬇ en dessous : bon prix":" · ✓ dans la fourchette")}
function fourchetteMoy(p){const c=catAchat(p);if(!c||!n(p.longueur))return 0;const F=fourchetteDe(c,p.longueur);return F&&!F.vide?F.moy:0}
/* coût retenu pour le prix : le plus haut entre la moyenne de la fourchette et ton prix d'achat */
function coutBasePrix(p){return Math.max(fourchetteMoy(p),achatDe(p))}
/* prix minimum = prix d'achat × multiplicateur (Réglages), arrondi au-dessus */
function margeMinDe(p){const R=S.reglages;if(p&&isBundle(p)&&R.margeMinBundle!==undefined&&R.margeMinBundle!=="")return n(R.margeMinBundle);return n(R.margeMin)}
function prixMinAchat(p){const m=n(S.reglages.multMin);if(!(m>0)||!p||isPrestation(p))return 0;const a=n(S.reglages.arrondi)||1;const base=coutBasePrix(p);return Math.ceil(base*m/a)*a}
/* bundles : grille par type (prix à 20″ + écart tous les 2″) */
function prixGrille(p){if(!isBundle(p))return 0;const R=S.reglages;const code=T_CODES[p.typeBundle]||"";const b=n(R["grille"+code]);if(!(b>0)||!n(p.longueur))return 0;
  return Math.max(0,b+Math.round((n(p.longueur)-20)/2)*n(R.grillePas))}
function prixBaseConseille(p){const d=prixDouble(p);if(d)return d.prix;const v=prixBaseCalc(p);if(!v)return 0;return Math.max(v,prixMinAchat(p))}
/* méthode principale : prix = prix d'achat retenu × multiplicateur (2), jamais sous le plancher (tous les coûts + marge minimale) */
function prixDouble(p){const m=n(S.reglages.multPrix);if(!(m>0)||!p||isPrestation(p))return null;const ach=coutBasePrix(p);if(!(ach>0))return null;
  const h=prepBase(p);const pm=ach!==achatDe(p)?{...p,id:undefined,prixAchat:ach}:p;
  const pp=coutVente(pm,{packaging:isBundle(p)?"Bundle":"Standard",travaux:h?[{nom:"Préparation de base",heures:h}]:[],quantite:1});
  const a=n(S.reglages.arrondi)||5;const dbl=Math.round(ach*m/a)*a;const fl=Math.ceil(pp.plancher/a)*a;
  return dbl>=fl?{prix:dbl,regle:"double",ach,m,pp}:{prix:fl,regle:"plancher",ach,m,pp}}
function prixPourquoi(p){const d=prixDouble(p);if(!d)return"";const F=fourchetteDe(catAchat(p),p.longueur);
  let t=d.regle==="double"?"Prix = "+String(d.m).replace(".",",")+" × "+eur(d.ach)+" d'achat = "+eur(d.ach*d.m)+", arrondi à "+eur(d.prix)+".":"Le double ("+eur(d.ach*d.m)+") ne couvre pas tous les coûts : prix remonté au plancher, "+eur(d.prix)+" (coût complet "+eur(d.pp.revient)+" + marge minimale + frais de vente).";
  if(F&&n(F.f.venteMin)>0&&n(F.f.venteMax)>0){t+=d.prix>n(F.f.venteMax)?" ⬆ Au-dessus du marché ("+eur(F.f.venteMin)+" – "+eur(F.f.venteMax)+").":d.prix<n(F.f.venteMin)?" ⬇ Sous le marché ("+eur(F.f.venteMin)+" – "+eur(F.f.venteMax)+") : tu peux monter.":" ✓ Dans le prix du marché ("+eur(F.f.venteMin)+" – "+eur(F.f.venteMax)+")."}
  return t}
function prixBaseCalc(p){if(!p||isPrestation(p))return 0;{const cb=coutBasePrix(p);if(cb>0&&cb!==achatDe(p))p={...p,id:undefined,prixAchat:cb}}const h=prepBase(p);const pp=coutVente(p,{packaging:isBundle(p)?"Bundle":"Standard",travaux:h?[{nom:"Préparation de base",heures:h}]:[],quantite:1});const g=prixGrille(p);if(g>0)return Math.max(g,pp?pp.plancher:0);const mc=margeCibleDe(p);if(mc>0&&pp)return arrondiPrix(pp.revient*(1+mc)/(1-n(S.reglages.fraisVente)));const pc=prixConseille(p,pp,"Naturelle","Standard","Basique");if(!(pc&&pc.prix))return 0;const fl=pp?arrondiPrix(pp.plancher*1.1):0;return Math.max(pc.prix,fl)}
function prixRemise(p){const b=prixBaseDe(p);const pc=n(p&&p.remisePct);return pc>0&&b>0?Math.round(b*(1-pc/100)):b}
function prixAff(p){const b=prixBaseDe(p),r=prixRemise(p);return r<b?`<s class="muted">${eurC(b)}</s> ${eurC(r)} <span class="chip ok">−${n(p.remisePct)} %</span>`:(b>0?eurC(b):"—")}
function prixBaseDe(p){if(!p)return 0;if(n(p.prixBase)>0)return n(p.prixBase);if(p.site&&n(p.site.prix)>0)return n(p.site.prix);return prixBaseConseille(p)}
/* détail du prix d'une vente (hors prestations) : par pièce */
function prixVenteDetail(p,d){
  if(!p||isPrestation(p))return null;const q=Math.max(1,n(d.quantite)||1);const bu=isBundle(p);const base=prixBaseDe(p);
  const col=(BONUS["Collection"]&&BONUS["Collection"][d.collection])||0;
  const lignes=[];for(const t of (Array.isArray(d.travaux)?d.travaux:[])){const tf=supTarif(t.nom,bu);if(tf>0)lignes.push({nom:t.nom,montant:r2(tf*(bu?q:1))})}
  const mat=r2(matieresVente(d)*(n(S.reglages.coefMatieres)||2));
  const total=r2(base*q*(1+col)+lignes.reduce((a,x)=>a+x.montant,0)+mat);
  const sup=[];if(col)sup.push({nom:"Collection "+d.collection,montant:r2(base*q*col)});lignes.forEach(x=>sup.push(x));if(mat)sup.push({nom:"Matières",montant:mat});
  return{base,col,colMontant:r2(base*q*col),lignes,mat,q,total,unit:r2(total/q),sup,supTotal:r2(sup.reduce((a,x)=>a+x.montant,0))};
}
function supTexte(L){return Array.isArray(L)&&L.length?L.map(x=>x.nom+" "+eur(n(x.montant))).join(" + "):""}
/* transport + import par pièce : forfait des Réglages (8 € perruque, 2 € bundle) */
/* transport et douane par pièce : les vrais frais saisis sur les achats du produit (répartis sur les pièces) ; le forfait des Réglages seulement pour les achats sans frais */
function transportInfo(p){if(!p||isPrestation(p))return{v:0,reel:false};const R=S.reglages;const f=isBundle(p)?n(R.transportBundle):n(R.transport);
  const L2=p.id?(S.achats||[]).filter(a=>a.produitId===p.id&&n(a.quantite)>0):[];let q=0,t=0,reel=false;
  for(const a of L2){q+=n(a.quantite);if(n(a.frais)>0){t+=n(a.frais);reel=true}else t+=f*n(a.quantite)}
  return q>0&&reel?{v:r2(t/q),reel:true}:{v:f,reel:false}}
/* coût complet d'une pièce prête à vendre, plancher et bénéfice au prix affiché */
function coutPiece(p){if(!p||isPrestation(p))return null;const h=prepBase(p);const c=coutVente(p,{packaging:isBundle(p)?"Bundle":"Standard",travaux:h?[{nom:"Préparation de base",heures:h}]:[],quantite:1});
  const prix=prixRemise(p);const fv=n(S.reglages.fraisVente);const ben=prix>0?r2(prix*(1-fv)-c.revient):null;return{revient:c.revient,plancher:c.plancher,prix,ben,pct:prix>0?Math.round(ben/prix*100):null}}
function transportDe(p){return transportInfo(p).v}
function coutVente(p,d){
  if(!p)return null;const R=S.reglages;const pr=isPrestation(p);const pack=d.packaging;
  const packC=pack==="Bundle"?n(R.packBundle):pack==="Standard"?n(R.packStandard):pack==="Premium"?n(R.packPremium):pack==="Signature"?n(R.packSignature):0;
  const qv=Math.max(1,n(d.quantite)||1);const h=heuresVente(d);const mo=r2(h*(pr?n(R.tauxPrest):n(R.tauxH))/qv);const mat=r2(matieresVente(d)/qv);const tr=pr?0:transportDe(p);
  const revient=r2(achatDe(p)+mo+mat+packC+tr);
  const fh=Array.isArray(d.travaux)?d.travaux.filter(x=>x.nom==="Remise en forme").reduce((s2,x)=>s2+n(x.heures),0):0;
  return {fh,achat:achatDe(p),heures:h,mo,mat,pack:packC,transport:tr,revient,plancher:Math.round(revient*(1+margeMinDe(p))/(1-n(R.fraisVente)))};
}
function prixPlancher(p,heures,pack){
  if(!p)return null;const R=S.reglages;const pr=isPrestation(p);
  const packC=pack==="Bundle"?n(R.packBundle):pack==="Standard"?n(R.packStandard):pack==="Premium"?n(R.packPremium):pack==="Signature"?n(R.packSignature):0;
  const h=heures===""||heures==null?n(R.tempsDefaut):n(heures);
  const revient=achatDe(p)+r2(h*(pr?n(R.tauxPrest):n(R.tauxH)))+packC+(pr?0:transportDe(p));
  return {revient:r2(revient),plancher:Math.round(revient*(1+margeMinDe(p))/(1-n(R.fraisVente)))};
}
function isBundle(p){return !!p&&/^Bundle/.test(p.construction||"")}
function bonusPoids(p){const a=n(p.poidsAnnonce),r=n(p.poidsReel);if(!a||!r)return 0;return r2(Math.max(-0.3,Math.min(0.1,r/a-1)))}
function arrondiPrix(v){const a=n(S.reglages.arrondi);return a>0?Math.round(v/a)*a:Math.round(v)}
function coefVente(p,couleurSpe,niveau,collection){
  if(!p)return 0;const b=(cat,v)=>(BONUS[cat]&&BONUS[cat][v])||0;const de=n(p.densite);
  const bu=isBundle(p);const base=bu?n(S.reglages.coefBaseBundle||1.5):n(S.reglages.coefBase||1.45);
  return r2(base+b("Construction",p.construction)+b("Taille de lace",p.laceTaille)+b("Qualité de lace",p.laceQualite)+b("Qualité de cheveux",p.cheveux)
    +bonusModele(p.modele)+(bu?b("Type de bundle",p.typeBundle):0)+bonusPoids(p)
    +palier(bu?PALIERS.longueurBundle:PALIERS.longueur,p.longueur)+(de?palier(PALIERS.densite,de>=10?de/100:de):0)
    +bonusCouleur(couleurSpe)+b("Niveau de travail",niveau)+b("Collection",collection));
}
function isPose(p){return !!p&&isPrestation(p)&&/pose/i.test(p.modele||"")}
/* poses : prix fixe selon le type (Réglages des prix) */
const POSES=[["simple","Pose simple"],["layers","Pose avec Layers"],["tissage","Pose de tissage"]];
function poseType(p){const m=(p&&p.modele)||"";return/tissage/i.test(m)?"tissage":/layers/i.test(m)?"layers":"simple"}
function posePrix(t){return n((S.reglages||{})["pose_"+t])}
function isRemise(p){return !!p&&isPrestation(p)&&/remise/i.test(p.modele||"")}
/* pose : forfait jusqu'à 1 h 30, puis un supplément par demi-heure commencée (Réglages des prix) */
function hTxt(h){h=n(h);const H=Math.floor(h+1e-9),m=Math.round((h-H)*60);return H?(H+" h"+(m?" "+String(m).padStart(2,"0"):"")):m+" min"}
/* détail du forfait de pose pour la facture */
function forfaitPoseTexte(h){const R=S.reglages;const bh=n(R.poseBaseH)||1.5,bp=n(R.poseBasePrix),ph=n(R.posePasH)||0.5,pp=n(R.posePasPrix);h=n(h);if(!(h>0))return"";
  const k=h<=bh+1e-9?0:Math.ceil((h-bh)/ph-1e-9);
  const u=Math.abs(ph-0.5)<1e-9?"demi-heure":"tranche de "+hTxt(ph);
  return`Durée de la pose : ${hTxt(h)}. Forfait pose : ${eur(bp)} jusqu'à ${hTxt(bh)}${k?`, + ${k} ${u}${k>1?"s":""} supplémentaire${k>1?"s":""} × ${eur(pp)} = ${eur(forfaitPose(h))}`:""}.`}
function forfaitPose(h){const R=S.reglages;const bh=n(R.poseBaseH)||1.5,bp=n(R.poseBasePrix),ph=n(R.posePasH)||0.5,pp=n(R.posePasPrix);h=n(h);
  if(h<=bh+1e-9)return bp;return r2(bp+Math.ceil((h-bh)/ph-1e-9)*pp)}
function prixConseille(p,pp,couleurSpe,niveau,collection){
  if(!p||!pp)return null;const c=coefVente(p,couleurSpe,niveau,collection);
  if(isPose(p)){const t=poseType(p);return {coef:c,prix:posePrix(t),forfait:true,label:(POSES.find(x=>x[0]===t)||[,"Pose"])[1]+" :"}}
  if(isRemise(p)){const R=S.reglages;const exRev=r2(Math.max(0,pp.heures-(pp.fh||0))*n(R.tauxPrest)+pp.mat+pp.pack);const extra=exRev>0?Math.round(exRev*c/(1-n(R.fraisVente))):0;
    return {coef:c,prix:n(R.remisePrix)+extra,forfait:"remise",extra,label:"Forfait remise en forme "+eur(n(R.remisePrix))+(extra?" + suppléments "+eur(extra)+" =":"")}}
  return {coef:c,prix:arrondiPrix(pp.revient*c/(1-n(S.reglages.fraisVente)))};
}
function aboOccurrences(a){
  const out=[];if(!a.debut)return out;
  const step=L.frequences[a.frequence]||1;let k=ym(a.debut);const end=ym(a.fin||today());
  while(k<=end&&out.length<240){out.push(k);k=addMonths(k,step)}return out;
}
/* montant d'un abonnement pour un mois donné (un mois peut avoir un montant différent, ex. premier mois au prorata) */
function aboMontant(a,k){const x=a.montantsMois&&a.montantsMois[k];return x!==undefined&&x!==""&&x!==null?n(x):n(a.montant)}
function aboPaid(a){return r2((a.mois||[]).reduce((t,k)=>t+aboMontant(a,k),0))}
/* argent en banque (Qonto) : tout sauf les espèces */
function tresorerie(){return r2(mouvementsArgent().filter(x=>x.c!=="caisse").reduce((t,x)=>t+x.m,0))}
/* argent en caisse (espèces) */
function caisse(){return r2(mouvementsArgent().filter(x=>x.c==="caisse").reduce((t,x)=>t+x.m,0))}
function estEsp(m){return /esp[eè]ces/i.test(m||"")}
function estTransfert(x){return x&&(x.nature==="Dépôt d'espèces à la banque"||x.nature==="Retrait d'espèces pour la caisse")}
function moisStats(k){
  let ca=0,cout=0,nb=0,arrhes=0;
  for(const v of S.ventes){if(ym(v.date)!==k)continue;
    if(dansCA(v)){ca+=venteTotal(v);nb++;const p=prod(v.produitId);if(p&&!isPrestation(p))cout+=Math.max(1,n(v.quantite)||1)*coutMoyen(p)}
    else if(v.statut==="Annulée"&&v.avanceType==="Arrhes")arrhes+=n(v.avanceMontant)}
  let dep=0;for(const d of S.depenses)if(ym(d.date)===k)dep+=n(d.montant);
  for(const a of S.abonnements)if((a.mois||[]).includes(k))dep+=aboMontant(a,k);
  return {ca:r2(ca),cout:r2(cout),marge:r2(ca-cout),arrhes:r2(arrhes),dep:r2(dep),res:r2(ca-cout+arrhes-dep),nb};
}
function aReporter(){let c=0;for(const k of COLS)for(const d of S[k])if(d.excel&&d.excel!=="ok")c++;return c}

/* ---------- rendu ---------- */
let rq=0;function render(){cancelAnimationFrame(rq);rq=requestAnimationFrame(doRender)}
/* garde l'écran affiché pour le retrouver après un rechargement */
var NAV_KEYS=["tab","page","pageId","month","fraisFilter","ventesFilter","stockFilter","carnetTab"];
function navSave(){try{const o={};NAV_KEYS.forEach(k=>o[k]=S[k]);o.y=window.scrollY;sessionStorage.setItem("eug_nav",JSON.stringify(o))}catch(_){}}
function navRestore(){try{const o=JSON.parse(sessionStorage.getItem("eug_nav")||"null");if(!o)return;NAV_KEYS.forEach(k=>{if(o[k]!==undefined)S[k]=o[k]});S._scrollY=o.y||0}catch(_){}}
window.addEventListener("pagehide",navSave);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")navSave()});
/* mise à jour automatique : à chaque écran ouvert, au retour dans l'app (au plus toutes les 30 s) */
const AUTO={};
function autoSync(){if(!(db&&canWrite)||!navigator.onLine||typeof sb==="undefined")return;const t=Date.now();
  const go=(k,fn)=>{if(AUTO[k]&&t-AUTO[k]<30000)return;AUTO[k]=t;S.syncing=(S.syncing||0)+1;render();Promise.resolve().then(fn).catch(()=>{}).finally(()=>{S.syncing=Math.max(0,S.syncing-1);render()})};
  go("verif",()=>sb.functions.invoke("qonto-webhook",{body:{verifier:true}}));
  if(ouvert()){go("qonto",()=>sb.functions.invoke("qonto-sync",{body:{}}).then(()=>setTimeout(()=>bqAuto(true),4000)));go("stripe",()=>sb.functions.invoke("stripe-sync",{body:{}}))}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")autoSync()});
function notifCompte(){const c=$("#notifCnt");if(!c)return;const n=(S.demandes||[]).filter(d=>NOTIF_T.includes(d.type)&&(d.statut||"Nouvelle")==="Nouvelle").length;c.textContent=n>99?"99+":n||"";c.hidden=!n}
function doRender(){notifCompte();
  {const k=(S.page||S.tab)+"|"+(S.pageId||"")+"|"+!!db+"|"+ouvert();if(k!==S._autoK){S._autoK=k;setTimeout(autoSync,0)}}
  if(S.page==="clientes"||S.page==="fournisseurs"){S.tab="carnet";S.carnetTab=S.page;S.page=null}
  if(!["accueil","ventes","carnet","stock","frais"].includes(S.tab))S.tab="accueil";
  const titles={accueil:"Aujourd'hui",ventes:"Ventes",carnet:"Carnet",stock:"Stock",frais:"Argent"};setTimeout(navSave,0);document.body.dataset.tab=S.page?"page":S.tab;
  if(S._scrollY&&S.loaded.size>=3){const y=S._scrollY;S._scrollY=0;setTimeout(()=>window.scrollTo(0,y),60)}
  $("#screenTitle").textContent=titles[S.tab];
  {const na=navActive();const vaT=v=>v.statut==="En attente de paiement"&&!/^\s*\[test\]/i.test(v.client||"");const nb=S.ventes.filter(vaT).length;
  /* les devis envoyés sans réponse se comptent sur Devis, pas sur Ventes */
  {const db2=document.querySelector('nav.tabs [data-nav="devis"]');if(db2){const de=(S.devis||[]).filter(d=>d.statut==="Envoyé");let c=db2.querySelector(".cnt");if(!c){c=document.createElement("span");c.className="cnt";db2.append(c)}c.textContent=de.length||"";c.hidden=!de.length;db2.title=de.length?de.length+" devis envoyé"+(de.length>1?"s":"")+" sans réponse ("+de.map(d=>d.client).join(", ")+")":""}}{const xb=document.querySelector('nav.tabs [data-nav="expeditions"]');if(xb){const nx=S.ventes.filter(expAFaire).length;let c=xb.querySelector(".cnt");if(!c){c=document.createElement("span");c.className="cnt";xb.append(c)}c.textContent=nx||"";c.hidden=!nx;xb.title=nx?nx+" colis à préparer ou envoyer : "+S.ventes.filter(expAFaire).map(v=>v.client).join(", "):""}}{const bb=document.querySelector('nav.tabs [data-nav="banque"]');if(bb){const nx=(S.banque||[]).filter(t=>!bqLien(t)&&!t.ignore).length;let c=bb.querySelector(".cnt");if(!c){c=document.createElement("span");c.className="cnt";bb.append(c)}c.textContent=nx||"";c.hidden=!nx}}const vb=document.querySelector('nav.tabs [data-nav="ventes"]');if(vb){let c=vb.querySelector(".cnt");if(!c){c=document.createElement("span");c.className="cnt";vb.append(c)}c.textContent=nb||"";c.hidden=!nb;{const va=S.ventes.filter(vaT);vb.title=nb?va.length+" vente"+(va.length>1?"s":"")+" à encaisser ("+va.map(v=>v.client).join(", ")+")":""}}document.querySelectorAll("nav.tabs [data-nav]").forEach(b=>b.setAttribute("aria-current",b.dataset.nav===na||(b.dataset.nav==="more"&&["clientes","stock","argent","visuels","reglages","devis","banque","stripe","factures","agenda"].includes(na))?"page":"false"))}
  $("#plusBtn").disabled=!(db&&canWrite);$("#plusTop").disabled=!(db&&canWrite);
  const st=$("#status");
  st.textContent=dbState==="ok"?"":dbState==="wait"?"Connexion…":dbState==="none"?"Hors ligne":"";if(!navigator.onLine)st.textContent="Hors ligne";
  const v=$("#view");
  lkMaj();
  if(db&&sensible()&&!ouvert()){v.dataset.page="";$("#screenTitle").textContent="Espace protégé";v.innerHTML=pVerrou();setTimeout(()=>{const i=$("#lkCode");if(i&&!COFFRE.busy&&BUREAU())i.focus()},30);lkPrep();return}
  if(S.page){const P={vendre:pVendre,plus:pPlus,aide:pAide,compta:pCompta,notifs:pNotifs,stripe:pStripe,bilan:pBilan,services:pServices,securite:pSecurite,resultat:pResultat,tresorerie:pTresorerie,tva:pTva,inventaire:pInventaire,controles:pControles,factures:pFactures,facture:()=>pFacture(S.pageId),avoir:()=>pFacture(S.pageId,"avoir"),fancienne:()=>pFacture(S.pageId,"ancienne"),expeditions:pExpeditions,banque:pBanque,encaisser:pEncaisser,expedition:()=>pExpedition(S.pageId),litige:()=>pLitige(S.pageId),societe:pSociete,referentiel:pReferentiel,justificatifs:pJustificatifs,dettes:pDettes,site:pSite,liste:pListe,demandes:pDemandes,devis:pDevisListe,devisv:()=>pDevis(S.pageId),ambassadrices:pAmbassadrices,clientes:pClientes,client:()=>pClient(S.pageId),clientad:()=>pClientAD(S.pageId),prix:pPrix,fournisseur:()=>pFournisseur(S.pageId),reglages:pReglages,rdv:pRdv,rdvreglages:pRdvReglages,visuel:pVisuel,fichePrix:pVisuel,visuels:pVisuels,caisse:pCaisse}[S.page];
    if(P){const keep=S.page==="inventaire"||S.page==="societe"||S.page==="referentiel"||S.page==="clientes";const pt={vendre:"Vendre",plus:"Plus",aide:"Aide",compta:"Export",notifs:"Notifications",stripe:"Stripe",bilan:"Bilan",services:"Services",securite:"Sécurité",client:"Carnet",fournisseur:"Carnet",reglages:"Réglages",rdv:"Rendez-vous",rdvreglages:"Réglages",societe:"Réglages",referentiel:"Réglages",controles:"Réglages",site:"Le site",prix:"Les prix",visuel:"Visuel",fichePrix:"Fiche de prix",visuels:"Mes visuels",caisse:"Argent"}[S.page]||"Gestion";$("#screenTitle").textContent=pt;if((S.page==="visuel"||S.page==="fichePrix")&&v.dataset.page===S.page){visListe();$("#screenTitle").textContent=pt;return}if(v.dataset.page===S.page&&(v.querySelector("form[data-dirty]")||(keep&&v.querySelector("input:focus"))))return;v.dataset.page=S.page;v.innerHTML=P();$("#screenTitle").textContent=pt;return}}
  v.dataset.page="";
  const fn={accueil:vAccueil,ventes:vVentes,carnet:vCarnet,stock:()=>vStock()+stockMore(),frais:vFrais}[S.tab]||vAccueil;
  v.innerHTML=tabHead()+fn();
}
function navActive(){const p=S.page;if(!p)return{accueil:"accueil",ventes:"ventes",carnet:"clientes",stock:"stock",frais:"argent"}[S.tab]||"accueil";
  if(p==="aide")return"aide";if(p==="rdv")return"agenda";if(p==="banque")return"banque";if(p==="stripe")return"banque";if(p==="devis"||p==="devisv")return"devis";if(p==="encaisser")return"ventes";if(p==="expeditions"||p==="expedition"||p==="litige")return"expeditions";if(["visuels","visuel","fichePrix"].includes(p))return"visuels";
  if(["factures","facture","avoir","fancienne"].includes(p))return"factures";if(p==="vendre")return"ventes";if(["demandes","ambassadrices"].includes(p))return"ventes";
  if(["client","clientad","clientes","fournisseur"].includes(p))return"clientes";
  if(["tresorerie","resultat","bilan","tva","justificatifs","dettes","caisse"].includes(p))return"argent";
  if(["inventaire","liste"].includes(p))return"stock";return"reglages"}
function tabHead(){const T={ventes:["Ventes",BUREAU()?"Les ventes du mois choisi. Ce qui reste à encaisser se voit toujours, quel que soit le mois.":"",BUREAU()?"":'data-act="new" data-col="ventes"',"Nouvelle vente"],carnet:["Clients & fournisseurs","Cherchez une personne, ouvrez son dossier : tout ce qui la concerne est au même endroit.","",""],stock:["Stock",(()=>{const L=S.produits.filter(p=>p.statut!=="Archivé"&&!isPrestation(p));const nb=L.reduce((t,p)=>t+Math.max(0,stockQty(p)||0),0);const val=L.reduce((t,p)=>t+Math.max(0,stockQty(p)||0)*(prixBaseDe(p)||0),0);return nb+" pièce"+(nb>1?"s":"")+" en stock · valeur de vente "+eur(val)})(),'data-act="new" data-col="produits"',"Nouvel article"],frais:["Argent",(S.fraisFilter||"mois")==="comptes"?"":monthName(S.month).replace(/^./,c=>c.toUpperCase()),'data-act="new" data-col="depenses"',"Ajouter une dépense"]}[S.tab];if(!T)return"";
  return`<div class="ph"><div><h1 class="pt">${T[0]}</h1>${T[1]?`<p class="note">${T[1]}</p>`:""}</div>${T[2]&&db&&canWrite?`<button class="btn phb" ${T[2]}>+ ${T[3]}</button>`:""}</div>`}
function banner(){
  if(dbState==="refus")return`<div class="banner">Cette adresse e-mail n'est pas autorisée sur l'application. Demande à Danerik de l'ajouter, puis reconnecte-toi. <button class="linkbtn" data-act="logout">Se déconnecter</button></div>`;
  if(dbState==="none")return`<div class="banner">Pas de connexion internet : les données s'afficheront au retour du réseau.</div>`;
  if(db&&!canWrite)return`<div class="banner">Tu peux consulter, mais pas modifier.</div>`;
  return"";
}
function loadingOr(key,html){if(S.loaded.has(key))return html;return dbState==="ok"||dbState==="wait"?`<div class="empty">Chargement…</div>`:""}
/* « Enregistrer » touché juste après une saisie : le formulaire peut bouger sous le doigt et l'appui se perdre.
   On retient le bouton touché et on l'actionne une seule fois. */
(function(){let p=null;const SEL='#sheet button[type="submit"],#sheet [data-act="save"],#sheet [data-act="dv-save"],#sheet [data-act="vente-go"]';
  const fini=()=>{if(p){clearTimeout(p.t);p=null}};
  document.addEventListener("pointerdown",e=>{fini();const b=e.target.closest&&e.target.closest(SEL);if(b)p={b,x:e.clientX,y:e.clientY}},true);
  document.addEventListener("pointercancel",fini,true);
  document.addEventListener("pointerup",e=>{if(!p)return;if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>14){fini();return}
    const q=p;q.t=setTimeout(()=>{if(p!==q)return;q.fait=true;if(q.b.isConnected&&!q.b.disabled)q.b.click();setTimeout(()=>{if(p===q)p=null},600)},250)},true);
  document.addEventListener("click",e=>{if(!p||!e.isTrusted)return;if(p.fait||!p.b.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();return}fini()},true)})();

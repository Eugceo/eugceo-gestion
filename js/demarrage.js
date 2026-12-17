"use strict";
/* ---------- connexion aux données (Supabase) ---------- */
const SB_URL="https://tlqllrtgyluglkoxhiqx.supabase.co",SB_KEY="sb_publishable_Xv3ztZMMZWPzuIGq0dj_Kg_A1MqH0kb";
const sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const BUCKET="justificatifs";
const loaders=[];
function norm(e){const c=e&&e.code;return{code:c==="42501"||c==="PGRST301"||/row-level security/i.test(e&&e.message||"")?"invalid_argument":/fetch|network/i.test(e&&e.message||"")?"unavailable":"unknown",message:e&&e.message||""}}
function snapDoc(r){return{id:r.id,exists:true,data:()=>r.data}}
function docRef(col,id){return{id,
  async set(data){const{error}=await sb.from(col).upsert({id,data,updated_at:new Date().toISOString()});if(error)throw norm(error)},
  async update(patch){const{data:row,error}=await sb.from(col).select("data").eq("id",id).single();if(error)throw norm(error);
    const{error:e2}=await sb.from(col).update({data:{...row.data,...patch},updated_at:new Date().toISOString()}).eq("id",id);if(e2)throw norm(e2)},
  async delete(){const{error}=await sb.from(col).delete().eq("id",id);if(error)throw norm(error)},
  onSnapshot(next,err){
    const load=async()=>{const{data,error}=await sb.from(col).select("id,data").eq("id",id).maybeSingle();if(error){err&&err(norm(error));return}next(data?snapDoc(data):{id,exists:false,data:()=>undefined})};
    loaders.push(load);load();
    const ch=sb.channel("rt-"+col+"-"+id).on("postgres_changes",{event:"*",schema:"public",table:col,filter:"id=eq."+id},()=>load()).subscribe();
    return()=>sb.removeChannel(ch)}
}}
const dbAdapter={
  collection(col){return{
    doc(id){return docRef(col,id||crypto.randomUUID())},
    async add(data){const r=docRef(col,crypto.randomUUID());await r.set(data);return r},
    onSnapshot(next,err){
      let rows=new Map();const emit=()=>next({docs:[...rows.values()].map(snapDoc)});
      const load=async()=>{const{data,error}=await sb.from(col).select("id,data").limit(5000);if(error){err&&err(norm(error));return}rows=new Map(data.map(r=>[r.id,r]));emit()};
      loaders.push(load);load();
      const ch=sb.channel("rt-"+col).on("postgres_changes",{event:"*",schema:"public",table:col},p=>{
        if(p.eventType==="DELETE")rows.delete(p.old.id);else rows.set(p.new.id,{id:p.new.id,data:p.new.data});emit()}).subscribe();
      return()=>sb.removeChannel(ch)}
  }},
  doc(path){const[c,i]=path.split("/");return docRef(c,i)}
};
const storageAdapter={
  async upload(file,opts){
    const type=(opts&&opts.type)||file.type||"application/octet-stream";
    if(!/^image\//.test(type)&&type!=="application/pdf")throw{code:"unsupported_type"};
    if(file.size>20*1024*1024)throw{code:"too_large"};
    const ext=(file.name&&file.name.includes(".")?file.name.split(".").pop():type.split("/")[1]).toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=today().slice(0,4)+"/"+crypto.randomUUID()+"."+ext;
    const{error}=await sb.storage.from(BUCKET).upload(path,file,{contentType:type,upsert:false});
    if(error)throw{code:"upload_failed",message:error.message};
    return{id:path};
  }
};
async function hydrateAtt(){
  for(const el of document.querySelectorAll("[data-att]")){
    const p=el.dataset.att;el.removeAttribute("data-att");const asLink=el.classList.contains("attlink");
    const{data,error}=await sb.storage.from(BUCKET).createSignedUrl(p,3600);
    if(error||!data){el.outerHTML=`<span class="hint">Fichier introuvable.</span>`;continue}
    if(asLink){el.outerHTML=`<a class="doclink" href="${esc(data.signedUrl)}" target="_blank" rel="noopener">${/\.pdf$/i.test(p)?"Ouvrir le PDF":"Voir la photo"}</a>`;continue}
    if(/\.pdf$/i.test(p))el.outerHTML=`<a href="${esc(data.signedUrl)}" target="_blank" rel="noopener">Ouvrir le PDF</a>`;
    else el.outerHTML=`<a href="${esc(data.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(data.signedUrl)}" alt="Justificatif"></a>`;
  }
}
function exportAll(){
  const out={exporteLe:new Date().toISOString(),reglages:S.reglages};for(const c of COLS)out[c]=S[c];
  const blob=new Blob([JSON.stringify(out,null,1)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="EUGCEO_sauvegarde_"+today()+".json";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

/* ---------- connexion de l'utilisateur ---------- */
function showLogin(mode,msg){
  const box=$("#login");box.hidden=false;document.body.style.overflow="hidden";
  const titles={in:"Connexion",up:"Créer mon accès",reset:"Mot de passe oublié",newpw:"Nouveau mot de passe"};
  box.dataset.keep=mode==="newpw"?"1":"";box.innerHTML=`<div class="wrap login-in">
   <div class="login-brand"><img src="icons/icon-192.png" alt="" width="72" height="72"><span class="brand">EUGCEO</span><span class="note">Gestion</span></div>
   <h2>${titles[mode]}</h2>
   <form id="loginForm" class="f" novalidate data-mode="${mode}">
    ${mode!=="newpw"?F("lgEmail","Adresse e-mail",'<input id="lgEmail" type="email" autocomplete="username" inputmode="email" required>'):""}
    ${mode==="in"||mode==="up"||mode==="newpw"?F("lgPw",mode==="in"?"Mot de passe":"Choisis un mot de passe",`<div class="pw"><input id="lgPw" type="password" autocomplete="${mode==="in"?"current-password":"new-password"}" minlength="8" required><button type="button" class="linkbtn" data-act="pw-toggle" aria-pressed="false" aria-controls="lgPw">Afficher</button></div>`,mode==="in"?"":"8 caractères minimum."):""}
    <p class="${msg&&msg.ok?"note":"err"}" id="lgMsg" ${msg?"":"hidden"}>${esc(msg?msg.t:"")}</p>
    <button class="btn" type="submit">${{in:"Se connecter",up:"Créer mon accès",reset:"Recevoir un lien",newpw:"Enregistrer"}[mode]}</button>
   </form>
   <div class="login-links">${mode==="in"?`<button class="linkbtn" data-act="lg" data-m="up">Première fois ? Créer mon accès</button><button class="linkbtn" data-act="lg" data-m="reset">Mot de passe oublié</button>`:mode==="newpw"?"":`<button class="linkbtn" data-act="lg" data-m="in">J'ai déjà un accès</button>`}</div>
  </div>`;
}
function hideLogin(){const b=$("#login");b.hidden=true;b.innerHTML="";document.body.style.overflow=""}
async function loginSubmit(form){
  const mode=form.dataset.mode;const em=$("#lgEmail")?.value.trim();const pw=$("#lgPw")?.value||"";
  const msg=(t,ok)=>{const m=$("#lgMsg");m.textContent=t;m.className=ok?"note":"err";m.hidden=false};
  const btn=form.querySelector("button[type=submit]");btn.disabled=true;
  try{
    if(mode==="in"){const{error}=await sb.auth.signInWithPassword({email:em,password:pw});if(error)msg(/confirm/i.test(error.message)?"Confirme d'abord ton adresse : ouvre le lien reçu par e-mail.":"E-mail ou mot de passe incorrect.")}
    if(mode==="up"){if(pw.length<8){msg("Le mot de passe doit faire au moins 8 caractères.");return}
      const{data,error}=await sb.auth.signUp({email:em,password:pw,options:{emailRedirectTo:location.origin+location.pathname}});
      if(error)msg(/registered|exists/i.test(error.message)?"Cette adresse a déjà un accès : connecte-toi.":"Création impossible : "+error.message);
      else if(!data.session)showLogin("in",{t:"C'est presque fini : ouvre le lien reçu par e-mail pour confirmer ton adresse, puis connecte-toi.",ok:true})}
    if(mode==="reset"){const{error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});msg(error?"Envoi impossible. Vérifie l'adresse.":"Si cette adresse a un accès, un lien vient de partir par e-mail.",!error)}
    if(mode==="newpw"){if(pw.length<8){msg("Le mot de passe doit faire au moins 8 caractères.");return}const{error}=await sb.auth.updateUser({password:pw});if(error)msg("Enregistrement impossible : "+error.message);else{$("#login").dataset.keep="";hideLogin();toast("Mot de passe changé")}}
  }finally{btn.disabled=false}
}
let started=false;
async function startData(session){
  myId=session.user.email;user={email:myId};
  const{data:mem}=await sb.from("membres").select("email").eq("email",myId.toLowerCase()).maybeSingle();
  if(!mem){dbState="refus";db=null;render();return}
  db=dbAdapter;assets=storageAdapter;canWrite=true;dbState="ok";render();
  if(started)return;started=true;
  coffreEtat();
  {const qv=()=>sb.functions.invoke("qonto-webhook",{body:{verifier:true}}).catch(()=>{});setTimeout(qv,5000);setInterval(qv,600000)}
  for(const col of COLS){
    db.collection(col).onSnapshot(snap=>{S[col]=snap.docs.map(d=>({id:d.id,...d.data()}));S.loaded.add(col);render();if(col==="produits")syncPlanchers()},()=>{toast("Données momentanément indisponibles");render()});
  }
  db.collection("site_contenu").onSnapshot(snap=>{const o={};snap.docs.forEach(d=>{o[d.id]=d.data()});S.siteContenu=o;render()},()=>{});
  db.collection("banque").onSnapshot(snap=>{S.banque=snap.docs.map(d=>({id:d.id,...d.data()}));render()},()=>{});
  db.doc("reglages/controle").onSnapshot(x=>{S.controleNuit=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/banque").onSnapshot(x=>{S.banqueCfg=x.exists?x.data():null;render()},()=>{});
  db.collection("stripe").onSnapshot(snap=>{S.stripe=snap.docs.map(d=>({id:d.id,...d.data()}));render()},()=>{});
  db.doc("reglages/stripe").onSnapshot(x=>{S.stripeCfg=x.exists?x.data():null;render()},()=>{});
  db.collection("devis").onSnapshot(snap=>{S.devis=snap.docs.map(d=>({id:d.id,...d.data()}));render();setTimeout(devisPurge,1500)},()=>{});
  db.collection("visuels").onSnapshot(snap=>{S.visuels=snap.docs.map(d=>({id:d.id,...d.data()}));render();if(S.page==="visuel"||S.page==="fichePrix")visActs()},()=>{});
  db.collection("demandes").onSnapshot(snap=>{S.demandes=snap.docs.map(d=>({id:d.id,...d.data()}));render()},()=>{});
  db.collection("codes_promo").onSnapshot(snap=>{S.codes=S.codes_promo=snap.docs.map(d=>({id:d.id,...d.data()}));S.codesOk=true;render()},()=>{});
  db.doc("reglages/rdv").onSnapshot(x=>{S.rdvPrive=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/fournisseurs").onSnapshot(x=>{S.fourFiches=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/echeances").onSnapshot(x=>{S.echeances=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/raccourcis").onSnapshot(x=>{S.raccourcis=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/societe").onSnapshot(x=>{S.societe=x.exists?x.data():null;render()},()=>{});
  db.doc("reglages/referentiel").onSnapshot(x=>{S.referentiel=x.exists?x.data():null;applyListes();render()},()=>{});
  db.doc("reglages/prix").onSnapshot(s=>{if(s.exists)S.reglages={...DEF_REGLAGES,...s.data()};S.reglagesOk=true;render();syncPlanchers()},()=>{});
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&db)loaders.forEach(f=>f())});
document.addEventListener("submit",e=>{const id=e.target.id;
  if(id==="loginForm"){e.preventDefault();e.stopImmediatePropagation();loginSubmit(e.target)}
  else if(id==="rdvForm"){e.preventDefault();e.stopImmediatePropagation();saveRdvReglages(e.target)}
  else if(id==="socForm"){e.preventDefault();e.stopImmediatePropagation();saveSociete(e.target)}
  else if(id==="tfForm"){e.preventDefault();e.stopImmediatePropagation();saveTransfo()}
  else if(id==="dvForm"){e.preventDefault();e.stopImmediatePropagation();saveDevis()}
  else if(id==="rpForm"){e.preventDefault();e.stopImmediatePropagation();sendReply()}
  else if(id==="siteForm"){e.preventDefault();e.stopImmediatePropagation();saveSitePage()}
  else if(id==="refForm"){e.preventDefault();e.stopImmediatePropagation();saveReferentiel(e.target)}},true);
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;
  if(b.dataset.act==="lg"){showLogin(b.dataset.m)}
  if(b.dataset.act==="logout"){sb.auth.signOut().then(()=>location.reload())}
  if(b.dataset.act==="export"){exportAll()}
});
render();
sb.auth.onAuthStateChange((ev,session)=>{
  if(ev==="PASSWORD_RECOVERY"){showLogin("newpw");return}
  if(session){if($("#login").dataset.keep!=="1")hideLogin();startData(session)}
});
sb.auth.getSession().then(({data})=>{if(data.session){startData(data.session)}else{dbState="login";render();showLogin("in")}});
/* ouverture : EC + EUGCEO, une fois par session */
(function(){const it=document.getElementById("intro");if(!it)return;let vu=false;try{vu=sessionStorage.getItem("eug_intro")==="1";sessionStorage.setItem("eug_intro","1")}catch(_){}
  if(vu||matchMedia("(prefers-reduced-motion: reduce)").matches){it.remove();return}setTimeout(()=>it.classList.add("fini"),2600);setTimeout(()=>it.remove(),3600)})();
/* bouton recharger (utile quand l'app est installée sur l'ordinateur, sans barre du navigateur) */
document.getElementById("reloadBtn").addEventListener("click",()=>location.reload());
document.getElementById("majBtn").addEventListener("click",()=>location.reload());
if("serviceWorker"in navigator)window.addEventListener("load",()=>{
  const hadCtrl=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(reg=>{
    const check=()=>reg.update().catch(()=>{});setInterval(check,15*60*1000);
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")check()});
  }).catch(()=>{});
  /* une nouvelle version vient de s'installer : on propose de recharger */
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadCtrl){const b=document.getElementById("majBar");if(b)b.hidden=false}});
});


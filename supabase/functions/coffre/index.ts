import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from "npm:@simplewebauthn/server@13.3.3";

// Espace protégé : code à 6 chiffres et Face ID / empreinte (clés d'accès).
// Un déverrouillage vaut pour la session de connexion de l'appareil, jusqu'à la fermeture de l'app (12 h au plus).
const ORIGINS: Record<string, string> = {
  "https://gestion.eugceo.fr": "gestion.eugceo.fr",
  "https://eugceo.github.io": "eugceo.github.io",
};
const DUREE_MIN = 720, ESSAIS_MAX = 5, BLOCAGE_MIN = 15;

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS[o] ? o : "https://gestion.eugceo.fr",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
function jwtSession(auth: string) {
  try { const p = JSON.parse(new TextDecoder().decode(deB64u(auth.replace(/^Bearer\s+/i, "").split(".")[1]))); return String(p.session_id || ""); } catch { return ""; }
}
async function hacher(code: string, sel: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: deB64u(sel), iterations: 210000 }, k, 256);
  return b64u(new Uint8Array(bits));
}
function egal(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("Authorization") || "";
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: membre, error: e1 } = await user.rpc("est_membre");
  if (e1 || membre !== true) return json(req, { error: "interdit" }, 403);
  const sid = jwtSession(auth);
  if (!sid) return json(req, { error: "session" }, 400);
  const origin = req.headers.get("origin") || "";
  const rpID = ORIGINS[origin];

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let b: any = {};
  try { b = await req.json(); } catch { /* vide */ }
  const action = String(b?.action || "etat");

  const { data: s0 } = await admin.from("securite").select("*").eq("id", "coffre").maybeSingle();
  const sec: any = s0 || { id: "coffre", cles: [], essais: 0 };
  const sauver = async (patch: Record<string, unknown>) => {
    Object.assign(sec, patch);
    await admin.from("securite").upsert({ ...sec, updated_at: new Date().toISOString() });
  };
  const { data: dv } = await admin.from("deverrouillages").select("jusqua").eq("session_id", sid).maybeSingle();
  const ouvert = !!(dv && new Date(dv.jusqua) > new Date());
  const ouvrir = async (par: string) => {
    const jusqua = new Date(Date.now() + DUREE_MIN * 60000).toISOString();
    await admin.from("deverrouillages").delete().lt("jusqua", new Date(Date.now() - 864e5).toISOString());
    await admin.from("deverrouillages").upsert({ session_id: sid, jusqua, par, le: new Date().toISOString() });
    return json(req, { ok: true, jusqua });
  };
  const etat = () => ({
    code: !!sec.code_hash, cles: (sec.cles || []).length, jusqua: ouvert ? dv!.jusqua : null,
    bloque: sec.bloque_jusqua && new Date(sec.bloque_jusqua) > new Date() ? sec.bloque_jusqua : null,
    appareils: ouvert ? (sec.cles || []).map((c: any) => ({ id: c.id, nom: c.nom, le: c.le })) : undefined,
  });

  if (action === "etat") return json(req, etat());
  if (action === "verrouiller") { await admin.from("deverrouillages").delete().eq("session_id", sid); return json(req, { ok: true }); }

  // ---- code à 6 chiffres
  if (action === "creer-code" || action === "changer-code") {
    if (sec.code_hash && !ouvert) return json(req, { error: "verrouille" }, 403);
    const code = String(b?.code || "");
    if (!/^\d{6}$/.test(code) || /^(\d)\1{5}$/.test(code) || "0123456789".includes(code) || "9876543210".includes(code)) return json(req, { error: "code_faible" }, 400);
    const sel = b64u(crypto.getRandomValues(new Uint8Array(16)));
    await sauver({ code_sel: sel, code_hash: await hacher(code, sel), essais: 0, bloque_jusqua: null });
    return ouvrir("code");
  }
  if (action === "code") {
    if (!sec.code_hash) return json(req, { error: "pas_de_code" }, 400);
    if (sec.bloque_jusqua && new Date(sec.bloque_jusqua) > new Date()) return json(req, { error: "bloque", bloque: sec.bloque_jusqua }, 429);
    const code = String(b?.code || "");
    if (/^\d{6}$/.test(code) && egal(await hacher(code, sec.code_sel), sec.code_hash)) { await sauver({ essais: 0, bloque_jusqua: null }); return ouvrir("code"); }
    const essais = (sec.essais || 0) + 1;
    if (essais >= ESSAIS_MAX) { const bl = new Date(Date.now() + BLOCAGE_MIN * 60000).toISOString(); await sauver({ essais: 0, bloque_jusqua: bl }); return json(req, { error: "bloque", bloque: bl }, 429); }
    await sauver({ essais });
    return json(req, { error: "mauvais_code", restants: ESSAIS_MAX - essais }, 401);
  }

  // ---- Face ID / empreinte (clés d'accès)
  if (!rpID && action.startsWith("cle")) return json(req, { error: "origine" }, 400);
  if (action === "cle-options-ajout") {
    if (!ouvert) return json(req, { error: "verrouille" }, 403);
    const o = await generateRegistrationOptions({
      rpName: "EUGCEO Gestion", rpID, userName: "EUGCEO", userDisplayName: "EUGCEO Gestion",
      userID: new TextEncoder().encode("eugceo-gestion"), attestationType: "none",
      excludeCredentials: (sec.cles || []).filter((c: any) => c.rp === rpID).map((c: any) => ({ id: c.id, transports: c.transports })),
      authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    });
    await sauver({ defi: sid + ":" + o.challenge, defi_le: new Date().toISOString() });
    return json(req, { options: o });
  }
  if (action === "cle-ajout") {
    if (!ouvert) return json(req, { error: "verrouille" }, 403);
    const [dsid, defi] = String(sec.defi || "").split(":");
    if (dsid !== sid || !defi) return json(req, { error: "defi" }, 400);
    try {
      const v = await verifyRegistrationResponse({ response: b.reponse, expectedChallenge: defi, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified || !v.registrationInfo) return json(req, { error: "refuse" }, 400);
      const c = v.registrationInfo.credential;
      const nom = String(b?.nom || "Appareil").slice(0, 40);
      await sauver({ defi: null, cles: [...(sec.cles || []).filter((x: any) => x.id !== c.id), { id: c.id, cle: b64u(c.publicKey), compteur: c.counter, transports: c.transports || [], rp: rpID, nom, le: new Date().toISOString() }] });
      return json(req, { ok: true });
    } catch (e) { console.error("ajout", String(e)); return json(req, { error: "refuse" }, 400); }
  }
  if (action === "cle-options") {
    const cles = (sec.cles || []).filter((c: any) => c.rp === rpID);
    if (!cles.length) return json(req, { error: "aucune_cle" }, 400);
    const o = await generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: cles.map((c: any) => ({ id: c.id, transports: c.transports })) });
    await sauver({ defi: sid + ":" + o.challenge, defi_le: new Date().toISOString() });
    return json(req, { options: o });
  }
  if (action === "cle") {
    const [dsid, defi] = String(sec.defi || "").split(":");
    if (dsid !== sid || !defi || Date.now() - new Date(sec.defi_le).getTime() > 5 * 60000) return json(req, { error: "defi" }, 400);
    const c = (sec.cles || []).find((x: any) => x.id === b?.reponse?.id);
    if (!c) return json(req, { error: "cle_inconnue" }, 400);
    try {
      const v = await verifyAuthenticationResponse({
        response: b.reponse, expectedChallenge: defi, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: c.id, publicKey: deB64u(c.cle), counter: c.compteur || 0, transports: c.transports },
      });
      if (!v.verified) return json(req, { error: "refuse" }, 401);
      c.compteur = v.authenticationInfo.newCounter; c.dernier = new Date().toISOString();
      await sauver({ defi: null, cles: sec.cles });
      return ouvrir("cle");
    } catch (e) { console.error("cle", String(e)); return json(req, { error: "refuse" }, 401); }
  }
  if (action === "cle-supprimer") {
    if (!ouvert) return json(req, { error: "verrouille" }, 403);
    await sauver({ cles: (sec.cles || []).filter((x: any) => x.id !== b?.id) });
    return json(req, { ok: true });
  }
  return json(req, { error: "action" }, 400);
});

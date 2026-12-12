import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Prévient EUGCEO quand une cliente demande un rendez-vous sur le site.
// L'alerte principale est la notification de l'app (envoyée automatiquement pour chaque nouvelle demande) :
// plus d'e-mail de copie. Reste le message WhatsApp, seulement s'il est activé dans l'app.
const ORIGINS = ["https://eugceo.fr", "https://www.eugceo.fr", "https://eugceo.github.io"];
function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
const jourTxt = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "methode" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json(req, { error: "invalide" }, 400); }
  const id = String(b?.id || "");
  if (!/^[\w-]{8,64}$/.test(id)) return json(req, { error: "invalide" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: row } = await sb.from("demandes").select("id,data").eq("id", id).maybeSingle();
  const d: any = row?.data;
  if (!d || d.type !== "rdv" || d.notifie) return json(req, { ok: true });
  const age = Date.now() - new Date(d.envoyeLe || 0).getTime();
  if (!(age >= 0 && age < 30 * 60 * 1000)) return json(req, { ok: true });
  await sb.from("demandes").update({ data: { ...d, notifie: new Date().toISOString() } }).eq("id", id);

  const { data: regs } = await sb.from("reglages").select("id,data").in("id", ["rdv"]);
  const R: any = (regs || []).find((x: any) => x.id === "rdv")?.data || {};
  const sortie: Record<string, unknown> = {};
  // WhatsApp (facultatif) : service CallMeBot, activé depuis l'app (numéro + clé)
  const tel = String(R.whatsappTel || "").replace(/[^\d+]/g, "");
  const cle = String(R.callmebotKey || "").trim();
  if (tel && cle) {
    const court = `EUGCEO · RDV à confirmer : ${d.nom || ""}, ${d.prestation || ""}, ${jourTxt(d.date)} ${d.heure || ""}${d.lieu === "domicile" ? ", chez elle (" + (d.kmEstime ?? "?") + " km)" : ""}. ${d.telephone || ""} · gestion.eugceo.fr`;
    try {
      const r = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(tel)}&text=${encodeURIComponent(court)}&apikey=${encodeURIComponent(cle)}`);
      sortie.whatsapp = r.ok;
    } catch (e) { console.error("callmebot", String(e)); sortie.whatsapp = false; }
  }
  return json(req, { ok: true, ...sortie });
});

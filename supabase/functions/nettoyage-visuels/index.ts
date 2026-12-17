import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Supprime les fichiers de départ des visuels (dossier « sources/ ») qui ne servent à aucun visuel enregistré
// dans « Mes visuels », au bout de 30 jours. Appelée chaque jour par le cron (avec le secret).
// { chemins: [...] } : suppression immédiate de fichiers précis, toujours seulement s'ils ne servent à aucun visuel.
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("ok");
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: hook } = await admin.from("integrations").select("data").eq("id", "push").maybeSingle();
  const secret = (hook?.data as any)?.hookSecret || "";
  if (!secret || req.headers.get("x-nettoyage-secret") !== secret) return new Response("interdit", { status: 403 });
  let b: any = {};
  try { b = await req.json(); } catch { b = {}; }
  const { data: vis } = await admin.from("visuels").select("data");
  const utilises = JSON.stringify(vis || []);
  const B = admin.storage.from("visuels");
  const { data: liste, error } = await B.list("sources", { limit: 1000 });
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  const limite = Date.now() - 30 * 86400e3;
  const demandes: string[] = Array.isArray(b.chemins) ? b.chemins.map(String) : [];
  const aSuppr = (liste || []).map((f: any) => ({ p: "sources/" + f.name, d: Date.parse(f.created_at || "") }))
    .filter((f) => !utilises.includes(f.p) && (demandes.length ? demandes.includes(f.p) : isFinite(f.d) && f.d < limite))
    .map((f) => f.p);
  if (aSuppr.length) { const { error: e2 } = await B.remove(aSuppr); if (e2) return new Response(JSON.stringify({ error: e2.message }), { status: 500 }); }
  return new Response(JSON.stringify({ ok: true, supprimes: aSuppr.length }), { headers: { "Content-Type": "application/json" } });
});

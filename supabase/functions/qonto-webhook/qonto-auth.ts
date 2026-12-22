// connexion Qonto : OAuth (prioritaire) ou ancienne clé API ; renvoie l'en-tête Authorization
export async function qontoAuth(admin: any, avance = 60000): Promise<{ h: string; oauth: boolean } | null> {
  const { data } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  const d: any = data?.data;
  if (d?.access_token || d?.refresh_token) {
    if (d.access_token && d.expires_at && Date.parse(d.expires_at) - Date.now() > avance) return { h: `Bearer ${d.access_token}`, oauth: true };
    if (d.refresh_token) {
      const r = await fetch("https://oauth.qonto.com/oauth2/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: d.refresh_token, client_id: (Deno.env.get("QONTO_CLIENT_ID") || "").trim(), client_secret: (Deno.env.get("QONTO_CLIENT_SECRET") || "").trim() }),
      });
      if (r.ok) {
        const j = await r.json();
        const nd = { ...d, access_token: j.access_token, refresh_token: j.refresh_token || d.refresh_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), majLe: new Date().toISOString() };
        await admin.from("integrations").upsert({ id: "qonto", data: nd, updated_at: new Date().toISOString() });
        return { h: `Bearer ${j.access_token}`, oauth: true };
      }
      console.error("refresh", r.status, (await r.text()).slice(0, 200));
      // une autre fonction a pu renouveler l'accès au même moment : on relit
      const { data: re } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
      const n: any = re?.data;
      if (n?.access_token && n.access_token !== d.access_token) return { h: `Bearer ${n.access_token}`, oauth: true };
    }
  }
  const login = (Deno.env.get("QONTO_LOGIN") || "").trim(), secret = (Deno.env.get("QONTO_SECRET_KEY") || "").trim();
  if (login && secret) return { h: `${login}:${secret}`, oauth: false };
  return null;
}

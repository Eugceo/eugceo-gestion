// Notifications Qonto (liens de paiement) : signature vérifiée avec la clé de l'abonnement.
async function hmacHex2(cle: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  const u = new Uint8Array(sig);
  return { hex: [...u].map((b) => b.toString(16).padStart(2, "0")).join(""), b64: btoa(String.fromCharCode(...u)) };
}
export async function signatureQonto(admin: any, req: Request, raw: string, eq: (a: string, b: string) => boolean) {
  const { data: integ } = await admin.from("integrations").select("data").eq("id", "qonto").maybeSingle();
  const cle = integ?.data?.webhook?.secret || "";
  const h = req.headers.get("x-qonto-signature") || "";
  const parts: Record<string, string> = {};
  for (const p of h.split(",")) { const k = p.indexOf("="); if (k > 0) parts[p.slice(0, k).trim()] = p.slice(k + 1).trim(); }
  const t = parts.t, v1 = parts.v1;
  if (!cle || !t || !v1 || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const exp = await hmacHex2(cle, `${t}.${raw}`);
  if (!eq(exp.hex, v1) && !eq(exp.b64, v1)) { console.error("signature refusée"); return false; }
  return true;
}

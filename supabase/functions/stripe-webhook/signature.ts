// Notifications Stripe : signature vérifiée avec la clé du point de réception.
function eq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function hmacHex(secret: string, msg: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    k,
    new TextEncoder().encode(msg),
  );
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
async function verify(raw: string, header: string, secret: string) {
  const parts = Object.fromEntries(
    header.split(",").map((p) => p.split("=") as [string, string]).filter((p) =>
      p.length === 2
    ),
  ) as any;
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) =>
    p.slice(3)
  );
  const t = parts.t;
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const exp = await hmacHex(secret, `${t}.${raw}`);
  return sigs.some((s) => eq(s, exp));
}
export async function signatureStripe(raw: string, header: string) {
  const cle = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  return !!cle && await verify(raw, header, cle);
}

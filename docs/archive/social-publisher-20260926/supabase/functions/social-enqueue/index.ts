import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const adminSecret = Deno.env.get("SOCIAL_PUBLISH_ADMIN_SECRET") || "";
const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

const platforms = new Set(["instagram", "tiktok", "whatsapp"]);
const locales = new Set(["pt-BR", "en-GB"]);

function response(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return response({ error: "method_not_allowed" }, 405);
  if (!adminSecret || req.headers.get("x-social-publish-secret") !== adminSecret) return response({ error: "unauthorized" }, 401);
  if (!url || !serviceRoleKey) return response({ error: "supabase_not_configured" }, 503);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return response({ error: "invalid_json" }, 400); }
  if (!Array.isArray(body.publications) || body.publications.length < 1 || body.publications.length > 30) {
    return response({ error: "publications_must_be_array" }, 400);
  }

  const rows = body.publications.map((item) => {
    if (!item || typeof item !== "object") throw new Error("invalid_publication");
    const value = item as Record<string, unknown>;
    if (typeof value.slot_key !== "string" || !value.slot_key || value.slot_key.length > 120) throw new Error("invalid_slot_key");
    if (typeof value.platform !== "string" || !platforms.has(value.platform)) throw new Error("invalid_platform");
    if (typeof value.locale !== "string" || !locales.has(value.locale)) throw new Error("invalid_locale");
    if (typeof value.caption !== "string" || !value.caption.trim() || value.caption.length > 4000) throw new Error("invalid_caption");
    if (typeof value.scheduled_at !== "string" || Number.isNaN(Date.parse(value.scheduled_at))) throw new Error("invalid_scheduled_at");
    if (value.media_url !== undefined && value.media_url !== null && typeof value.media_url !== "string") throw new Error("invalid_media_url");
    return {
      slot_key: value.slot_key,
      platform: value.platform,
      locale: value.locale,
      media_url: value.media_url || null,
      caption: value.caption.trim(),
      scheduled_at: new Date(value.scheduled_at).toISOString(),
      metadata: value.metadata && typeof value.metadata === "object" ? value.metadata : {},
    };
  });

  const { data, error } = await admin.from("social_publications")
    .upsert(rows, { onConflict: "slot_key,platform,locale", ignoreDuplicates: true })
    .select("id,slot_key,platform,locale,status");
  if (error) return response({ error: "queue_write_failed" }, 500);
  return response({ ok: true, publications: data || [] }, 202);
});

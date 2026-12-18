import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const adminSecret = Deno.env.get("SOCIAL_PUBLISH_ADMIN_SECRET") || "";
const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

type Publication = {
  id: string;
  platform: "instagram" | "tiktok" | "whatsapp";
  locale: "pt-BR" | "en-GB";
  media_url: string | null;
  caption: string;
  attempts: number;
  metadata: Record<string, unknown>;
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function authorized(req: Request) {
  return Boolean(adminSecret) && req.headers.get("x-social-publish-secret") === adminSecret;
}

function graphVersion() {
  return Deno.env.get("META_GRAPH_API_VERSION") || "v24.0";
}

async function graph(path: string, init: RequestInit = {}) {
  const url = `https://graph.facebook.com/${graphVersion()}${path}`;
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) throw new Error(body.error?.message || `meta_http_${response.status}`);
  return body;
}

async function publishInstagram(job: Publication) {
  const token = Deno.env.get("META_ACCESS_TOKEN") || "";
  const igUserId = Deno.env.get("META_IG_USER_ID") || "";
  if (!token || !igUserId) throw new Error("instagram_not_configured");
  if (!job.media_url) throw new Error("instagram_media_url_required");

  const params = new URLSearchParams({ image_url: job.media_url, caption: job.caption, access_token: token });
  const container = await graph(`/${igUserId}/media?${params.toString()}`, { method: "POST" });
  const statusParams = new URLSearchParams({ fields: "status_code", access_token: token });
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const status = await graph(`/${container.id}?${statusParams.toString()}`);
    if (status.status_code === "ERROR") throw new Error("instagram_media_processing_failed");
    if (status.status_code === "FINISHED") break;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (attempt === 7) throw new Error("instagram_media_processing_timeout");
  }
  const published = await graph(`/${igUserId}/media_publish?creation_id=${encodeURIComponent(container.id)}&access_token=${encodeURIComponent(token)}`, { method: "POST" });
  return { providerPostId: published.id, providerPublishId: container.id };
}

async function publishTikTok(job: Publication) {
  const token = Deno.env.get("TIKTOK_ACCESS_TOKEN") || "";
  if (!token) throw new Error("tiktok_not_configured");
  if (!job.media_url) throw new Error("tiktok_media_url_required");
  const creator = await fetch("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const creatorBody = await creator.json();
  if (!creator.ok || creatorBody.error?.code !== "ok") throw new Error(creatorBody.error?.message || "tiktok_creator_query_failed");
  const privacy = creatorBody.data?.privacy_level_options?.includes("PUBLIC_TO_EVERYONE")
    ? "PUBLIC_TO_EVERYONE"
    : creatorBody.data?.privacy_level_options?.[0];
  if (!privacy) throw new Error("tiktok_no_privacy_option");
  const response = await fetch("https://open.tiktokapis.com/v2/post/publish/content/init/", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({
      post_info: { title: job.caption.slice(0, 90), description: job.caption, privacy_level: privacy, disable_comment: false },
      source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: [job.media_url] },
      post_mode: "DIRECT_POST",
      media_type: "PHOTO",
    }),
  });
  const body = await response.json();
  if (!response.ok || body.error?.code !== "ok") throw new Error(body.error?.message || `tiktok_http_${response.status}`);
  return { providerPublishId: body.data?.publish_id };
}

async function publishWhatsApp(job: Publication) {
  const token = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "";
  const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "";
  const recipients = JSON.parse(Deno.env.get("WHATSAPP_RECIPIENTS_JSON") || "[]");
  if (!token || !phoneNumberId || !Array.isArray(recipients) || recipients.length === 0) throw new Error("whatsapp_not_configured");
  const results = [];
  for (const recipient of recipients) {
    const response = await fetch(`https://graph.facebook.com/${graphVersion()}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: recipient, type: "text", text: { body: job.caption } }),
    });
    const body = await response.json();
    if (!response.ok || body.error) throw new Error(body.error?.message || `whatsapp_http_${response.status}`);
    results.push(body.messages?.[0]?.id || null);
  }
  return { providerPostId: results.filter(Boolean).join(",") };
}

async function publish(job: Publication) {
  if (job.platform === "instagram") return publishInstagram(job);
  if (job.platform === "tiktok") return publishTikTok(job);
  return publishWhatsApp(job);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "supabase_not_configured" }, 503);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const limit = Math.min(Math.max(Number(body.limit || 1), 1), 10);
  const { data: jobs, error } = await admin.from("social_publications")
    .select("id,platform,locale,media_url,caption,attempts,metadata")
    .eq("status", "pending")
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) return json({ error: "queue_read_failed" }, 500);

  const results = [];
  for (const job of (jobs || []) as Publication[]) {
    const claimed = await admin.from("social_publications").update({ status: "processing", attempts: job.attempts + 1, updated_at: new Date().toISOString() }).eq("id", job.id).eq("status", "pending").select("id").maybeSingle();
    if (claimed.error || !claimed.data) continue;
    try {
      const result = await publish(job);
      await admin.from("social_publications").update({ status: "published", provider_post_id: result.providerPostId || null, provider_publish_id: result.providerPublishId || null, published_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", job.id);
      results.push({ id: job.id, status: "published" });
    } catch (publishError) {
      const message = (publishError as Error).message.slice(0, 500);
      const permanent = /not_configured|media_url_required|no_privacy_option/.test(message);
      await admin.from("social_publications").update({ status: permanent ? "blocked" : "failed", last_error: message, updated_at: new Date().toISOString() }).eq("id", job.id);
      results.push({ id: job.id, status: permanent ? "blocked" : "failed", error: message });
    }
  }
  return json({ ok: true, processed: results });
});

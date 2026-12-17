import webpush from "npm:web-push@3.6.7";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const webhookSecret = Deno.env.get("IYCON_PUSH_WEBHOOK_SECRET");
  const receivedSecret = req.headers.get("x-iycon-webhook-secret");
  if (!webhookSecret || receivedSecret !== webhookSecret) {
    return json({ error: "Unauthorized webhook request" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    console.error("[iycon-push] Missing required server secrets.");
    return json({ error: "Push service is not configured" }, 503);
  }

  let payload: any;
  try { payload = await req.json(); }
  catch { return json({ error: "Invalid webhook payload" }, 400); }

  // Supabase Database Webhooks send { type, table, schema, record, old_record }.
  const notification = payload?.record;
  if (payload?.type !== "INSERT" || payload?.table !== "iycon_notifications" || !notification?.user_id) {
    return json({ skipped: true, reason: "Not a supported notification insert" });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: subscriptions, error } = await admin
    .from("iycon_push_subscriptions")
    .select("id,endpoint,p256dh,auth_key")
    .eq("user_id", notification.user_id)
    .eq("is_active", true);

  if (error) {
    console.error("[iycon-push] Subscription lookup failed:", error.message);
    return json({ error: "Could not load push subscriptions" }, 500);
  }
  if (!subscriptions?.length) return json({ sent: 0, reason: "No active devices" });

  webpush.setVapidDetails(
    "https://iycon-digital-headquarters.vercel.app",
    vapidPublicKey,
    vapidPrivateKey,
  );

  // Keep lock-screen content intentionally generic. Do not include private chat text.
  const title = String(notification.title || "IYCON Headquarters").slice(0, 90);
  const body = notification.notification_type === "message"
    ? "You have a new IYCON message."
    : String(notification.body || "You have a new IYCON update.").slice(0, 140);
  const data = {
    title,
    body,
    url: "/",
    tag: "iycon-" + String(notification.id || notification.notification_type || "update"),
    data: { notification_id: notification.id || null },
  };

  let sent = 0;
  let failed = 0;
  const expired: string[] = [];

  await Promise.all(subscriptions.map(async (sub: any) => {
    try {
      await webpush.sendNotification({
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth_key },
      }, JSON.stringify(data), { TTL: 60 * 60, urgency: "normal" });
      sent++;
    } catch (err) {
      failed++;
      const statusCode = Number((err as any)?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) expired.push(sub.id);
      else console.warn("[iycon-push] Delivery failed:", statusCode || "unknown");
    }
  }));

  if (expired.length) {
    await admin.from("iycon_push_subscriptions").update({ is_active: false }).in("id", expired);
  }

  return json({ sent, failed, expired: expired.length });
});

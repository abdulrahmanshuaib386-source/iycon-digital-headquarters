import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { RtcTokenBuilder } from "https://esm.sh/agora-token@2.0.7/src/RtcTokenBuilder2.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function readSupabaseKey(legacyName: string, singularName: string, collectionName: string) {
  const direct = Deno.env.get(legacyName) || Deno.env.get(singularName);
  if (direct?.trim()) return direct.trim();
  const raw = Deno.env.get(collectionName);
  if (!raw?.trim()) return "";
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return parsed.trim();
    if (parsed && typeof parsed === "object") {
      const value = parsed.default || Object.values(parsed)[0];
      return typeof value === "string" ? value.trim() : "";
    }
  } catch {
    return raw.trim();
  }
  return "";
}

async function agoraUid(userId: string): Promise<number> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(userId));
  const bytes = new Uint8Array(digest);
  const value = new DataView(bytes.buffer).getUint32(0, false);
  return (value % 4294967294) + 1;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  let reservedMeetingId: string | null = null;
  let reservedUserId: string | null = null;

  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!jwt) return respond({ error: "Sign in is required." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = readSupabaseKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEYS");
    const serviceKey = readSupabaseKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEYS");
    const appId = Deno.env.get("AGORA_APP_ID");
    const appCertificate = Deno.env.get("AGORA_APP_CERTIFICATE");

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return respond({ error: "The meeting service is missing its Supabase configuration." }, 503);
    }
    if (!appId || !appCertificate) {
      return respond({ error: "Agora credentials are missing. Confirm AGORA_APP_ID and AGORA_APP_CERTIFICATE are configured as Edge Function secrets." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: "Bearer " + jwt } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    const user = authData?.user;
    if (authError || !user) return respond({ error: "Your session is invalid or expired. Sign in again." }, 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let body: { meeting_id?: string; action?: string; modality?: string };
    try { body = await req.json(); }
    catch { return respond({ error: "Invalid request body." }, 400); }

    if (!body?.meeting_id || typeof body.meeting_id !== "string") {
      return respond({ error: "Meeting ID is required." }, 400);
    }
    const action = body.action || "join";

    if (action === "heartbeat") {
      const { data, error } = await admin.rpc("iycon_heartbeat_meeting_seat", {
        p_meeting_id: body.meeting_id, p_user_id: user.id,
      });
      if (error) {
        console.error("[meeting-token] Heartbeat RPC failed:", error.message);
        return respond({ error: "Unable to refresh your meeting seat." }, 500);
      }
      if (!data) return respond({ error: "Your meeting seat has expired. Rejoin the meeting." }, 409);
      return respond({ success: true, action: "heartbeat" });
    }

    if (action === "leave") {
      const { data, error } = await admin.rpc("iycon_release_meeting_seat", {
        p_meeting_id: body.meeting_id, p_user_id: user.id,
      });
      if (error) {
        console.error("[meeting-token] Seat release RPC failed:", error.message);
        return respond({ error: "Unable to release your meeting seat." }, 500);
      }
      return respond({ success: true, action: "leave", released: Boolean(data) });
    }

    if (action !== "join") return respond({ error: "Unsupported meeting action." }, 400);

    const { data: meeting, error: meetingError } = await admin
      .from("meetings")
      .select("id,title,status,access_level,modality,host_id,provider,provider_room_name")
      .eq("id", body.meeting_id)
      .maybeSingle();

    if (meetingError) return respond({ error: "Unable to load this meeting. Please try again." }, 500);
    if (!meeting) return respond({ error: "Meeting not found." }, 404);
    if (["cancelled", "completed"].includes(meeting.status)) {
      return respond({ error: "This meeting is no longer available." }, 403);
    }
    if (meeting.provider !== "agora") {
      return respond({ error: "This meeting is not configured for Agora." }, 409);
    }

    const isHost = meeting.host_id === user.id;
    const { data: participant, error: participantError } = await admin
      .from("meeting_participants")
      .select("invitation_status,participant_role")
      .eq("meeting_id", meeting.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (participantError) return respond({ error: "Unable to verify your meeting invitation." }, 500);
    if (!isHost && participant?.invitation_status === "removed") {
      return respond({ error: "The meeting host has revoked your access to this meeting." }, 403);
    }

    let allowed = isHost || ["invited", "accepted", "tentative"].includes(participant?.invitation_status || "");
    if (!allowed && meeting.access_level === "public") allowed = true;

    if (!allowed && meeting.access_level === "members") {
      const { data: profile, error: profileError } = await admin
        .from("profiles").select("membership_status").eq("id", user.id).maybeSingle();
      if (profileError) return respond({ error: "Unable to verify your membership status." }, 500);
      allowed = ["active", "approved", "verified", "member"].includes(
        String(profile?.membership_status || "").trim().toLowerCase(),
      );
    }
    if (!allowed) return respond({ error: "You are not authorised to enter this meeting." }, 403);

    const requestedModality = body.modality || meeting.modality;
    if (!["voice", "video"].includes(requestedModality)) {
      return respond({ error: "Choose either a voice or video meeting." }, 400);
    }
    if (["voice", "video"].includes(meeting.modality) && requestedModality !== meeting.modality) {
      return respond({ error: "The selected meeting mode does not match the scheduled meeting." }, 400);
    }

    let channelName = String(meeting.provider_room_name || "")
      .replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
    if (!channelName) channelName = "iycon-" + crypto.randomUUID().replace(/-/g, "");

    if (channelName !== meeting.provider_room_name) {
      const { error: roomUpdateError } = await admin.from("meetings")
        .update({ provider: "agora", provider_room_name: channelName }).eq("id", meeting.id);
      if (roomUpdateError) return respond({ error: "Unable to prepare the Agora meeting channel." }, 500);
    }

    if (meeting.status === "draft" || meeting.status === "scheduled") {
      const { error: updateError } = await admin.from("meetings")
        .update({ status: "live", call_started_at: new Date().toISOString() }).eq("id", meeting.id);
      if (updateError) {
        console.error("[meeting-token] Could not mark meeting live:", updateError.message);
        return respond({ error: "Unable to start this meeting. Please try again." }, 500);
      }
    }

    const { data: reservation, error: reservationError } = await admin.rpc("iycon_reserve_meeting_seat", {
      p_meeting_id: meeting.id, p_user_id: user.id, p_modality: requestedModality,
    });
    if (reservationError) {
      console.error("[meeting-token] Seat reservation failed:", reservationError.message);
      return respond({ error: "Unable to reserve your meeting seat." }, 500);
    }
    if (!reservation?.success) {
      return respond({
        error: reservation?.message || "Unable to join this meeting.",
        participants: reservation?.participants ?? null,
        capacity: reservation?.capacity ?? 25,
      }, 409);
    }

    reservedMeetingId = meeting.id;
    reservedUserId = user.id;

    const uid = await agoraUid(user.id);
    const tokenLifetimeSeconds = 3600;
    const token = RtcTokenBuilder.buildTokenWithUidAndPrivilege(
      appId,
      appCertificate,
      channelName,
      uid,
      tokenLifetimeSeconds,
      tokenLifetimeSeconds,
      tokenLifetimeSeconds,
      requestedModality === "video" ? tokenLifetimeSeconds : 0,
      0,
    );
    if (!token) throw new Error("Agora token generation returned an empty token.");

    const displayName = String(
      user.user_metadata?.full_name || user.user_metadata?.name || user.email || "IYCON member",
    ).slice(0, 80);

    return respond({
      success: true, provider: "agora", app_id: appId, channel: channelName, uid, token,
      modality: requestedModality, display_name: displayName, meeting_title: meeting.title,
      participants: reservation.participants, capacity: 25, remaining: reservation.remaining,
      expires_in: tokenLifetimeSeconds,
    });
  } catch (error) {
    if (reservedMeetingId && reservedUserId) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const serviceKey = readSupabaseKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEYS");
        if (supabaseUrl && serviceKey) {
          const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
          await admin.rpc("iycon_release_meeting_seat", {
            p_meeting_id: reservedMeetingId, p_user_id: reservedUserId,
          });
        }
      } catch (cleanupError) {
        console.error("[meeting-token] Seat cleanup failed:", cleanupError);
      }
    }
    console.error("[meeting-token] Unexpected error:", error instanceof Error ? error.message : "Unknown error");
    return respond({ error: "Unable to prepare your secure Agora meeting. Check the Edge Function logs for details." }, 500);
  }
});

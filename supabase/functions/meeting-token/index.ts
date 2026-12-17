import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": [
    "authorization",
    "x-client-info",
    "apikey",
    "content-type",
    "x-supabase-api-version",
    "x-supabase-client-platform",
    "x-supabase-client-platform-version",
    "x-supabase-client-runtime",
    "x-supabase-client-runtime-version",
  ].join(", "),
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getLiveKitServerUrl(value: string) {
  let normalized = value.trim().replace(/\/$/, "");
  if (/^https:\/\//i.test(normalized)) normalized = normalized.replace(/^https:/i, "wss:");
  else if (/^http:\/\//i.test(normalized)) normalized = normalized.replace(/^http:/i, "ws:");

  const parsed = new URL(normalized);
  if (!["wss:", "ws:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("LIVEKIT_URL must be a LiveKit WebSocket URL (wss://...).");
  }
  return parsed.origin;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    const jwt = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!jwt) return respond({ error: "Sign in is required." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");

    if (!supabaseUrl || !anonKey || !serviceKey) {
      console.error("[meeting-token] Missing Supabase server configuration.");
      return respond({ error: "The meeting service is missing its Supabase server configuration." }, 503);
    }
    if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
      console.error("[meeting-token] Missing LiveKit configuration.");
      return respond({ error: "The meeting service is missing its LiveKit configuration." }, 503);
    }

    let serverUrl: string;
    try {
      serverUrl = getLiveKitServerUrl(livekitUrl);
    } catch {
      console.error("[meeting-token] LIVEKIT_URL is not a valid WebSocket URL.");
      return respond({ error: "LIVEKIT_URL must be the LiveKit server address, beginning with wss://." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    const user = authData?.user;
    if (authError || !user) {
      console.warn("[meeting-token] User authentication failed.");
      return respond({ error: "Your session is invalid or expired. Sign in again." }, 401);
    }

    let body: { meeting_id?: string };
    try {
      body = await req.json();
    } catch {
      return respond({ error: "Invalid request body." }, 400);
    }
    if (!body?.meeting_id || typeof body.meeting_id !== "string") {
      return respond({ error: "Meeting ID is required." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: meeting, error: meetingError } = await admin
      .from("meetings")
      .select("id,title,status,access_level,modality,host_id,provider_room_name")
      .eq("id", body.meeting_id)
      .maybeSingle();

    if (meetingError) {
      console.error("[meeting-token] Meeting lookup failed:", meetingError.message);
      return respond({ error: "Unable to load this meeting. Please try again." }, 500);
    }
    if (!meeting) return respond({ error: "Meeting not found." }, 404);
    if (["cancelled", "completed"].includes(meeting.status)) {
      return respond({ error: "This meeting is no longer available." }, 403);
    }

    const isHost = meeting.host_id === user.id;
    const { data: participant, error: participantError } = await admin
      .from("meeting_participants")
      .select("invitation_status,participant_role")
      .eq("meeting_id", meeting.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (participantError) {
      console.error("[meeting-token] Participant lookup failed:", participantError.message);
      return respond({ error: "Unable to verify your meeting invitation." }, 500);
    }

    let allowed =
      isHost ||
      ["invited", "accepted", "tentative"].includes(participant?.invitation_status || "");

    if (!allowed && meeting.access_level === "public") allowed = true;

    if (!allowed && meeting.access_level === "members") {
      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("membership_status")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("[meeting-token] Membership lookup failed:", profileError.message);
        return respond({ error: "Unable to verify your membership status." }, 500);
      }
      allowed = profile?.membership_status === "active";
    }

    if (!allowed) return respond({ error: "You are not authorised to enter this meeting." }, 403);

    if (!meeting.provider_room_name) {
      return respond({ error: "This meeting has no LiveKit room assigned. Contact the meeting host." }, 409);
    }

    if (["draft", "scheduled"].includes(meeting.status)) {
      const { error: updateError } = await admin
        .from("meetings")
        .update({ status: "live", call_started_at: new Date().toISOString() })
        .eq("id", meeting.id);

      if (updateError) {
        console.warn("[meeting-token] Could not update meeting live status:", updateError.message);
      }
    }

    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: user.id,
      name: user.user_metadata?.full_name || user.email || "IYCON member",
      ttl: "2h",
    });

    token.addGrant({
      roomJoin: true,
      room: meeting.provider_room_name,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: isHost,
    });

    const jwtToken = await token.toJwt();
    console.info("[meeting-token] Token issued successfully; LiveKit connection is now the client-side step.");

    return respond({
      token: jwtToken,
      server_url: serverUrl,
      room_name: meeting.provider_room_name,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    console.error("[meeting-token] Unexpected error:", message);
    return respond({ error: "The meeting service could not prepare your connection. Check the Edge Function logs." }, 500);
  }
});

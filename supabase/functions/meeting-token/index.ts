import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "https://esm.sh/jose@5.9.6";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": [
    "authorization","x-client-info","apikey","content-type",
    "x-supabase-api-version","x-supabase-client-platform",
    "x-supabase-client-platform-version","x-supabase-client-runtime",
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

function normalizePrivateKey(value: string) {
  return value.replace(/\\n/g, "\n").trim();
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!jwt) return respond({ error: "Sign in is required." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = readSupabaseKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEYS");
    const serviceKey = readSupabaseKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEYS");
    const appId = Deno.env.get("JAAS_APP_ID");
    const keyId = Deno.env.get("JAAS_API_KEY_ID");
    const privateKeyPem = Deno.env.get("JAAS_PRIVATE_KEY");

    if (!supabaseUrl || !anonKey || !serviceKey) {
      return respond({ error: "The meeting service is missing its Supabase configuration." }, 503);
    }
    if (!appId || !keyId || !privateKeyPem) {
      return respond({ error: "JaaS credentials are missing. Add JAAS_APP_ID, JAAS_API_KEY_ID and JAAS_PRIVATE_KEY to Supabase Edge Function secrets." }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: "Bearer " + jwt } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    const user = authData?.user;
    if (authError || !user) return respond({ error: "Your session is invalid or expired. Sign in again." }, 401);

    let body: { meeting_id?: string };
    try { body = await req.json(); }
    catch { return respond({ error: "Invalid request body." }, 400); }
    if (!body?.meeting_id || typeof body.meeting_id !== "string") {
      return respond({ error: "Meeting ID is required." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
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

    const isHost = meeting.host_id === user.id;
    const { data: participant, error: participantError } = await admin
      .from("meeting_participants")
      .select("invitation_status,participant_role")
      .eq("meeting_id", meeting.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (participantError) return respond({ error: "Unable to verify your meeting invitation." }, 500);

    // An explicit host removal is a hard deny, even for public/member meetings.
    if (!isHost && participant?.invitation_status === "removed") {
      return respond({ error: "The meeting host has revoked your access to this meeting." }, 403);
    }

    let allowed = isHost || ["invited", "accepted", "tentative"].includes(participant?.invitation_status || "");
    if (!allowed && meeting.access_level === "public") allowed = true;
    if (!allowed && meeting.access_level === "members") {
      const { data: profile, error: profileError } = await admin
        .from("profiles").select("membership_status").eq("id", user.id).maybeSingle();
      if (profileError) return respond({ error: "Unable to verify your membership status." }, 500);
      allowed = ["active","approved","verified","member"].includes(String(profile?.membership_status || "").trim().toLowerCase());
    }
    if (!allowed) return respond({ error: "You are not authorised to enter this meeting." }, 403);

    const isCoHost = participant?.participant_role === "co_host";
    const roomSlug = meeting.provider_room_name || "iycon-" + crypto.randomUUID();
    if (meeting.provider && meeting.provider !== "jitsi") {
      return respond({ error: "This meeting uses an unsupported conferencing provider." }, 409);
    }
    if (!meeting.provider_room_name || meeting.provider !== "jitsi") {
      const { error: roomUpdateError } = await admin
        .from("meetings").update({ provider: "jitsi", provider_room_name: roomSlug }).eq("id", meeting.id);
      if (roomUpdateError) return respond({ error: "Unable to prepare this JaaS meeting room. Please try again." }, 500);
    }

    if (["draft", "scheduled"].includes(meeting.status)) {
      const { error: updateError } = await admin
        .from("meetings").update({ status: "live", call_started_at: new Date().toISOString() }).eq("id", meeting.id);
      if (updateError) console.warn("[meeting-token] Could not update meeting live status:", updateError.message);
    }

    const displayName = String(user.user_metadata?.full_name || user.user_metadata?.name || user.email || "IYCON member").slice(0, 80);
    const now = Math.floor(Date.now() / 1000);
    const privateKey = await importPKCS8(normalizePrivateKey(privateKeyPem), "RS256");
    const jaasToken = await new SignJWT({
      aud: "jitsi",
      iss: "chat",
      sub: appId,
      room: roomSlug,
      context: {
        user: {
          id: user.id,
          name: displayName,
          email: user.email || "",
          moderator: (isHost || isCoHost) ? "true" : "false",
        },
        features: {
          recording: false,
          livestreaming: false,
          transcription: false,
          "outbound-call": false,
        },
      },
    })
      .setProtectedHeader({ alg: "RS256", typ: "JWT", kid: keyId })
      .setIssuedAt(now - 10)
      .setNotBefore(now - 10)
      .setExpirationTime(now + 60 * 60 * 3)
      .sign(privateKey);

    return respond({
      success: true,
      domain: "8x8.vc",
      app_id: appId,
      room_name: appId + "/" + roomSlug,
      token: jaasToken,
      display_name: displayName,
      meeting_title: meeting.title,
    });
  } catch (error) {
    console.error("[meeting-token] Unexpected error:", error instanceof Error ? error.message : "Unknown error");
    return respond({ error: "Unable to prepare your authenticated JaaS meeting. Check the Edge Function logs and confirm the private key is a valid PKCS#8 PEM key." }, 500);
  }
});

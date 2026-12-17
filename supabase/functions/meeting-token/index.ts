import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const jwt = authorization.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "Sign in is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return json({ error: "LiveKit is not configured by the platform administrator yet." }, 503);
  }

  const serverUrl = livekitUrl.trim().replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  if (!/^wss?:\\/\\//i.test(serverUrl)) return json({ error: "LiveKit URL must be a valid ws:// or wss:// server address." }, 503);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(jwt);
  if (authError || !user) return json({ error: "Your session is invalid or expired." }, 401);

  let body: { meeting_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  if (!body.meeting_id) return json({ error: "Meeting ID is required." }, 400);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: meeting, error: meetingError } = await admin.from("meetings")
    .select("id,title,status,access_level,modality,host_id,provider_room_name")
    .eq("id", body.meeting_id).maybeSingle();
  if (meetingError || !meeting) return json({ error: "Meeting not found." }, 404);
  if (meeting.status === "cancelled" || meeting.status === "completed") {
    return json({ error: "This meeting is no longer available." }, 403);
  }

  const isHost = meeting.host_id === user.id;
  const { data: participant } = await admin.from("meeting_participants")
    .select("invitation_status,participant_role")
    .eq("meeting_id", meeting.id).eq("user_id", user.id).maybeSingle();
  let allowed = isHost || ["invited", "accepted", "tentative"].includes(participant?.invitation_status || "");
  if (!allowed && meeting.access_level === "public") allowed = true;
  if (!allowed && meeting.access_level === "members") {
    const { data: profile } = await admin.from("profiles").select("membership_status").eq("id", user.id).maybeSingle();
    allowed = profile?.membership_status === "active";
  }
  if (!allowed) return json({ error: "You are not authorised to enter this meeting." }, 403);

  if (meeting.status === "draft" || meeting.status === "scheduled") {
    await admin.from("meetings").update({
      status: "live",
      call_started_at: new Date().toISOString(),
    }).eq("id", meeting.id);
  }

  const roomName = meeting.provider_room_name;
  if (!roomName) return json({ error: "This meeting has no conference room assigned." }, 409);
  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: user.id,
    name: user.user_metadata?.full_name || user.email || "IYCON member",
    ttl: "2h",
  });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: isHost,
  });
  const jwtToken = await token.toJwt();
  return json({ token: jwtToken, server_url: serverUrl, room_name: roomName });
});

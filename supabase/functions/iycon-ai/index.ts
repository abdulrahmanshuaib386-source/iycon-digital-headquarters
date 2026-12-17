// IYCON CENTRAL AI ENGINE — secure server-side gateway
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const providerKey = Deno.env.get("GEMINI_API_KEY") || Deno.env.get("AI_API_KEY");
  const providerUrl = Deno.env.get("AI_API_URL") || "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  const model = Deno.env.get("AI_MODEL") || "gemini-2.5-flash";

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign in to use IYCON AI." }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData?.user;
  if (authError || !user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const agentKey = String(body?.assistant || body?.agent || "community");
  const message = String(body?.message || "").trim();
  let conversationId = body?.conversation_id || null;
  if (!message) return json({ error: "Write a message first." }, 400);
  if (message.length > 12000) return json({ error: "Your message is too long. Keep it under 12,000 characters." }, 400);

  const { data: agent, error: agentError } = await admin.from("iycon_ai_agents")
    .select("id,agent_key,name,audience,system_prompt,is_active")
    .eq("agent_key", agentKey).eq("is_active", true).maybeSingle();
  if (agentError || !agent) return json({ error: "This IYCON AI assistant is not available." }, 404);

  if (agent.audience === "executive") {
    const { data: isAdmin } = await admin.rpc("has_platform_role", { required_role: "super_admin" });
    const { data: memberships } = await admin.from("office_workspace_members")
      .select("user_id").eq("user_id", user.id).eq("is_active", true).limit(1);
    if (!isAdmin && !(memberships || []).length) return json({ error: "Executive AI is available only to authorised executive office members." }, 403);
  }

  if (!providerKey) return json({ error: "IYCON AI's secure provider connection is not configured yet. The platform administrator must add the AI_API_KEY secret." }, 503);

  if (conversationId) {
    const { data: owned } = await admin.from("iycon_ai_conversations")
      .select("id,user_id,agent_id").eq("id", conversationId).eq("user_id", user.id).maybeSingle();
    if (!owned || owned.agent_id !== agent.id) return json({ error: "Conversation not found or access denied." }, 404);
  } else {
    const title = message.replace(/\s+/g, " ").slice(0, 72) || "New conversation";
    const { data: created, error: createError } = await admin.from("iycon_ai_conversations")
      .insert({ user_id: user.id, agent_id: agent.id, title }).select("id").single();
    if (createError) return json({ error: "Could not start a conversation.", detail: createError.message }, 500);
    conversationId = created.id;
  }

  const { data: prior } = await admin.from("iycon_ai_messages")
    .select("role,content").eq("conversation_id", conversationId)
    .order("created_at", { ascending: false }).limit(16);
  const history = (prior || []).reverse().filter((m: any) => m.role === "user" || m.role === "assistant");
  const { error: userMessageError } = await admin.from("iycon_ai_messages").insert({
    conversation_id: conversationId, user_id: user.id, role: "user", content: message,
  });
  if (userMessageError) return json({ error: "Could not save your message." }, 500);

  try {
    const response = await fetch(providerUrl, {
      method: "POST",
      headers: { "Authorization": `Bearer ${providerKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: agent.system_prompt },
          ...history,
          { role: "user", content: message },
        ],
        temperature: 0.5,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.error?.message || `AI provider returned HTTP ${response.status}`);
    const reply = result?.choices?.[0]?.message?.content;
    if (!reply || typeof reply !== "string") throw new Error("The AI provider returned an empty response.");
    const usage = result?.usage || {};
    const { error: saveError } = await admin.from("iycon_ai_messages").insert({
      conversation_id: conversationId, user_id: user.id, role: "assistant",
      content: reply, model, input_tokens: usage.prompt_tokens ?? null,
      output_tokens: usage.completion_tokens ?? null,
    });
    if (saveError) throw new Error("The response was generated but could not be saved.");
    await admin.from("iycon_ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    await admin.from("iycon_ai_usage_logs").insert({
      user_id: user.id, agent_key: agentKey, model, request_status: "success",
      input_tokens: usage.prompt_tokens ?? null, output_tokens: usage.completion_tokens ?? null,
    });
    return json({ reply, conversation_id: conversationId, agent: agentKey, model });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "AI request failed.";
    await admin.from("iycon_ai_usage_logs").insert({
      user_id: user.id, agent_key: agentKey, model, request_status: "failed", error_code: messageText.slice(0, 120),
    });
    return json({ error: messageText }, 502);
  }
});

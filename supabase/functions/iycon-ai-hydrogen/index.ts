// IYCON AI HYDROGEN — Gemini 4 Hydrogen via the Interactions API.
// Keeps IYCON's existing authentication, agent permissions, conversation records,
// and usage logging. Provider credentials remain server-side in Supabase secrets.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MODEL = "gemini-4-hydrogen";
const API_BASE = "https://aiplatform.googleapis.com/v1";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

function getOutputText(steps: any[] = []) {
  return steps
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => Array.isArray(step.content) ? step.content : [])
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const providerKey = Deno.env.get("GEMINI_API_KEY");
  const projectId = Deno.env.get("GOOGLE_CLOUD_PROJECT_ID");

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "IYCON's database connection is not configured." }, 503);
  }
  if (!providerKey || !projectId) {
    return json({
      error: "Gemini 4 Hydrogen requires GEMINI_API_KEY and GOOGLE_CLOUD_PROJECT_ID Supabase secrets.",
    }, 503);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign in to use IYCON AI." }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData?.user;
  if (authError || !user) {
    return json({ error: "Your session is invalid. Please sign in again." }, 401);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const agentKey = String(body?.assistant || body?.agent || "community");
  const message = String(body?.message || "").trim();
  let conversationId = body?.conversation_id || null;

  if (!message) return json({ error: "Write a message first." }, 400);
  if (message.length > 12000) {
    return json({ error: "Your message is too long. Keep it under 12,000 characters." }, 400);
  }

  const { data: agent, error: agentError } = await admin
    .from("iycon_ai_agents")
    .select("id,agent_key,name,audience,system_prompt,is_active")
    .eq("agent_key", agentKey)
    .eq("is_active", true)
    .maybeSingle();

  if (agentError || !agent) {
    return json({ error: "This IYCON AI assistant is not available." }, 404);
  }

  if (agent.audience === "executive") {
    const { data: isAdmin } = await userClient.rpc("has_platform_role", {
      required_role: "super_admin",
    });
    const { data: memberships } = await admin
      .from("office_workspace_members")
      .select("user_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1);
    if (!isAdmin && !(memberships || []).length) {
      return json({
        error: "Executive AI is available only to authorised executive office members.",
      }, 403);
    }
  }

  if (conversationId) {
    const { data: owned } = await admin
      .from("iycon_ai_conversations")
      .select("id,user_id,agent_id")
      .eq("id", conversationId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!owned || owned.agent_id !== agent.id) {
      return json({ error: "Conversation not found or access denied." }, 404);
    }
  } else {
    const title = message.replace(/\\s+/g, " ").slice(0, 72) || "New conversation";
    const { data: created, error: createError } = await admin
      .from("iycon_ai_conversations")
      .insert({ user_id: user.id, agent_id: agent.id, title })
      .select("id")
      .single();
    if (createError) {
      return json({ error: "Could not start a conversation.", detail: createError.message }, 500);
    }
    conversationId = created.id;
  }

  const { data: prior, error: historyError } = await admin
    .from("iycon_ai_messages")
    .select("role,content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(16);

  if (historyError) return json({ error: "Could not load conversation history." }, 500);

  const history = (prior || [])
    .reverse()
    .filter((item: any) =>
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string" && item.content.trim()
    )
    .map((item: any) => ({
      type: item.role === "assistant" ? "model_output" : "user_input",
      content: [{ type: "text", text: item.content }],
    }));

  const { error: userMessageError } = await admin
    .from("iycon_ai_messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "user",
      content: message,
    });

  if (userMessageError) {
    return json({ error: "Could not save your message." }, 500);
  }

  const input = [
    ...history,
    { type: "user_input", content: [{ type: "text", text: message }] },
  ];

  try {
    const endpoint =
      `${API_BASE}/projects/${encodeURIComponent(projectId)}/locations/global/interactions`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "x-goog-api-key": providerKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        store: false,
        system_instruction: agent.system_prompt || "You are IYCON AI, the official community assistant for Iwo Youth Community of Nigeria.",
        input,
        generation_config: {
          thinking_level: "medium",
          max_output_tokens: 4096,
        },
      }),
      signal: AbortSignal.timeout(90000),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMessage =
        result?.error?.message ||
        result?.message ||
        `Gemini Interactions API returned HTTP ${response.status}.`;
      throw new Error(providerMessage);
    }

    const reply = getOutputText(result?.steps || []);
    if (!reply) {
      throw new Error(
        result?.status === "completed"
          ? "Gemini completed the interaction without returning text."
          : `Gemini returned no completed text (status: ${result?.status || "unknown"}).`,
      );
    }

    const usage = result?.usage || {};
    const inputTokens = usage.total_input_tokens ?? null;
    const outputTokens = usage.total_output_tokens ?? null;

    const { error: saveError } = await admin
      .from("iycon_ai_messages")
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        role: "assistant",
        content: reply,
        model: MODEL,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
      });

    if (saveError) throw new Error("The response was generated but could not be saved.");

    await admin
      .from("iycon_ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);

    await admin.from("iycon_ai_usage_logs").insert({
      user_id: user.id,
      agent_key: agentKey,
      model: MODEL,
      request_status: "success",
      input_tokens: inputTokens,
      output_tokens: outputTokens,
    });

    return json({
      reply,
      conversation_id: conversationId,
      agent: agentKey,
      model: MODEL,
      interaction_id: result?.id || null,
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "AI request failed.";
    await admin.from("iycon_ai_usage_logs").insert({
      user_id: user.id,
      agent_key: agentKey,
      model: MODEL,
      request_status: "failed",
      error_code: messageText.slice(0, 120),
    });
    return json({ error: messageText, model: MODEL }, 502);
  }
});

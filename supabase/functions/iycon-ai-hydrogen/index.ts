// IYCON AI — OpenRouter chat completions gateway.
// Preserves IYCON authentication, agent permissions, conversation history and usage logging.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DEFAULT_MODEL = "openrouter/free";
const API_URL = "https://openrouter.ai/api/v1/chat/completions";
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
  const providerKey = Deno.env.get("OPENROUTER_API_KEY");
  const model = Deno.env.get("OPENROUTER_MODEL") || DEFAULT_MODEL;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "IYCON's database connection is not configured." }, 503);
  }
  if (!providerKey) {
    return json({ error: "OpenRouter is not configured. Add the OPENROUTER_API_KEY secret in Supabase." }, 503);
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
    const title = message.replace(/\s+/g, " ").slice(0, 72) || "New conversation";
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

  const messages = [
    { role: "system", content: agent.system_prompt || "You are IYCON AI, the official community assistant for Iwo Youth Community of Nigeria." },
    ...history.map((item: any) => ({
      role: item.type === "model_output" ? "assistant" : "user",
      content: item.content?.map((part: any) => part.text || "").join("") || "",
    })),
    { role: "user", content: message },
  ];

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${providerKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://iycon-digital-headquarters.vercel.app",
        "X-Title": "IYCON Digital Headquarters",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.5,
        max_tokens: 4096,
      }),
      signal: AbortSignal.timeout(90000),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMessage =
        result?.error?.message ||
        result?.message ||
        `OpenRouter returned HTTP ${response.status}.`;
      throw new Error(providerMessage);
    }

    const rawReply = result?.choices?.[0]?.message?.content;
    const reply = typeof rawReply === "string"
      ? rawReply.trim()
      : Array.isArray(rawReply)
        ? rawReply.map((part: any) => part?.text || "").join("").trim()
        : "";
    if (!reply) throw new Error("OpenRouter returned an empty response.");

    const actualModel = result?.model || model;
    const usage = result?.usage || {};
    const inputTokens = usage.prompt_tokens ?? null;
    const outputTokens = usage.completion_tokens ?? null;

    const { error: saveError } = await admin
      .from("iycon_ai_messages")
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        role: "assistant",
        content: reply,
        model: actualModel,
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
      model: actualModel,
      request_status: "success",
      input_tokens: inputTokens,
      output_tokens: outputTokens,
    });

    return json({
      reply,
      conversation_id: conversationId,
      agent: agentKey,
      model: actualModel,
      interaction_id: result?.id || null,
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "AI request failed.";
    await admin.from("iycon_ai_usage_logs").insert({
      user_id: user.id,
      agent_key: agentKey,
      model: actualModel,
      request_status: "failed",
      error_code: messageText.slice(0, 120),
    });
    return json({ error: messageText, model }, 502);
  }
});

import { serve } from "https://deno.land/std@0.131.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as djwt from "https://deno.land/x/djwt@v2.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("➡️ [Edge Function] Received request for stream token.");

    // 1. Get user identity from Auth header
    const authHeader = req.headers.get("Authorization");
    console.log("   - Auth Header exists:", !!authHeader);
    if (authHeader) {
      console.log("   - Auth Header begins with:", authHeader.substring(0, 22) + "...");
    }

    if (!authHeader) {
      console.error("❌ Missing Authorization header.");
      throw new Error("Missing Authorization header.");
    }

    const { SUPABASE_URL, SUPABASE_ANON_KEY, STREAM_API_KEY, STREAM_SECRET_KEY } = Deno.env.toObject();
    console.log("   - Supabase Env vars present:", !!SUPABASE_URL, !!SUPABASE_ANON_KEY);
    console.log("   - Stream Env vars present:", !!STREAM_API_KEY, !!STREAM_SECRET_KEY);

    const supabaseClient = createClient(
      SUPABASE_URL ?? "",
      SUPABASE_ANON_KEY ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    console.log("   - Fetching user associated with the token...");
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      console.error("❌ User not found or auth error:", userError);
      return new Response(JSON.stringify({ error: "Unauthorized", details: userError }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    console.log("🟢 [Edge Function] User verified successfully:", JSON.stringify(user, null, 2));

    if (!STREAM_API_KEY || !STREAM_SECRET_KEY) {
      console.error("❌ Critical: Missing STREAM_API_KEY or STREAM_SECRET_KEY in Edge Function secrets.");
      throw new Error("Missing Stream secrets in Edge Function configuration.");
    }

    // 2. Generate Stream Chat token using pure WebCrypto + djwt (Deno Native)
    console.log("   - Generating Stream Token using djwt...");
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(STREAM_SECRET_KEY),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const token = await djwt.create(
      { alg: "HS256", typ: "JWT" },
      { user_id: user.id },
      key
    );
    console.log("✅ Token successfully generated! Sending response.");

    return new Response(JSON.stringify({ token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    console.error("❌ Unhandled Error in Edge Function:", err.message, err.stack);
    return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});

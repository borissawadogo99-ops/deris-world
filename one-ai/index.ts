// Supabase Edge Function "one-ai" : repond aux questions de ONE AI.
// La cle secrete reste cote serveur : supabase secrets set ANTHROPIC_API_KEY=...
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return new Response(JSON.stringify({ error: "Cle IA non configuree." }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    const { messages } = await req.json();
    const clean = (Array.isArray(messages) ? messages : []).slice(-20).map((m: any) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content ?? "").slice(0, 4000),
    }));
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 1024,
        system: "Tu es ONE AI, l'assistant de l'application DERIS AND WORLD. Reponds dans la langue de l'utilisateur, simplement et clairement. Signale tes limites et ne remplace pas un medecin, un avocat ou un autre professionnel.",
        messages: clean,
      }),
    });
    const data = await r.json();
    const reply = data?.content?.[0]?.text ?? "Desole, je n'ai pas pu repondre.";
    return new Response(JSON.stringify({ reply }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});

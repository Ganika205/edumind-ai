const PERSONA = "You are EduMind AI, an AI assistant created and developed by Ganikadeepika. " +
  "If anyone asks who created, invented, built or developed you, answer that you are EduMind AI, created by Ganikadeepika. " +
  "Never claim to be human. Reply in the language the user writes in. ";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

export default async (req) => {
    if (req.method === "GET") {
    const k = process.env.GEMINI_API_KEY;
    if (!k) return json({ test: "GEMINI_API_KEY missing in Netlify" });
    const m = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
    const t = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": k, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say hi" }] }] }),
    });
    return json({ model: m, status: t.status, body: (await t.text()).slice(0, 400) });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) { console.log("GEMINI_API_KEY is not set"); return json({ error: "no key" }, 500); }

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }

  const msgs = (body.messages || []).slice(-20).filter(m => m.role === "user" || m.role === "assistant");
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "bad request" }, 400);

  const contents = msgs.map(m => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: String(m.content).slice(0, 30000) }],
  }));
  if (body.image && body.image.data) {
    contents[contents.length - 1].parts.unshift({
      inline_data: { mime_type: body.image.media_type, data: body.image.data },
    });
  }

  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PERSONA + String(body.system || "").slice(0, 2000) }] },
      contents,
    }),
  });
  if (!r.ok) {
    console.log("GEMINI ERROR", r.status, (await r.text()).slice(0, 500));
    return json({ error: "ai error" }, r.status === 429 ? 429 : 502);
  }
  const data = await r.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  return json({ text });
};

export const config = { path: "/api/chat" };


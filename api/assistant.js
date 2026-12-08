const { database } = require("../lib/db");
const { body, configured, json, method } = require("../lib/http");
const { clientIpHash } = require("../lib/security");

const SYSTEM_INSTRUCTION = [
  "You are the YT_A_TECH product assistant. Help with installation, choosing the existing Windows/macOS/Linux/Android release, and using the app's documented features.",
  "The app supports Arabic and English, light/dark/system appearance, supported yt-dlp sites, video and playlist downloads, quality selection, playlist ranges, and choosing a local save folder.",
  "Do not claim features that are not listed. Do not request or expose passwords, API keys, or other private information.",
  "Only advise downloading content the user owns or has permission to download, and remind them to respect copyright and platform terms.",
  "Answer in the language used by the user. Be concise and useful.",
].join(" ");

module.exports = async function assistant(req, res) {
  if (!method(req, res, ["POST"])) return;
  if (!configured(res, ["DATABASE_URL", "IP_HASH_SECRET", "GEMINI_API_KEY"])) return;
  const { message } = body(req);
  if (typeof message !== "string" || !message.trim() || message.length > 1200) {
    return json(res, 400, { message: "اكتب سؤالاً قصيراً (حتى 1200 حرف)." });
  }
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  if (!/^[a-zA-Z0-9._-]{1,80}$/.test(model)) return json(res, 500, { message: "إعداد نموذج الذكاء الاصطناعي غير صالح." });

  try {
    const sql = database();
    const ipHash = clientIpHash(req);
    const recent = await sql`
      SELECT COUNT(*)::int AS requests
      FROM ai_usage
      WHERE ip_hash = ${ipHash}
        AND created_at > NOW() - INTERVAL '1 hour'
    `;
    if (recent[0].requests >= 20) return json(res, 429, { message: "وصلت للحد المؤقت. حاول لاحقاً." });
    await sql`INSERT INTO ai_usage (ip_hash) VALUES (${ipHash})`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: message.trim() }] }],
        generationConfig: { maxOutputTokens: 700, temperature: 0.35 },
      }),
    });
    if (!response.ok) {
      console.error("Google AI request failed:", response.status);
      return json(res, 502, { message: "تعذر الاتصال بمساعد Google AI Studio. تحقق من إعداد المفتاح والنموذج." });
    }
    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
    if (!answer) return json(res, 502, { message: "لم يصل رد صالح من مساعد الذكاء الاصطناعي." });
    return json(res, 200, { answer });
  } catch (error) {
    console.error("Assistant request failed:", error.message);
    const status = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
    return json(res, status, { message: "تعذر تشغيل المساعد. تحقق من إعدادات Neon وGoogle AI Studio." });
  }
};

// ────────────────────────────────────────────────────────────────
//  Lilja's Flat — Guest Assistant backend (Netlify Function)
//  The API key stays server-side. Guest facts live in
//  knowledge/facts.js; the hard limits live in knowledge/rules.js.
//  Edit those files, run scripts/check-banned-claims.js, then redeploy.
// ────────────────────────────────────────────────────────────────

const { RULES } = require("../../knowledge/rules");
const { FACTS } = require("../../knowledge/facts");

function buildSystemPrompt() {
  return [RULES.trim(), FACTS.trim()].join("\n\n");
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

exports.buildSystemPrompt = buildSystemPrompt;

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS")
    return { statusCode: 200, headers: CORS, body: "" };
  if (event.httpMethod !== "POST")
    return { statusCode: 405, headers: CORS, body: JSON.stringify({ error: "Method not allowed" }) };

  if (!process.env.ANTHROPIC_API_KEY)
    return { statusCode: 500, headers: CORS, body: JSON.stringify({ error: "Server is missing ANTHROPIC_API_KEY. Add it in Netlify > Site settings > Environment variables, then redeploy." }) };

  try {
    const { messages } = JSON.parse(event.body || "{}");
    if (!Array.isArray(messages) || messages.length === 0)
      return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: "A non-empty messages array is required." }) };

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001", // fast & inexpensive; swap to a Sonnet model for richer replies
        max_tokens: 1000,
        system: buildSystemPrompt(),
        messages: messages.slice(-20), // keep the last ~10 exchanges
      }),
    });

    const data = await resp.json();
    if (data.error)
      return { statusCode: 502, headers: CORS, body: JSON.stringify({ error: data.error.message || "Upstream API error" }) };

    const text = (data.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    return { statusCode: 200, headers: CORS, body: JSON.stringify({ text }) };
  } catch (e) {
    return { statusCode: 500, headers: CORS, body: JSON.stringify({ error: String(e && e.message ? e.message : e) }) };
  }
};

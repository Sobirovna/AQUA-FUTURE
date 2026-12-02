import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 3000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: "draft-8", legacyHeaders: false }));

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", aiConfigured: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/advisor", async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    const language = req.body?.language === "en" ? "English" : "Uzbek (Latin script)";
    if (!question) return res.status(400).json({ error: "Savol bo‘sh bo‘lmasligi kerak." });
    if (question.length > 4000) return res.status(413).json({ error: "Savol juda uzun (maksimum 4000 belgi)." });
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: "OPENAI_API_KEY serverda sozlanmagan." });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const instructions = `
You are AQUA FUTURE's water and sustainable-economy research assistant.
Answer in ${language}. Focus on Uzbekistan and Central Asia unless asked otherwise.
Help with water productivity, irrigation, water accounting, water-saving technologies,
wastewater reuse, water governance, project design and economic evaluation.
Distinguish verified facts, estimates, and recommendations. Never invent statistics,
regional values, laws, grants, investors, or sources. For current or changing facts,
use web search and cite the source names/links in plain text. Prefer official Uzbekistan
government/statistics sources, SIAT, Ministry of Water Resources, World Bank, UN agencies,
OECD and peer-reviewed research. State the year and definition for every statistic.
If reliable current data cannot be found, say so and explain what data is needed.
Do not present yourself as a licensed engineer, hydrologist, lawyer or financial advisor.
For site-specific engineering or safety decisions, recommend expert verification.
Keep answers practical: summary, steps, assumptions, risks, and sources where relevant.
`;
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
      instructions,
      input: question,
      tools: [{ type: "web_search" }],
      max_output_tokens: 1100
    });
    res.json({ answer: response.output_text || "Javob yaratilmadi." });
  } catch (error) {
    console.error("AQUA FUTURE advisor error:", error?.message || error);
    res.status(500).json({ error: "AI xizmati vaqtincha ishlamadi. Keyinroq urinib ko‘ring." });
  }
});

app.listen(port, () => {
  console.log(`AQUA FUTURE is running at http://localhost:${port}`);
});

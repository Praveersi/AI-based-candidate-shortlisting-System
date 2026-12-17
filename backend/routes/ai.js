const express = require("express");
const router = express.Router();
const fetch = require("node-fetch");
const Candidate = require("../models/Candidate");
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

async function generateWithGemini(prompt, schema) {
  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: prompt,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    const message = data.error?.message || JSON.stringify(data);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const text = (data.steps || [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content || [])
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n") || data.output_text;

  if (!text) throw new Error("Gemini returned no text output.");
  return text;
}

// Helper: robustly extract JSON from AI response
function extractJSON(text) {
  let clean = text.replace(/```json|```/g, "").trim();
  try { return JSON.parse(clean); } catch {}
  const match = clean.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch {}
  }
  return null;
}

// POST /api/ai/shortlist
router.post("/shortlist", async (req, res) => {
  try {
    const { requiredSkills, minExperience, preferredSkills } = req.body;

    if (!requiredSkills || requiredSkills.length === 0) {
      return res.status(400).json({ error: "requiredSkills is required." });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key missing on server. Set GEMINI_API_KEY in backend/.env." });
    }

    const candidates = await Candidate.find({
      experience: { $gte: minExperience || 0 },
    });

    if (candidates.length === 0) {
      return res.json({ message: "No candidates found.", results: [] });
    }

    const candidateList = candidates
      .map((c, i) =>
        `${i + 1}. Name: ${c.name} | Skills: ${c.skills.join(", ")} | Experience: ${c.experience} years${c.bio ? ` | Bio: ${c.bio}` : ""}`
      )
      .join("\n");

    const prompt = `You are a technical recruiter AI. Rank these candidates for the job below.

JOB:
Required Skills: ${requiredSkills.join(", ")}
Min Experience: ${minExperience || 0} years
Preferred Skills: ${(preferredSkills || []).join(", ") || "None"}

CANDIDATES:
${candidateList}

Return ONLY raw JSON, no markdown, no extra text:
{"rankedCandidates":[{"name":"Full Name","score":85,"explanation":"Short reason.","interviewQuestions":["Q1","Q2"]},{"name":"Other Name","score":60,"explanation":"Short reason.","interviewQuestions":[]}]}`;

    const rawText = await generateWithGemini(prompt, {
      type: "object",
      properties: {
        rankedCandidates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              score: { type: "number" },
              explanation: { type: "string" },
              interviewQuestions: { type: "array", items: { type: "string" } },
            },
            required: ["name", "score", "explanation", "interviewQuestions"],
          },
        },
      },
      required: ["rankedCandidates"],
    });

    const parsed = extractJSON(rawText);
    if (!parsed || !parsed.rankedCandidates) {
      return res.status(500).json({ error: "AI returned invalid JSON", raw: rawText });
    }

    const normalizedRequired = requiredSkills.map((skill) => skill.toLowerCase().trim());
    const enriched = parsed.rankedCandidates.map((aiResult) => {
      const match = candidates.find(
        (c) => c.name.toLowerCase() === aiResult.name.toLowerCase()
      );
      const candidateSkills = (match?.skills || []).map((skill) => skill.toLowerCase().trim());
      return {
        ...aiResult,
        email: match?.email || "",
        skills: match?.skills || [],
        experience: match?.experience || 0,
        matchedRequired: requiredSkills.filter((skill) => candidateSkills.includes(skill.toLowerCase().trim())),
        missingRequired: requiredSkills.filter((skill) => !candidateSkills.includes(skill.toLowerCase().trim())),
      };
    });

    res.json({ total: enriched.length, results: enriched });
  } catch (err) {
    res.status(err.status === 429 ? 429 : err.status ? 502 : 500).json({
      error: "Gemini API request failed.",
      details: err.message,
    });
  }
});

// POST /api/ai/interview-questions
router.post("/interview-questions", async (req, res) => {
  try {
    const { candidateId, jobRole, requiredSkills } = req.body;
    const candidate = await Candidate.findById(candidateId);
    if (!candidate) return res.status(404).json({ error: "Candidate not found" });

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key missing on server. Set GEMINI_API_KEY in backend/.env." });
    }

    const prompt = `Generate 5 technical interview questions for:
Name: ${candidate.name}
Skills: ${candidate.skills.join(", ")}
Experience: ${candidate.experience} years
Job Role: ${jobRole || "Software Developer"}
Required Skills: ${(requiredSkills || []).join(", ")}

Return ONLY raw JSON: {"questions":["Q1","Q2","Q3","Q4","Q5"]}`;

    const rawText = await generateWithGemini(prompt, {
      type: "object",
      properties: { questions: { type: "array", items: { type: "string" } } },
      required: ["questions"],
    });
    const parsed = extractJSON(rawText);
    if (!parsed) return res.status(500).json({ error: "AI returned invalid JSON", raw: rawText });
    res.json({ candidate: candidate.name, ...parsed });
  } catch (err) {
    res.status(err.status === 429 ? 429 : err.status ? 502 : 500).json({ error: "Gemini API request failed.", details: err.message });
  }
});

module.exports = router;
